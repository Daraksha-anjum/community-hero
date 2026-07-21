import React, { useState, useEffect } from "react";
import { 
  Home, 
  MapPin, 
  Camera, 
  Users, 
  User, 
  Sparkles, 
  ShieldCheck, 
  ArrowRight,
  Bell,
  Layers,
  Building,
  Menu,
  ChevronDown,
  LogOut,
  MessageSquare
} from "lucide-react";
import dangerousPotholeImg from "./assets/images/dangerous_pothole_1782306016436.jpg";
import Navigation from "./components/Navigation";
import HomeFeed from "./components/HomeFeed";
import MapView from "./components/MapView";
import ReportIssue from "./components/ReportIssue";
import CommunitiesScreen from "./components/CommunitiesScreen";
import ProfileScreen from "./components/ProfileScreen";
import AuthScreen from "./components/AuthScreen";
import CommunityDiscussionSheet from "./components/CommunityDiscussionSheet";
import NotificationCenter from "./components/NotificationCenter";
import PilotFeedbackModal from "./components/PilotFeedbackModal";
import IssueDetails from "./components/IssueDetails";
import { IssueReport, UserProfile, Comment, TimelineUpdate, CampusNotification } from "./types";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "./lib/firebase";
import { doc, getDoc, getDocs, setDoc, updateDoc, collection, onSnapshot, query, where, addDoc, deleteDoc } from "firebase/firestore";

