import hmac
import hashlib
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import User
from app.models.job import Job
from app.models.application import JobApplication
from app.models.assessment import CandidateTestSubmission
from app.models.verified_badge import VerifiedBadge
from app.models.resume import Resume
from app.models.daily_quiz import DailyQuizSession, UserSkillProgress
from app.models.notification import Notification
from app.models.enums import NotificationType
from app.utils.logger import logger


class BadgeService:
    ATS_UNLOCK_THRESHOLD = 70.0

    @staticmethod
    def generate_verification_token(candidate_id: int, badge_id: str, score: float, timestamp: str) -> str:
        """
        Generates a tamper-proof HMAC-SHA256 signature combining the server secret key,
        candidate identifier, public badge slug, and exact score achieved.
        """
        secret = settings.SECRET_KEY.encode("utf-8")
        payload = f"{candidate_id}:{badge_id}:{score:.2f}:{timestamp}:{settings.PROJECT_NAME}".encode("utf-8")
        return hmac.new(secret, payload, hashlib.sha256).hexdigest()

    @staticmethod
    def get_candidate_badge_status(db: Session, candidate_id: int) -> Dict[str, Any]:
        """
        Returns real-time 70% threshold progress and active badge status for a candidate.
        Business Rules:
        1. Default State (No CV Uploaded):
           - resumes count == 0 or ats_score is null/empty
           - Badge is COMPLETELY LOCKED
           - Prompt: "Upload your resume to calculate ATS score and unlock your Verified Talent Badge."
           - Absolutely NO dummy data.
        2. CV Uploaded & ATS < 70%:
           - Badge remains LOCKED.
           - Prompt: "Current ATS Score: {ats_score}%. Score at least 70% to unlock your badge."
        3. CV Uploaded & ATS >= 70%:
           - Badge becomes UNLOCKED.
           - Initial Badge Score = ATS Score. If exam taken, Composite Score = (ATS * 0.70) + (Exam * 0.30).
        """
        # Fetch candidate's resumes
        resumes = (
            db.query(Resume)
            .filter(Resume.user_id == candidate_id)
            .order_by(Resume.created_at.desc())
            .all()
        )
        primary_resume = next((r for r in resumes if r.is_primary), None) or (resumes[0] if resumes else None)

        current_ats = 0.0
        has_uploaded_resume = False
        if primary_resume:
            if primary_resume.parsed_data and isinstance(primary_resume.parsed_data, dict):
                current_ats = float(primary_resume.parsed_data.get("ats_score", 0.0))
            if current_ats == 0.0 and hasattr(primary_resume, "ats_score") and primary_resume.ats_score:
                current_ats = float(primary_resume.ats_score)
            has_uploaded_resume = bool(resumes and current_ats > 0.0)

        clean_ats = round(current_ats, 1)

        # -------------------------------------------------------------
        # Case 1: No CV Uploaded or ATS score not yet calculated
        # -------------------------------------------------------------
        if not has_uploaded_resume or clean_ats <= 0.0:
            # Enforce lock on User model and deactivate any invalid badges
            cand_user = db.query(User).filter(User.id == candidate_id).first()
            if cand_user and cand_user.is_verified_badge:
                cand_user.is_verified_badge = False
                db.commit()

            db.query(VerifiedBadge).filter(VerifiedBadge.candidate_id == candidate_id).update(
                {"is_verified": False, "is_active": False}
            )
            db.commit()

            return {
                "has_uploaded_resume": False,
                "has_unlocked_badge": False,
                "is_unlocked": False,
                "badge": None,
                "current_ats_score": 0.0,
                "exam_mark": None,
                "threshold": BadgeService.ATS_UNLOCK_THRESHOLD,
                "progress_percentage": 0.0,
                "status": "LOCKED",
                "message": "Upload your resume to calculate ATS score and unlock your Verified Talent Badge.",
            }

        # -------------------------------------------------------------
        # Case 2: CV Uploaded but ATS Score < 70%
        # -------------------------------------------------------------
        if clean_ats < BadgeService.ATS_UNLOCK_THRESHOLD:
            cand_user = db.query(User).filter(User.id == candidate_id).first()
            if cand_user and cand_user.is_verified_badge:
                cand_user.is_verified_badge = False
                db.commit()

            db.query(VerifiedBadge).filter(VerifiedBadge.candidate_id == candidate_id).update(
                {"is_verified": False, "is_active": False}
            )
            db.commit()

            pct = min(100.0, round((clean_ats / BadgeService.ATS_UNLOCK_THRESHOLD) * 100.0, 1))
            return {
                "has_uploaded_resume": True,
                "has_unlocked_badge": False,
                "is_unlocked": False,
                "badge": None,
                "current_ats_score": clean_ats,
                "exam_mark": None,
                "threshold": BadgeService.ATS_UNLOCK_THRESHOLD,
                "progress_percentage": pct,
                "status": "LOCKED",
                "message": f"Current ATS Score: {clean_ats}%. Score at least 70% to unlock your badge.",
            }

        # -------------------------------------------------------------
        # Case 3: CV Uploaded and ATS Score >= 70% -> UNLOCKED
        # -------------------------------------------------------------
        badge = (
            db.query(VerifiedBadge)
            .filter(
                VerifiedBadge.candidate_id == candidate_id,
                VerifiedBadge.is_active == True,
                VerifiedBadge.is_verified == True,
            )
            .order_by(VerifiedBadge.issued_at.desc())
            .first()
        )

        if not badge or (badge.ats_score != clean_ats):
            skills = (primary_resume.parsed_data or {}).get("skills", []) if primary_resume else []
            badge = BadgeService.issue_or_update_ats_badge(
                db=db,
                candidate_id=candidate_id,
                ats_score=clean_ats,
                verified_skills=skills,
            )

        cand_user = db.query(User).filter(User.id == candidate_id).first()
        if cand_user and not cand_user.is_verified_badge:
            cand_user.is_verified_badge = True
            db.commit()

        exam_mark = float(badge.exam_mark) if badge and badge.exam_mark is not None else None

        return {
            "has_uploaded_resume": True,
            "has_unlocked_badge": True,
            "is_unlocked": True,
            "badge": badge,
            "current_ats_score": clean_ats,
            "exam_mark": exam_mark,
            "threshold": BadgeService.ATS_UNLOCK_THRESHOLD,
            "progress_percentage": 100.0,
            "status": "UNLOCKED",
            "message": "Verified Talent Badge & Public Certificate are active and cryptographically verified.",
        }

    @staticmethod
    def issue_or_update_ats_badge(
        db: Session,
        candidate_id: int,
        ats_score: float,
        verified_skills: Optional[List[str]] = None,
        track_title: Optional[str] = None,
        exam_mark: Optional[float] = None,
    ) -> Optional[VerifiedBadge]:
        """
        70% ATS Score Threshold Gatekeeper:
        - If ats_score >= 70%:
            * UNLOCKED: Creates or updates candidate's VerifiedTalentBadge.
            * Initial Badge Score = ATS Score.
            * If exam_mark is present: Composite Final Score = (ATS Score * 0.70) + (Exam Score * 0.30)
            * Sets is_verified = True, is_active = True.
            * Sets User.is_verified_badge = True.
        - If ats_score < 70%:
            * LOCKED: Sets is_verified = False, is_active = False.
            * User.is_verified_badge = False.
        """
        cand_user = db.query(User).filter(User.id == candidate_id).first()
        if not cand_user:
            return None

        clean_score = round(float(ats_score), 1)

        # If below 70%, lock badge
        if clean_score < BadgeService.ATS_UNLOCK_THRESHOLD:
            db.query(VerifiedBadge).filter(VerifiedBadge.candidate_id == candidate_id).update(
                {"is_verified": False, "is_active": False}
            )
            cand_user.is_verified_badge = False
            db.commit()
            return None

        # Check existing badge for existing exam mark if not provided
        existing_badge = (
            db.query(VerifiedBadge)
            .filter(VerifiedBadge.candidate_id == candidate_id)
            .order_by(VerifiedBadge.issued_at.desc())
            .first()
        )

        resolved_exam = exam_mark
        if resolved_exam is None and existing_badge and existing_badge.exam_mark is not None:
            resolved_exam = float(existing_badge.exam_mark)

        # Check completed assessment or quiz if exam mark not yet set
        if resolved_exam is None:
            sub = (
                db.query(CandidateTestSubmission)
                .filter(CandidateTestSubmission.candidate_id == candidate_id)
                .order_by(CandidateTestSubmission.created_at.desc())
                .first()
            )
            if sub and sub.total_test_score is not None:
                resolved_exam = float(sub.total_test_score)
            else:
                quiz = (
                    db.query(DailyQuizSession)
                    .filter(DailyQuizSession.user_id == candidate_id, DailyQuizSession.is_completed == True)
                    .order_by(DailyQuizSession.completed_at.desc())
                    .first()
                )
                if quiz and quiz.score_achieved is not None:
                    total_q = len(quiz.questions_payload or []) or 5
                    resolved_exam = round((float(quiz.score_achieved) / max(1, total_q)) * 100.0, 1)

        # Calculate final composite score
        if resolved_exam is not None:
            clean_exam = round(float(resolved_exam), 1)
            final_score = min(100.0, round((clean_score * 0.70) + (clean_exam * 0.30), 1))
        else:
            clean_exam = None
            final_score = clean_score

        track = track_title or (existing_badge.track_title if existing_badge else None) or "Full-Stack Web & AI Engineering"
        percentile_str = "Top 1%" if final_score >= 90.0 else ("Top 5%" if final_score >= 80.0 else "Top 10%")
        percentile_num = 99.0 if final_score >= 90.0 else (95.0 if final_score >= 80.0 else 90.0)

        skills = list(verified_skills or [])
        if not skills and existing_badge and existing_badge.verified_skills:
            skills = list(existing_badge.verified_skills)
        if not skills:
            skills = ["Python", "FastAPI", "React", "Tailwind CSS", "REST APIs", "SQL"]

        now_utc = datetime.now(timezone.utc)

        if existing_badge:
            existing_badge.ats_score = clean_score
            existing_badge.score_achieved = final_score
            existing_badge.exam_mark = clean_exam
            existing_badge.track_title = track
            existing_badge.skill_domain = track
            existing_badge.percentile = percentile_str
            existing_badge.percentile_rank = percentile_num
            existing_badge.is_verified = True
            existing_badge.is_active = True
            if verified_skills:
                cur = set(existing_badge.verified_skills or [])
                cur.update(verified_skills)
                existing_badge.verified_skills = list(cur)
            existing_badge.verification_token = BadgeService.generate_verification_token(
                candidate_id=candidate_id,
                badge_id=existing_badge.badge_id,
                score=final_score,
                timestamp=existing_badge.issued_at.isoformat(),
            )
            badge = existing_badge
        else:
            year = now_utc.year
            slug = uuid.uuid4().hex[:8].upper()
            badge_id = f"BADGE-{year}-{slug}"
            token = BadgeService.generate_verification_token(
                candidate_id=candidate_id,
                badge_id=badge_id,
                score=final_score,
                timestamp=now_utc.isoformat(),
            )
            badge = VerifiedBadge(
                badge_id=badge_id,
                candidate_id=candidate_id,
                skill_domain=track,
                track_title=track,
                score_achieved=final_score,
                ats_score=clean_score,
                exam_mark=clean_exam,
                percentile=percentile_str,
                percentile_rank=percentile_num,
                verified_skills=skills,
                verification_token=token,
                issued_at=now_utc,
                is_active=True,
                is_verified=True,
            )
            db.add(badge)

        cand_user.is_verified_badge = True

        try:
            notif = Notification(
                user_id=candidate_id,
                title="🏅 Verified Talent Badge Unlocked!",
                message=(
                    f"Congratulations {cand_user.full_name}! Your resume ATS score reached {clean_score}% (>= 70% threshold). "
                    f"Your Verified Talent Badge and Public Verification Certificate ({badge.badge_id}) are now active!"
                ),
                type=NotificationType.SYSTEM,
                is_read=False,
            )
            db.add(notif)
        except Exception as e:
            logger.warning(f"Could not dispatch badge notification: {e}")

        db.commit()
        db.refresh(badge)
        logger.info(f"VerifiedTalentBadge unlocked: {badge.badge_id} for candidate {candidate_id} (Score: {final_score}%)")
        return badge

    @staticmethod
    def update_badge_with_exam_score(
        db: Session,
        candidate_id: int,
        exam_score: float,
    ) -> Optional[VerifiedBadge]:
        """
        When candidate takes Skill Drill / Exam:
        If badge is UNLOCKED (ATS >= 70%):
          Calculate Composite Final Score:
            Final Score = (ATS Score * 0.70) + (Exam Score * 0.30)
          Update VerifiedTalentBadge.score (score_achieved) with this calculated score.
          Store ats_score and exam_mark distinctly so public certificate displays both.
        """
        # Fetch candidate active resume ATS score
        primary_resume = (
            db.query(Resume)
            .filter(Resume.user_id == candidate_id, Resume.is_primary == True)
            .order_by(Resume.created_at.desc())
            .first()
        )
        if not primary_resume:
            primary_resume = (
                db.query(Resume)
                .filter(Resume.user_id == candidate_id)
                .order_by(Resume.created_at.desc())
                .first()
            )

        ats_score = 0.0
        if primary_resume:
            if primary_resume.parsed_data and isinstance(primary_resume.parsed_data, dict):
                ats_score = float(primary_resume.parsed_data.get("ats_score", 0.0))
            if ats_score == 0.0 and hasattr(primary_resume, "ats_score") and primary_resume.ats_score:
                ats_score = float(primary_resume.ats_score)

        clean_ats = round(float(ats_score), 1)
        clean_exam = round(float(exam_score), 1)

        # If no resume or ATS score < 70%, badge remains locked, cannot add exam marks to badge
        if clean_ats < BadgeService.ATS_UNLOCK_THRESHOLD:
            logger.info(f"Candidate #{candidate_id} took exam ({clean_exam}%), but ATS score ({clean_ats}%) is below 70%. Badge remains locked.")
            return None

        # Calculate Composite Final Score: (ATS Score * 0.70) + (Exam Score * 0.30)
        composite_final_score = min(100.0, round((clean_ats * 0.70) + (clean_exam * 0.30), 1))

        skills = (primary_resume.parsed_data or {}).get("skills", []) if primary_resume else []
        badge = BadgeService.issue_or_update_ats_badge(
            db=db,
            candidate_id=candidate_id,
            ats_score=clean_ats,
            verified_skills=skills,
            exam_mark=clean_exam,
        )

        logger.info(
            f"Badge composite score recalculated for candidate #{candidate_id}: "
            f"ATS={clean_ats}%, Exam={clean_exam}% -> Composite={composite_final_score}%"
        )
        return badge

    @staticmethod
    def sync_candidate_eligible_badges(db: Session, candidate_id: int) -> List[VerifiedBadge]:
        """
        Returns all active verified badges earned by candidate.
        Strict rule: Candidates must have an uploaded resume with ATS >= 70%.
        """
        status_info = BadgeService.get_candidate_badge_status(db=db, candidate_id=candidate_id)
        if not status_info.get("is_unlocked") or not status_info.get("badge"):
            return []

        return (
            db.query(VerifiedBadge)
            .filter(
                VerifiedBadge.candidate_id == candidate_id,
                VerifiedBadge.is_active == True,
                VerifiedBadge.is_verified == True,
            )
            .order_by(VerifiedBadge.issued_at.desc())
            .all()
        )
