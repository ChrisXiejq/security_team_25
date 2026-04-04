import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import Login from "./pages/Login.jsx";
import MapPage from "./pages/MapPage.jsx";
import ChatPanel from "./pages/ChatPanel.jsx";

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function Layout() {
  const { role, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="brand-slot">
          <span className="brand-mark" />
          <strong>App Name Placeholder</strong>
        </div>
        <div className="user-section">
          <span className="user-role">User: {role}</span>
          <button type="button" onClick={logout} className="ghost-btn top-nav-btn">
            Sign out
          </button>
        </div>
      </header>
      <div className="dashboard-stack">
        <MapPage />
        <ChatPanel />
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
            <Layout />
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
