import React, { useState, useEffect } from "react";
import { 
  User, 
  Mail, 
  Lock, 
  Phone, 
  MapPin, 
  ShieldAlert, 
  ArrowRight, 
  Sparkles, 
  CheckCircle, 
  Loader2,
  LockKeyhole,
  Info,
  GraduationCap,
  BookOpen,
  Users,
  ShieldCheck,
  Building
} from "lucide-react";
import { UserProfile } from "../types";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";

const getCommunityDisplayName = (comm: string) => {
  return comm === "MRECW" ? "Malla Reddy Engineering College for Women" : comm;
};

const AVAILABLE_CAMPUSES = [
  { id: "MRECW", name: "Malla Reddy Engineering College for Women" }
];

interface AuthScreenProps {
  onAuthSuccess: (profile: UserProfile) => void;
  availableCommunities: string[];
  initialProfile?: UserProfile | null;
}

type ScreenType = "login" | "signup" | "forgot" | "onboarding" | "welcome";

export default function AuthScreen({ onAuthSuccess, availableCommunities, initialProfile }: AuthScreenProps) {
  const [screen, setScreen] = useState<ScreenType>(() => {
    if (initialProfile) {
      return initialProfile.selectedCommunity ? "welcome" : "onboarding";
    }
    return "login";
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [campus, setCampus] = useState("MRECW");
  const [role, setRole] = useState<"Student" | "Faculty" | "Staff" | "Campus Admin" | "">("");
  const [rollNumber, setRollNumber] = useState("");
  const [accommodation, setAccommodation] = useState("");
  const [hostelBlockName, setHostelBlockName] = useState("");
  const [secretCode, setSecretCode] = useState("");

  // Onboarding complete state
  const [assignedCommunity, setAssignedCommunity] = useState(() => initialProfile?.selectedCommunity || "");
  const [registeredProfile, setRegisteredProfile] = useState<UserProfile | null>(() => initialProfile || null);

  // Onboarding selection state
  const [onboardingCampus, setOnboardingCampus] = useState("MRECW");
  const [onboardingRole, setOnboardingRole] = useState<"Student" | "Faculty" | "Staff" | "Campus Admin" | "">("");
  const [onboardingRollNumber, setOnboardingRollNumber] = useState("");
  const [onboardingAccommodation, setOnboardingAccommodation] = useState("");
  const [onboardingHostelBlockName, setOnboardingHostelBlockName] = useState("");
  const [onboardingSecretCode, setOnboardingSecretCode] = useState("");
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  const handleRoleChange = (newRole: "Student" | "Faculty" | "Staff" | "Campus Admin" | "") => {
    setRole(newRole);
    if (newRole !== "Student") {
      setRollNumber("");
      setAccommodation("");
      setHostelBlockName("");
    }
  };

  const handleOnboardingRoleChange = (newRole: "Student" | "Faculty" | "Staff" | "Campus Admin" | "") => {
    setOnboardingRole(newRole);
    if (newRole !== "Student") {
      setOnboardingRollNumber("");
      setOnboardingAccommodation("");
      setOnboardingHostelBlockName("");
    }
  };

  // Sync with initialProfile changes (e.g. mount or logout)
  useEffect(() => {
    if (initialProfile) {
      setRegisteredProfile(initialProfile);
      setAssignedCommunity(initialProfile.selectedCommunity || "");
      setScreen(initialProfile.selectedCommunity ? "welcome" : "onboarding");
    } else {
      setRegisteredProfile(null);
      setAssignedCommunity("");
      setScreen("login");
    }
  }, [initialProfile]);

  // Auto-redirect from welcome screen after 2 seconds
  useEffect(() => {
    if (screen === "welcome" && registeredProfile) {
      const timer = setTimeout(() => {
        onAuthSuccess(registeredProfile);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [screen, registeredProfile, onAuthSuccess]);



  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      } catch (err: any) {
        // Self-healing bootstrap for default demo users
        const isDemoCitizen = email === "citizen@jansetu.org" && password === "citizen";
        const isDemoCoordinator = email === "coordinator@jansetu.org" && password === "coordinator";
        
        if (isDemoCitizen || isDemoCoordinator) {
          userCredential = await createUserWithEmailAndPassword(auth, email, password);
          
          // Seed the profile for this demo user immediately
           const demoProfile: UserProfile = isDemoCitizen ? {
            id: userCredential.user.uid,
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
            badge: "Community Guardian",
            reportsSubmittedCount: 6,
            verificationsCount: 18,
            communityContributionsCount: 24,
            avatar: "https://api.dicebear.com/7.x/pixel-art/svg?seed=ArunKumar"
          } : {
            id: userCredential.user.uid,
            name: "Suresh Reddy",
            email: "coordinator@jansetu.org",
            mobile: "+91 99000 88001",
            selectedCommunity: "MRECW",
            campus: "MRECW",
            role: "Campus Admin",
            isCoordinator: true,
            reputationPoints: 150,
            badge: "JanSetu Champion",
            reportsSubmittedCount: 12,
            verificationsCount: 42,
            communityContributionsCount: 84,
            avatar: "https://api.dicebear.com/7.x/pixel-art/svg?seed=SureshReddy"
          };

          await setDoc(doc(db, "users", userCredential.user.uid), demoProfile);
          await setDoc(doc(db, "users", userCredential.user.uid, "private", "info"), {
            email,
            mobile: demoProfile.mobile,
            createdAt: new Date().toISOString()
          });
        } else {
          throw err;
        }
      }

      const uid = userCredential.user.uid;
      let profileData: UserProfile;
      
      try {
        const profileSnap = await getDoc(doc(db, "users", uid));
        if (profileSnap.exists()) {
          profileData = profileSnap.data() as UserProfile;
        } else {
          // Fallback profile if Firestore is desynced
          profileData = {
            id: uid,
            name: email.split("@")[0],
            email,
            selectedCommunity: "",
            isCoordinator: email.includes("coordinator"),
            reputationPoints: email.includes("coordinator") ? 120 : 10,
            badge: "Civic Reporter",
            reportsSubmittedCount: 0,
            verificationsCount: 0,
            communityContributionsCount: 0,
            avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(uid)}`
          };
          try {
            await setDoc(doc(db, "users", uid), profileData);
          } catch (writeErr) {
            console.warn("Failed to write fallback profile to Firestore:", writeErr);
          }
        }
      } catch (firestoreErr: any) {
        console.warn("AuthScreen getDoc failed (possibly offline), trying REST API fallback:", firestoreErr);
        try {
          const apiRes = await fetch(`/api/profile/${uid}`);
          if (apiRes.ok) {
            profileData = await apiRes.json() as UserProfile;
          } else {
            throw firestoreErr;
          }
        } catch (apiErr) {
          console.warn("REST API fallback failed too, using offline-ready state:", apiErr);
          const cached = localStorage.getItem(`jansetu_profile_${uid}`);
          if (cached) {
            profileData = JSON.parse(cached) as UserProfile;
          } else {
            profileData = {
              id: uid,
              name: email.split("@")[0],
              email,
              selectedCommunity: "", // allow selecting community in onboarding
              isCoordinator: email.includes("coordinator"),
              reputationPoints: email.includes("coordinator") ? 120 : 10,
              badge: "Civic Reporter",
              reportsSubmittedCount: 0,
              verificationsCount: 0,
              communityContributionsCount: 0,
              avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(uid)}`
            };
          }
        }
      }

      setRegisteredProfile(profileData);
      if (profileData.selectedCommunity) {
        setAssignedCommunity(profileData.selectedCommunity);
        setScreen("welcome");
      } else {
        setScreen("onboarding");
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/invalid-credential" || err.code === "auth/user-not-found" || err.code === "auth/wrong-password") {
        setError("Invalid email or password credentials.");
      } else {
        setError(err.message || "Authentication failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName || !email || !password || !confirmPassword || !mobile || !campus || !role) {
      setError("All fields are mandatory.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (role === "Campus Admin") {
      const expectedSecret = import.meta.env.VITE_ADMIN_SECRET || "MRECWADMIN26";
      if (secretCode !== expectedSecret) {
        setError("Invalid Admin Access Code");
        return;
      }
    }

    if (role === "Student") {
      if (!rollNumber.trim()) {
        setError("Roll Number is required.");
        return;
      }
      if (!accommodation) {
        setError("Accommodation selection is required.");
        return;
      }
    }

    setLoading(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      const userProfile: UserProfile = {
        id: uid,
        uid: uid,
        name: fullName,
        email,
        mobile,
        location: campus,
        selectedCommunity: campus,
        isCoordinator: role === "Campus Admin",
        reputationPoints: role === "Campus Admin" ? 150 : 10,
        badge: role === "Campus Admin" ? "JanSetu Champion" : "Civic Reporter",
        reportsSubmittedCount: 0,
        verificationsCount: 0,
        communityContributionsCount: 0,
        avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(fullName)}`,
        campus,
        role: role as any,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        ...(role === "Student" ? {
          rollNumber,
          accommodation: accommodation as any,
          hostelBlockName: accommodation === "Hosteller" && hostelBlockName.trim() ? hostelBlockName.trim() : ""
        } : {})
      };

      // Filter out any undefined fields to prevent Firestore validation issues
      const cleanUserProfile: any = {};
      Object.entries(userProfile).forEach(([key, val]) => {
        if (val !== undefined) {
          cleanUserProfile[key] = val;
        }
      });

      await setDoc(doc(db, "users", uid), cleanUserProfile);
      
      if (role === "Campus Admin") {
        await setDoc(doc(db, "admins", uid), {
          uid,
          email,
          role: "Campus Admin",
          createdAt: new Date().toISOString()
        });
      }

      await setDoc(doc(db, "users", uid, "private", "info"), {
        email,
        mobile,
        createdAt: new Date().toISOString()
      });

      setRegisteredProfile(userProfile);
      setAssignedCommunity(userProfile.selectedCommunity);
      setScreen("welcome");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError("This email address is already in use.");
      } else if (err.code === "auth/weak-password") {
        setError("Password should be at least 6 characters.");
      } else {
        setError(err.message || "Failed to register account.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Please specify your email.");
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      await sendPasswordResetEmail(auth, email);
      setInfoMessage("Password reset email successfully sent. Please check your inbox!");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to dispatch reset email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="auth-screen-root" className="flex flex-col h-full min-h-full w-full bg-slate-50/50 overflow-y-auto">
      
      {/* Top Navigation Header */}
      <header className="flex justify-between items-center w-full px-6 h-16 bg-white border-b border-slate-100 z-50 shrink-0">
        <h1 className="font-display text-xl font-extrabold text-primary tracking-tight">JanSetu</h1>
        <button className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-50 transition-colors text-slate-400 hover:text-slate-600">
          <Info className="w-5 h-5" />
        </button>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex flex-col px-6 pb-12 pt-4 max-w-md w-full mx-auto justify-center">

        {/* Campus Header Badge */}
        <div className="flex items-center justify-center gap-1.5 bg-emerald-50 border border-emerald-100 rounded-2xl px-4 py-2 mb-4 text-xs font-bold text-emerald-850 shadow-3xs select-none">
          <span className="text-emerald-600 text-sm">📍</span>
          <span className="text-center font-display leading-tight">Malla Reddy Engineering College for Women</span>
        </div>

        {/* Floating Hero Illustration Area (Shown for login, signup, and forgot screens) */}
        {screen !== "welcome" && (
          <div className="relative w-full aspect-[4/3] max-w-[240px] mx-auto mb-6 flex items-center justify-center shrink-0">
            <div className="absolute inset-0 bg-primary/10 rounded-full blur-3xl transform -translate-y-4"></div>
            <img 
              referrerPolicy="no-referrer" 
              className="w-full h-full object-contain relative z-10 float-animation" 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuBlDCzt-TbTzFEICvVEssJsZleL2ICHOPWhFcii8jkNz_Mntr4oSQL7BhtJwG-32V90AC10QTerAKeTK54uRmfysF_p8J0UJMuuKcqT0gtxcbjXFoLWOPuXQiMi8zBVkbEFv_B--6gnTh9vnTtz4-EHKbkKIysUoUiI3Ns5LlHXNhXPIcAcluzIhUji1Pg_RxXxCPmYuhvB9ODCPm-2OG1zgRueanbMFyIJty-A96gUIhUwFxo7hX69vyXHRFfGPk6i12L4Z18D8oM6" 
              alt="JanSetu Campus Illustration" 
            />
          </div>
        )}

        {/* Screen Views Router */}
        <div id="auth-card-body" className="w-full">

          {/* 1. LOGIN SCREEN */}
          {screen === "login" && (
            <form id="auth-login-form" onSubmit={handleLogin} className="space-y-5">
              <div className="text-center mb-5">
                <h2 className="font-display text-2xl font-black text-slate-800 tracking-tight">MRECW Campus Portal</h2>
                <p className="font-sans text-xs text-slate-400 mt-1.5 leading-relaxed px-4">
                  Connect with campus administration and members to build a clean, safe campus environment.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-semibold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-3.5">
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    id="login-email"
                    type="email"
                    placeholder="Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>

                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="login-password"
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end text-right">
                <button
                  id="forgot-password-trigger"
                  type="button"
                  onClick={() => { setScreen("forgot"); setError(null); }}
                  className="text-xs font-bold text-primary hover:underline transition-colors"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                id="login-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full h-14 rounded-full bg-primary hover:bg-primary/95 text-white font-display font-extrabold text-xs tracking-wider transition-all shadow-sm hover:shadow-md hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "SIGN IN"}
              </button>

              <div className="p-4 bg-slate-100/70 rounded-2xl border border-slate-200/50 mt-5">
                <p className="text-[10px] text-slate-500 font-mono font-medium leading-relaxed">
                  💡 <strong>Demo Credentials:</strong><br />
                  • Member: <code className="bg-slate-200/80 px-1.5 py-0.5 rounded font-bold text-slate-700">citizen@jansetu.org</code> / <code className="bg-slate-200/80 px-1.5 py-0.5 rounded font-bold text-slate-700">citizen</code><br />
                  • Campus Admin: <code className="bg-slate-200/80 px-1.5 py-0.5 rounded font-bold text-slate-700">coordinator@jansetu.org</code> / <code className="bg-slate-200/80 px-1.5 py-0.5 rounded font-bold text-slate-700">coordinator</code>
                </p>
              </div>
            </form>
          )}

          {screen === "signup" && (
            <form id="auth-signup-form" onSubmit={handleSignup} className="space-y-4">
              <div className="text-center mb-4">
                <h2 className="font-display text-2xl font-black text-slate-800 tracking-tight">Create Account</h2>
                <p className="font-sans text-xs text-slate-400 mt-1">Join JanSetu to coordinate campus issues resolution.</p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-semibold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span className="leading-tight">{error}</span>
                </div>
              )}

              <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1 no-scrollbar">
                {/* Full Name */}
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    id="signup-name"
                    type="text"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>

                {/* Email */}
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    id="signup-email"
                    type="email"
                    placeholder="Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>

                {/* Mobile Number */}
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input
                    id="signup-mobile"
                    type="tel"
                    placeholder="Mobile Number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>

                {/* Password */}
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="signup-password"
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>

                {/* Confirm Password */}
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="signup-confirm-password"
                    type="password"
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                    required
                  />
                </div>

                {/* Role Selection (Bento Cards) */}
                <div className="space-y-2.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">My Role Selection</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Student */}
                    <button
                      id="role-student-select"
                      type="button"
                      onClick={() => { handleRoleChange("Student"); setError(null); }}
                      className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                        role === "Student" ? "border-primary bg-primary/5 shadow-3xs" : "border-slate-200"
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                        role === "Student" ? "bg-primary text-white" : "bg-slate-100 text-slate-500"
                      }`}>
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <div className="flex-grow">
                        <h3 className="font-display text-xs font-extrabold text-slate-800">Student</h3>
                        <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Report campus/hostel issues.</p>
                      </div>
                      {role === "Student" && (
                        <div className="absolute top-2 right-2 text-primary">
                          <CheckCircle className="w-4 h-4 text-primary" />
                        </div>
                      )}
                    </button>

                    {/* Faculty */}
                    <button
                      id="role-faculty-select"
                      type="button"
                      onClick={() => { handleRoleChange("Faculty"); setError(null); }}
                      className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                        role === "Faculty" ? "border-primary bg-primary/5 shadow-3xs" : "border-slate-200"
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                        role === "Faculty" ? "bg-primary text-white" : "bg-slate-100 text-slate-500"
                      }`}>
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div className="flex-grow">
                        <h3 className="font-display text-xs font-extrabold text-slate-800">Faculty</h3>
                        <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Flag academic area concerns.</p>
                      </div>
                      {role === "Faculty" && (
                        <div className="absolute top-2 right-2 text-primary">
                          <CheckCircle className="w-4 h-4 text-primary" />
                        </div>
                      )}
                    </button>

                    {/* Staff */}
                    <button
                      id="role-staff-select"
                      type="button"
                      onClick={() => { handleRoleChange("Staff"); setError(null); }}
                      className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                        role === "Staff" ? "border-primary bg-primary/5 shadow-3xs" : "border-slate-200"
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                        role === "Staff" ? "bg-primary text-white" : "bg-slate-100 text-slate-500"
                      }`}>
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="flex-grow">
                        <h3 className="font-display text-xs font-extrabold text-slate-800">Staff</h3>
                        <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Report maintenance concerns.</p>
                      </div>
                      {role === "Staff" && (
                        <div className="absolute top-2 right-2 text-primary">
                          <CheckCircle className="w-4 h-4 text-primary" />
                        </div>
                      )}
                    </button>

                    {/* Campus Admin */}
                    <button
                      id="role-admin-select"
                      type="button"
                      onClick={() => { handleRoleChange("Campus Admin"); setError(null); }}
                      className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                        role === "Campus Admin" ? "border-tertiary bg-tertiary/5 shadow-3xs" : "border-slate-200"
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                        role === "Campus Admin" ? "bg-tertiary text-white" : "bg-slate-100 text-slate-500"
                      }`}>
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="flex-grow">
                        <h3 className="font-display text-xs font-extrabold text-slate-800">Campus Admin</h3>
                        <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Resolve reports and manage settings.</p>
                      </div>
                      {role === "Campus Admin" && (
                        <div className="absolute top-2 right-2 text-tertiary">
                          <CheckCircle className="w-4 h-4 text-tertiary" />
                        </div>
                      )}
                    </button>
                  </div>
                </div>

                {/* Student Details (Roll Number & Accommodation) */}
                {role === "Student" && (
                  <div className="space-y-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/60 mt-2">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider font-display">Student Profile Details</h4>
                    
                    {/* Roll Number */}
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        id="signup-roll-number"
                        type="text"
                        placeholder="Roll Number (e.g. 21H11A0501)"
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                        required
                      />
                    </div>

                    {/* Accommodation Dropdown */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Accommodation (Mandatory)</label>
                      <select
                        id="signup-accommodation-select"
                        value={accommodation}
                        onChange={(e) => {
                          setAccommodation(e.target.value);
                          if (e.target.value !== "Hosteller") {
                            setHostelBlockName("");
                          }
                        }}
                        className="w-full text-xs font-semibold bg-white border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-slate-700"
                        required
                      >
                        <option value="">Select Accommodation...</option>
                        <option value="Day Scholar">Day Scholar</option>
                        <option value="Hosteller">Hosteller</option>
                      </select>
                    </div>

                    {/* Hostel Block Name */}
                    {accommodation === "Hosteller" && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Hostel Name / Block (Optional)</label>
                        <input
                          id="signup-hostel-block"
                          type="text"
                          placeholder="e.g. Block A, Saraswati Hostel"
                          value={hostelBlockName}
                          onChange={(e) => setHostelBlockName(e.target.value)}
                          className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                        />
                      </div>
                    )}
                  </div>
                )}

                {role === "Campus Admin" && (
                  <div className="space-y-1 mt-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Secret Access Code (Mandatory)</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        id="signup-secret-code"
                        type="password"
                        placeholder="Enter Admin Secret Code"
                        value={secretCode}
                        onChange={(e) => setSecretCode(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                id="signup-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full h-14 rounded-full bg-primary hover:bg-primary/95 text-white font-display font-extrabold text-xs tracking-wider transition-all shadow-sm hover:shadow-md hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "CREATE ACCOUNT"}
              </button>
            </form>
          )}

          {/* 3. FORGOT PASSWORD */}
          {screen === "forgot" && (
            <form id="auth-forgot-form" onSubmit={handleForgotPassword} className="space-y-5">
              <div className="text-center mb-5">
                <h2 className="font-display text-2xl font-black text-slate-800 tracking-tight">Reset Password</h2>
                <p className="font-sans text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Enter your registered email address and we will dispatch password recovery instructions.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-semibold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {infoMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  id="forgot-email"
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                  required
                />
              </div>

              <button
                id="forgot-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full h-14 rounded-full bg-primary hover:bg-primary/95 text-white font-display font-extrabold text-xs tracking-wider transition-all shadow-sm hover:shadow-md hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "RESET MY PASSWORD"}
              </button>

              <div className="text-center">
                <button
                  id="back-to-login"
                  type="button"
                  onClick={() => { setScreen("login"); setError(null); setInfoMessage(null); }}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
                >
                  Back to Login
                </button>
              </div>
            </form>
          )}

          {/* ONBOARDING SCREEN (Step 2) */}
          {screen === "onboarding" && (
            <div id="auth-onboarding-step" className="space-y-5 py-2 max-h-[480px] overflow-y-auto pr-1 no-scrollbar">
              <div className="text-center">
                <h2 className="font-display text-2xl font-black text-slate-800 tracking-tight">
                  Complete Your Profile
                </h2>
                <p className="font-sans text-xs text-slate-400 mt-1">
                  Select your role to connect with your campus portal.
                </p>
              </div>

              {onboardingError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-semibold">
                  {onboardingError}
                </div>
              )}

              {/* Role Selection (Bento Cards) */}
              <div className="space-y-2.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">My Role Selection</label>
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Student */}
                  <button
                    id="onboarding-role-student-select"
                    type="button"
                    onClick={() => { handleOnboardingRoleChange("Student"); setOnboardingError(null); }}
                    className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                      onboardingRole === "Student" ? "border-primary bg-primary/5 shadow-3xs" : "border-slate-200"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                      onboardingRole === "Student" ? "bg-primary text-white" : "bg-slate-100 text-slate-500"
                    }`}>
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-display text-xs font-extrabold text-slate-800">Student</h3>
                      <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Report campus/hostel issues.</p>
                    </div>
                    {onboardingRole === "Student" && (
                      <div className="absolute top-2 right-2 text-primary">
                        <CheckCircle className="w-4 h-4 text-primary" />
                      </div>
                    )}
                  </button>

                  {/* Faculty */}
                  <button
                    id="onboarding-role-faculty-select"
                    type="button"
                    onClick={() => { handleOnboardingRoleChange("Faculty"); setOnboardingError(null); }}
                    className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                      onboardingRole === "Faculty" ? "border-primary bg-primary/5 shadow-3xs" : "border-slate-200"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                      onboardingRole === "Faculty" ? "bg-primary text-white" : "bg-slate-100 text-slate-500"
                    }`}>
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-display text-xs font-extrabold text-slate-800">Faculty</h3>
                      <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Flag academic area concerns.</p>
                    </div>
                    {onboardingRole === "Faculty" && (
                      <div className="absolute top-2 right-2 text-primary">
                        <CheckCircle className="w-4 h-4 text-primary" />
                      </div>
                    )}
                  </button>

                  {/* Staff */}
                  <button
                    id="onboarding-role-staff-select"
                    type="button"
                    onClick={() => { handleOnboardingRoleChange("Staff"); setOnboardingError(null); }}
                    className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                      onboardingRole === "Staff" ? "border-primary bg-primary/5 shadow-3xs" : "border-slate-200"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                      onboardingRole === "Staff" ? "bg-primary text-white" : "bg-slate-100 text-slate-500"
                    }`}>
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-display text-xs font-extrabold text-slate-800">Staff</h3>
                      <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Report maintenance concerns.</p>
                    </div>
                    {onboardingRole === "Staff" && (
                      <div className="absolute top-2 right-2 text-primary">
                        <CheckCircle className="w-4 h-4 text-primary" />
                      </div>
                    )}
                  </button>

                  {/* Campus Admin */}
                  <button
                    id="onboarding-role-admin-select"
                    type="button"
                    onClick={() => { handleOnboardingRoleChange("Campus Admin"); setOnboardingError(null); }}
                    className={`group relative flex flex-col p-3 bg-white border rounded-xl transition-all duration-300 hover:shadow-xs active:scale-95 text-left cursor-pointer ${
                      onboardingRole === "Campus Admin" ? "border-tertiary bg-tertiary/5 shadow-3xs" : "border-slate-200"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 shrink-0 ${
                      onboardingRole === "Campus Admin" ? "bg-tertiary text-white" : "bg-slate-100 text-slate-500"
                    }`}>
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-display text-xs font-extrabold text-slate-800">Campus Admin</h3>
                      <p className="font-sans text-[9px] text-slate-400 leading-tight mt-0.5">Resolve reports and manage settings.</p>
                    </div>
                    {onboardingRole === "Campus Admin" && (
                      <div className="absolute top-2 right-2 text-tertiary">
                        <CheckCircle className="w-4 h-4 text-tertiary" />
                      </div>
                    )}
                  </button>
                </div>
              </div>

              {/* Student Details (Roll Number & Accommodation) */}
              {onboardingRole === "Student" && (
                <div className="space-y-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/60 mt-2">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider font-display">Student Profile Details</h4>
                  
                  {/* Roll Number */}
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                      <User className="w-4 h-4" />
                    </span>
                    <input
                      id="onboarding-roll-number"
                      type="text"
                      placeholder="Roll Number (e.g. 21H11A0501)"
                      value={onboardingRollNumber}
                      onChange={(e) => setOnboardingRollNumber(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                      required
                    />
                  </div>

                  {/* Accommodation Dropdown */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Accommodation (Mandatory)</label>
                    <select
                      id="onboarding-accommodation-select"
                      value={onboardingAccommodation}
                      onChange={(e) => {
                        setOnboardingAccommodation(e.target.value);
                        if (e.target.value !== "Hosteller") {
                          setOnboardingHostelBlockName("");
                        }
                      }}
                      className="w-full text-xs font-semibold bg-white border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-slate-700"
                      required
                    >
                      <option value="">Select Accommodation...</option>
                      <option value="Day Scholar">Day Scholar</option>
                      <option value="Hosteller">Hosteller</option>
                    </select>
                  </div>

                  {/* Hostel Block Name */}
                  {onboardingAccommodation === "Hosteller" && (
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Hostel Name / Block (Optional)</label>
                      <input
                        id="onboarding-hostel-block"
                        type="text"
                        placeholder="e.g. Block A, Saraswati Hostel"
                        value={onboardingHostelBlockName}
                        onChange={(e) => setOnboardingHostelBlockName(e.target.value)}
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                      />
                    </div>
                  )}
                </div>
              )}

              {onboardingRole === "Campus Admin" && (
                <div className="space-y-1 mt-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Secret Access Code (Mandatory)</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      id="onboarding-secret-code"
                      type="password"
                      placeholder="Enter Admin Secret Code"
                      value={onboardingSecretCode}
                      onChange={(e) => setOnboardingSecretCode(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary hover:border-slate-300 transition-all shadow-3xs"
                      required
                    />
                  </div>
                </div>
              )}

            {/* Submit Button */}
            <div className="mt-4">
              <button
                type="button"
                onClick={async () => {
                  if (!onboardingCampus) {
                    setOnboardingError("Please select a campus.");
                    return;
                  }
                  if (!onboardingRole) {
                    setOnboardingError("Please select a role.");
                    return;
                  }
                  if (onboardingRole === "Campus Admin") {
                    const expectedSecret = import.meta.env.VITE_ADMIN_SECRET || "MRECWADMIN26";
                    if (onboardingSecretCode !== expectedSecret) {
                      setOnboardingError("Invalid Admin Access Code");
                      return;
                    }
                  }
                  if (onboardingRole === "Student") {
                    if (!onboardingRollNumber.trim()) {
                      setOnboardingError("Roll Number is required for students.");
                      return;
                    }
                    if (!onboardingAccommodation) {
                      setOnboardingError("Accommodation is required for students.");
                      return;
                    }
                  }

                  if (!registeredProfile) return;
                  setLoading(true);
                  setOnboardingError(null);
                  try {
                    const userRef = doc(db, "users", registeredProfile.id);
                    const updateData: any = {
                      campus: onboardingCampus,
                      role: onboardingRole,
                      selectedCommunity: onboardingCampus,
                      location: onboardingCampus,
                      isCoordinator: onboardingRole === "Campus Admin",
                      reputationPoints: onboardingRole === "Campus Admin" ? 150 : 10,
                      badge: onboardingRole === "Campus Admin" ? "JanSetu Champion" : "Civic Reporter",
                      lastLogin: new Date().toISOString()
                    };
                    if (onboardingRole === "Student") {
                      updateData.rollNumber = onboardingRollNumber;
                      updateData.accommodation = onboardingAccommodation;
                      updateData.hostelBlockName = onboardingAccommodation === "Hosteller" && onboardingHostelBlockName.trim() ? onboardingHostelBlockName.trim() : "";
                    }

                    // Filter out any undefined fields to prevent Firestore validation issues
                    const cleanUpdateData: any = {};
                    Object.entries(updateData).forEach(([key, val]) => {
                      if (val !== undefined) {
                        cleanUpdateData[key] = val;
                      }
                    });

                    await updateDoc(userRef, cleanUpdateData);

                    if (onboardingRole === "Campus Admin") {
                      await setDoc(doc(db, "admins", registeredProfile.id), {
                        uid: registeredProfile.id,
                        email: registeredProfile.email || "",
                        role: "Campus Admin",
                        createdAt: new Date().toISOString()
                      });
                    }
                    
                    const updatedProfile = { 
                      ...registeredProfile, 
                      ...updateData
                    };
                    setRegisteredProfile(updatedProfile);
                    setAssignedCommunity(onboardingCampus);
                    setScreen("welcome");
                  } catch (err: any) {
                    console.error("Error saving onboarding details:", err);
                    setOnboardingError("Failed to update profile. Please try again.");
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={loading || !onboardingCampus || !onboardingRole}
                className="w-full h-12 bg-primary hover:bg-primary/95 text-white font-display font-extrabold text-xs tracking-wider rounded-full shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:scale-100"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <span>CONFIRM & CONTINUE</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

          {/* 4. ONBOARDING WELCOME SCREEN */}
          {screen === "welcome" && registeredProfile && (
            <div id="auth-welcome-step" className="text-center space-y-6 py-8">
              <div className="text-4xl">🎓</div>

              <div className="space-y-2">
                <h2 className="font-display text-xs font-bold text-slate-400 uppercase tracking-widest leading-none">
                  Welcome {registeredProfile.role || (registeredProfile.isCoordinator ? "Campus Admin" : "Member")}
                </h2>
                <h1 className="font-display text-2xl font-black text-slate-800 tracking-tight">
                  Malla Reddy Engineering College for Women
                </h1>
                <p className="font-sans text-xs italic text-slate-500 font-medium">
                  Connecting you with your campus.
                </p>
              </div>

              <div className="flex flex-col items-center justify-center gap-2 pt-4">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="text-[10px] font-mono text-slate-400 font-semibold uppercase tracking-wider">
                  Entering Portal...
                </span>
              </div>
            </div>
          )}

        </div>

        {/* Auth Screen Footer Toggler */}
        {screen !== "welcome" && screen !== "onboarding" && (
          <div id="auth-footer" className="text-center border-t border-slate-200/50 pt-5 mt-8 shrink-0">
            {screen === "login" ? (
              <p className="text-xs text-slate-400 font-semibold">
                New to JanSetu?{" "}
                <button
                  id="toggle-signup"
                  onClick={() => { setScreen("signup"); setError(null); }}
                  className="text-primary hover:underline font-bold cursor-pointer"
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-400 font-semibold">
                Already registered?{" "}
                <button
                  id="toggle-login"
                  onClick={() => { setScreen("login"); setError(null); }}
                  className="text-primary hover:underline font-bold cursor-pointer"
                >
                  Sign in here
                </button>
              </p>
            )}
          </div>
        )}

      </main>

    </div>
  );
}
