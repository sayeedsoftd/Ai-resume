from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class VerifiedBadgeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    badge_id: str
    candidate_id: int
    user_id: Optional[int] = None
    job_id: Optional[int] = None
    application_id: Optional[int] = None
    submission_id: Optional[int] = None
    skill_domain: str
    track_title: Optional[str] = None
    score_achieved: float
    score: Optional[float] = None
    ats_score: Optional[float] = None
    exam_mark: Optional[float] = None
    percentile_rank: float
    percentile: Optional[str] = None
    verified_skills: List[str]
    verification_token: str
    issued_at: datetime
    is_active: bool
    is_verified: bool = True


class CandidateBadgeStatusResponse(BaseModel):
    has_uploaded_resume: bool = False
    has_unlocked_badge: bool
    is_unlocked: bool
    badge: Optional[VerifiedBadgeResponse] = None
    current_ats_score: float = 0.0
    exam_mark: Optional[float] = None
    threshold: float = 70.0
    progress_percentage: float = 0.0
    status: str  # "UNLOCKED" | "LOCKED"
    message: str


class PublicBadgeVerificationResponse(BaseModel):
    valid: bool = True
    badge_id: str
    status: str = "AUTHENTIC & VERIFIED"
    candidate_id: Optional[int] = None
    candidate_name: str
    candidate_headline: Optional[str] = None
    track_title: str
    assessment_track: Optional[str] = None
    ats_score: float
    exam_mark: Optional[float] = None
    score_achieved: Optional[float] = None
    score: Optional[float] = None
    percentile: str  # e.g., "Top 1%", "Top 5%", or "Top 10%"
    percentile_rank: Optional[float] = None
    verified_skills: List[str]
    issued_at: datetime
    issued_date: str  # e.g., "November 18, 2026"
    verification_authority: str = "HireSphere Autonomous Talent Intelligence & DIIT"
    verification_token: str
    issuer: str = "HireSphere Autonomous Talent Intelligence & DIIT"
    verification_url: str
    qr_data: str

