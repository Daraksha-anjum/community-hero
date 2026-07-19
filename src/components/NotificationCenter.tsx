import React from "react";
import { Bell, X, CheckSquare, MessageSquare, AlertCircle, ThumbsUp } from "lucide-react";
import { db } from "../lib/firebase";
import { doc, updateDoc } from "firebase/firestore";

export interface CampusNotification {
  id: string;
  type: "NEW_REPORT" | "NEW_SUPPORT" | "DISCUSSION_ACTIVITY" | "SYSTEM";
  title: string;
  message: string;
  studentName?: string;
  category?: string;
  campusZone?: string;
  reportId?: string;
  createdBy: string;
  campus: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: CampusNotification[];
  onViewReport: (reportId: string) => void;
}

export function getRelativeTime(timestampStr: string): string {
  const now = new Date();
  const created = new Date(timestampStr);
  const diffMs = now.getTime() - created.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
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

  const getIcon = (type: string) => {
    switch (type) {
      case "NEW_REPORT":
        return <AlertCircle className="w-4 h-4 text-rose-500" />;
      case "NEW_SUPPORT":
        return <ThumbsUp className="w-4 h-4 text-emerald-600" />;
      case "DISCUSSION_ACTIVITY":
        return <MessageSquare className="w-4 h-4 text-blue-500" />;
      default:
        return <Bell className="w-4 h-4 text-slate-500" />;
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex flex-col justify-end z-55 animate-fade-in">
      <div 
        className="bg-white rounded-t-3xl border-t border-slate-200 shadow-xl flex flex-col max-h-[85%] pb-6"
        style={{ animation: "slide-up 0.3s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        {/* Modal Drag/Indicator Bar */}
        <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto my-3 shrink-0" />

        {/* Header */}
        <div className="px-5 pb-3 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Bell className="w-5 h-5 text-slate-700" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-rose-500 text-white text-[8px] font-black rounded-full flex items-center justify-center border border-white">
                  {unreadCount}
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-800 tracking-tight font-display">Notification Center</h3>
              <p className="text-[9px] text-slate-400 font-medium">Real-time campus maintenance alerts</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[10px] font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
              >
                <CheckSquare className="w-3 h-3" />
                <span>Mark All Read</span>
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Notifications list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Bell className="w-8 h-8 text-slate-300 stroke-1 mb-2 animate-bounce" />
              <p className="text-xs text-slate-400 font-medium italic">No active campus notifications.</p>
            </div>
          ) : (
            notifications.map((n) => {
              const formattedMessage = n.studentName 
                ? `${n.studentName} ${n.type === "NEW_REPORT" ? "reported a" : n.type === "NEW_SUPPORT" ? "supported a" : "commented on a"} ${n.category || "defect"} issue in ${n.campusZone || "Campus"} • ${getRelativeTime(n.createdAt)}`
                : `${n.message} • ${getRelativeTime(n.createdAt)}`;

              return (
                <div 
                  key={n.id}
                  onClick={async () => {
                    if (!n.isRead) {
                      await handleMarkAsRead(n.id);
                    }
                    if (n.reportId) {
                      onViewReport(n.reportId);
                    }
                    onClose();
                  }}
                  className={`p-3 rounded-xl border flex gap-3 transition-all relative overflow-hidden cursor-pointer hover:border-slate-300 ${
                    n.isRead 
                      ? "bg-white border-slate-150 text-slate-600" 
                      : "bg-slate-50/70 border-emerald-100 font-medium text-slate-800 shadow-2xs"
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    n.isRead ? "bg-slate-50 text-slate-500" : "bg-white border border-emerald-50 text-slate-800 shadow-3xs"
                  }`}>
                    {getIcon(n.type)}
                  </div>
                  <div className="flex-1 pr-4 min-w-0">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block leading-none mb-0.5">
                      {n.type === "NEW_REPORT" ? "New Report" : n.type === "NEW_SUPPORT" ? "Report Support" : "Discussion activity"}
                    </span>
                    <p className="text-xs leading-relaxed break-words">{formattedMessage}</p>
                  </div>

                  {!n.isRead && (
                    <div className="absolute top-3 right-3 w-1.5 h-1.5 bg-emerald-500 rounded-full shrink-0" />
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
