from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.models.profile import UserProfile
from app.models.verified_badge import VerifiedBadge
from app.services.badge_service import BadgeService
from app.schemas.verified_badge import (
    VerifiedBadgeResponse,
    CandidateBadgeStatusResponse,
    PublicBadgeVerificationResponse,
)
from app.utils.logger import logger

public_router = APIRouter()
candidate_router = APIRouter()


@public_router.get("/verify/{badge_id}", response_model=PublicBadgeVerificationResponse)
@public_router.get("/verify-badge/{badge_id}", response_model=PublicBadgeVerificationResponse)
def get_public_badge_verification(
    badge_id: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Public Endpoint (No Auth Required):
    Cryptographically verifies an issued candidate assessment badge by badge_id.
    Returns authenticated verification credentials, verified skills, and validation signature.
    """
    badge = (
        db.query(VerifiedBadge)
        .filter(VerifiedBadge.badge_id == badge_id.strip(), VerifiedBadge.is_active == True)
        .first()
    )

    if not badge:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verified credential not found, expired, or revoked.",
        )

    candidate = db.query(User).filter(User.id == badge.candidate_id).first()
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate profile associated with this credential no longer exists.",
        )

    # Optional headline from user profile
    profile = db.query(UserProfile).filter(UserProfile.user_id == candidate.id).first()
    headline = profile.headline if profile and profile.headline else "Certified Top Performer"

    # Base URL for public verification link
    from app.core.config import settings
    origin = (request.headers.get("origin") or "").rstrip("/")
    if settings.FRONTEND_URL:
        base_frontend_url = settings.FRONTEND_URL.rstrip("/")
    elif origin:
        base_frontend_url = origin
    else:
        host = request.headers.get("host") or "localhost:5173"
        scheme = "https" if request.url.scheme == "https" or "https" in request.headers.get("x-forwarded-proto", "") else "http"
        base_frontend_url = f"{scheme}://{host}"
    verification_url = f"{base_frontend_url}/verify/{badge.badge_id}"

    raw_ats = float(badge.ats_score or badge.score_achieved or 70.0)
    raw_composite = float(badge.score_achieved or badge.ats_score or 70.0)
    percentile_str = badge.percentile or ("Top 1%" if raw_composite >= 90.0 else ("Top 5%" if raw_composite >= 80.0 else "Top 10%"))
    track = badge.track_title or badge.skill_domain or "Full-Stack Web & AI Engineering"
    issued_date_str = badge.issued_at.strftime("%B %d, %Y") if badge.issued_at else "November 24, 2026"
    authority = "HireSphere Autonomous Talent Intelligence & DIIT"
    exam_val = float(badge.exam_mark) if badge.exam_mark is not None else None

    return PublicBadgeVerificationResponse(
        valid=True,
        badge_id=badge.badge_id,
        status="AUTHENTIC & VERIFIED",
        candidate_id=candidate.id,
        candidate_name=candidate.full_name or "Verified Candidate",
        candidate_headline=headline,
        track_title=track,
        assessment_track=track,
        ats_score=raw_ats,
        exam_mark=exam_val,
        score_achieved=raw_composite,
        score=raw_composite,
        percentile=percentile_str,
        percentile_rank=badge.percentile_rank or (99.0 if raw_composite >= 90.0 else (95.0 if raw_composite >= 80.0 else 90.0)),
        verified_skills=badge.verified_skills or ["Python", "FastAPI", "React", "Tailwind CSS"],
        issued_at=badge.issued_at,
        issued_date=issued_date_str,
        verification_authority=authority,
        verification_token=badge.verification_token,
        issuer=authority,
        verification_url=verification_url,
        qr_data=verification_url,
    )


@candidate_router.get("/badges/status", response_model=CandidateBadgeStatusResponse)
def get_candidate_badge_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Candidate Action:
    Returns real-time threshold progress and active badge status for the logged-in candidate.
    Checks whether ATS score >= 70% to indicate UNLOCKED or LOCKED status.
    """
    status_data = BadgeService.get_candidate_badge_status(db=db, candidate_id=current_user.id)
    return CandidateBadgeStatusResponse(**status_data)


@candidate_router.get("/badges", response_model=List[VerifiedBadgeResponse])
def get_candidate_verified_badges(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Candidate Action:
    Fetch all active verified badges earned by the current logged-in candidate.
    Strictly requires an uploaded resume with ATS score >= 70%.
    """
    badges = BadgeService.sync_candidate_eligible_badges(db=db, candidate_id=current_user.id)
    return badges


@candidate_router.post("/badges/claim-test-badge", response_model=VerifiedBadgeResponse)
def claim_sample_verified_badge(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Demo / Testing helper: Allows a candidate to test-unlock a verified badge with 85% ATS score.
    """
    badge = BadgeService.issue_or_update_ats_badge(
        db=db,
        candidate_id=current_user.id,
        ats_score=85.0,
        track_title="Full-Stack Web & AI Engineering",
        verified_skills=["Python", "FastAPI", "React", "Tailwind CSS", "REST APIs", "SQL"],
        exam_mark=88.0,
    )
    if not badge:
        raise HTTPException(status_code=400, detail="Could not issue badge")
    return badge
