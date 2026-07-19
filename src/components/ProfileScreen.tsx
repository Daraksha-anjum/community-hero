import React, { useState, useEffect } from "react";
import { User, Award, Shield, CheckCircle, ThumbsUp, Sparkles, AlertCircle, ArrowRight, LogOut, Building, Edit, Save, X, Megaphone } from "lucide-react";
import { db } from "../lib/firebase";
import { collection, addDoc } from "firebase/firestore";
import { UserProfile, IssueReport } from "../types";

interface ProfileScreenProps {
  profile: UserProfile;
  reports: IssueReport[];
  onViewInFeed: (reportId: string) => void;
  onLogout?: () => void;
  onUpdateProfile?: (updatedData: Partial<UserProfile>) => Promise<void>;
  isCoordinatorMode?: boolean;
}

export default function ProfileScreen({ profile, reports, onViewInFeed, onLogout, onUpdateProfile, isCoordinatorMode = false }: ProfileScreenProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editRollNumber, setEditRollNumber] = useState(profile.rollNumber || "");
  const [editAccommodation, setEditAccommodation] = useState(profile.accommodation || "");
  const [editHostelBlock, setEditHostelBlock] = useState(profile.hostelBlockName || "");
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Announcement Form States for Campus Admin profile option
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementContent, setAnnouncementContent] = useState("");
  const [announcementPriority, setAnnouncementPriority] = useState<"Normal" | "Important" | "Urgent">("Normal");
  const [publishingAnnouncement, setPublishingAnnouncement] = useState(false);
  const [announcementSuccess, setAnnouncementSuccess] = useState<string | null>(null);
  const [announcementError, setAnnouncementError] = useState<string | null>(null);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementTitle.trim() || !announcementContent.trim()) {
      setAnnouncementError("Title and content are required.");
      return;
    }
    setPublishingAnnouncement(true);
    setAnnouncementError(null);
    setAnnouncementSuccess(null);
    try {
      await addDoc(collection(db, "announcements"), {
        title: announcementTitle.trim(),
        message: announcementContent.trim(),
        content: announcementContent.trim(),
        text: announcementContent.trim(),
        priority: announcementPriority,
        createdBy: profile.name || "Campus Admin",
        createdAt: new Date().toISOString(),
        isPinned: false
      });
      setAnnouncementSuccess("Announcement published successfully!");
      setAnnouncementTitle("");
      setAnnouncementContent("");
      setAnnouncementPriority("Normal");
      setTimeout(() => setAnnouncementSuccess(null), 3000);
    } catch (err: any) {
      console.error("Failed to publish announcement from profile:", err);
      setAnnouncementError("Failed to publish announcement. Please try again.");
    } finally {
      setPublishingAnnouncement(false);
    }
  };

  useEffect(() => {
    setEditRollNumber(profile.rollNumber || "");
    setEditAccommodation(profile.accommodation || "");
    setEditHostelBlock(profile.hostelBlockName || "");
  }, [profile]);
  // Filter reports authored by this user
  const myReports = reports.filter(r => r.reporterId === profile.id);

  const getBadgeIcon = (badge: string) => {
    switch (badge) {
      case "JanSetu Champion":
        return <Shield className="w-8 h-8 text-amber-500 fill-amber-100" />;
      case "Community Guardian":
        return <Award className="w-8 h-8 text-emerald-600 fill-emerald-50" />;
      default:
        return <User className="w-8 h-8 text-slate-500" />;
    }
  };

  const getBadgeColor = (badge: string) => {
    switch (badge) {
      case "JanSetu Champion": return "from-amber-500 to-orange-600 text-white";
      case "Community Guardian": return "from-emerald-600 to-teal-500 text-white";
      default: return "from-slate-600 to-slate-700 text-white";
    }
  };

  // Level thresholds
  const currentPoints = profile.reputationPoints;
  let nextLevelPoints = 30;
  let nextLevelName = "Community Guardian";
  let progressPercentage = (currentPoints / 30) * 100;

  if (currentPoints >= 60) {
    nextLevelPoints = 150;
    nextLevelName = "Elite Guardian";
    progressPercentage = Math.min(((currentPoints - 60) / 90) * 100, 100);
  } else if (currentPoints >= 30) {
    nextLevelPoints = 60;
    nextLevelName = "JanSetu Champion";
    progressPercentage = ((currentPoints - 30) / 30) * 100;
  }

  const badges = [
    { name: "Civic Reporter", desc: "For submitting your first verified campus concern.", unlocked: true, points: 10, icon: Sparkles, color: "text-blue-500 bg-blue-50" },
    { name: "Community Guardian", desc: "Earn 30 points to unlock. Solidified as a campus guardian.", unlocked: currentPoints >= 30, points: 30, icon: Shield, color: "text-emerald-600 bg-emerald-50" },
    { name: "JanSetu Champion", desc: "Earn 60 points to unlock. Celebrated leader of the campus.", unlocked: currentPoints >= 60, points: 60, icon: Award, color: "text-amber-500 bg-amber-50" }
  ];

  return (
    <div id="profile-screen" className="flex flex-col flex-1 h-full bg-slate-50 overflow-y-auto pb-24">
      
      {/* Top Profile Banner */}
      <div id="profile-card-header" className="bg-white p-5 border-b border-slate-100 shadow-xs flex flex-col items-center text-center relative">
        <div className="relative">
          <img 
            src={profile.avatar} 
            alt={profile.name} 
            className="w-18 h-18 rounded-full object-cover border-4 border-emerald-50 shadow-md"
          />
          <span className="absolute bottom-0 right-0 p-1 bg-emerald-500 text-white rounded-full border-2 border-white shadow-xs">
            <CheckCircle className="w-3.5 h-3.5" />
          </span>
        </div>

        <h2 className="text-sm font-bold text-slate-800 mt-2.5">{profile.name}</h2>
        <span className="text-[10px] text-slate-400 font-mono font-bold mt-0.5">
          {profile.role ? profile.role.toUpperCase() : (profile.isCoordinator ? "CAMPUS ADMIN" : "MEMBER")}
        </span>

        {/* Current Active Badge Badge & Logout option */}
        <div className="flex gap-2 mt-2 items-center justify-center">
          <span className={`text-[10px] font-bold px-3 py-1 rounded-full bg-gradient-to-tr shadow-xs ${getBadgeColor(profile.badge)}`}>
            {profile.badge}
          </span>
          {onLogout && (
            <button
              onClick={onLogout}
              className="text-[10px] font-bold px-3 py-1 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-100 rounded-full transition-all flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4">
        
        {/* CAMPUS ADMIN EXTRA DETAILS CARD */}
        {profile.role === "Campus Admin" && profile.isCoordinator && isCoordinatorMode && (
          <div id="coordinator-dashboard-metrics" className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm border border-slate-800 space-y-3">
            <div className="flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">Campus Admin Console</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-center pt-1">
              <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 text-xs">
                <span className="text-[9px] text-slate-400 block uppercase font-bold">Campus Managed</span>
                <span className="font-bold text-emerald-400 mt-1 block truncate">
                  {profile.selectedCommunity === "MRECW" ? "Malla Reddy Engineering College for Women" : profile.selectedCommunity}
                </span>
              </div>
              <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 text-xs">
                <span className="text-[9px] text-slate-400 block uppercase font-bold">Active Escalations</span>
                <span className="font-extrabold text-white mt-1 block font-mono">{reports.filter(r => r.community === profile.selectedCommunity && r.isEscalated).length} Issues</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 text-xs">
                <span className="text-[9px] text-slate-400 block uppercase font-bold">Highlighted Urgent</span>
                <span className="font-extrabold text-amber-400 mt-1 block font-mono">{reports.filter(r => r.community === profile.selectedCommunity && r.isHighlighted).length} Cases</span>
              </div>
              <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 text-xs">
                <span className="text-[9px] text-slate-400 block uppercase font-bold">Campus Admin Status</span>
                <span className="font-bold text-emerald-400 mt-1 block uppercase text-[10px]">VERIFIED ADMIN</span>
              </div>
            </div>

            {/* Collapsible announcement publisher inside the admin console card */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowAnnouncementForm(!showAnnouncementForm)}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] uppercase tracking-wider py-2 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer border border-emerald-500/10"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>{showAnnouncementForm ? "Hide Publisher" : "Create Campus Announcement"}</span>
              </button>

              {showAnnouncementForm && (
                <form onSubmit={handlePublishAnnouncement} className="bg-slate-850/80 border border-slate-700/80 p-3 rounded-xl flex flex-col gap-2.5 mt-3 shadow-inner">
                  <div className="flex justify-between items-center border-b border-slate-700/60 pb-1.5">
                    <span className="text-[8.5px] font-black uppercase tracking-wider text-slate-400">Announcement Publisher</span>
                    <button
                      type="button"
                      onClick={() => setShowAnnouncementForm(false)}
                      className="text-slate-500 hover:text-slate-350 text-[10px] font-bold"
                    >
                      Close
                    </button>
                  </div>

                  {announcementSuccess && (
                    <div className="p-2 text-[9px] bg-emerald-950/40 border border-emerald-800/80 text-emerald-400 rounded-lg font-semibold">
                      {announcementSuccess}
                    </div>
                  )}
                  {announcementError && (
                    <div className="p-2 text-[9px] bg-rose-950/40 border border-rose-800/80 text-rose-400 rounded-lg font-semibold">
                      {announcementError}
                    </div>
                  )}

                  <div className="flex flex-col gap-0.5">
                    <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Announcement Title</label>
                    <input
                      type="text"
                      required
                      value={announcementTitle}
                      onChange={(e) => setAnnouncementTitle(e.target.value)}
                      placeholder="e.g. Scheduled Lift Maintenance"
                      className="bg-slate-900 text-white text-[11px] border border-slate-700 rounded-lg p-2.5 focus:ring-1 focus:ring-emerald-500 focus:outline-hidden"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Priority Level</label>
                      <select
                        value={announcementPriority}
                        onChange={(e) => setAnnouncementPriority(e.target.value as any)}
                        className="bg-slate-900 text-white text-[11px] border border-slate-700 rounded-lg p-2 focus:ring-1 focus:ring-emerald-500 focus:outline-hidden font-semibold"
                      >
                        <option value="Normal">Normal</option>
                        <option value="Important">Important</option>
                        <option value="Urgent">Urgent</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Posting Area</label>
                      <input
                        type="text"
                        disabled
                        value="MRECW"
                        className="bg-slate-800 text-slate-500 text-[11px] border border-slate-750 rounded-lg p-2"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Message Content</label>
                    <textarea
                      required
                      rows={2.5}
                      value={announcementContent}
                      onChange={(e) => setAnnouncementContent(e.target.value)}
                      placeholder="Provide details about expected duration, contact details..."
                      className="bg-slate-900 text-white text-[11px] border border-slate-700 rounded-lg p-2 focus:ring-1 focus:ring-emerald-500 focus:outline-hidden resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={publishingAnnouncement}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[10px] rounded-lg transition-colors cursor-pointer uppercase tracking-wider shadow-sm mt-1"
                  >
                    {publishingAnnouncement ? "Publishing..." : "Publish Announcement"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* CAMPUS IDENTITY CARD */}
        <div id="profile-campus-identity" className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5">
              <Building className="w-4 h-4 text-emerald-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Campus Identity</h3>
            </div>
            {/* Show Edit button only if user is Student */}
            {(profile.role === "Student" || (!profile.role && !profile.isCoordinator)) && onUpdateProfile && (
              <button
                onClick={() => {
                  if (isEditing) {
                    // Cancel edits
                    setEditRollNumber(profile.rollNumber || "");
                    setEditAccommodation(profile.accommodation || "");
                    setEditHostelBlock(profile.hostelBlockName || "");
                    setEditError(null);
                    setIsEditing(false);
                  } else {
                    setIsEditing(true);
                  }
                }}
                className="text-[10px] font-bold text-primary hover:text-primary/80 transition-colors flex items-center gap-1 cursor-pointer"
              >
                {isEditing ? (
                  <>
                    <X className="w-3 h-3" />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Edit className="w-3 h-3" />
                    <span>Edit Details</span>
                  </>
                )}
              </button>
            )}
          </div>

          {editError && (
            <div className="p-2 text-[10px] bg-rose-50 border border-rose-100 text-rose-600 rounded-lg font-semibold">
              {editError}
            </div>
          )}

          <div className="space-y-3 text-xs">
            {/* Campus (Read-Only) */}
            <div className="flex justify-between items-center py-0.5">
              <span className="text-slate-400 font-medium">Campus</span>
              <span className="font-semibold text-slate-800 text-right max-w-[200px] truncate" title="Malla Reddy Engineering College for Women">
                Malla Reddy Engineering College for Women
              </span>
            </div>

            {/* Role (Read-Only) */}
            <div className="flex justify-between items-center py-0.5">
              <span className="text-slate-400 font-medium">Role</span>
              <span className="font-semibold text-slate-800">
                {profile.role || (profile.isCoordinator ? "Campus Admin" : "Student")}
              </span>
            </div>

            {/* Student-specific details */}
            {(profile.role === "Student" || isEditing || (!profile.role && !profile.isCoordinator)) && (
              <>
                {/* Roll Number */}
                <div className="flex justify-between items-center py-0.5">
                  <span className="text-slate-400 font-medium">Roll Number</span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editRollNumber}
                      onChange={(e) => setEditRollNumber(e.target.value)}
                      placeholder="e.g. 21H11A0501"
                      className="border border-slate-200 rounded-md px-2 py-1 text-xs w-40 text-right focus:outline-none focus:border-primary font-mono font-bold"
                    />
                  ) : (
                    <span className="font-mono font-bold text-slate-800">
                      {profile.rollNumber || "Not Provided"}
                    </span>
                  )}
                </div>

                {/* Accommodation */}
                <div className="flex justify-between items-center py-0.5">
                  <span className="text-slate-400 font-medium">Accommodation</span>
                  {isEditing ? (
                    <select
                      value={editAccommodation}
                      onChange={(e) => {
                        setEditAccommodation(e.target.value);
                        if (e.target.value !== "Hosteller") {
                          setEditHostelBlock("");
                        }
                      }}
                      className="border border-slate-200 rounded-md px-2 py-1 text-xs w-40 text-right focus:outline-none focus:border-primary font-semibold"
                    >
                      <option value="">Select...</option>
                      <option value="Day Scholar">Day Scholar</option>
                      <option value="Hosteller">Hosteller</option>
                    </select>
                  ) : (
                    <span className="font-semibold text-slate-800">
                      {profile.accommodation || "Not Provided"}
                    </span>
                  )}
                </div>

                {/* Hostel Name / Block */}
                {(editAccommodation === "Hosteller" || (!isEditing && profile.accommodation === "Hosteller")) && (
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-400 font-medium">Hostel Name / Block</span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editHostelBlock}
                        onChange={(e) => setEditHostelBlock(e.target.value)}
                        placeholder="e.g. Block A"
                        className="border border-slate-200 rounded-md px-2 py-1 text-xs w-40 text-right focus:outline-none focus:border-primary font-semibold"
                      />
                    ) : (
                      <span className="font-semibold text-slate-800">
                        {profile.hostelBlockName || "Not Provided"}
                      </span>
                    )}
                  </div>
                )}

                {/* Save button when editing */}
                {isEditing && (
                  <div className="flex justify-end pt-1">
                    <button
                      onClick={async () => {
                        if (!editRollNumber.trim()) {
                          setEditError("Roll Number is required.");
                          return;
                        }
                        if (!editAccommodation) {
                          setEditError("Accommodation selection is required.");
                          return;
                        }
                        setSaving(true);
                        setEditError(null);
                        try {
                          await onUpdateProfile({
                            rollNumber: editRollNumber.trim(),
                            accommodation: editAccommodation as any,
                            hostelBlockName: editAccommodation === "Hosteller" ? editHostelBlock.trim() : ""
                          });
                          setIsEditing(false);
                        } catch (err: any) {
                          setEditError(err.message || "Failed to update profile.");
                        } finally {
                          setSaving(false);
                        }
                      }}
                      disabled={saving}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] px-3 py-1.5 rounded-full transition-all flex items-center gap-1 shadow-2xs shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3 h-3" />
                      <span>{saving ? "Saving..." : "Save Changes"}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Gamification Progress Meter */}
        <div id="gamification-meter" className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Reputation Level</span>
            </div>
            <span className="text-xs font-extrabold text-emerald-600 font-mono">{currentPoints} / {nextLevelPoints} PTS</span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200/50">
            <div 
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[10px] text-slate-400 mt-2.5">
            <span>Current Status: <strong className="text-slate-600">{profile.badge}</strong></span>
            <span>Next: <strong className="text-emerald-600">{nextLevelName}</strong></span>
          </div>
        </div>

        {/* Triple Counters Row */}
        <div id="reputation-stats-row" className="grid grid-cols-3 gap-2.5 text-center">
          <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-xs flex flex-col items-center">
            <CheckCircle className="w-4 h-4 text-emerald-600 mb-1" />
            <span className="text-xs font-extrabold text-slate-800 font-mono">{profile.reportsSubmittedCount}</span>
            <span className="text-[9px] text-slate-400 mt-0.5">Reported</span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-xs flex flex-col items-center">
            <ThumbsUp className="w-4 h-4 text-emerald-600 mb-1" />
            <span className="text-xs font-extrabold text-slate-800 font-mono">{profile.verificationsCount}</span>
            <span className="text-[9px] text-slate-400 mt-0.5">Verified</span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-xs flex flex-col items-center">
            <Award className="w-4 h-4 text-emerald-600 mb-1" />
            <span className="text-xs font-extrabold text-slate-800 font-mono">{profile.communityContributionsCount}</span>
            <span className="text-[9px] text-slate-400 mt-0.5">Actions</span>
          </div>
        </div>

        {/* Unlocked Badges closet */}
        <div id="badges-closet-container" className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3.5">My Medallions Closets</h3>
          
          <div className="flex flex-col gap-3">
            {badges.map((badge, idx) => {
              const Icon = badge.icon;
              return (
                <div 
                  key={idx} 
                  className={`flex gap-3 items-center p-2.5 rounded-xl border transition-all ${
                    badge.unlocked 
                      ? "bg-slate-50/50 border-slate-100 opacity-100" 
                      : "bg-slate-100/30 border-dashed border-slate-200 opacity-55 select-none"
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 ${badge.color}`}>
                    <Icon className="w-5 h-5 stroke-[2]" />
                  </div>
                  <div className="flex-1 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-800">{badge.name}</span>
                      {badge.unlocked ? (
                        <span className="text-[9px] text-emerald-600 bg-emerald-50 font-semibold px-2 py-0.2 rounded">Unlocked</span>
                      ) : (
                        <span className="text-[9px] text-slate-400 font-semibold">Locked ({badge.points} pts)</span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{badge.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* User's Submitted Issues Section */}
        <div id="my-reports-section" className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">Submitted by Me ({myReports.length})</h3>

          {myReports.length === 0 ? (
            <p className="text-xs text-slate-400 italic text-center py-4">You haven't authored any civic reports yet. Submit an issue using the Camera tab to earn +10 points!</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {myReports.map((report) => (
                <div 
                  key={report.id} 
                  className="flex gap-2.5 items-center justify-between p-2.5 rounded-xl bg-slate-50/50 border border-slate-100 hover:border-emerald-200 transition-colors"
                >
                  <div className="flex gap-2 items-center min-w-0">
                    {(() => {
                      const reportImage = report.image || report.imageUrl || report.media;
                      if (!reportImage) return null;
                      const isVideo = reportImage.startsWith("data:video/") || reportImage.includes(".mp4") || reportImage.includes("video/upload");
                      return isVideo ? (
                        <video src={reportImage} className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                      ) : (
                        <img src={reportImage} alt={report.title} className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" referrerPolicy="no-referrer" />
                      );
                    })()}
                    <div className="min-w-0 text-xs">
                      <span className="font-semibold text-slate-800 truncate block">{report.title}</span>
                      <span className="text-[9px] text-slate-400 mt-0.5 font-mono block uppercase">{report.category} • {report.status}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => onViewInFeed(report.id)}
                    className="text-emerald-600 hover:text-emerald-700 p-1 rounded hover:bg-emerald-50 transition-colors"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
