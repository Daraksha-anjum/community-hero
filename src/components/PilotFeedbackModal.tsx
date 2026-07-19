import React, { useState } from "react";
import { Star, X, Send } from "lucide-react";
import { db } from "../lib/firebase";
import { collection, addDoc } from "firebase/firestore";

interface PilotFeedbackModalProps {
  reportId: string;
  uid: string;
  role: string;
  onClose: () => void;
}

export default function PilotFeedbackModal({ reportId, uid, role, onClose }: PilotFeedbackModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) return;
    setSubmitting(true);
    try {
      const feedbackDoc: any = {
        uid,
        reportId,
        rating,
        campus: "MRECW",
        createdAt: new Date().toISOString(),
        role: role || "Student"
      };
      if (comment.trim()) {
        feedbackDoc.comment = comment.trim();
      }
      await addDoc(collection(db, "feedback"), feedbackDoc);
      onClose();
    } catch (err) {
      console.error("Failed to submit feedback:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-55 p-4 animate-fade-in">
      <div 
        className="bg-white w-full max-w-sm rounded-3xl p-5 border border-slate-100 shadow-2xl flex flex-col gap-4 relative animate-scale-up"
        style={{ animation: "scale-up 0.25s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <div className="text-center mt-2">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto text-xl shadow-xs select-none">
            ⭐
          </div>
          <h3 className="text-sm font-black text-slate-800 tracking-tight font-display mt-3">
            How was your reporting experience today?
          </h3>
          <p className="text-[10px] text-slate-400 font-medium leading-relaxed mt-1">
            Your feedback helps us evaluate and improve the platform during the campus pilot.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Star Rating Select */}
          <div className="flex items-center justify-center gap-1.5 py-1">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoverRating || rating);
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 focus:outline-none transition-transform active:scale-90 cursor-pointer"
                >
                  <Star 
                    className={`w-7 h-7 transition-colors ${
                      active ? "text-amber-400 fill-amber-400" : "text-slate-200"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Comment text area */}
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Additional comments (Optional)</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="e.g. Easy to select categories, visual analyzer matched fast..."
              rows={2}
              className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary resize-none transition-all shadow-3xs"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 font-bold text-xs rounded-full transition-colors cursor-pointer text-center"
            >
              Skip
            </button>
            <button
              type="submit"
              disabled={rating === 0 || submitting}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs rounded-full transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Rating</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
