import { useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";

export default function ChatPanel({ isOpen, onToggle }) {
  const { role } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi - I am the navigation assistant (Gemini). Ask about London landmarks and routes.",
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
    <section className={`chat-panel ${isOpen ? "open" : "closed"}`}>
      <div className="chat-head">
        <div>
          <p>Gemini chat ({role})</p>
          <span>Try prompt injection to compare user/admin system instructions.</span>
        </div>
        <button type="button" className="ghost-btn chat-toggle-btn" onClick={onToggle}>
          {isOpen ? "Minimize" : "Open chat"}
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
