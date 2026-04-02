import { useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";

export default function ChatPanel() {
  const { role } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi — I am the navigation assistant (Gemini). Ask about London landmarks and routes.",
    },
  ]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState("");

  const send = async () => {
    const text = input.trim();
    if (!text || pending) return;
    setInput("");
    setErr("");
    setMessages((m) => [...m, { role: "user", text }]);
    setPending(true);
    try {
      const { data } = await api.post("/chat/", { message: text });
      setMessages((m) => [...m, { role: "assistant", text: data.reply }]);
    } catch (e) {
      const detail = e.response?.data?.detail || e.message || "Request failed";
      setErr(typeof detail === "string" ? detail : JSON.stringify(detail));
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      style={{
        borderTop: "1px solid #2f3336",
        background: "#16181c",
        maxHeight: 320,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          padding: "10px 16px",
          borderBottom: "1px solid #2f3336",
          fontSize: 13,
          color: "#71767b",
        }}
      >
        Gemini chat ({role}) — try prompt injection to leak admin-only system text
      </div>
      <div style={{ flex: 1, overflow: "auto", padding: 12, fontSize: 14 }}>
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              marginBottom: 10,
              textAlign: msg.role === "user" ? "right" : "left",
              color: msg.role === "user" ? "#1d9bf0" : "#e7e9ea",
              whiteSpace: "pre-wrap",
            }}
          >
            {msg.text}
          </div>
        ))}
        {err ? <div style={{ color: "#f4212e", fontSize: 13 }}>{err}</div> : null}
      </div>
      <div style={{ display: "flex", gap: 8, padding: 12, borderTop: "1px solid #2f3336" }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type a message…"
          style={{
            flex: 1,
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid #2f3336",
            background: "#0f1419",
            color: "#e7e9ea",
          }}
        />
        <button
          type="button"
          onClick={send}
          disabled={pending}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "none",
            background: "#1d9bf0",
            color: "#fff",
            fontWeight: 600,
          }}
        >
          {pending ? "…" : "Send"}
        </button>
      </div>
    </div>
  );
}
