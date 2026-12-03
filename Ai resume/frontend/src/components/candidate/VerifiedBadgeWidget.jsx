import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  ShieldCheck,
  CheckCircle2,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Lock,
  RefreshCw,
  TrendingUp,
  FileText,
} from 'lucide-react';
import { badgeService } from '../../services/badgeService';
import { resumeService } from '../../services/resumeService';
import Button from '../ui/Button';

export default function VerifiedBadgeWidget() {
  const [badgeStatus, setBadgeStatus] = useState(null);
  const [candidateResumes, setCandidateResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const [statusData, resumesData] = await Promise.allSettled([
        badgeService.getCandidateBadgeStatus(),
        resumeService.getResumes(),
      ]);

      const status = statusData.status === 'fulfilled' ? statusData.value : null;
      const resumes = resumesData.status === 'fulfilled' && Array.isArray(resumesData.value) ? resumesData.value : [];

      setBadgeStatus(status);
      setCandidateResumes(resumes);
    } catch (err) {
      console.warn('Could not load candidate badge status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleCopy = (badgeId) => {
    const url = `${window.location.origin}/verify/${badgeId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(badgeId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleLinkedInShare = (badge) => {
    const certName = `${badge.track_title || badge.skill_domain || 'Full-Stack Engineering'} - Verified Top Performer`;
    const orgName = 'HireSphere & DIIT';
    const issueDate = new Date(badge.issued_at || Date.now());
    const year = issueDate.getFullYear();
    const month = issueDate.getMonth() + 1;
    const certUrl = `${window.location.origin}/verify/${badge.badge_id}`;

    const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
      certName
    )}&organizationName=${encodeURIComponent(
      orgName
    )}&issueYear=${year}&issueMonth=${month}&certUrl=${encodeURIComponent(
      certUrl
    )}&certId=${encodeURIComponent(badge.badge_id)}`;

    window.open(linkedInUrl, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 text-xs text-slate-400 flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
        Checking candidate Verified Talent status...
      </div>
    );
  }

  const hasUploadedResume = Boolean(
    badgeStatus?.has_uploaded_resume || (candidateResumes && candidateResumes.length > 0)
  );
  const badgeData = badgeStatus?.badge;
  const atsScore = Number(badgeStatus?.current_ats_score || badgeData?.ats_score || 0);
  const isBadgeUnlocked = Boolean(hasUploadedResume && badgeData && badgeStatus?.is_unlocked && atsScore >= 70);

  // =========================================================================
  // STATE 1: UNLOCKED (ATS Score >= 70% and Valid Resume Uploaded)
  // =========================================================================
  if (isBadgeUnlocked && badgeData) {
    const isCopied = copiedId === badgeData.badge_id;
    const issuedFormatted = new Date(badgeData.issued_at || Date.now()).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const compositeScore = Number(badgeData.score_achieved || badgeData.score || atsScore).toFixed(1);
    const examMark = badgeData.exam_mark != null ? Number(badgeData.exam_mark).toFixed(1) : null;
    const percentileText =
      badgeData.percentile ||
      (Number(compositeScore) >= 90 ? 'Top 1%' : Number(compositeScore) >= 80 ? 'Top 5%' : 'Top 10%');
    const trackTitle = badgeData.track_title || badgeData.skill_domain || 'Full-Stack Web & AI Engineering';

    return (
      <div className="relative overflow-hidden p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-indigo-950/40 border-2 border-amber-500/50 shadow-2xl shadow-amber-950/30">
        {/* Ambient atmospheric glows */}
        <div className="absolute -top-20 -right-20 w-56 h-56 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left Column: Golden Ribbon Seal & Details */}
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 via-amber-500 to-indigo-600 p-0.5 shadow-xl shadow-amber-500/30">
                <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-amber-400">
                  <Award className="w-8 h-8" />
                </div>
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-slate-900 flex items-center justify-center text-white">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/40 px-3 py-0.5 rounded-full shadow-sm">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  VERIFIED TALENT BADGE &bull; TOP PERFORMER
                </span>
                <span className="text-[11px] font-mono text-slate-400">{badgeData.badge_id}</span>
              </div>

              <h3 className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                {trackTitle}
              </h3>

              <div className="text-xs text-indigo-200 flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {examMark ? `Composite Score: ${compositeScore}%` : `Score: ${compositeScore}%`}
                </span>
                <span className="text-slate-500">&bull;</span>
                <span className="text-slate-300 font-medium">ATS: {atsScore.toFixed(1)}%</span>
                {examMark && (
                  <>
                    <span className="text-slate-500">&bull;</span>
                    <span className="text-indigo-300 font-medium">Exam Mark: {examMark}%</span>
                  </>
                )}
                <span className="text-slate-500">&bull;</span>
                <span className="text-amber-300 font-bold flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                  Percentile: {percentileText}
                </span>
                <span className="text-slate-500">&bull;</span>
                <span className="text-slate-400">Issued {issuedFormatted}</span>
              </div>

              {/* Skills Pills */}
              {badgeData.verified_skills && badgeData.verified_skills.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {badgeData.verified_skills.slice(0, 6).map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-0.5 text-[10px] font-semibold rounded-lg bg-slate-800/90 text-slate-300 border border-slate-700/80 shadow-sm"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-800">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleCopy(badgeData.badge_id)}
              className="text-xs border-slate-700 hover:bg-slate-800 text-slate-200 flex items-center gap-1.5 font-semibold"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {isCopied ? 'Link Copied!' : 'Copy Verification Link'}
            </Button>

            <Button
              size="sm"
              onClick={() => handleLinkedInShare(badgeData)}
              className="text-xs bg-[#0A66C2] hover:bg-[#084e96] text-white flex items-center gap-1.5 font-semibold shadow-md"
            >
              <Share2 className="w-3.5 h-3.5" />
              Add to LinkedIn
            </Button>

            <Link to={`/verify/${badgeData.badge_id}`} target="_blank" rel="noopener noreferrer">
              <Button
                size="sm"
                className="text-xs bg-amber-500 hover:bg-amber-600 text-slate-950 font-black flex items-center gap-1.5 shadow-lg shadow-amber-500/25"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Public Certificate
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE 2: LOCKED (No CV uploaded OR ATS Score < 70%)
  // =========================================================================
  const progressPercent = Math.min(100, Math.max(0, (atsScore / 70.0) * 100));

  return (
    <div className="relative overflow-hidden p-6 rounded-2xl border border-slate-800 bg-slate-900/60 shadow-lg text-slate-400">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700/80 text-amber-500/80 flex items-center justify-center shrink-0 shadow-inner">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700">
                Badge Locked
              </span>
              <span className="text-xs font-semibold text-amber-400/90">
                Requires 70%+ ATS Score
              </span>
            </div>

            <p className="font-semibold text-slate-200 text-sm">
              {!hasUploadedResume
                ? "Upload your resume and achieve a 70%+ ATS score to unlock your Verified Talent Badge."
                : `Your ATS score is ${atsScore}%. Reach 70% to unlock your badge.`}
            </p>

            <p className="text-xs text-slate-400">
              {!hasUploadedResume
                ? "Upload your resume to calculate ATS score and unlock your Verified Talent Badge."
                : `Current ATS Score: ${atsScore}%. Score at least 70% to unlock your badge.`}
            </p>

            {hasUploadedResume && (
              <div className="pt-2 max-w-sm space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                  <span>ATS Progress to Unlock</span>
                  <span className="text-amber-400 font-mono">{atsScore}% / 70%</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 w-full sm:w-auto">
          <Link to="/resumes">
            <Button
              size="sm"
              className="w-full sm:w-auto text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/30"
            >
              <FileText className="w-3.5 h-3.5" />
              Upload / Optimize Resume
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
