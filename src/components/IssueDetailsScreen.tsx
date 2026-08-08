import React, { useState, useEffect } from "react";
import { 
  ArrowLeft,
  CheckCircle2, 
  MessageSquare, 
  ThumbsUp, 
  Sparkles, 
  Clock, 
  Send, 
  ShieldAlert, 
  Wrench,
  ShieldCheck,
  Info,
  Share2,
  MapPin,
  Trash2
} from "lucide-react";
import { IssueReport, UserProfile } from "../types";

interface IssueDetailsScreenProps {
  issueId: string;
  reports: IssueReport[];
  currentUser: UserProfile | null;
  onBack: () => void;
  onVerify: (reportId: string, type: 'confirm' | 'resolve') => void;
  onComment: (reportId: string, text: string) => void;
  onAddUpdate: (reportId: string, status: string, message: string) => void;
  onToggleLike: (reportId: string) => void;
  onDeleteReport: (reportId: string) => void;
}

export default function IssueDetailsScreen({
  issueId,
  reports,
  currentUser,
  onBack,
  onVerify,
  onComment,
  onAddUpdate,
  onToggleLike,
  onDeleteReport
}: IssueDetailsScreenProps) {
  const currentUserId = currentUser?.id || "user_citizen_1";
  const isCoordinator = !!currentUser?.isCoordinator;

  const report = reports.find((r) => r.id === issueId);

  const [commentInput, setCommentInput] = useState("");
  const [aiSummary, setAiSummary] = useState<any>(null);
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);
  const [copied, setCopied] = useState(false);

  // Coordinator form states
  const [showCoordinatorForm, setShowCoordinatorForm] = useState(false);
  const [coordStatus, setCoordStatus] = useState("In Progress");
  const [coordMessage, setCoordMessage] = useState("");

  // Sync coordinator form values if report status updates
  useEffect(() => {
    if (report) {
      setCoordStatus(report.status === "Resolved" ? "Resolved" : "In Progress");
    }
  }, [report]);

  // Load existing summary if available in local storage / api
  useEffect(() => {
    if (!issueId) return;
    const fetchExistingSummary = async () => {
      try {
        const res = await fetch(`/api/reports/${issueId}/discussion-summary`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.summary) {
            setAiSummary(data);
          }
        }
      } catch (e) {
        console.error("Failed to load existing summary:", e);
      }
    };
    fetchExistingSummary();
  }, [issueId]);

  if (!report) {
    return (
      <div className="flex-1 bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3 font-semibold text-lg">⚠️</div>
        <p className="text-slate-500 font-bold text-sm">Issue not found or has been deleted.</p>
        <button 
          onClick={onBack}
          className="mt-4 bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer hover:bg-emerald-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Go Back to Feed
        </button>
      </div>
    );
  }

  const isLiked = report.likedBy?.includes(currentUserId) || false;
  const isVerified = report.confirmedBy?.includes(currentUserId) || false;

  const handleSummarizeDiscussion = async () => {
    setLoadingAiSummary(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/summarize-discussion`, {
        method: "POST"
      });
      if (res.ok) {
        const summaryObj = await res.json();
        setAiSummary(summaryObj);
      }
    } catch (e) {
      console.error("Failed to fetch discussion summary:", e);
    } finally {
      setLoadingAiSummary(false);
    }
  };

  const handleShare = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#/issue/${report.id}`;
    navigator.clipboard.writeText(shareUrl)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => console.error("Clipboard copy failed:", err));
  };

  const handleSendComment = () => {
    const text = commentInput.trim();
    if (!text) return;
    onComment(report.id, text);
    setCommentInput("");
  };

  const handleCoordinatorSubmit = () => {
    const msg = coordMessage.trim();
    if (!msg) return;
    onAddUpdate(report.id, coordStatus, msg);
    setCoordMessage("");
    setShowCoordinatorForm(false);
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString("en-IN", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return dateStr;
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Resolved": return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "In Progress": return "bg-amber-50 text-amber-700 border-amber-200";
      default: return "bg-blue-50 text-blue-700 border-blue-200";
    }
  };

  const getSeverityStyle = (severity: string) => {
    switch (severity) {
      case "Critical": return "bg-rose-50 text-rose-700 border-rose-100";
      case "High": return "bg-amber-50 text-amber-700 border-amber-100";
      case "Medium": return "bg-blue-50 text-blue-700 border-blue-100";
      default: return "bg-slate-50 text-slate-600 border-slate-100";
    }
  };

  const reportImage = report.image || report.imageUrl || report.media;
  const isVideo = reportImage?.startsWith("data:video/") || reportImage?.includes(".mp4") || reportImage?.includes("video/upload");

  return (
    <div className="flex-1 bg-slate-50 flex flex-col overflow-hidden">
      
      {/* Top Header */}
      <div className="bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between sticky top-0 z-10 shrink-0 shadow-3xs">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBack}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
            title="Go Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 leading-tight">Issue Details</h2>
            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{report.community}</span>
          </div>
        </div>

        {/* Delete option (Only Reporter or Coordinator) */}
        {(report.reporterId === currentUserId || isCoordinator) && (
          <button
            onClick={() => {
              if (window.confirm("Are you sure you want to delete this issue? This action cannot be undone.")) {
                onDeleteReport(report.id);
                onBack();
              }
            }}
            title="Delete Issue"
            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors bg-slate-50 hover:bg-rose-50 border border-slate-200 rounded-lg cursor-pointer flex items-center justify-center"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Scrollable Content Area */}
      <div className="flex-1 overflow-y-auto pb-6">
        
        {/* Main Card View */}
        <div className="bg-white border-b border-slate-200/65 p-4 flex flex-col gap-4">
          
          {/* Reporter & Status header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img 
                src={report.reporterAvatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${report.reporterName}`} 
                alt={report.reporterName} 
                className="w-9 h-9 rounded-full object-cover border border-slate-100 shadow-3xs"
                referrerPolicy="no-referrer"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900">{report.reporterName}</span>
                  <span className="bg-slate-100 text-slate-500 border border-slate-200/50 px-1.5 py-0.2 rounded-md text-[8px] font-black uppercase">
                    {report.reporterId === "user_coord" ? "Coordinator" : "Citizen"}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-slate-405 font-semibold mt-0.5">
                  <MapPin className="w-3 h-3 text-emerald-500" />
                  <span>{report.locationName || report.community}</span>
                  <span>•</span>
                  <span>{formatDate(report.createdAt)}</span>
                </div>
              </div>
            </div>

            <span className={`text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full shadow-3xs border ${getStatusStyle(report.status)}`}>
              {report.status}
            </span>
          </div>

          {/* Title & Description */}
          <div>
            <h3 className="text-base font-extrabold text-slate-900 leading-snug">{report.title}</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium whitespace-pre-wrap">{report.description}</p>
          </div>

          {/* Visual Media Attachment */}
          {reportImage && (
            <div className="relative aspect-[16/9] bg-slate-100 rounded-2xl overflow-hidden border border-slate-150 shadow-3xs">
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
                  alt="Civic Issue Visual" 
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
                    const fallbackUrl = fallbackMap[report.category || "Road Damage"] || fallbackMap["Road Damage"];
                    if (e.currentTarget.src !== fallbackUrl) {
                      e.currentTarget.src = fallbackUrl;
                    }
                  }}
                />
              )}
            </div>
          )}

          {/* AI Metadata Tags */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            {report.confidence && (
              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-250/30 px-2.5 py-1 rounded-full font-bold text-[10px] shadow-3xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                AI Verified {report.confidence}%
              </span>
            )}
            <span className="bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-full font-bold text-[10px] shadow-3xs">
              {report.category}
            </span>
            <span className={`text-[10px] font-bold border px-2.5 py-1 rounded-full shadow-3xs ${getSeverityStyle(report.severity)}`}>
              {report.severity} Priority
            </span>
          </div>

          {/* Metrics summary */}
          <div className="flex items-center gap-4 text-xs text-slate-500 border-t border-slate-50 pt-3">
            <span className="flex items-center gap-1">
              <ThumbsUp className="w-3.5 h-3.5 text-slate-400" />
              <strong className="text-slate-700 font-extrabold">{report.likedBy?.length || 0}</strong> likes
            </span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <strong className="text-slate-700 font-extrabold">{report.confirmedBy?.length || 0}</strong> verifications
            </span>
            <span className="flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
              <strong className="text-slate-700 font-extrabold">{report.comments?.length || 0}</strong> comments
            </span>
          </div>
        </div>

        {/* Permanent Interactive Action Grid */}
        <div className="grid grid-cols-4 border-b border-slate-200/60 divide-x divide-slate-100 bg-white shadow-3xs mb-4">
          <button
            onClick={() => onToggleLike(report.id)}
            className={`py-3 flex flex-col items-center justify-center gap-0.5 hover:bg-slate-50 transition-colors cursor-pointer ${
              isLiked ? "text-rose-600 font-bold" : "text-slate-500"
            }`}
          >
            <ThumbsUp className={`w-4 h-4 transition-all duration-200 active:scale-125 ${isLiked ? "fill-rose-500 text-rose-600" : ""}`} />
            <span className="text-[9px] uppercase tracking-wider font-extrabold">Like</span>
          </button>

          <button
            onClick={() => onVerify(report.id, "confirm")}
            className={`py-3 flex flex-col items-center justify-center gap-0.5 hover:bg-slate-50 transition-colors cursor-pointer ${
              isVerified ? "text-emerald-600 font-bold bg-emerald-50/10" : "text-slate-500"
            }`}
          >
            <CheckCircle2 className={`w-4 h-4 transition-all duration-200 active:scale-125 ${isVerified ? "fill-emerald-500 text-emerald-600" : ""}`} />
            <span className="text-[9px] uppercase tracking-wider font-extrabold">{isVerified ? "Verified" : "Verify"}</span>
          </button>

          <button
            onClick={() => {
              const el = document.getElementById("details-comment-box-input");
              el?.focus();
            }}
            className="py-3 flex flex-col items-center justify-center gap-0.5 text-slate-500 hover:text-slate-750 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-slate-500" />
            <span className="text-[9px] uppercase tracking-wider font-extrabold">Comment</span>
          </button>

          <button
            onClick={handleShare}
            className="py-3 flex flex-col items-center justify-center gap-0.5 text-slate-500 hover:text-slate-750 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-slate-500" />
            <span className="text-[9px] uppercase tracking-wider font-extrabold">{copied ? "Copied" : "Share"}</span>
          </button>
        </div>

        {/* AI Resolution Blueprint */}
        <div className="bg-white border-y border-slate-200/60 p-5 mb-4 flex flex-col gap-3">
          <div className="flex justify-between items-center">
            <div className="text-[10px] font-black text-slate-700 flex items-center gap-1.5 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              <span>AI Resolution Blueprint</span>
            </div>
            <span className="text-[8px] bg-emerald-100 text-emerald-800 font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider font-mono">
              Active Agent Layer
            </span>
          </div>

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

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-450 block font-bold text-[8px] tracking-wider uppercase">Recommended Authority</span>
              <span className="text-slate-700 font-extrabold block mt-0.5 truncate">{report.responsibleAuthority}</span>
            </div>
            <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-455 block font-bold text-[8px] tracking-wider uppercase">Estimated Timeline</span>
              <span className="text-emerald-700 font-extrabold block mt-0.5 flex items-center gap-1 font-mono">
                <Clock className="w-3 h-3 text-emerald-500" /> {report.estimatedTimeline}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-455 block font-bold text-[8px] tracking-wider uppercase">AI Risk Assessment</span>
              <span className={`font-extrabold block mt-0.5 uppercase ${
                report.riskLevel === "Critical" || report.riskLevel === "High" ? "text-rose-600" : "text-amber-600"
              }`}>{report.riskLevel || report.priority || "High"}</span>
            </div>
            <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-100">
              <span className="text-slate-455 block font-bold text-[8px] tracking-wider uppercase">If Left Unattended</span>
              <span className="text-slate-600 font-semibold block mt-0.5 truncate" title={report.consequencesIfIgnored}>
                {report.consequencesIfIgnored || "Progressive deterioration."}
              </span>
            </div>
          </div>

          {report.justification && (
            <div className="text-[11px] bg-slate-50 border border-slate-200/40 rounded-xl p-3 flex gap-2">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-600 font-extrabold uppercase block text-[8px] tracking-wider">AI Justification:</span>
                <span className="text-slate-600 mt-0.5 block leading-relaxed font-semibold">{report.justification}</span>
              </div>
            </div>
          )}

          {report.safetyRisks && (
            <div className="text-[11px] bg-rose-50/50 border border-rose-100/35 rounded-xl p-3 flex gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-rose-805 font-extrabold uppercase block text-[8px] tracking-wider">Public Safety Risks:</span>
                <span className="text-rose-600 mt-0.5 block leading-relaxed font-semibold">{report.safetyRisks}</span>
              </div>
            </div>
          )}
        </div>

        {/* Transparency Update Logs */}
        <div className="bg-white border-y border-slate-200/60 p-5 mb-4 text-xs">
          <div className="font-extrabold text-slate-700 mb-3 flex items-center gap-1.5 uppercase text-[9px] tracking-wider">
            <Clock className="w-3.5 h-3.5 text-emerald-600" /> Transparency Update Log
          </div>
          
          {report.updates?.length === 0 ? (
            <p className="text-slate-400 text-center italic py-2">No timeline updates recorded yet.</p>
          ) : (
            <div className="relative border-l-2 border-emerald-100 pl-4 ml-1.5 py-1 flex flex-col gap-4">
              {report.updates?.map((upd, idx) => (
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
                  <p className="text-slate-655 mt-1 font-semibold leading-relaxed text-[11px]">{upd.message}</p>
                  <span className="text-[8px] text-slate-400 mt-0.5 block italic font-bold">
                    Logged by: {upd.actorName} ({upd.actorRole})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coordinator Portal Section (Admins/Coordinators Only) */}
        {isCoordinator && (
          <div className="bg-white border-y border-slate-200/60 p-5 mb-4 flex flex-col gap-3">
            <div 
              className="flex justify-between items-center cursor-pointer" 
              onClick={() => setShowCoordinatorForm(!showCoordinatorForm)}
            >
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-600" />
                <span className="text-[9px] font-black text-blue-800 uppercase tracking-widest">Coordinator Admin Portal</span>
              </div>
              <span className="text-xs text-blue-600 font-extrabold">{showCoordinatorForm ? "Hide Form" : "Open Form"}</span>
            </div>
            
            {showCoordinatorForm && (
              <div className="flex flex-col gap-3 mt-1">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setCoordStatus("In Progress")}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      coordStatus === "In Progress"
                        ? "bg-amber-500 border-amber-500 text-white shadow-xs"
                        : "bg-white border-slate-200 text-slate-655 hover:bg-slate-50"
                    }`}
                  >
                    In Progress
                  </button>
                  <button 
                    onClick={() => setCoordStatus("Resolved")}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      coordStatus === "Resolved"
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                        : "bg-white border-slate-200 text-slate-655 hover:bg-slate-50"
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
                    className="w-full bg-slate-50 text-xs border border-slate-200 rounded-xl p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden resize-none font-semibold"
                  />
                </div>

                <button
                  onClick={handleCoordinatorSubmit}
                  disabled={!coordMessage.trim()}
                  className="bg-blue-600 text-white text-xs font-bold py-2 rounded-xl hover:bg-blue-700 active:scale-95 disabled:opacity-50 transition-all shadow-xs cursor-pointer"
                >
                  Submit Official Status Update
                </button>
              </div>
            )}
          </div>
        )}

        {/* AI Discussion Summarizer Integration */}
        <div className="bg-white border-y border-slate-200/60 p-5 mb-4 flex flex-col gap-3">
          <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-150 shadow-3xs">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
              <div className="text-[11px]">
                <span className="font-extrabold text-slate-700 block leading-tight font-display">AI Discussion Summarizer</span>
                <span className="text-[9px] text-slate-400 font-semibold">Condense feedback instantly</span>
              </div>
            </div>
            <button
              onClick={handleSummarizeDiscussion}
              disabled={loadingAiSummary || report.comments?.length === 0}
              className="bg-slate-950 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-slate-800 disabled:opacity-50 active:scale-95 transition-all cursor-pointer font-display"
            >
              {loadingAiSummary ? "Thinking..." : "Summarize"}
            </button>
          </div>

          {aiSummary && (
            <div className="bg-emerald-50/40 border border-emerald-100/50 rounded-2xl p-4 flex flex-col gap-3 text-xs shadow-3xs">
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
                  <ul className="list-disc pl-3 text-slate-650 flex flex-col gap-1 font-semibold text-[10px]">
                    {Array.isArray(aiSummary.concerns) ? (
                      aiSummary.concerns.map((concern: string, idx: number) => (
                        <li key={idx} className="leading-tight">{concern}</li>
                      ))
                    ) : (
                      <li className="leading-tight">{aiSummary.concerns || "No concerns listed"}</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Discussion / Comments Section */}
        <div className="bg-white border-y border-slate-200/60 p-5 flex flex-col gap-4">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Citizen Discussion ({report.comments?.length || 0})</span>
          
          <div className="flex flex-col gap-3 max-h-60 overflow-y-auto pr-1">
            {report.comments?.length === 0 ? (
              <p className="text-center text-slate-400 italic py-4 text-[11px]">No comments posted yet. Start the coordination!</p>
            ) : (
              report.comments?.map((comment) => (
                <div key={comment.id} className="flex gap-2.5 items-start">
                  <img 
                    src={comment.userAvatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${comment.userName}`} 
                    alt={comment.userName} 
                    className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                  />
                  <div className="bg-slate-50/50 p-2.5 rounded-2xl border border-slate-150 shadow-3xs flex-1 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-slate-800 text-[11px]">{comment.userName}</span>
                        <span className="bg-slate-150 text-slate-500 px-1.5 py-0.2 rounded text-[8px] font-black">{comment.userBadge}</span>
                      </div>
                      <span className="text-[8px] text-slate-400 font-mono">{formatDate(comment.createdAt)}</span>
                    </div>
                    <p className="text-slate-600 mt-1 font-semibold leading-relaxed">{comment.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Comment Input Box */}
          <div className="flex gap-2 items-center mt-1">
            <input
              id="details-comment-box-input"
              type="text"
              placeholder="Add details or coordinate..."
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendComment()}
              className="flex-1 bg-slate-50 text-xs border border-slate-200 rounded-xl px-3.5 py-2.5 focus:ring-1 focus:ring-emerald-500 focus:outline-hidden font-semibold shadow-3xs"
            />
            <button
              onClick={handleSendComment}
              disabled={!commentInput.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl p-2.5 hover:scale-105 active:scale-95 disabled:opacity-50 transition-all shadow-xs cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Outer Actions (Resolve / Solved trigger) */}
        <div className="bg-white border-t border-slate-200/60 p-4 flex items-center justify-around gap-2 text-xs">
          <button
            onClick={() => onVerify(report.id, "resolve")}
            disabled={report.status === "Resolved" || report.resolvedBy?.includes(currentUserId)}
            className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 font-bold transition-all cursor-pointer ${
              report.status === "Resolved"
                ? "text-emerald-750 bg-emerald-50 cursor-not-allowed"
                : report.resolvedBy?.includes(currentUserId)
                  ? "text-slate-400 bg-slate-50 cursor-not-allowed"
                  : "text-slate-600 hover:text-slate-800 hover:bg-slate-100/50 active:scale-95"
            }`}
          >
            <CheckCircle2 className={`w-4 h-4 ${report.status === "Resolved" ? "text-emerald-600" : ""}`} />
            <span>
              {report.status === "Resolved" 
                ? "Resolved" 
                : report.resolvedBy?.includes(currentUserId) 
                  ? "Marked Resolved ✓" 
                  : "Mark Solved"
              }
            </span>
          </button>
        </div>

      </div>

    </div>
  );
}
