import React, { useState, useEffect } from "react";
import { 
  ArrowLeft, 
  MapPin, 
  Clock, 
  Sparkles, 
  ThumbsUp, 
  ShieldCheck, 
  MessageSquare, 
  Send, 
  Share2, 
  Info, 
  ShieldAlert, 
  Wrench,
  CheckCircle2,
  MoreVertical,
  Trash2
} from "lucide-react";
import { IssueReport } from "../types";

interface IssueDetailsProps {
  report: IssueReport;
  currentUserId: string;
  isCoordinator: boolean;
  selectedCommunity: string;
  onBack: () => void;
  onVerify: (reportId: string, type: 'confirm' | 'resolve') => void;
  onComment: (reportId: string, text: string) => void;
  onAddUpdate: (reportId: string, status: string, message: string) => void;
  onDelete?: (reportId: string) => Promise<boolean>;
}

export default function IssueDetails({
  report,
  currentUserId,
  isCoordinator,
  selectedCommunity,
  onBack,
  onVerify,
  onComment,
  onAddUpdate,
  onDelete
}: IssueDetailsProps) {
  const [commentText, setCommentText] = useState("");
  const [copied, setCopied] = useState(false);
  const [showCoordForm, setShowCoordForm] = useState(false);
  const [coordStatus, setCoordStatus] = useState("In Progress");
  const [coordMessage, setCoordMessage] = useState("");
  const [showMenu, setShowMenu] = useState(false);

  const isOwner = report.reporterId === currentUserId;

  const handleDelete = async () => {
    const confirmed = window.confirm("Are you sure you want to delete this issue? This action cannot be undone.");
    if (confirmed && onDelete) {
      const success = await onDelete(report.id);
      if (success) {
        onBack();
      }
    }
  };
  
  // AI Discussion Summarizer State
  const [aiSummary, setAiSummary] = useState<any>(null);
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);

  // Local like state saved in localStorage for immediate visual reactivity
  const [isLiked, setIsLiked] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("jansetu_user_likes");
      if (!saved) return false;
      const parsed = JSON.parse(saved);
      return !!parsed[report.id];
    } catch {
      return false;
    }
  });

  // Fetch existing discussion summary if available
  useEffect(() => {
    const fetchExistingSummary = async () => {
      try {
        const res = await fetch(`/api/reports/${report.id}/discussion-summary`);
        if (res.ok) {
          const data = await res.json();
          setAiSummary(data);
        }
      } catch (e) {
        console.error("Failed to fetch existing discussion summary:", e);
      }
    };
    fetchExistingSummary();
  }, [report.id]);

  const baseLikes = (report.confirmedBy.length * 2) + (report.title.length % 5) + 3;
  const likesCount = baseLikes + (isLiked ? 1 : 0);
  const isConfirmedByUser = report.confirmedBy.includes(currentUserId);

  const handleToggleLike = () => {
    const nextState = !isLiked;
    setIsLiked(nextState);
    try {
      const saved = localStorage.getItem("jansetu_user_likes");
      const parsed = saved ? JSON.parse(saved) : {};
      parsed[report.id] = nextState;
      localStorage.setItem("jansetu_user_likes", JSON.stringify(parsed));
    } catch (e) {
      console.error("Failed to update likes state:", e);
    }
  };

  const handleSendComment = () => {
    if (!commentText.trim()) return;
    onComment(report.id, commentText.trim());
    setCommentText("");
    
    // Auto-update summary after comment submission
    setTimeout(() => {
      handleSummarizeDiscussion();
    }, 2000);
  };

  const handleSummarizeDiscussion = async () => {
    setLoadingAiSummary(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/summarize-discussion`, {
        method: "POST"
      });
      if (res.ok) {
        const data = await res.json();
        setAiSummary(data);
      }
    } catch (e) {
      console.error("Failed to generate AI discussion summary", e);
    } finally {
      setLoadingAiSummary(false);
    }
  };

  const handleCoordinatorSubmit = () => {
    if (!coordMessage.trim()) return;
    onAddUpdate(report.id, coordStatus, coordMessage.trim());
    setCoordMessage("");
    setShowCoordForm(false);
  };

  const handleShare = () => {
    const shareText = `[JanSetu Issue Report] ${report.title} (${report.category}) in ${report.community}. Current Status: ${report.status}.`;
    navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const getSeverityStyle = (severity: string) => {
    switch (severity) {
      case "Critical": return "bg-rose-50 text-rose-700 border-rose-100";
      case "High": return "bg-amber-50 text-amber-700 border-amber-100";
      case "Medium": return "bg-blue-50 text-blue-700 border-blue-100";
      default: return "bg-slate-50 text-slate-600 border-slate-100";
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Resolved": return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "In Progress": return "bg-amber-50 text-amber-700 border-amber-200";
      case "Verified": return "bg-sky-50 text-sky-700 border-sky-200";
      default: return "bg-slate-100 text-slate-600 border-slate-200";
    }
  };

  const reportImage = report.image || report.imageUrl || report.media;
  const isVideo = reportImage && (reportImage.startsWith("data:video/") || reportImage.includes(".mp4") || reportImage.includes("video/upload"));

  return (
    <div id="issue-details-screen" className="flex flex-col flex-1 h-full bg-slate-50 overflow-y-auto pb-24">
      {/* Sticky Header with Back Button */}
      <div className="bg-white px-4 py-3 border-b border-slate-100 shadow-xs sticky top-0 z-30 flex items-center justify-between">
        <button
          id="back-to-feed-btn"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-primary transition-colors cursor-pointer bg-slate-100 hover:bg-slate-200/60 px-3 py-1.5 rounded-xl border border-slate-200/50"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="text-xs font-black uppercase text-slate-400 tracking-wider font-mono">
          Issue #{report.id.slice(-6)}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={handleShare}
            className="p-2 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Share Issue"
          >
            <Share2 className="w-4 h-4" />
          </button>
          {isOwner && (
            <div className="relative">
              <button
                id="issue-details-more-btn"
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                title="More options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-10 w-36 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1 font-sans">
                  <button
                    id="delete-issue-btn"
                    onClick={() => {
                      setShowMenu(false);
                      handleDelete();
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Delete Issue</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="px-3 py-4 md:px-6 md:py-6 flex flex-col gap-5 max-w-3xl mx-auto w-full">
        {/* Main Card */}
        <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-100 overflow-hidden shadow-xs flex flex-col">
          {/* Reporter Header */}
          <div className="p-4 pb-3 flex items-center justify-between border-b border-slate-50">
            <div className="flex items-center gap-3">
              <img 
                src={report.reporterAvatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${report.reporterName}`} 
                alt={report.reporterName} 
                className="w-10 h-10 rounded-full object-cover border border-slate-100 shadow-3xs"
                referrerPolicy="no-referrer"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 leading-tight">{report.reporterName}</span>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide border ${
                    report.reporterId === "user_coord" 
                      ? "bg-blue-50/50 text-blue-600 border-blue-100" 
                      : "bg-slate-100 text-slate-500 border-slate-200/50"
                  }`}>
                    {report.reporterId === "user_coord" ? "Campus Admin" : "Member"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-1">
                  <span className="flex items-center gap-0.5 font-semibold text-emerald-600">
                    <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    {report.locationName || selectedCommunity}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="flex items-center gap-0.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    {formatDate(report.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            <span className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${getStatusStyle(report.status)}`}>
              {report.status}
            </span>
          </div>

          {/* Title & Full Description */}
          <div className="p-4 flex flex-col gap-2">
            <h1 className="text-lg md:text-xl font-extrabold text-slate-900 leading-snug tracking-tight font-display">
              {report.title}
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed font-normal whitespace-pre-wrap">
              {report.description}
            </p>
          </div>

          {/* Issue Media */}
          {reportImage && (
            <div className="px-4 pb-4">
              <div className="relative aspect-[16/9] bg-slate-100 rounded-2xl overflow-hidden border border-slate-100">
                {isVideo ? (
                  <video 
                    src={reportImage} 
                    controls 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <img 
                    src={reportImage} 
                    alt="Issue visual" 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const fallbackMap: Record<string, string> = {
                        "Road Damage": "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=600",
                        "Water Leakage": "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?auto=format&fit=crop&q=80&w=600",
                        "Waste Management": "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=600",
                        "Streetlight Failure": "https://images.unsplash.com/photo-1542840843-3349799cdb6e?auto=format&fit=crop&q=80&w=600",
                        "Drainage Issue": "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&q=80&w=600",
                        "Public Safety Concern": "https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&q=80&w=600",
                      };
                      const cat = report.category || "Road Damage";
                      const fallbackUrl = fallbackMap[cat] || fallbackMap["Road Damage"];
                      if (e.currentTarget.src !== fallbackUrl) {
                        e.currentTarget.src = fallbackUrl;
                      }
                    }}
                  />
                )}
              </div>
            </div>
          )}

          {/* Badges / Priority */}
          <div className="px-4 pb-4 flex flex-wrap items-center gap-1.5 text-xs">
            {report.confidence && (
              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200/50 px-2.5 py-1 rounded-full font-bold text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                AI Verified {report.confidence}%
              </span>
            )}
            <span className="bg-slate-50 border border-slate-200/60 text-slate-700 px-2.5 py-1 rounded-full font-bold text-[11px]">
              {report.category}
            </span>
            <span className={`text-[11px] font-bold border px-2.5 py-1 rounded-full ${getSeverityStyle(report.severity)}`}>
              {report.severity} Priority
            </span>
          </div>

          {/* Action Toolbar (Like, Verify, Share) */}
          <div className="px-4 py-3 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleLike}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
                  isLiked 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700" 
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <ThumbsUp className={`w-4 h-4 ${isLiked ? "fill-emerald-600 text-emerald-600" : ""}`} />
                <span>{likesCount} Likes</span>
              </button>

              <button
                onClick={() => onVerify(report.id, 'confirm')}
                disabled={isConfirmedByUser}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
                  isConfirmedByUser 
                    ? "bg-sky-50 border-sky-200 text-sky-700 opacity-80" 
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>{report.confirmedBy.length} Verifications</span>
              </button>
            </div>

            {copied && (
              <span className="text-[11px] text-emerald-600 font-bold font-mono">Link Copied!</span>
            )}
          </div>
        </div>

        {/* AI Resolution Blueprint & Verification Card (Mirrors View Details) */}
        <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-3">
          <div className="flex justify-between items-center">
            <div className="text-xs font-black text-slate-800 flex items-center gap-1.5 uppercase tracking-wider font-display">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <span>AI Resolution Blueprint</span>
            </div>
            <span className="text-[8px] bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded-md uppercase tracking-wider font-mono">
              Active Agent Layer
            </span>
          </div>

          {/* AI Verification Badges */}
          <div className="grid grid-cols-3 gap-2 text-[9px] mb-1">
            <div className="bg-emerald-50/50 text-emerald-800 border border-emerald-100/30 rounded-xl p-2.5 flex flex-col gap-0.5">
              <span className="text-slate-400 font-black block uppercase text-[7px] tracking-wider">AI Confidence</span>
              <span className="font-extrabold flex items-center gap-0.5 text-emerald-700 font-mono text-[10px]">
                <Sparkles className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                {report.verificationConfidence || report.confidence || 85}%
              </span>
            </div>
            <div className="bg-blue-50/50 text-blue-800 border border-blue-100/30 rounded-xl p-2.5 flex flex-col gap-0.5">
              <span className="text-slate-400 font-black block uppercase text-[7px] tracking-wider">Evidence Strength</span>
              <span className="font-extrabold flex items-center gap-0.5 text-blue-700 font-mono text-[10px]">
                <ShieldCheck className="w-2.5 h-2.5 text-blue-500 shrink-0" />
                {report.evidenceStrength || "Strong"}
              </span>
            </div>
            <div className="bg-indigo-50/50 text-indigo-800 border border-indigo-100/30 rounded-xl p-2.5 flex flex-col gap-0.5">
              <span className="text-slate-400 font-black block uppercase text-[7px] tracking-wider">Reliability Index</span>
              <span className="font-extrabold flex items-center gap-0.5 text-indigo-700 font-mono text-[10px]">
                <ThumbsUp className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                {report.verificationReliability || "High"}
              </span>
            </div>
          </div>

          {/* Core Fields Grid */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block font-bold text-[8px] tracking-wider uppercase">
                {selectedCommunity === "MRECW" ? "Recommended Department" : "Recommended Authority"}
              </span>
              <span className="text-slate-700 font-extrabold block mt-0.5 truncate">{report.responsibleAuthority || "College Administration"}</span>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block font-bold text-[8px] tracking-wider uppercase">Estimated Timeline</span>
              <span className="text-emerald-700 font-extrabold block mt-0.5 flex items-center gap-1 font-mono">
                <Clock className="w-3.5 h-3.5 text-emerald-500" /> {report.estimatedTimeline || "3-5 Days"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block font-bold text-[8px] tracking-wider uppercase">AI Risk Assessment</span>
              <span className={`font-extrabold block mt-0.5 uppercase ${
                report.riskLevel === "Critical" || report.riskLevel === "High" ? "text-rose-600" : "text-amber-600"
              }`}>{report.riskLevel || report.priority || "High"}</span>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block font-bold text-[8px] tracking-wider uppercase">If Left Unattended</span>
              <span className="text-slate-600 font-semibold block mt-0.5 truncate" title={report.consequencesIfIgnored}>
                {report.consequencesIfIgnored || "Progressive campus infrastructure deterioration."}
              </span>
            </div>
          </div>

          {report.summary && (
            <div className="bg-emerald-50/50 border border-emerald-100/50 rounded-xl p-3 text-xs text-slate-700">
              <span className="font-bold text-emerald-800 uppercase tracking-wider text-[9px] block mb-1">AI Diagnostic Summary</span>
              <p className="leading-relaxed font-medium">{report.summary}</p>
            </div>
          )}

          {report.justification && (
            <div className="text-xs bg-slate-100/50 border border-slate-200/35 rounded-xl p-3 flex gap-2">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-600 font-extrabold uppercase block text-[8px] tracking-wider">AI Justification:</span>
                <span className="text-slate-600 mt-0.5 block leading-relaxed font-semibold">{report.justification}</span>
              </div>
            </div>
          )}

          {report.safetyRisks && (
            <div className="text-xs bg-rose-50/50 border border-rose-100/35 rounded-xl p-3 flex gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-rose-800 font-extrabold uppercase block text-[8px] tracking-wider">
                  {selectedCommunity === "MRECW" ? "Campus Safety Risks:" : "Public Safety Risks:"}
                </span>
                <span className="text-rose-600 mt-0.5 block leading-relaxed font-semibold">{report.safetyRisks}</span>
              </div>
            </div>
          )}
        </div>

        {/* Transparency Update Log / Timeline Updates */}
        <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-3">
          <div className="font-extrabold text-slate-700 flex items-center gap-1.5 uppercase text-xs tracking-wider font-display">
            <Clock className="w-4 h-4 text-emerald-600" /> Transparency Update Log ({report.updates?.length || 0})
          </div>
          
          {(!report.updates || report.updates.length === 0) ? (
            <p className="text-slate-400 text-center italic py-2 text-xs">No transparency updates recorded yet.</p>
          ) : (
            <div className="relative border-l-2 border-emerald-100 pl-4 ml-1.5 py-1 flex flex-col gap-4">
              {report.updates.map((upd, idx) => (
                <div key={idx} className="relative">
                  <span className={`absolute -left-[22px] top-0.5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs flex items-center justify-center ${
                    upd.status === "Resolved" ? "bg-emerald-500" :
                    upd.status === "In Progress" ? "bg-amber-500" : "bg-sky-500"
                  }`} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-700 bg-slate-50 border border-slate-150 px-2 py-0.5 rounded-md text-[9px]">
                      {upd.status}
                    </span>
                    <span className="text-[9px] text-slate-400 font-mono">{formatDate(upd.timestamp)}</span>
                  </div>
                  <p className="text-slate-600 mt-1 font-semibold leading-relaxed text-xs">{upd.message}</p>
                  <span className="text-[9px] text-slate-400 mt-0.5 block italic font-bold">
                    Logged by: {upd.actorName} ({upd.actorRole})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coordinator Admin Portal Form */}
        {isCoordinator && (
          <div className="bg-slate-800 text-white rounded-2xl md:rounded-3xl p-5 shadow-xs flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400 font-display flex items-center gap-1.5">
                <Wrench className="w-4 h-4" />
                Coordinator Admin Portal
              </h3>
              <button
                onClick={() => setShowCoordForm(!showCoordForm)}
                className="text-[10px] bg-slate-700 hover:bg-slate-600 text-white font-bold px-3 py-1 rounded-lg transition-colors cursor-pointer"
              >
                {showCoordForm ? "Hide Form" : "Open Status Form"}
              </button>
            </div>

            {showCoordForm && (
              <div className="flex flex-col gap-3 mt-2 pt-3 border-t border-slate-700">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setCoordStatus("In Progress")}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      coordStatus === "In Progress"
                        ? "bg-amber-500 border-amber-500 text-white shadow-xs"
                        : "bg-slate-700 border-slate-600 text-slate-200 hover:bg-slate-650"
                    }`}
                  >
                    In Progress
                  </button>
                  <button 
                    onClick={() => setCoordStatus("Resolved")}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      coordStatus === "Resolved"
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                        : "bg-slate-700 border-slate-600 text-slate-200 hover:bg-slate-650"
                    }`}
                  >
                    Mark Resolved
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Official Log Update Message:</label>
                  <textarea
                    placeholder="Provide action steps taken, escalations, or logistics details..."
                    rows={2}
                    value={coordMessage}
                    onChange={(e) => setCoordMessage(e.target.value)}
                    className="w-full bg-slate-700 text-white text-xs border border-slate-600 rounded-xl p-3 focus:outline-none focus:border-emerald-500 resize-none font-semibold"
                  />
                </div>

                <button
                  onClick={handleCoordinatorSubmit}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Submit Official Status Update
                </button>
              </div>
            )}
          </div>
        )}

        {/* AI Discussion Summarizer */}
        <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-3">
          <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
              <div className="text-[11px]">
                <span className="font-extrabold text-slate-700 block leading-tight">AI Discussion Summarizer</span>
                <span className="text-[9px] text-slate-400">Condense local feedback instantly</span>
              </div>
            </div>
            <button
              onClick={handleSummarizeDiscussion}
              disabled={loadingAiSummary || !report.comments || report.comments.length === 0}
              className="bg-slate-950 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-slate-800 disabled:opacity-50 active:scale-95 transition-all cursor-pointer"
            >
              {loadingAiSummary ? "Thinking..." : "Summarize"}
            </button>
          </div>

          {aiSummary && (
            <div className="bg-emerald-50/40 border border-emerald-100/50 rounded-2xl p-4 flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between border-b border-emerald-100/30 pb-2">
                <div className="flex items-center gap-1.5 text-emerald-800 font-black uppercase text-[9px] tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>AI Discussion Summary</span>
                </div>
                {aiSummary.confidenceScore && (
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 font-mono">
                    Confidence: {aiSummary.confidenceScore}%
                  </span>
                )}
              </div>

              <div className="text-slate-700 leading-relaxed font-semibold text-[11px] bg-white p-3 rounded-xl border border-emerald-50/60">
                {aiSummary.summary}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1 text-[11px]">
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Sentiment</span>
                    <span className={`inline-flex items-center font-bold text-xs ${
                      aiSummary.sentiment?.toLowerCase().includes("urgent") ? "text-amber-700" :
                      aiSummary.sentiment?.toLowerCase().includes("negative") ? "text-rose-700" :
                      "text-emerald-700"
                    }`}>
                      {aiSummary.sentiment || "Neutral"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Most Requested Action</span>
                    <span className="text-slate-800 font-bold">{aiSummary.mostRequestedAction || "None specified"}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Top Concerns</span>
                  <ul className="list-disc pl-3 text-slate-600 flex flex-col gap-1 font-semibold text-[10px]">
                    {Array.isArray(aiSummary.concerns) ? (
                      aiSummary.concerns.map((concern: string, idx: number) => (
                        <li key={idx} className="leading-tight">{concern}</li>
                      ))
                    ) : (
                      <li className="leading-tight">{aiSummary.concerns || "No specific concerns listed"}</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Community Discussion / Comments Section */}
        <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-4">
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5 font-display">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            Member Discussion ({report.comments?.length || 0})
          </h3>

          {/* Comment List */}
          <div className="space-y-3">
            {(!report.comments || report.comments.length === 0) ? (
              <p className="text-xs text-slate-400 italic text-center py-4">No comments posted yet. Start the coordination!</p>
            ) : (
              report.comments.map((c) => (
                <div key={c.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-100/80 flex items-start gap-3">
                  <img 
                    src={c.userAvatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${c.userName}`}
                    alt={c.userName}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{c.userName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{formatDate(c.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{c.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add Comment Input */}
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendComment();
              }}
              placeholder="Add to campus discussion..."
              className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-primary font-medium"
            />
            <button
              onClick={handleSendComment}
              disabled={!commentText.trim()}
              className="p-2.5 bg-primary text-white rounded-xl hover:bg-primary-dark disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
