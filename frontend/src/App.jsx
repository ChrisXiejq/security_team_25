import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import { NavigationProvider } from "./navigation/NavigationContext.jsx";
import Login from "./pages/Login.jsx";
import MapPage from "./pages/MapPage.jsx";
import ChatPanel from "./pages/ChatPanel.jsx";

const AdminTraffic = lazy(() => import("./pages/AdminTraffic.jsx"));

const AVATAR_KEY = "nav_demo_avatar_data_url";

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function AdminOnlyRoute({ children }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}

function Layout() {
  const { username, logout, isAdmin } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState(() => localStorage.getItem(AVATAR_KEY) || "");
  const avatarInputRef = useRef(null);
  const userMenuRef = useRef(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const onPickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      localStorage.setItem(AVATAR_KEY, dataUrl);
      setAvatarUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const avatarFallback = (username?.trim()?.[0] || "U").toUpperCase();

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event) => {
      if (!userMenuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="brand-slot">
          <span className="brand-mark" />
          <strong>App Name Placeholder</strong>
        </div>
        <div className="user-section" ref={userMenuRef}>
          <span className="user-name">{username}</span>
          <button
            type="button"
            className="avatar-btn"
            onClick={() => avatarInputRef.current?.click()}
            title="Change avatar"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt={`${username} avatar`} className="avatar-img" />
            ) : (
              <span className="avatar-fallback">{avatarFallback}</span>
            )}
          </button>
          <button
            type="button"
            className="settings-btn"
            onClick={() => setMenuOpen((v) => !v)}
            title="Open settings"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className="gear-symbol" aria-hidden="true">
              ⚙
            </span>
          </button>
          {menuOpen ? (
            <div className="user-menu" role="menu">
              <div className="menu-user">{username}</div>
              {isAdmin ? (
                <Link
                  to="/admin/traffic"
                  className="menu-item"
                  onClick={() => setMenuOpen(false)}
                  role="menuitem"
                >
                  Traffic &amp; defense
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMenuOpen(false);
                }}
                className="menu-item danger"
              >
                Sign out
              </button>
            </div>
          ) : null}
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            className="avatar-input"
            onChange={onPickAvatar}
          />
        </div>
      </header>
      <div className="dashboard-stack">
        <MapPage />
        <ChatPanel isOpen={chatOpen} onOpen={() => setChatOpen(true)} onClose={() => setChatOpen(false)} />
      </div>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <NavigationProvider>
              <Layout />
            </NavigationProvider>
          </PrivateRoute>
        }
      />
      <Route
        path="/admin/traffic"
        element={
          <PrivateRoute>
            <AdminOnlyRoute>
              <Suspense fallback={<div className="p-6 text-slate-400">Loading traffic dashboard…</div>}>
                <AdminTraffic />
              </Suspense>
            </AdminOnlyRoute>
          </PrivateRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
