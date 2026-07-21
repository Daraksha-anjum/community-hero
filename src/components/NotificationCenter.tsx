import React from "react";
import { 
  Bell, 
  X, 
  CheckSquare, 
  MessageSquare, 
  AlertCircle, 
  Clock, 
  Sparkles, 
  ShieldCheck, 
  Megaphone, 
  CheckCircle2,
  Tag
} from "lucide-react";
import { db } from "../lib/firebase";
import { doc, updateDoc } from "firebase/firestore";
import { CampusNotification } from "../types";

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: CampusNotification[];
  onViewReport: (reportId: string) => void;
}

export function getRelativeTime(timestampStr: string): string {
  if (!timestampStr) return "just now";
  const now = new Date();
  const created = new Date(timestampStr);
  const diffMs = now.getTime() - created.getTime();
  if (isNaN(diffMs)) return "recently";

  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hr${diffHours > 1 ? "s" : ""} ago`;
  return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
}

export default function NotificationCenter({ isOpen, onClose, notifications, onViewReport }: NotificationCenterProps) {
  if (!isOpen) return null;

  const handleMarkAsRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, "notifications", notifId), { isRead: true });
    } catch (e) {
      console.error("Failed to mark notification as read:", e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const unread = notifications.filter(n => !n.isRead);
      const updates = unread.map(n => updateDoc(doc(db, "notifications", n.id), { isRead: true }));
      await Promise.all(updates);
    } catch (e) {
      console.error("Failed to mark all as read:", e);
    }
  };

  const getNotificationIcon = (type: string, status?: string) => {
    switch (type) {
      case "STATUS_UPDATE":
        if (status === "Resolved") return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
        if (status === "In Progress") return <Clock className="w-4 h-4 text-amber-500" />;
        return <AlertCircle className="w-4 h-4 text-blue-500" />;
      case "COMMENT":
      case "DISCUSSION_ACTIVITY":
        return <MessageSquare className="w-4 h-4 text-blue-500" />;
      case "VERIFICATION":
      case "NEW_SUPPORT":
        return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      case "ADMIN_MESSAGE":
        return <Sparkles className="w-4 h-4 text-purple-600" />;
      case "ANNOUNCEMENT":
        return <Megaphone className="w-4 h-4 text-indigo-600" />;
      case "NEW_REPORT":
        return <AlertCircle className="w-4 h-4 text-rose-500" />;
      default:
        return <Bell className="w-4 h-4 text-slate-500" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "STATUS_UPDATE": return "Status Update";
      case "COMMENT": return "Comment";
      case "VERIFICATION": return "Verification";
      case "ADMIN_MESSAGE": return "Admin Notice";
      case "ANNOUNCEMENT": return "Announcement";
      case "NEW_REPORT": return "New Report";
      case "NEW_SUPPORT": return "Support";
      case "DISCUSSION_ACTIVITY": return "Discussion";
      default: return "System";
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex flex-col justify-end z-55 animate-fade-in">
      <div 
        className="bg-white rounded-t-3xl border-t border-slate-200 shadow-xl flex flex-col max-h-[85%] pb-6 w-full max-w-md mx-auto"
        style={{ animation: "slide-up 0.3s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        {/* Modal Drag/Indicator Bar */}
        <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto my-3 shrink-0" />

        {/* Header */}
        <div className="px-5 pb-3 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100">
                <Bell className="w-4 h-4" />
              </div>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 bg-rose-500 text-white text-[8px] font-black rounded-full flex items-center justify-center px-1 border border-white shadow-xs">
                  {unreadCount > 9 ? "10+" : unreadCount}
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-800 tracking-tight font-display">Notification Center</h3>
              <p className="text-[10px] text-slate-400 font-medium">Real-time updates on your reported issues</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[10px] font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 px-2.5 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Notifications list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-3 text-emerald-600 shadow-3xs">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">You're all caught up!</h4>
              <p className="text-xs text-slate-400 font-medium mt-1">No new notifications yet.</p>
            </div>
          ) : (
            notifications.map((n) => {
              const targetReportId = n.reportId || n.issueId;

              return (
                <div 
                  key={n.id}
                  onClick={async () => {
                    if (!n.isRead) {
                      await handleMarkAsRead(n.id);
                    }
                    if (targetReportId) {
                      onViewReport(targetReportId);
                    }
                    onClose();
                  }}
                  className={`p-3.5 rounded-2xl border transition-all relative overflow-hidden cursor-pointer hover:border-slate-300 ${
                    n.isRead 
                      ? "bg-white border-slate-150 text-slate-600" 
                      : "bg-emerald-50/50 border-emerald-200/80 font-medium text-slate-800 shadow-2xs"
                  }`}
                >
                  <div className="flex gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      n.isRead ? "bg-slate-50 border-slate-100 text-slate-500" : "bg-white border-emerald-100 text-slate-800 shadow-3xs"
                    }`}>
                      {getNotificationIcon(n.type, n.status)}
                    </div>
                    
                    <div className="flex-1 pr-3 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 bg-slate-100/80 px-2 py-0.5 rounded-md">
                          {getTypeLabel(n.type)}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {getRelativeTime(n.createdAt)}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-slate-800 leading-snug mb-0.5">
                        {n.title}
                      </h4>

                      {(n.issueTitle || n.category) && (
                        <p className="text-[11px] font-semibold text-emerald-700 truncate mb-1">
                          Issue: "{n.issueTitle || n.category}"
                        </p>
                      )}

                      <p className="text-xs text-slate-600 leading-relaxed break-words">
                        {n.message}
                      </p>

                      {n.status && (
                        <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                          <Tag className="w-3 h-3 text-slate-400" />
                          <span>Status: {n.status}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {!n.isRead && (
                    <div className="absolute top-3.5 right-3.5 w-2 h-2 bg-emerald-500 rounded-full shrink-0 shadow-2xs animate-pulse" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
