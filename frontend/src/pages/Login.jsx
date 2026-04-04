import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";

export default function Login() {
  const [username, setUsername] = useState("alice");
  const [password, setPassword] = useState("alice123");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/auth/login", { username, password });
      login(data.access_token, data.role);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Login failed");
    }
  };

  return (
    <div className="login-page">
      <div className="login-card reveal reveal-delay-1">
        <p className="eyebrow">ELEC0138: Security and Privacy team 25</p>
        <h1>App Name Placeholder</h1>
        <p className="login-subtitle">
          A smart navigation app with AI route assistance, safe-point awareness, and interactive place exploration.
        </p>

        <form onSubmit={onSubmit} className="login-form">
          <label className="form-label">Username</label>
          <input
            className="text-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
          <label className="form-label">Password</label>
          <input
            className="text-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button type="submit" className="primary-btn">
            Sign in
          </button>
        </form>
        {error ? <p className="error-text">{error}</p> : null}

        <div className="credential-hint">
          <p>Demo users: alice / alice123 and admin / admin123.</p>
        </div>
      </div>
    </div>
  );
}
