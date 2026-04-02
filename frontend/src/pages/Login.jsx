import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";

const styles = {
  wrap: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    background: "#16181c",
    borderRadius: 12,
    padding: 32,
    border: "1px solid #2f3336",
  },
  title: { margin: "0 0 8px", fontSize: 22 },
  sub: { margin: "0 0 24px", color: "#71767b", fontSize: 14 },
  label: { display: "block", marginBottom: 6, fontSize: 13, color: "#e7e9ea" },
  input: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #2f3336",
    background: "#0f1419",
    color: "#e7e9ea",
    marginBottom: 16,
  },
  btn: {
    width: "100%",
    padding: "12px 16px",
    borderRadius: 9999,
    border: "none",
    background: "#1d9bf0",
    color: "#fff",
    fontWeight: 600,
  },
  err: { color: "#f4212e", fontSize: 14, marginTop: 12 },
  hint: { marginTop: 20, fontSize: 12, color: "#71767b", lineHeight: 1.5 },
};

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
    <div style={styles.wrap}>
      <div style={styles.card}>
        <h1 style={styles.title}>Navigation demo</h1>
        <p style={styles.sub}>JWT auth · coursework lab (intentional vulnerabilities)</p>
        <form onSubmit={onSubmit}>
          <label style={styles.label}>Username</label>
          <input
            style={styles.input}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
          <label style={styles.label}>Password</label>
          <input
            style={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button type="submit" style={styles.btn}>
            Sign in
          </button>
        </form>
        {error ? <p style={styles.err}>{error}</p> : null}
        <p style={styles.hint}>
          Demo: alice / alice123 (user), admin / admin123 (admin). Login has no rate limiting for brute-force
          coursework.
        </p>
      </div>
    </div>
  );
}