export default function App() {
  const [activeTab, setActiveTab] = useState<string>("feed");
  const [selectedCommunity, setSelectedCommunity] = useState<string>("MRECW");
  const [isDiscussionOpen, setIsDiscussionOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [unreadDiscussionCount, setUnreadDiscussionCount] = useState<number>(0);
  const [lastDiscussionReadTime, setLastDiscussionReadTime] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`jansetu_disc_read_${selectedCommunity}`);
      return saved || new Date(0).toISOString();
    } catch {
      return new Date(0).toISOString();
    }
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      const path = window.location.pathname;
      if (path.startsWith("/issues/")) {
        return path.replace("/issues/", "").trim() || null;
      }
    }
    return null;
  });

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path.startsWith("/issues/")) {
        setSelectedIssueId(path.replace("/issues/", "").trim() || null);
      } else {
        setSelectedIssueId(null);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleSelectIssue = (issueId: string) => {
    setSelectedIssueId(issueId);
    if (window.location.pathname !== `/issues/${issueId}`) {
      window.history.pushState({ issueId }, "", `/issues/${issueId}`);
    }
  };

  const handleBackFromDetails = () => {
    setSelectedIssueId(null);
    if (window.location.pathname.startsWith("/issues/")) {
      window.history.pushState(null, "", "/");
    }
  };

  const handleDeleteReport = async (reportId: string): Promise<boolean> => {
    const report = reports.find(r => r.id === reportId);
    if (!report) return false;
    const isOwner = report.reporterId === currentUserId;
    if (!isOwner && !isCoordinatorMode) {
      alert("Unauthorized: You do not have permission to delete this report.");
      return false;
    }

    try {
      try {
        const reportRef = doc(db, "reports", reportId);
        await deleteDoc(reportRef);
      } catch (fsErr) {
        console.warn("Firestore delete report document failed:", fsErr);
      }

      // Cleanup related notifications
      try {
        const notifsQuery = query(
          collection(db, "notifications"),
          where("reportId", "==", reportId)
        );
        const notifsSnapshot = await getDocs(notifsQuery);
        const deletePromises = notifsSnapshot.docs.map(docSnap => deleteDoc(docSnap.ref));
        await Promise.all(deletePromises);
        console.log(`Cleaned up ${deletePromises.length} related notification documents.`);
      } catch (notifErr) {
        console.warn("Failed to clean up related notifications from Firestore:", notifErr);
      }

      // Log moderation action if Campus Admin removes another user's report
      if (isCoordinatorMode && !isOwner) {
        try {
          const logId = `mod_log_${Date.now()}`;
          await setDoc(doc(db, "moderationLogs", logId), {
            action: "REPORT_DELETED",
            reportId: reportId,
            deletedBy: currentUserId,
            originalOwner: report.reporterId,
            reason: "Admin Moderation",
            createdAt: new Date().toISOString()
          });
          console.log(`Logged moderation action: ${logId}`);
        } catch (logErr) {
          console.warn("Failed to write moderation log to Firestore:", logErr);
        }
      }

      try {
        await fetch(`/api/reports/${encodeURIComponent(reportId)}`, {
          method: "DELETE"
        });
      } catch (apiErr) {
        console.warn("Express API delete report request failed:", apiErr);
      }

      setReports(prev => prev.filter(r => r.id !== reportId));

      if (selectedIssueId === reportId) {
        handleBackFromDetails();
      }

      showToast(isOwner ? "Issue deleted successfully." : "Issue removed by administrator.");
      return true;
    } catch (err) {
      console.error("Failed to delete report:", err);
      alert("Failed to delete issue. Please try again.");
      return false;
    }
  };

  // Helper to trigger background insights refresh whenever reports are created or updated
  const triggerInsightsRefresh = async (communityName: string) => {
    if (!communityName) return;
    try {
      fetch(`/api/community-insights/${encodeURIComponent(communityName)}/refresh`, {
        method: "POST"
      }).then((res) => {
        if (res.ok) {
          console.log(`Successfully completed background insights refresh for: ${communityName}`);
        }
      }).catch((e) => {
        console.error("Background insights fetch call failed:", e);
      });
    } catch (e) {
      console.error("Failed to initiate insights refresh:", e);
    }
  };
  
  // User Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false);
  
  // Computed values
  const isCoordinatorMode = !!(
    currentUser?.role === "Campus Admin" &&
    currentUser?.isCoordinator &&
    isAdminAuthorized
  );
  const currentUserId = currentUser?.id || "user_citizen_1";

  // Helper to parse message timestamps robustly (ISO string, Firestore Timestamp, or ms number)
  const getMsgTime = (ts: any): number => {
    if (!ts) return 0;
    if (typeof ts === "number") return ts;
    if (typeof ts === "string") {
      const t = new Date(ts).getTime();
      return isNaN(t) ? 0 : t;
    }
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts.toDate === "function") return ts.toDate().getTime();
    if (typeof ts.seconds === "number") return ts.seconds * 1000;
    const t = new Date(ts).getTime();
    return isNaN(t) ? 0 : t;
  };

  // Listen to discussion messages to compute unread count in real-time
  useEffect(() => {
    if (!currentUser || !selectedCommunity) {
      setUnreadDiscussionCount(0);
      return;
    }

    if (isDiscussionOpen) {
      const now = new Date().toISOString();
      setLastDiscussionReadTime(now);
      try {
        localStorage.setItem(`jansetu_disc_read_${selectedCommunity}`, now);
      } catch (e) {
        console.warn("Failed to update last discussion read time:", e);
      }
      setUnreadDiscussionCount(0);
      return;
    }

    const msgsCol = collection(db, "communityDiscussions", selectedCommunity, "messages");
    const q = query(msgsCol);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let unread = 0;
      let lastReadStr = lastDiscussionReadTime;
      try {
        const saved = localStorage.getItem(`jansetu_disc_read_${selectedCommunity}`);
        if (saved) lastReadStr = saved;
      } catch {}
      const lastRead = new Date(lastReadStr || 0).getTime();

      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const msgTime = getMsgTime(data.timestamp);
        const isSelf = data.senderId === currentUser.id || data.sender === currentUser.name;
        if (!isSelf && msgTime > lastRead) {
          unread++;
        }
      });

      setUnreadDiscussionCount(unread);
    }, (err) => {
      console.warn("Failed to listen to discussion unread count:", err);
    });

    return () => unsubscribe();
  }, [currentUser?.id, currentUser?.name, selectedCommunity, isDiscussionOpen, lastDiscussionReadTime]);

  const handleOpenDiscussion = () => {
    const now = new Date().toISOString();
    setLastDiscussionReadTime(now);
    try {
      localStorage.setItem(`jansetu_disc_read_${selectedCommunity}`, now);
    } catch (e) {
      console.warn("Failed to update last discussion read time:", e);
    }
    setUnreadDiscussionCount(0);
    setIsDiscussionOpen(true);
  };

  // Data State
  const [reports, setReports] = useState<IssueReport[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  
  // Notifications & Feedback States
  const [notifications, setNotifications] = useState<CampusNotification[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [feedbackReportId, setFeedbackReportId] = useState<string | null>(null);

  const [communities, setCommunities] = useState<string[]>([
    "MRECW"
  ]);

  // Loading indicator
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isReportsLoading, setIsReportsLoading] = useState(true);

  // Auto-login check on mount with resilient cache/API fallbacks
  useEffect(() => {
    setInitialLoading(true);
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const creationTime = firebaseUser.metadata.creationTime;
        const isNewUser = creationTime ? (new Date().getTime() - new Date(creationTime).getTime() < 15000) : false;
        
        try {
          const profileDoc = await getDoc(doc(db, "users", firebaseUser.uid));
          if (profileDoc.exists()) {
            const profileData = profileDoc.data() as UserProfile;
            
            // Checkpoint: Also update lastLogin!
            try {
              await updateDoc(doc(db, "users", firebaseUser.uid), {
                lastLogin: new Date().toISOString()
              });
            } catch (loginErr) {
              console.warn("Could not update lastLogin in Firestore:", loginErr);
            }
            profileData.lastLogin = new Date().toISOString();

            // Self-healing check: if this user is Campus Admin and has isCoordinator true, check admins collection
            if (profileData.role === "Campus Admin" && profileData.isCoordinator) {
              try {
                const adminDoc = await getDoc(doc(db, "admins", firebaseUser.uid));
                if (!adminDoc.exists()) {
                  await setDoc(doc(db, "admins", firebaseUser.uid), {
                    uid: firebaseUser.uid,
                    email: firebaseUser.email || profileData.email || "",
                    role: "Campus Admin",
                    createdAt: new Date().toISOString()
                  });
                }
              } catch (adminErr) {
                console.warn("Could not ensure admin document exists:", adminErr);
              }
            }

            setCurrentUser(profileData);
            setProfile(profileData);
            setSelectedCommunity(profileData.selectedCommunity || "MRECW");
            localStorage.setItem("jansetu_user_id", firebaseUser.uid);
            setSessionReady(true);
          } else {
            if (isNewUser) {
              console.log("[Auth] New user registration in progress. Yielding to AuthScreen write flow.");
              return;
            }
            // Check if we can load from API first
            try {
              const apiRes = await fetch(`/api/profile/${firebaseUser.uid}`);
              if (apiRes.ok) {
                const profileData = await apiRes.json() as UserProfile;
                
                // Write to firestore users collection since it exists on API but not firestore
                await setDoc(doc(db, "users", firebaseUser.uid), {
                  ...profileData,
                  createdAt: profileData.createdAt || new Date().toISOString(),
                  lastLogin: new Date().toISOString()
                });

                if (profileData.role === "Campus Admin") {
                  await setDoc(doc(db, "admins", firebaseUser.uid), {
                    uid: firebaseUser.uid,
                    email: firebaseUser.email || profileData.email || "",
                    role: "Campus Admin",
                    createdAt: new Date().toISOString()
                  });
                }

                setCurrentUser(profileData);
                setProfile(profileData);
                setSelectedCommunity(profileData.selectedCommunity || "MRECW");
                localStorage.setItem("jansetu_user_id", firebaseUser.uid);
                setSessionReady(true);
                return;
              }
            } catch (apiE) {
              console.error("Express API fallback profile load failed:", apiE);
            }

            // Self-healing bootstrap: Automatically create users document for legacy users
            const fallbackDisplayName = firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split("@")[0] : "Campus User");
            const isDemoAdmin = firebaseUser.email === "coordinator@jansetu.org" || firebaseUser.email?.includes("admin");
            
            const newProfile: UserProfile = {
              id: firebaseUser.uid,
              uid: firebaseUser.uid,
              name: fallbackDisplayName,
              email: firebaseUser.email || "",
              selectedCommunity: "MRECW",
              campus: "MRECW",
              role: isDemoAdmin ? "Campus Admin" : "Student",
              isCoordinator: isDemoAdmin,
              reputationPoints: isDemoAdmin ? 150 : 10,
              badge: isDemoAdmin ? "JanSetu Champion" : "Civic Reporter",
              reportsSubmittedCount: 0,
              verificationsCount: 0,
              communityContributionsCount: 0,
              avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(fallbackDisplayName)}`,
              createdAt: new Date().toISOString(),
              lastLogin: new Date().toISOString()
            };
            
            await setDoc(doc(db, "users", firebaseUser.uid), newProfile);
            
            if (isDemoAdmin) {
              await setDoc(doc(db, "admins", firebaseUser.uid), {
                uid: firebaseUser.uid,
                email: firebaseUser.email || "",
                role: "Campus Admin",
                createdAt: new Date().toISOString()
              });
            }
            
            setCurrentUser(newProfile);
            setProfile(newProfile);
            setSelectedCommunity("MRECW");
            localStorage.setItem("jansetu_user_id", firebaseUser.uid);
            setSessionReady(true);
          }
        } catch (err) {
          console.warn("Firestore user profile fetch failed (offline mode):", err);
          
          // Recovery line 2: local REST API fallback
          try {
            const apiRes = await fetch(`/api/profile/${firebaseUser.uid}`);
            if (apiRes.ok) {
              const profileData = await apiRes.json() as UserProfile;
              setCurrentUser(profileData);
              setProfile(profileData);
              setSelectedCommunity("MRECW");
              localStorage.setItem("jansetu_user_id", firebaseUser.uid);
              setSessionReady(true);
              return;
            }
          } catch (apiE) {
            console.error("Express API fallback profile load failed on connection error:", apiE);
          }
          
          // Recovery line 3: self-healing bootstrap for default demo accounts
          if (firebaseUser.email === "citizen@jansetu.org") {
            const mockProfile: UserProfile = {
              id: firebaseUser.uid,
              uid: firebaseUser.uid,
              name: "Arun Kumar",
              email: "citizen@jansetu.org",
              mobile: "+91 98765 43210",
              selectedCommunity: "MRECW",
              campus: "MRECW",
              role: "Student",
              rollNumber: "21H11A0501",
              accommodation: "Hosteller",
              hostelBlockName: "Einstein Block",
              isCoordinator: false,
              reputationPoints: 45,
              reportsSubmittedCount: 3,
              verificationsCount: 5,
              communityContributionsCount: 12,
              avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=Arun Kumar`,
              badge: "Civic Reporter"
            };
            setCurrentUser(mockProfile);
            setProfile(mockProfile);
            setSelectedCommunity("MRECW");
            localStorage.setItem("jansetu_user_id", firebaseUser.uid);
            setSessionReady(true);
          } else if (firebaseUser.email === "coordinator@jansetu.org") {
            const mockProfile: UserProfile = {
              id: firebaseUser.uid,
              uid: firebaseUser.uid,
              name: "Srinivas Raju",
              email: "coordinator@jansetu.org",
              mobile: "+91 90000 12345",
              selectedCommunity: "MRECW",
              campus: "MRECW",
              role: "Campus Admin",
              isCoordinator: true,
              reputationPoints: 250,
              reportsSubmittedCount: 0,
              verificationsCount: 18,
              communityContributionsCount: 48,
              avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=Srinivas Raju`,
              badge: "JanSetu Champion"
            };
            setCurrentUser(mockProfile);
            setProfile(mockProfile);
            setSelectedCommunity("MRECW");
            localStorage.setItem("jansetu_user_id", firebaseUser.uid);
            setSessionReady(true);
          }
        } finally {
          setInitialLoading(false);
        }
      } else {
        setCurrentUser(null);
        setProfile(null);
        localStorage.removeItem("jansetu_user_id");
        setInitialLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Load real-time notifications for logged-in user
  useEffect(() => {
    if (!currentUser?.id) {
      setNotifications([]);
      return;
    }
    
    const q = query(collection(db, "notifications"));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs
        .map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        }) as CampusNotification)
        .filter(n => 
          n.userId === currentUser.id || 
          n.userId === currentUser.email ||
          n.userId === "ALL" ||
          (isCoordinatorMode && n.campus === selectedCommunity)
        );

      // Sort newest first
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setNotifications(list);
    }, (err) => {
      console.warn("Failed to listen to notifications:", err);
    });
    
    return () => unsubscribe();
  }, [currentUser?.id, currentUser?.email, isCoordinatorMode, selectedCommunity]);

  // Self-healing backfill: retroactively generate notifications for past admin approvals & updates on user's reports
  useEffect(() => {
    if (!currentUser?.id || reports.length === 0) return;

    const backfillNotifications = async () => {
      const userReports = reports.filter(r => 
        r.reporterId === currentUser.id || 
        (r as any).createdBy === currentUser.id ||
        (r.reporterName && r.reporterName.toLowerCase() === currentUser.name.toLowerCase())
      );

      for (const rep of userReports) {
        // 1. If status is updated beyond Reported (e.g. In Progress, Verified, Resolved, Under Review)
        if (rep.status && rep.status !== "Reported") {
          const notifId = `notif_backfill_${rep.id}_${rep.status}`;
          const existingNotif = notifications.find(n => n.id === notifId || (n.reportId === rep.id && n.status === rep.status));
          
          if (!existingNotif) {
            try {
              await setDoc(doc(db, "notifications", notifId), {
                id: notifId,
                type: "STATUS_UPDATE",
                title: `Issue Status Moved to "${rep.status}"`,
                message: `Your report "${rep.title}" status was updated to "${rep.status}".`,
                studentName: currentUser.name,
                category: rep.category || "Issue",
                reportId: rep.id,
                issueId: rep.id,
                issueTitle: rep.title,
                status: rep.status,
                createdBy: currentUser.id,
                userId: currentUser.id,
                campus: selectedCommunity || "MRECW",
                isRead: false,
                createdAt: rep.updatedAt || rep.createdAt || new Date().toISOString()
              });
              console.log(`[Backfill] Generated retrofitted notification for report ${rep.id} status ${rep.status}`);
            } catch (err) {
              console.warn("Failed to backfill notification:", err);
            }
          }
        }

        // 2. Backfill for any subcollection timeline updates by coordinators/authorities
        if (rep.updates && rep.updates.length > 0) {
          for (const upd of rep.updates) {
            if (upd.actorRole === "Coordinator" || upd.actorRole === "Authority") {
              const notifId = `notif_backfill_${rep.id}_${upd.id}`;
              const existingNotif = notifications.find(n => n.id === notifId);
              if (!existingNotif) {
                try {
                  await setDoc(doc(db, "notifications", notifId), {
                    id: notifId,
                    type: "STATUS_UPDATE",
                    title: `Official Update on "${rep.title}"`,
                    message: `${upd.actorName} (${upd.actorRole}): "${upd.message}"`,
                    studentName: currentUser.name,
                    category: rep.category || "Issue",
                    reportId: rep.id,
                    issueId: rep.id,
                    issueTitle: rep.title,
                    status: upd.status || rep.status,
                    createdBy: currentUser.id,
                    userId: currentUser.id,
                    campus: selectedCommunity || "MRECW",
                    isRead: false,
                    createdAt: upd.timestamp || new Date().toISOString()
                  });
                  console.log(`[Backfill] Generated retrofitted notification for report ${rep.id} update ${upd.id}`);
                } catch (err) {
                  console.warn("Failed to backfill update notification:", err);
                }
              }
            }
          }
        }
      }
    };

    backfillNotifications();
  }, [currentUser?.id, currentUser?.name, reports]);

  // Fetch reports from Express API fallback
  const fetchReportsFromAPI = async (communityName: string) => {
    try {
      console.log(`[fetchReports] Fetching from Express API fallback for "${communityName}"`);
      const res = await fetch(`/api/reports?community=${encodeURIComponent(communityName)}`);
      if (res.ok) {
        const data = await res.json() as IssueReport[];
        setSelectedCommunity(current => {
          if (current === communityName) {
            if (data && data.length > 0) {
              setReports(data);
            }
            setIsReportsLoading(false);
            console.log(`[fetchReports] Loaded ${data ? data.length : 0} reports from Express API fallback.`);
          }
          return current;
        });
      } else {
        setSelectedCommunity(current => {
          if (current === communityName) {
            setIsReportsLoading(false);
          }
          return current;
        });
      }
    } catch (apiErr) {
      console.error("[fetchReports] Express API fallback request failed:", apiErr);
      setSelectedCommunity(current => {
        if (current === communityName) {
          setIsReportsLoading(false);
        }
        return current;
      });
    }
  };

  // Centralized function to process snapshot documents (shared between snapshot listener and manual refresh)
  const processQuerySnapshot = async (snapshot: any) => {
    setIsReportsLoading(false);
    if (snapshot.empty) {
      setReports([]);
      return;
    }

    const reportsList: IssueReport[] = [];
    snapshot.docs.forEach((docSnap: any) => {
      const data = docSnap.data();
      reportsList.push({
        id: docSnap.id,
        ...data,
        comments: [],
        updates: []
      } as IssueReport);
    });

    reportsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setReports([...reportsList]);

    // Asynchronously fetch comments and updates for each report
    const subPromises = snapshot.docs.map(async (docSnap: any) => {
      try {
        const commentsCol = collection(db, "reports", docSnap.id, "comments");
        const updatesCol = collection(db, "reports", docSnap.id, "updates");

        const [commentsSnap, updatesSnap] = await Promise.all([
          getDocs(commentsCol),
          getDocs(updatesCol)
        ]);

        const comments = commentsSnap.docs.map(c => ({ id: c.id, ...c.data() })) as Comment[];
        const updates = updatesSnap.docs.map(u => ({ id: u.id, ...u.data() })) as TimelineUpdate[];

        comments.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        updates.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

        setReports(prevReports =>
          prevReports.map(r =>
            r.id === docSnap.id
              ? { ...r, comments, updates }
              : r
          )
        );
      } catch (subErr) {
        console.error(`[fetchReports] Error loading subcollections for ${docSnap.id}:`, subErr);
      }
    });

    await Promise.all(subPromises);
  };

  // Fetch all reports from Firestore with dual-loading Express fallback
  const fetchReports = () => {
    if (!selectedCommunity) return () => {};
    
    // Proactively query local REST API so the feed is instantly populated
    fetchReportsFromAPI(selectedCommunity);

    const q = query(
      collection(db, "reports"),
      where("community", "==", selectedCommunity)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      processQuerySnapshot(snapshot).catch(err => {
        console.error("[fetchReports] Error in snapshot processing:", err);
      });
    }, (error) => {
      console.warn("[fetchReports] Firestore subscription offline or failed. Falling back to API...", error);
      // Ensure Express API fallback gets triggered immediately if subscription errors out
      fetchReportsFromAPI(selectedCommunity);
    });
    
    return unsubscribe;
  };

  // Manual one-off feed refresh function that can be awaited
  const handleRefreshFeed = async () => {
    if (!selectedCommunity) return;
    
    // Proactively query local REST API
    await fetchReportsFromAPI(selectedCommunity);

    const q = query(
      collection(db, "reports"),
      where("community", "==", selectedCommunity)
    );

    const snapshot = await getDocs(q);
    await processQuerySnapshot(snapshot);
  };

  // Fetch current profile details
  const fetchProfile = async () => {
    if (!currentUser?.id) return;
    try {
      const profileSnap = await getDoc(doc(db, "users", currentUser.id));
      if (profileSnap.exists()) {
        const data = profileSnap.data() as UserProfile;
        setProfile(data);
        setCurrentUser(data);
      }
    } catch (e) {
      console.warn("Failed to fetch profile from Firestore:", e);
    }
  };

  // Sync profile options when community is swapped
  const updateProfileCommunity = async (comm: string) => {
    if (!currentUser?.id) return;
    try {
      await updateDoc(doc(db, "users", currentUser.id), {
        selectedCommunity: comm
      });
      fetchProfile();
    } catch (e) {
      console.warn("Failed to update profile community on Firestore:", e);
    }
  };

  useEffect(() => {
    if (currentUser) {
      setIsReportsLoading(true);
      const unsubscribe = fetchReports();
      return () => {
        if (unsubscribe) unsubscribe();
      };
    }
  }, [selectedCommunity, currentUser?.id]);

  // Automatically synchronize admin authorization state when currentUser profile changes
  useEffect(() => {
    if (currentUser?.role === "Campus Admin" && currentUser?.isCoordinator) {
      const checkAdminStatus = async () => {
        try {
          const adminDoc = await getDoc(doc(db, "admins", currentUser.id));
          setIsAdminAuthorized(adminDoc.exists());
        } catch (e) {
          console.warn("Could not check admin document on profile transition:", e);
          setIsAdminAuthorized(false);
        }
      };
      checkAdminStatus();
    } else {
      setIsAdminAuthorized(false);
    }
  }, [currentUser?.id, currentUser?.role, currentUser?.isCoordinator]);

  const handleAuthSuccess = async (profileData: UserProfile) => {
    if (profileData.role === "Campus Admin" && profileData.isCoordinator) {
      try {
        const adminDoc = await getDoc(doc(db, "admins", profileData.id));
        setIsAdminAuthorized(adminDoc.exists());
      } catch (adminErr) {
        console.warn("Could not check admin document on success:", adminErr);
        setIsAdminAuthorized(false);
      }
    } else {
      setIsAdminAuthorized(false);
    }
    setCurrentUser(profileData);
    setProfile(profileData);
    setSelectedCommunity(profileData.selectedCommunity || "MRECW");
    localStorage.setItem("jansetu_user_id", profileData.id);
    setSessionReady(true);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Signout error:", err);
    }
    setCurrentUser(null);
    setProfile(null);
    setSessionReady(false);
    localStorage.removeItem("jansetu_user_id");
    setActiveTab("feed");
  };

  const handleUpdateProfile = async (updatedData: Partial<UserProfile>) => {
    if (!currentUser) return;
    try {
      const userRef = doc(db, "users", currentUser.id);
      
      // Filter out any undefined values to avoid Firestore runtime errors
      const cleanData: Record<string, any> = {};
      Object.entries(updatedData).forEach(([key, val]) => {
        if (val !== undefined) {
          cleanData[key] = val;
        }
      });

      await updateDoc(userRef, cleanData);
      const newProfile = { ...profile, ...cleanData } as UserProfile;
      setCurrentUser(newProfile);
      setProfile(newProfile);
    } catch (err) {
      console.error("Failed to update profile:", err);
      throw err;
    }
  };

  // Handler: Upvote / Verify report
  const handleVerify = async (reportId: string, type: 'confirm' | 'resolve') => {
    if (!currentUser?.id) return;
    try {
      const reportRef = doc(db, "reports", reportId);
      const reportSnap = await getDoc(reportRef);
      if (reportSnap.exists()) {
        const reportData = reportSnap.data() as IssueReport;
        
        let confirmedBy = reportData.confirmedBy || [];
        let resolvedBy = reportData.resolvedBy || [];
        let status = reportData.status;
        let verificationCount = reportData.verificationCount || 0;
        
        if (type === 'confirm') {
          if (!confirmedBy.includes(currentUser.id)) {
            confirmedBy.push(currentUser.id);
            verificationCount = confirmedBy.length;
            if (verificationCount >= 3 && status === 'Reported') {
              status = 'Verified';
            }
            
            // Real-time support notification for report creator
            try {
              const recipientId = reportData.reporterId || (reportData as any).createdBy;
              if (recipientId && recipientId !== currentUser.id) {
                const notifId = `notif_${Date.now()}`;
                await setDoc(doc(db, "notifications", notifId), {
                  id: notifId,
                  type: "VERIFICATION",
                  title: "Community Support Received",
                  message: `${currentUser.name} supported your issue "${reportData.title}".`,
                  studentName: currentUser.name,
                  category: reportData.category || "Issue",
                  reportId: reportId,
                  issueId: reportId,
                  issueTitle: reportData.title,
                  createdBy: currentUser.id,
                  userId: recipientId,
                  campus: selectedCommunity || "MRECW",
                  isRead: false,
                  createdAt: new Date().toISOString()
                });
              }
            } catch (err) {
              console.warn("Failed to generate support notification:", err);
            }
          }
        } else if (type === 'resolve') {
          if (!resolvedBy.includes(currentUser.id)) {
            resolvedBy.push(currentUser.id);
            if (resolvedBy.length >= 3 || isCoordinatorMode) {
              status = 'Resolved';
            }
          }
        }
        
        await updateDoc(reportRef, {
          confirmedBy,
          resolvedBy,
          status,
          verificationCount,
          updatedAt: new Date().toISOString()
        });
        
        // Update user's own statistics & reputation
        const userRef = doc(db, "users", currentUser.id);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data() as UserProfile;
          await updateDoc(userRef, {
            verificationsCount: (userData.verificationsCount || 0) + 1,
            reputationPoints: (userData.reputationPoints || 0) + 5,
            communityContributionsCount: (userData.communityContributionsCount || 0) + 1
          });
          fetchProfile();
        }

        // Trigger background insights refresh
        triggerInsightsRefresh(selectedCommunity);
      }
    } catch (e) {
      console.error("Verification failed", e);
    }
  };

  // Handler: Toggle Like on report
  const handleToggleLike = async (reportId: string) => {
    if (!currentUser?.id) return;

    // Optimistically update local reports state for instant UI updates across Feed & Details
    setReports(prev => prev.map(r => {
      if (r.id !== reportId) return r;
      const currentLikes = r.likedBy || [];
      const hasLiked = currentLikes.includes(currentUser.id);
      const newLikes = hasLiked
        ? currentLikes.filter(uid => uid !== currentUser.id)
        : Array.from(new Set([...currentLikes, currentUser.id]));
      return { ...r, likedBy: newLikes };
    }));

    try {
      const reportRef = doc(db, "reports", reportId);
      const reportSnap = await getDoc(reportRef);
      if (reportSnap.exists()) {
        const reportData = reportSnap.data();
        let likedBy: string[] = reportData.likedBy || [];
        
        if (likedBy.includes(currentUser.id)) {
          // Remove like
          likedBy = likedBy.filter(uid => uid !== currentUser.id);
        } else {
          // Add like - ensure unique user ID
          likedBy = Array.from(new Set([...likedBy, currentUser.id]));
        }

        await updateDoc(reportRef, {
          likedBy,
          updatedAt: new Date().toISOString()
        });
      }
    } catch (e) {
      console.error("Failed to toggle like:", e);
    }
  };

  // Handler: Add comment to discussion
  const handleComment = async (reportId: string, text: string) => {
    if (!currentUser?.id) return;
    try {
      const commentsCol = collection(db, "reports", reportId, "comments");
      const newComment = {
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${currentUser.name}`,
        userBadge: currentUser.badge || "Civic Reporter",
        text,
        createdAt: new Date().toISOString()
      };
      await addDoc(commentsCol, newComment);

      // Real-time comment notification for report creator
      try {
        const reportRef = doc(db, "reports", reportId);
        const reportSnap = await getDoc(reportRef);
        if (reportSnap.exists()) {
          const reportData = reportSnap.data() as IssueReport;
          const recipientId = reportData.reporterId || (reportData as any).createdBy;
          if (recipientId && recipientId !== currentUser.id) {
            const notifId = `notif_${Date.now()}`;
            await setDoc(doc(db, "notifications", notifId), {
              id: notifId,
              type: "COMMENT",
              title: "New Comment Received",
              message: `${currentUser.name} commented on your report: "${text.slice(0, 60)}"`,
              studentName: currentUser.name,
              category: reportData.category || "Issue",
              reportId: reportId,
              issueId: reportId,
              issueTitle: reportData.title,
              createdBy: currentUser.id,
              userId: recipientId,
              campus: selectedCommunity || "MRECW",
              isRead: false,
              createdAt: new Date().toISOString()
            });
          }
        }
      } catch (err) {
        console.warn("Failed to generate comment notification:", err);
      }
      
      // Update user statistics & reputation
      const userRef = doc(db, "users", currentUser.id);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const userData = userSnap.data() as UserProfile;
        await updateDoc(userRef, {
          reputationPoints: (userData.reputationPoints || 0) + 2,
          communityContributionsCount: (userData.communityContributionsCount || 0) + 1
        });
        fetchProfile();
      }

      // Trigger background insights and discussion summary refresh
      triggerInsightsRefresh(selectedCommunity);
      fetch(`/api/reports/${reportId}/summarize-discussion`, { method: "POST" }).catch(e => console.error(e));
    } catch (e) {
      console.error("Commenting failed", e);
    }
  };

  // Handler: Add Coordinator update
  const handleAddUpdate = async (reportId: string, status: string, message: string) => {
    if (!currentUser?.id) return;
    if (!isCoordinatorMode) {
      alert("Unauthorized Access");
      return;
    }
    try {
      const updatesCol = collection(db, "reports", reportId, "updates");
      const newUpdate = {
        status,
        message,
        timestamp: new Date().toISOString(),
        actorName: currentUser.name,
        actorRole: "Coordinator"
      };
      await addDoc(updatesCol, newUpdate);
      
      // Update primary report status
      await updateDoc(doc(db, "reports", reportId), {
        status,
        updatedAt: new Date().toISOString()
      });

      // Generate status update notification for the issue creator
      try {
        const reportRef = doc(db, "reports", reportId);
        const reportSnap = await getDoc(reportRef);
        if (reportSnap.exists()) {
          const reportData = reportSnap.data() as IssueReport;
          const recipientId = reportData.reporterId || (reportData as any).createdBy;
          if (recipientId) {
            const notifId = `notif_${Date.now()}`;
            await setDoc(doc(db, "notifications", notifId), {
              id: notifId,
              type: "STATUS_UPDATE",
              title: `Issue Status Moved to "${status}"`,
              message: `Your report "${reportData.title}" status was updated to "${status}" by ${currentUser.name}.${message ? ` Note: "${message}"` : ""}`,
              studentName: currentUser.name,
              category: reportData.category || "Issue",
              reportId: reportId,
              issueId: reportId,
              issueTitle: reportData.title,
              status: status,
              createdBy: currentUser.id,
              userId: recipientId,
              campus: selectedCommunity || "MRECW",
              isRead: false,
              createdAt: new Date().toISOString()
            });
          }
        }
      } catch (notifErr) {
        console.warn("Failed to generate status update notification:", notifErr);
      }

      // Trigger background insights and discussion summary refresh
      triggerInsightsRefresh(selectedCommunity);
      fetch(`/api/reports/${reportId}/summarize-discussion`, { method: "POST" }).catch(e => console.error(e));
    } catch (e) {
      console.error("Failed to post official status update", e);
    }
  };

  // Handler: Submit new visual report
  const handleSubmitReport = async (reportData: Partial<IssueReport>) => {
    if (!currentUser?.id) return;
    try {
      const reportId = `report_${Date.now()}`;
      const newReport = {
        ...reportData,
        id: reportId,
        reporterId: currentUser.id,
        reporterName: currentUser.name,
        reporterAvatar: currentUser.avatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${currentUser.name}`,
        status: reportData.status || "Reported",
        verificationCount: 0,
        confirmedBy: [],
        resolvedBy: [],
        likedBy: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      // Clean undefined fields to avoid Firestore setDoc errors
      const cleanReport = Object.fromEntries(
        Object.entries(newReport).filter(([_, v]) => v !== undefined)
      );

      await setDoc(doc(db, "reports", reportId), cleanReport);

      // Automatically generate report submission notification for creator
      try {
        const notifId = `notif_${Date.now()}`;
        const cleanCategory = cleanReport.category || "Issue";
        const cleanTitle = cleanReport.title || cleanCategory;

        await setDoc(doc(db, "notifications", notifId), {
          id: notifId,
          type: "STATUS_UPDATE",
          title: "Issue Reported Successfully",
          message: `Your report "${cleanTitle}" was submitted and is pending review.`,
          studentName: currentUser.name,
          category: cleanCategory,
          campusZone: cleanReport.campusZone || "Campus Area",
          reportId: reportId,
          issueId: reportId,
          issueTitle: cleanTitle,
          status: "Reported",
          createdBy: currentUser.id,
          userId: currentUser.id,
          campus: selectedCommunity || "MRECW",
          isRead: false,
          createdAt: new Date().toISOString()
        });
        console.log(`Generated report submission notification in Firestore: ${notifId}`);
      } catch (notifErr) {
        console.error("Failed to create report submission notification:", notifErr);
      }
      
      // Store duplicate relationship if user bypassed check
      if (reportData.duplicateOf) {
        try {
          const relationshipId = `dup_${Date.now()}`;
          await setDoc(doc(db, "duplicateRelationships", relationshipId), {
            id: relationshipId,
            originalReportId: reportData.duplicateOf,
            duplicateReportId: reportId,
            userId: currentUser.id,
            type: "continue_as_new",
            timestamp: new Date().toISOString(),
            justification: "Citizen chose to publish anyway after a matching duplicate was detected."
          });
          console.log(`Stored duplicate relationship 'continue_as_new' in Firestore: ${relationshipId}`);
        } catch (dupErr) {
          console.error("Failed to store duplicate relationship:", dupErr);
        }
      }
      
      // Update user statistics & reputation
      const userRef = doc(db, "users", currentUser.id);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const userData = userSnap.data() as UserProfile;
        await updateDoc(userRef, {
          reportsSubmittedCount: (userData.reportsSubmittedCount || 0) + 1,
          reputationPoints: (userData.reputationPoints || 0) + 10,
          communityContributionsCount: (userData.communityContributionsCount || 0) + 1
        });
        fetchProfile();
      }

      // Trigger background insights refresh
      triggerInsightsRefresh(reportData.community || selectedCommunity);
      
      if (currentUser?.role === "Student") {
        setFeedbackReportId(reportId);
      }
      setActiveTab("feed");
    } catch (e) {
      console.error("Report posting failed", e);
    }
  };

  const handleJumpToIssue = (reportId: string) => {
    handleSelectIssue(reportId);
  };

  const handleCommunityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelectedCommunity(value);
    updateProfileCommunity(value);
  };

  // Compute dynamic stats for Left and Right sidebars
  const activeIssuesCount = reports.filter(r => r.status !== "Resolved").length;
  const resolvedIssuesCount = reports.filter(r => r.status === "Resolved").length;
  
  const resolutionRate = reports.length > 0 
    ? Math.round((resolvedIssuesCount / reports.length) * 100) 
    : 84;

  const categoriesCount = reports.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const topConcern = Object.keys(categoriesCount).length > 0
    ? Object.keys(categoriesCount).reduce((a, b) => categoriesCount[a] > categoriesCount[b] ? a : b)
    : "Road Damage";

  const getCommunityDisplayName = (comm: string) => {
    return comm === "MRECW" ? "Malla Reddy Engineering College for Women" : comm;
  };

  const getAreaCode = (comm: string) => {
    return "500100";
  };

  const getCoordinatorDetails = (comm: string) => {
    if (currentUser && currentUser.isCoordinator) {
      return {
        name: currentUser.name,
        avatar: currentUser.avatar,
        quote: "Active Campus Admin managing via JanSetu console. Submit reports, highlight issues, or pin announcements below."
      };
    }

    return {
      name: "MRECW Campus Admin",
      avatar: "https://api.dicebear.com/7.x/pixel-art/svg?seed=MRECWAdmin",
      quote: "Welcome to MRECW Campus Portal. Faculty, staff, and students can report maintenance and safety issues directly here."
    };
  };

  const coordInfo = getCoordinatorDetails(selectedCommunity);

  // Grab latest report details for dynamic Gemini AI Vision box
  const latestReport = reports[0];

  // If user is not logged in or onboarding/welcome is not complete, show only the mobile container holding the AuthScreen
  if (!currentUser || !sessionReady) {
    if (initialLoading) {
      return (
        <div id="jansetu-app-root" className="h-[100dvh] w-screen bg-slate-100 flex items-center justify-center p-4 lg:p-6 font-sans text-slate-900 antialiased overflow-hidden">
          <div className="flex flex-col items-center gap-3">
            <div className="w-9 h-9 rounded-full border-2 border-slate-200 border-t-emerald-600 animate-spin"></div>
            <span className="text-xs font-semibold font-mono text-slate-500 tracking-wider">Syncing JanSetu Core...</span>
          </div>
        </div>
      );
    }
    return (
      <div id="jansetu-app-root" className="h-[100dvh] w-screen bg-slate-100 flex items-center justify-center p-0 md:p-4 font-sans text-slate-900 antialiased overflow-hidden">
        <div 
          id="app-mobile-container"
          className="w-full max-w-md h-full md:h-[min(85vh,820px)] bg-white md:rounded-[36px] md:shadow-[0_20px_50px_rgba(0,0,0,0.25)] md:border-2 md:border-slate-300 flex flex-col overflow-hidden relative shrink-0"
        >
          <AuthScreen 
            onAuthSuccess={handleAuthSuccess} 
            availableCommunities={communities} 
            initialProfile={currentUser}
          />
        </div>
      </div>
    );
  }

  return (
    <div id="jansetu-app-root" className="h-[100dvh] w-screen bg-slate-100 flex flex-row items-center justify-center p-0 md:p-4 lg:p-6 gap-4 xl:gap-6 font-sans text-slate-900 antialiased overflow-hidden">
      
      {/* LEFT SIDEBAR: Campus Insights (Desktop/Tablet view only) */}
      <div id="left-sidebar" className="hidden lg:flex lg:w-64 xl:w-72 2xl:w-80 flex-col gap-4 shrink-0 justify-start select-none overflow-y-auto max-h-full pr-1 scrollbar-none">
        
        {/* Campus Header Card */}
        <div id="sidebar-campus-card" className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200">
          <h2 className="text-xs font-bold uppercase tracking-widest text-primary mb-1 font-display">
            My Campus
          </h2>
          <h1 className="text-xl font-extrabold text-slate-800 tracking-tight font-display">
            Malla Reddy Engineering College for Women
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Maisammaguda, Hyd • Campus Code {getAreaCode("MRECW")}
          </p>
        </div>

        {/* Dynamic Campus Insights Statistics */}
        <div id="sidebar-insights-card" className="flex-1 rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-col justify-between min-h-[380px]">
          <div>
            <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-slate-800 font-display">
              <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse"></span>
              Campus Insights
            </h3>
            <div className="space-y-3.5">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Top Campus Concern
                </p>
                <p className="font-semibold text-xs text-slate-700 mt-0.5">{topConcern}</p>
                <span className="text-[9px] text-primary font-bold block mt-1">Active Tracking</span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dynamic Resolution Rate</p>
                <p className="font-bold text-sm text-slate-800 mt-0.5">{resolutionRate}%</p>
                <span className="text-[9px] text-slate-400 block mt-0.5">Average fix speed: 6.2 Days</span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Campus Members
                </p>
                <p className="font-bold text-sm text-slate-800 mt-0.5">
                  {reports.length * 4 + 112} Members Registered
                </p>
              </div>
            </div>
          </div>
          
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3">
              Campus Badges Unlocked
            </h4>
            <div className="flex gap-2">
              <div title="Reporter Badge" className="h-10 w-10 rounded-full bg-blue-50 border-2 border-blue-200 flex items-center justify-center text-lg shadow-xs hover:scale-110 transition-transform cursor-help">🏆</div>
              <div title="Campus Guardian Badge" className="h-10 w-10 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center text-lg shadow-xs hover:scale-110 transition-transform cursor-help">🛡️</div>
              <div title="Campus Advocate Badge" className="h-10 w-10 rounded-full bg-orange-50 border-2 border-orange-200 flex items-center justify-center text-lg shadow-xs hover:scale-110 transition-transform cursor-help">📸</div>
            </div>
          </div>
        </div>
      </div>

      {/* CENTER: Smart Phone Container */}
      <div 
        id="app-mobile-container"
        className="w-full max-w-md lg:max-w-[400px] xl:max-w-[430px] 2xl:max-w-[460px] h-full md:h-[min(85vh,820px)] bg-white md:rounded-[36px] md:shadow-[0_0_0_8px_#1e293b,0_20px_50px_rgba(0,0,0,0.25)] md:border-2 md:border-slate-300 flex flex-col overflow-hidden relative shrink-0"
      >
        
        {/* Dynamic Header */}
        <header id="app-header" className="bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between z-40 sticky top-0">
          <div className="flex items-center gap-2">
            <div className="bg-primary text-white rounded-lg p-1.5 shadow-sm">
              <Building className="w-4 h-4" />
            </div>
            <div>
              <h1 id="app-logo-text" className="text-sm font-extrabold text-slate-900 tracking-tight leading-none font-display">JanSetu</h1>
              <span className="text-[8px] text-slate-400 font-bold block tracking-wider uppercase">{getCommunityDisplayName(selectedCommunity)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Campus Info Badge */}
            <div id="header-campus-badge" className="flex items-center gap-1 bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-0.5 text-[9px] font-bold text-slate-700 select-none font-display">
              <span>📍 MRECW</span>
            </div>

            {/* Universal Notification Bell (All logged-in users) */}
            {currentUser && (
              <button
                id="header-notif-btn"
                onClick={() => setIsNotifOpen(true)}
                title="Notifications"
                className="p-1.5 text-slate-500 hover:text-emerald-700 transition-colors bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 rounded-xl relative cursor-pointer flex items-center justify-center"
              >
                <Bell className="w-4 h-4" />
                {notifications.filter(n => !n.isRead).length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 bg-rose-500 text-white text-[9px] font-black rounded-full flex items-center justify-center px-1 border-2 border-white shadow-2xs">
                    {notifications.filter(n => !n.isRead).length > 9 ? "10+" : notifications.filter(n => !n.isRead).length}
                  </span>
                )}
              </button>
            )}

            {/* Logout button */}
            <button
              id="header-logout-btn"
              onClick={handleLogout}
              title="Log Out"
              className="p-1 text-slate-400 hover:text-rose-600 transition-colors bg-slate-50 hover:bg-rose-50 border border-slate-200 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Toast Notification Banner */}
        {toastMessage && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2 animate-bounce">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Main Navigational Routing Screen Container */}
        <main id="app-main-view" className="flex-1 overflow-hidden relative flex flex-col">
          {selectedIssueId ? (
            (() => {
              const selectedReport = reports.find(r => r.id === selectedIssueId);
              if (selectedReport) {
                return (
                  <IssueDetails
                    report={selectedReport}
                    currentUserId={currentUserId}
                    isCoordinator={isCoordinatorMode}
                    selectedCommunity={selectedCommunity}
                    onBack={handleBackFromDetails}
                    onVerify={handleVerify}
                    onComment={handleComment}
                    onAddUpdate={handleAddUpdate}
                    onDelete={handleDeleteReport}
                    onToggleLike={handleToggleLike}
                  />
                );
              }
              return (
                <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 text-center">
                  {isReportsLoading ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-emerald-600 animate-spin"></div>
                      <span className="text-xs font-semibold font-mono text-slate-500 tracking-wider">Loading Issue Details...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <p className="text-sm font-bold text-slate-700">Issue not found or unavailable.</p>
                      <button
                        onClick={handleBackFromDetails}
                        className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-4 py-2 rounded-xl border border-emerald-200 cursor-pointer"
                      >
                        Return to Feed
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <>
              {activeTab === "feed" && (
                <HomeFeed 
                  currentUserId={currentUserId}
                  isCoordinator={isCoordinatorMode}
                  selectedCommunity={selectedCommunity}
                  reports={reports}
                  onRefresh={handleRefreshFeed}
                  onVerify={handleVerify}
                  onComment={handleComment}
                  onAddUpdate={handleAddUpdate}
                  isLoading={isReportsLoading}
                  onSelectReport={handleSelectIssue}
                  onDeleteReport={handleDeleteReport}
                  onToggleLike={handleToggleLike}
                />
              )}

              {activeTab === "map" && (
                <MapView 
                  reports={reports}
                  selectedCommunity={selectedCommunity}
                  onViewInFeed={handleJumpToIssue}
                />
              )}

              {activeTab === "report" && (
                <ReportIssue 
                  currentUserId={currentUserId}
                  selectedCommunity={selectedCommunity}
                  communities={communities}
                  onSubmitReport={handleSubmitReport}
                  onCancel={() => setActiveTab("feed")}
                />
              )}

              {activeTab === "community" && (
                <CommunitiesScreen 
                  selectedCommunity={selectedCommunity}
                  reports={reports}
                  isCoordinator={isCoordinatorMode}
                  profile={profile}
                />
              )}

              {activeTab === "profile" && profile && (
                <ProfileScreen 
                  profile={profile}
                  reports={reports}
                  onViewInFeed={handleJumpToIssue}
                  onLogout={handleLogout}
                  onUpdateProfile={handleUpdateProfile}
                  isCoordinatorMode={isCoordinatorMode}
                />
              )}
            </>
          )}
        </main>

        {/* Floating Discussion Button */}
        {currentUser && (
          <button
            id="floating-discussion-btn"
            onClick={handleOpenDiscussion}
            className="absolute bottom-[72px] right-4 z-40 bg-emerald-600 text-white p-3 rounded-full shadow-[0_6px_16px_rgba(16,185,129,0.35)] hover:bg-emerald-500 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer flex items-center justify-center border border-emerald-500/10"
            title={selectedCommunity === "MRECW" ? "Open Campus Discussion" : "Open Community Discussion"}
          >
            <MessageSquare className="w-4 h-4" />
            {unreadDiscussionCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-500 text-white font-extrabold text-[9px] font-mono min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-md">
                {unreadDiscussionCount > 99 ? "99+" : unreadDiscussionCount}
              </span>
            )}
          </button>
        )}

        {/* Community Discussion Sheet */}
        {currentUser && (
          <CommunityDiscussionSheet
            isOpen={isDiscussionOpen}
            onClose={() => setIsDiscussionOpen(false)}
            communityName={selectedCommunity}
            currentUser={currentUser}
          />
        )}

        {/* Bottom Tabbed Navigation */}
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} selectedCommunity={selectedCommunity} />

        {/* Notification Center Overlay */}
        <NotificationCenter
          isOpen={isNotifOpen}
          onClose={() => setIsNotifOpen(false)}
          notifications={notifications}
          onViewReport={(reportId) => {
            handleJumpToIssue(reportId);
            setTimeout(() => {
              const el = document.getElementById(`report-card-${reportId}`);
              if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 300);
          }}
        />

        {/* Usability Feedback Modal */}
        {feedbackReportId && currentUser && (
          <PilotFeedbackModal
            reportId={feedbackReportId}
            uid={currentUser.id}
            role={currentUser.role || "Student"}
            onClose={() => setFeedbackReportId(null)}
          />
        )}
      </div>

      {/* RIGHT SIDEBAR: AI Analysis Intelligence & Coordinator (Desktop/Tablet view only) */}
      <div id="right-sidebar" className="hidden lg:flex lg:w-64 xl:w-72 2xl:w-80 flex-col gap-4 shrink-0 justify-start select-none overflow-y-auto max-h-full pr-1 scrollbar-none">
        
        {/* Gemini AI Vision Box */}
        <div id="sidebar-ai-box" className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200">
          <div className="flex items-center gap-2 mb-4">
            <div className="h-6 w-6 rounded bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white">
              <span className="text-[10px] font-bold">✦</span>
            </div>
            <h3 className="text-sm font-bold text-slate-800">Gemini AI Vision</h3>
          </div>
          
          {isReportsLoading && reports.length === 0 ? (
            <div className="space-y-4 animate-pulse">
              <div className="bg-slate-100 h-16 w-full rounded-xl"></div>
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex justify-between">
                  <div className="bg-slate-150 h-3 w-1/3 rounded"></div>
                  <div className="bg-slate-150 h-3 w-1/4 rounded"></div>
                </div>
                <div className="flex justify-between mt-2">
                  <div className="bg-slate-150 h-3 w-1/4 rounded"></div>
                  <div className="bg-slate-150 h-3 w-1/5 rounded"></div>
                </div>
                <div className="flex justify-between mt-2">
                  <div className="bg-slate-150 h-3 w-1/3 rounded"></div>
                  <div className="bg-slate-150 h-3 w-1/4 rounded"></div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {latestReport ? (
                <div className="text-xs bg-emerald-50/50 border border-emerald-100 p-3.5 rounded-xl">
                  <p className="font-bold text-emerald-800 uppercase tracking-tighter text-[10px]">Latest Diagnostic Scan</p>
                  <p className="mt-1 text-slate-600 leading-relaxed font-medium">
                    {latestReport.summary ? `"${latestReport.summary}"` : `Analyzed "${latestReport.title}" with ${latestReport.confidence || 90}% structural confidence.`}
                  </p>
                </div>
              ) : (
                <div className="text-xs bg-indigo-50 border border-indigo-100 p-3.5 rounded-xl">
                  <p className="font-bold text-indigo-700 uppercase tracking-tighter text-[10px]">AI Diagnostic Status</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    No scan recorded on campus yet. Upload an issue photograph to trigger automatic department categorizations!
                  </p>
                </div>
              )}
              
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Auto-Category</span>
                  <span className="font-bold text-slate-700">{latestReport?.category || "Infrastructure"}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Safety Risk</span>
                  <span className={`font-bold ${latestReport?.severity === "Critical" || latestReport?.severity === "High" ? "text-rose-600 animate-pulse" : "text-slate-700"}`}>
                    {latestReport?.severity || "Moderate-High"}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Rec. Department</span>
                  <span className="font-bold text-slate-700 truncate max-w-[130px]">{latestReport?.responsibleAuthority || "College Administration"}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Campus Admin Contact Block */}
        <div id="sidebar-coordinator-box" className="flex-1 rounded-2xl bg-slate-800 p-5 shadow-sm text-white flex flex-col justify-between min-h-[300px]">
          <div>
            <h3 className="text-sm font-bold mb-4 tracking-tight flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span>
              Campus Admin
            </h3>
            <div className="flex items-center gap-3 mb-5">
              <img 
                src={coordInfo.avatar} 
                alt={coordInfo.name} 
                className="w-11 h-11 rounded-full border-2 border-slate-700 bg-slate-700 object-cover shadow-sm"
              />
              <div>
                <p className="text-xs font-extrabold text-white tracking-tight">{coordInfo.name}</p>
                <p className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold font-mono mt-0.5">
                  Campus Lead • MRECW
                </p>
              </div>
            </div>
            
            <div className="p-3.5 bg-white/5 rounded-xl border border-white/10 shadow-inner">
              <p className="text-[11px] italic text-slate-300 leading-relaxed">
                "{coordInfo.quote}"
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4">
            <div className="flex justify-between items-end mb-2">
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Member Reputation</span>
              <span className="text-xs font-bold text-emerald-400 font-mono">
                {profile ? `${profile.reputationPoints} PTS` : "0 PTS"}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.5)] transition-all duration-500"
                style={{ width: `${profile ? Math.min((profile.reputationPoints / 60) * 100, 100) : 10}%` }}
              ></div>
            </div>
            <p className="mt-1.5 text-[9px] text-slate-400 text-right">
              {profile && profile.reputationPoints >= 60 
                ? "Max Level Achieved 🏆" 
                : `${profile ? 60 - profile.reputationPoints : 60} pts to JanSetu Champion Badge`}
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
