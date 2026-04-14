import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import api from "../api/client";

const CHART_COLORS = {
  grid: "#2f3336",
  text: "#71767b",
  requests: "#1d9bf0",
  limited: "#f4212e",
  bar: "#7856ff",
};
const UCL_DARK_PURPLE = "#361a54";

function formatMinuteTick(t) {
  if (t == null) return "";
  const d = new Date(t * 1000);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function AdminTraffic() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { data: d } = await api.get("/admin/traffic");
        if (!cancelled) {
          setData(d);
          setErr("");
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e.response?.data?.detail || e.message || "Failed to load");
          setData(null);
        }
      }
    };
    load();
    const id = setInterval(load, 3000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const pathBarData = useMemo(() => {
    const rows = data?.top_paths_chart || [];
    return rows.map((p) => ({
      ...p,
      pathShort: p.path.length > 36 ? `${p.path.slice(0, 33)}…` : p.path,
    }));
  }, [data]);

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto", color: "#e7e9ea" }}>
      <p style={{ marginBottom: 16 }}>
        <Link to="/" style={{ color: CHART_COLORS.requests }}>
          ← Back to map
        </Link>
      </p>
      <h1 style={{ margin: "0 0 8px", fontSize: 22, color: UCL_DARK_PURPLE }}>Traffic &amp; defense</h1>
      <p style={{ color: UCL_DARK_PURPLE, fontSize: 14, marginBottom: 20 }}>
        Application-layer rate limiting + in-memory metrics. Toggle{" "}
        <code style={{ color: UCL_DARK_PURPLE }}>DEFENSE_ENABLED</code> in backend{" "}
        <code style={{ color: UCL_DARK_PURPLE }}>.env</code> for coursework stress tests.
      </p>
      {err ? <p style={{ color: CHART_COLORS.limited }}>{err}</p> : null}
      {data ? (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: 12,
              marginBottom: 24,
            }}
          >
            <Stat label="Uptime (s)" value={data.uptime_seconds} />
            <Stat label="Total requests" value={data.total_requests} />
            <Stat label="Req/s (avg)" value={data.requests_per_second} />
            <Stat label="429 / limited" value={data.rate_limited_total} />
            <Stat label="Est. bytes out" value={data.bytes_out_estimate} />
          </div>

          {data.defense ? (
            <div
              style={{
                marginBottom: 20,
                padding: 12,
                borderRadius: 8,
                border: `1px solid ${CHART_COLORS.grid}`,
                background: "#16181c",
                fontSize: 13,
              }}
            >
              <strong>Defense</strong>
              <div>enabled: {String(data.defense.enabled)}</div>
              <div>default limit / IP / min: {data.defense.per_ip_per_minute_default}</div>
              <div>stress limit / IP / min: {data.defense.per_ip_per_minute_stress}</div>
            </div>
          ) : null}

          <h2 style={{ fontSize: 16, margin: "8px 0 12px", color: UCL_DARK_PURPLE }}>
            Requests per minute (last 45 min)
          </h2>
          <div
            style={{
              width: "100%",
              height: 300,
              marginBottom: 28,
              background: "#16181c",
              borderRadius: 8,
              border: `1px solid ${CHART_COLORS.grid}`,
              padding: "8px 8px 0",
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.series_minute || []} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis
                  dataKey="t"
                  tickFormatter={formatMinuteTick}
                  stroke={CHART_COLORS.text}
                  tick={{ fontSize: 11 }}
                  minTickGap={24}
                />
                <YAxis stroke={CHART_COLORS.text} tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "#0f1419", border: `1px solid ${CHART_COLORS.grid}`, borderRadius: 8 }}
                  labelFormatter={(t) => (t != null ? new Date(t * 1000).toLocaleString() : "")}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="requests"
                  name="Requests"
                  stroke={CHART_COLORS.requests}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="limited"
                  name="429 limited"
                  stroke={CHART_COLORS.limited}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <h2 style={{ fontSize: 16, margin: "8px 0 12px", color: UCL_DARK_PURPLE }}>Top paths (volume)</h2>
          <div
            style={{
              width: "100%",
              height: Math.max(220, pathBarData.length * 36),
              marginBottom: 28,
              background: "#16181c",
              borderRadius: 8,
              border: `1px solid ${CHART_COLORS.grid}`,
              padding: "8px 8px 0",
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={pathBarData}
                margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} horizontal={false} />
                <XAxis type="number" stroke={CHART_COLORS.text} tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="pathShort"
                  stroke={CHART_COLORS.text}
                  tick={{ fontSize: 10 }}
                  width={200}
                />
                <Tooltip
                  contentStyle={{ background: "#0f1419", border: `1px solid ${CHART_COLORS.grid}`, borderRadius: 8 }}
                  formatter={(v, name, props) => [v, name]}
                  labelFormatter={(_, p) => p?.payload?.path || ""}
                />
                <Bar dataKey="count" name="Requests" fill={CHART_COLORS.bar} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <h2 style={{ fontSize: 16, marginBottom: 8, color: UCL_DARK_PURPLE }}>HTTP status (aggregate)</h2>
          <pre
            style={{
              background: "#0f1419",
              padding: 12,
              borderRadius: 8,
              overflow: "auto",
              fontSize: 12,
              border: `1px solid ${CHART_COLORS.grid}`,
            }}
          >
            {JSON.stringify(data.by_status, null, 2)}
          </pre>
        </>
      ) : !err ? (
        <p style={{ color: "#71767b" }}>Loading…</p>
      ) : null}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        border: "1px solid #2f3336",
        background: "#16181c",
      }}
    >
      <div style={{ fontSize: 11, color: "#71767b", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 600 }}>{value}</div>
    </div>
  );
}
