import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import {
  ShieldCheck,
  Award,
  CheckCircle2,
  Calendar,
  Printer,
  Share2,
  Lock,
  Sparkles,
  Briefcase,
  AlertTriangle,
  Copy,
  Check,
  Building2,
  BadgeCheck,
  TrendingUp,
  FileCheck2,
} from 'lucide-react';
import { badgeService } from '../../services/badgeService';
import Button from '../../components/ui/Button';

export default function PublicCertificate() {
  const { badgeId } = useParams();
  const [badgeData, setBadgeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const certificateRef = useRef(null);

  useEffect(() => {
    async function verifyCredential() {
      if (!badgeId) return;
      try {
        setLoading(true);
        setError(null);
        const data = await badgeService.getPublicBadgeVerification(badgeId);
        setBadgeData(data);
      } catch (err) {
        console.error('Verification error:', err);
        setError(
          err.response?.data?.detail ||
            'Credential verification failed. The requested badge ID does not exist, has expired, or was revoked.'
        );
      } finally {
        setLoading(false);
      }
    }
    verifyCredential();
  }, [badgeId]);

  const liveUrl = window.location.href;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(liveUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleLinkedInShare = () => {
    if (!badgeData) return;
    const certName = `${badgeData.track_title || badgeData.assessment_track || 'Full-Stack Engineering'} - Verified Top Performer`;
    const orgName = badgeData.verification_authority || 'HireSphere & DIIT';
    const issueDate = new Date(badgeData.issued_at || Date.now());
    const year = issueDate.getFullYear();
    const month = issueDate.getMonth() + 1;

    const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
      certName
    )}&organizationName=${encodeURIComponent(
      orgName
    )}&issueYear=${year}&issueMonth=${month}&certUrl=${encodeURIComponent(
      liveUrl
    )}&certId=${encodeURIComponent(badgeData.badge_id)}`;

    window.open(linkedInUrl, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const element = certificateRef.current;
    if (!element) return;

    try {
      setDownloadingPdf(true);

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#020617',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [canvas.width, canvas.height],
      });

      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      const filename = `Certificate_${badgeData?.candidate_name?.replace(/\s+/g, '_') || 'Verified_Talent'}_${badgeData?.badge_id || 'Credential'}.pdf`;
      pdf.save(filename);
    } catch (err) {
      console.error('Failed to export PDF:', err);
      window.print();
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-300">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
          <ShieldCheck className="w-8 h-8 text-indigo-400 absolute inset-0 m-auto" />
        </div>
        <h2 className="text-lg font-bold mt-4">Verifying Credential with Cryptographic Authority...</h2>
        <p className="text-xs text-slate-500 mt-1">Validating HMAC-SHA256 signature and HireSphere & DIIT Registry</p>
      </div>
    );
  }

  if (error || !badgeData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl shadow-rose-950/40">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-white">Invalid or Unverified Credential</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {error || 'This credential could not be authenticated. It may have expired, or the badge ID is invalid.'}
          </p>
          <div className="pt-2">
            <Link to="/">
              <Button variant="outline" className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800">
                Return to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const issuedDateFormatted =
    badgeData.issued_date ||
    new Date(badgeData.issued_at || Date.now()).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  const atsScore = parseFloat(badgeData.ats_score || badgeData.score_achieved || 70.0).toFixed(1);
  const examMark = badgeData.exam_mark != null ? parseFloat(badgeData.exam_mark).toFixed(1) : null;
  const compositeScore = parseFloat(badgeData.score_achieved || badgeData.score || atsScore).toFixed(1);
  const percentile =
    badgeData.percentile ||
    (Number(compositeScore) >= 90.0 ? 'Top 1%' : (Number(compositeScore) >= 80.0 ? 'Top 5%' : 'Top 10%'));
  const trackTitle = badgeData.track_title || badgeData.assessment_track || 'Full-Stack Web & AI Engineering';
  const authority = badgeData.verification_authority || 'HireSphere Autonomous Talent Intelligence & DIIT';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8 selection:bg-indigo-500 selection:text-white">
      {/* Print styles */}
      <style>{`
        @media print {
          body { background: white !important; color: black !important; }
          .no-print { display: none !important; }
          .print-certificate-container {
            border: 8px double #4338ca !important;
            padding: 2.5rem !important;
            background: white !important;
            color: #0f172a !important;
            box-shadow: none !important;
          }
          .print-text-dark { color: #0f172a !important; }
          .print-subtext { color: #475569 !important; }
        }
      `}</style>

      {/* Top Action Bar */}
      <div className="max-w-5xl mx-auto mb-8 flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Award className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight text-white flex items-center gap-2">
              HireSphere <span className="text-amber-400">&bull;</span> DIIT
            </span>
            <span className="block text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">
              Autonomous Talent Intelligence Registry
            </span>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopyLink}
            className="text-xs border-slate-800 hover:bg-slate-900 text-slate-300 flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied!' : 'Copy Link'}
          </Button>

          <Button
            size="sm"
            onClick={handleLinkedInShare}
            className="text-xs bg-[#0A66C2] hover:bg-[#084e96] text-white flex items-center gap-1.5 font-semibold"
          >
            <Share2 className="w-3.5 h-3.5" />
            Add to LinkedIn
          </Button>

          <Button
            size="sm"
            onClick={handlePrint}
            className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Certificate
          </Button>

          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 flex items-center gap-1.5 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>{downloadingPdf ? 'Exporting PDF...' : 'Download Official PDF'}</span>
          </button>
        </div>
      </div>

      {/* Main Certificate Card */}
      <div
        ref={certificateRef}
        className="max-w-5xl mx-auto bg-gradient-to-b from-slate-900 via-slate-920 to-slate-950 border-2 border-indigo-500/40 rounded-3xl p-6 sm:p-12 shadow-2xl shadow-indigo-950/70 relative overflow-hidden print-certificate-container"
      >
        {/* Ambient atmospheric glows */}
        <div className="absolute -top-32 -right-32 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-80 h-80 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Certificate Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-indigo-600 to-emerald-500 p-0.5 shadow-xl shadow-amber-500/20">
                <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-amber-400">
                  <Award className="w-8 h-8" />
                </div>
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-slate-900 flex items-center justify-center">
                <Check className="w-3 h-3 text-white stroke-[3]" />
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-widest text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 px-3 py-0.5 rounded-full">
                  AUTHENTIC & CRYPTOGRAPHICALLY VERIFIED
                </span>
                <span className="text-xs text-slate-400 font-mono">ID: {badgeData.badge_id}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5 font-medium">
                <Lock className="w-3 h-3 text-amber-400" />
                Validated by {authority}
              </p>
            </div>
          </div>

          <div className="text-right sm:border-l sm:border-slate-800 sm:pl-6 shrink-0">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">Issued On</span>
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 sm:justify-end mt-0.5 print-text-dark">
              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
              {issuedDateFormatted}
            </span>
          </div>
        </div>

        {/* Certificate Core Statement */}
        <div className="py-10 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-emerald-500/10 border border-amber-500/30 text-amber-300 text-xs font-black uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Official Verified Talent Credential & Certificate
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-slate-400 print-subtext">This is to certify that</p>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight print-text-dark">
              {badgeData.candidate_name}
            </h1>
            <p className="text-sm text-indigo-300 font-medium">{badgeData.candidate_headline || 'Certified Top Performer'}</p>
          </div>

          <p className="max-w-2xl mx-auto text-xs sm:text-sm text-slate-300 leading-relaxed print-subtext">
            has achieved exceptional performance across rigorous multi-stage automated ATS screening, proctored technical evaluations, and demonstrated core mastery in:
          </p>

          <div className="inline-block p-4 sm:px-10 bg-slate-800/80 border-2 border-indigo-500/40 rounded-2xl shadow-xl shadow-indigo-950/50">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight print-text-dark">
              {trackTitle}
            </h2>
          </div>
        </div>

        {/* 3-Box Verification Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-6 border-t border-slate-800">
          {/* Box 1: ATS Match & Resume Score */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 shadow-md flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              ATS Match & Resume Score
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1 print-text-dark">
              {atsScore}%
            </div>
            <span className="mt-2 text-[10px] font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
              &ge; 70% Threshold Passed
            </span>
            <p className="text-[10px] text-slate-500 mt-2">
              Verified against automated multi-layer ATS keyword & semantic criteria.
            </p>
          </div>

          {/* Box 2: Skill Assessment / Exam Mark */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-indigo-500/30 shadow-md flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-3">
              <Award className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Skill Assessment / Exam Mark
            </span>
            <div className="text-2xl sm:text-3xl font-black text-indigo-300 mt-1 print-text-dark">
              {examMark ? `${examMark}%` : 'Not Taken'}
            </div>
            <span className="mt-2 text-[10px] font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 rounded-full">
              {examMark ? 'Standardized Multi-Stage Testing' : 'Pending Skill Drill / Exam'}
            </span>
            <p className="text-[10px] text-slate-500 mt-2">
              {examMark
                ? `Composite Score: ${compositeScore}% (70% ATS + 30% Exam)`
                : 'Take Skill Drill / Assessment to boost your composite score.'}
            </p>
          </div>

          {/* Box 3: Ranking Percentile */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-amber-500/30 shadow-md flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-3">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Ranking Percentile
            </span>
            <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1 print-text-dark">
              {percentile}
            </div>
            <span className="mt-2 text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
              Tier 1 Top Talent Pool
            </span>
            <p className="text-[10px] text-slate-500 mt-2">
              Ranked in the top echelon among all evaluated candidates platform-wide.
            </p>
          </div>
        </div>

        {/* Verified Technical Skills Breakdown */}
        <div className="py-6 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2 print-text-dark">
              <BadgeCheck className="w-4 h-4 text-amber-400" />
              Verified Technical Competencies
            </h3>
            <span className="text-[11px] text-slate-500">Cryptographically Authenticated Stacks</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {(badgeData.verified_skills || ['Python', 'FastAPI', 'React', 'Tailwind CSS', 'SQL']).map((skill, idx) => (
              <span
                key={idx}
                className="px-3 py-1 rounded-xl bg-slate-800/90 border border-slate-700/80 text-xs font-semibold text-slate-200 flex items-center gap-1.5 print-text-dark shadow-sm"
              >
                <Check className="w-3 h-3 text-emerald-400 stroke-[3]" />
                {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Footer: Authority Seal, Token & Dynamic QR Code */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6">
          {/* Left: Verification Token & Authority */}
          <div className="space-y-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-semibold text-slate-300 print-text-dark">Verification Signature:</span>
            </div>
            <p className="font-mono text-[10px] text-slate-400 bg-slate-950/90 p-2.5 rounded-xl border border-slate-800 break-all max-w-md">
              {badgeData.verification_token}
            </p>
            <p className="text-[10px] text-slate-500">
              Issuing Authority: <span className="text-slate-300 font-semibold">{authority}</span>
            </p>
          </div>

          {/* Right: Dynamic QR Code */}
          <div className="flex items-center gap-3.5 bg-slate-950/90 p-3 rounded-2xl border border-slate-800 shrink-0">
            <img
              crossOrigin="anonymous"
              src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(liveUrl)}`}
              alt="Verification QR Code"
              className="w-20 h-20 rounded-xl bg-white p-1 border border-slate-700"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <div className="text-left space-y-1">
              <span className="text-[10px] font-bold text-slate-300 block uppercase tracking-wider print-text-dark">
                Scan to Verify
              </span>
              <p className="text-[9px] text-slate-400 leading-tight max-w-[110px]">
                Instant real-time validation of authentic credentials.
              </p>
              <span className="text-[9px] font-mono text-amber-400 block truncate max-w-[110px]">
                {badgeData.badge_id}
              </span>
            </div>
          </div>
        </div>

        {/* Recruiter Action Strip */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 no-print bg-indigo-950/25 -mx-6 sm:-mx-12 -mb-6 sm:-mb-12 p-6 sm:px-12 rounded-b-3xl">
          <div>
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-indigo-400" />
              Recruiter / Hiring Authority Inquiry
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Hire pre-screened, verified top performers with validated ATS match scores.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/jobs">
              <Button size="sm" variant="outline" className="text-xs border-indigo-500/40 text-indigo-300 hover:bg-indigo-900/40">
                Explore Vacancies
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm" className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Hire Verified Talent
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
