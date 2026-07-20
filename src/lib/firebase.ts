// Intercept all Google/Firebase API calls and proxy them through the Render backend
const originalFetch = window.fetch;
window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
  let url = typeof input === "string" 
    ? input 
    : (input instanceof URL ? input.href : input.url);

  // Bypass proxying for local development on localhost to prevent TLS/ALPN negotiation failures
  const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

  if (!isLocalhost) {
    if (url.includes("identitytoolkit.googleapis.com")) {
      url = url.replace("https://identitytoolkit.googleapis.com", `${window.location.origin}/api/proxy/auth`);
      if (input instanceof Request) {
        return originalFetch(new Request(url, input), init);
      }
      input = url;
    } else if (url.includes("firestore.googleapis.com")) {
      url = url.replace("https://firestore.googleapis.com", `${window.location.origin}/api/proxy/firestore`);
      if (input instanceof Request) {
        return originalFetch(new Request(url, input), init);
      }
      input = url;
    } else if (url.includes("securetoken.googleapis.com")) {
      url = url.replace("https://securetoken.googleapis.com", `${window.location.origin}/api/proxy/token`);
      if (input instanceof Request) {
        return originalFetch(new Request(url, input), init);
      }
      input = url;
    }
  }

  return originalFetch(input, init);
};

import { initializeApp } from "firebase/app";
import { initializeFirestore, getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

// Support custom project overrides via client-side environment variables
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || firebaseConfig.firestoreDatabaseId
};

// Initialize Firebase App
const app = initializeApp({
  apiKey: config.apiKey,
  authDomain: config.authDomain,
  projectId: config.projectId,
  storageBucket: config.storageBucket,
  messagingSenderId: config.messagingSenderId,
  appId: config.appId
});

// Initialize Firestore (with support for custom named database IDs and robust connection settings)
let db: any;
try {
  db = initializeFirestore(app, {
    experimentalAutoDetectLongPolling: true
  }, config.firestoreDatabaseId || "(default)");
} catch (e) {
  console.warn("initializeFirestore with autoDetectLongPolling failed, trying fallback:", e);
  try {
    db = getFirestore(app, config.firestoreDatabaseId || undefined);
  } catch (err2) {
    console.error("Firestore initialization failed completely, using basic app database:", err2);
    db = getFirestore(app);
  }
}

// Initialize Auth
const auth = getAuth(app);

export { app, db, auth };

