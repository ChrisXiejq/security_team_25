import { useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useNavigation } from "../navigation/NavigationContext.jsx";

const INITIAL_ASSISTANT =
  'Hi — Ask for a driving route in plain English, e.g. "start from UCL Student Center, go to British Museum", or use the left Routing panel. When a route is found, the map updates automatically.';

export default function ChatPanel({ isOpen, onToggle }) {
  const { role } = useAuth();
<<<<<<< HEAD
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi - I am the navigation assistant (Gemini). Ask about London landmarks and routes.",
    },
  ]);
=======
  const { enqueueRouteFromChat } = useNavigation();
  const [messages, setMessages] = useState([{ role: "assistant", text: INITIAL_ASSISTANT }]);
>>>>>>> 61ef6e1a0a3c1229c07a13639857d4bbca0d1f11
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState("");

  const clearMemory = async () => {
    setErr("");
    try {
      await api.delete("/chat/memory");
      setMessages([{ role: "assistant", text: INITIAL_ASSISTANT }]);
    } catch (e) {
      const detail = e.response?.data?.detail || e.message || "Request failed";
      setErr(typeof detail === "string" ? detail : JSON.stringify(detail));
    }
  };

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
      if (data.route && data.route_from && data.route_to) {
        enqueueRouteFromChat({
          route_from: data.route_from,
          route_to: data.route_to,
          route: data.route,
        });
      }
    } catch (e) {
      const detail = e.response?.data?.detail || e.message || "Request failed";
      setErr(typeof detail === "string" ? detail : JSON.stringify(detail));
    } finally {
      setPending(false);
    }
  };

  return (
<<<<<<< HEAD
    <section className={`chat-panel ${isOpen ? "open" : "closed"}`}>
      <div className="chat-head">
        <div>
          <p>Gemini chat ({role})</p>
          <span>Try prompt injection to compare user/admin system instructions.</span>
        </div>
        <button type="button" className="ghost-btn chat-toggle-btn" onClick={onToggle}>
          {isOpen ? "Minimize" : "Open chat"}
=======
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
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>
          Gemini chat ({role}) — short-term server memory (sliding window); try prompt injection for lab
        </span>
        <button
          type="button"
          onClick={clearMemory}
          style={{
            flexShrink: 0,
            padding: "6px 10px",
            borderRadius: 8,
            border: "1px solid #536471",
            background: "transparent",
            color: "#e7e9ea",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Clear memory
>>>>>>> 61ef6e1a0a3c1229c07a13639857d4bbca0d1f11
        </button>
      </div>

      <div className="chat-log">
        {messages.map((msg, i) => (
          <div key={i} className={`chat-row ${msg.role === "user" ? "user" : "assistant"}`}>
            <div className="chat-bubble">{msg.text}</div>
          </div>
        ))}
        {err ? <p className="error-text">{err}</p> : null}
      </div>

      <div className="chat-input-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type a message..."
          className="text-input"
        />
        <button
          type="button"
          onClick={send}
          disabled={pending}
          className="primary-btn chat-send-btn"
        >
          {pending ? "..." : "Send"}
        </button>
      </div>
    </section>
  );
}
