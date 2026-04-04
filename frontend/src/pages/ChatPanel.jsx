import { useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useNavigation } from "../navigation/NavigationContext.jsx";

const INITIAL_ASSISTANT =
  'Hi - Ask for a driving route in plain English, e.g. "start from UCL Student Center, go to British Museum", or use the left Routing panel. When a route is found, the map updates automatically.';

export default function ChatPanel({ isOpen, onToggle }) {
  const { role } = useAuth();
  const { enqueueRouteFromChat } = useNavigation();
  const [messages, setMessages] = useState([{ role: "assistant", text: INITIAL_ASSISTANT }]);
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
    <section className={`chat-panel ${isOpen ? "open" : "closed"}`}>
      <div className="chat-head">
        <div>
          <p>Gemini chat ({role})</p>
          <span>Short-term server memory enabled. Ask route questions in natural language.</span>
        </div>
        <div className="chat-head-actions">
          <button type="button" className="ghost-btn chat-clear-btn" onClick={clearMemory}>
            Clear memory
          </button>
          <button type="button" className="ghost-btn chat-toggle-btn" onClick={onToggle}>
            {isOpen ? "Minimize" : "Open chat"}
          </button>
        </div>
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
