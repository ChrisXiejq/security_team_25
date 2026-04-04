import { useRef, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { MapContainer, TileLayer } from "react-leaflet";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import { NavigationProvider } from "./navigation/NavigationContext.jsx";
import Login from "./pages/Login.jsx";
import MapPage from "./pages/MapPage.jsx";
import ChatPanel from "./pages/ChatPanel.jsx";

const AVATAR_KEY = "nav_demo_avatar_data_url";
const previewCenter = [51.52, -0.13];

function TopNavMapPreview() {
  return (
    <MapContainer
      center={previewCenter}
      zoom={11}
      className="top-nav-map"
      zoomControl={false}
      attributionControl={false}
      scrollWheelZoom={false}
      dragging={false}
      doubleClickZoom={false}
      boxZoom={false}
      keyboard={false}
      touchZoom={false}
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    </MapContainer>
  );
}

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function Layout() {
  const { username, logout } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState(() => localStorage.getItem(AVATAR_KEY) || "");
  const avatarInputRef = useRef(null);
  const [chatOpen, setChatOpen] = useState(false);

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

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="brand-slot">
          <span className="brand-mark" />
          <strong>App Name Placeholder</strong>
        </div>
        <div className="top-nav-center">
          <TopNavMapPreview />
        </div>
        <div className="user-section">
          <span className="user-role">User: {username}</span>
          <button
            type="button"
            className="avatar-btn"
            onClick={() => avatarInputRef.current?.click()}
            title="Upload custom avatar"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt={`${username} avatar`} className="avatar-img" />
            ) : (
              <span className="avatar-fallback">{avatarFallback}</span>
            )}
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            className="avatar-input"
            onChange={onPickAvatar}
          />
          <button type="button" onClick={logout} className="ghost-btn top-nav-btn">
            Sign out
          </button>
        </div>
      </header>
      <div className="dashboard-stack">
        <MapPage />
        <ChatPanel isOpen={chatOpen} onToggle={() => setChatOpen((v) => !v)} />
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
