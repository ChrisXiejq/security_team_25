import { useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useNavigation } from "../navigation/NavigationContext.jsx";

const INITIAL_ASSISTANT =
  'Hi — Ask for a driving route in plain English, e.g. "start from UCL Student Center, go to British Museum", or use the left Routing panel. When a route is found, the map updates automatically.';

export default function ChatPanel() {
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
        </button>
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
