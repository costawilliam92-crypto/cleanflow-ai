import { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";
import Inbox from "./pages/Inbox";
import QuoteGenerator from "./pages/QuoteGenerator";
import Clients from "./pages/Clients";
import Settings from "./pages/Settings";
import Schedule from "./pages/Schedule";
import Payments from "./pages/Payments";
import Admin from "./pages/Admin";
import Team from "./pages/Team";
import Layout from "./components/Layout";
import { UserProfile } from "./types";

const OWNER_UID = "t5POwSZuzkRnHKZEwoXtClJ3yje2";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const docRef = doc(db, "users", firebaseUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        } else {
          setProfile({
            uid: firebaseUser.uid,
            email: firebaseUser.email || "",
            onboarded: false,
          });
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-zinc-900 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route 
          path="/login" 
          element={user ? <Navigate to="/" /> : <Login />} 
        />
        
        <Route
          path="/"
          element={
            user ? (
              profile?.onboarded ? (
                <Layout>
                  <Dashboard />
                </Layout>
              ) : (
                <Navigate to="/onboarding" />
              )
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/onboarding"
          element={
            user ? (
              profile?.onboarded ? <Navigate to="/" /> : <Onboarding onComplete={() => setProfile(prev => prev ? {...prev, onboarded: true} : null)} />
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/inbox"
          element={
            user ? (
              <Layout>
                <Inbox />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/quotes"
          element={
            user ? (
              <Layout>
                <QuoteGenerator />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/clients"
          element={
            user ? (
              <Layout>
                <Clients />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/settings"
          element={
            user ? (
              <Layout>
                <Settings />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/schedule"
          element={
            user ? (
              <Layout>
                <Schedule />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/payments"
          element={
            user ? (
              <Layout>
                <Payments />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/team"
          element={
            user ? (
              <Layout>
                <Team />
              </Layout>
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        {/* Owner-only admin route */}
        <Route
          path="/admin"
          element={
            user ? (
              user.uid === OWNER_UID ? <Admin /> : <Navigate to="/" />
            ) : (
              <Navigate to="/login" />
            )
          }
        />
      </Routes>
    </Router>
  );
}
