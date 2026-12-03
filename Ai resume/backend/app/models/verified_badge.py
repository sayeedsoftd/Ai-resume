from datetime import datetime, timezone
from sqlalchemy import Column, Integer, Float, String, Text, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.orm import relationship
from app.database.base import Base


from datetime import datetime, timezone
from sqlalchemy import Column, Integer, Float, String, Text, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.orm import relationship
from app.database.base import Base


class VerifiedBadge(Base):
    __tablename__ = "verified_badges"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    badge_id = Column(String(100), unique=True, index=True, nullable=False)  # e.g., BADGE-2026-X9A2F4B1
    candidate_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True, index=True)
    application_id = Column(Integer, ForeignKey("job_applications.id", ondelete="SET NULL"), nullable=True, index=True)
    submission_id = Column(Integer, ForeignKey("candidate_test_submissions.id", ondelete="SET NULL"), nullable=True, index=True)

    skill_domain = Column(String(255), nullable=False)  # e.g., "Full-Stack Software Development"
    score_achieved = Column(Float, nullable=False)      # e.g., 88.5
    percentile_rank = Column(Float, nullable=False, default=95.0)  # e.g., 95.0 (Top 5%)
    verified_skills = Column(JSON, nullable=False, default=list)  # ["Python", "FastAPI", "React", "PostgreSQL"]
    verification_token = Column(String(500), nullable=False)      # Cryptographic HMAC-SHA256 signature
    
    # 70% ATS Threshold & Public Certificate Attributes
    ats_score = Column(Float, nullable=True)                      # e.g., 92.5
    exam_mark = Column(Float, nullable=True, default=None)        # e.g., 85.0
    track_title = Column(String(255), nullable=True)              # e.g., "Full-Stack Web & AI Engineering"
    percentile = Column(String(50), nullable=True)                # e.g., "Top 1%", "Top 5%", or "Top 10%"
    is_verified = Column(Boolean, default=True, nullable=False)   # True if >= 70%

    issued_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    @property
    def score(self) -> float:
        return self.score_achieved

    @score.setter
    def score(self, val: float):
        self.score_achieved = val

    @property
    def user_id(self) -> int:
        return self.candidate_id

    @user_id.setter
    def user_id(self, val: int):
        self.candidate_id = val

    # Relationships
    candidate = relationship("User", backref="verified_badges")
    job = relationship("Job")
    application = relationship("JobApplication")
    submission = relationship("CandidateTestSubmission")

    def __repr__(self) -> str:
        return f"<VerifiedBadge badge_id={self.badge_id} candidate_id={self.candidate_id} ats_score={self.ats_score or self.score_achieved}>"


# Canonical alias for VerifiedBadge
VerifiedTalentBadge = VerifiedBadge
