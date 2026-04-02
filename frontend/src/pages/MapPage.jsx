import { useCallback, useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";

import "leaflet/dist/leaflet.css";

const defaultCenter = [51.52, -0.13];
const defaultZoom = 13;

function FitBounds({ bounds }) {
  const map = useMap();
  useEffect(() => {
    if (bounds && bounds.length === 2) {
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [map, bounds]);
  return null;
}

export default function MapPage() {
  const { logout, isAdmin, role } = useAuth();
  const [fromPlace, setFromPlace] = useState("UCL Main Campus");
  const [toPlace, setToPlace] = useState("British Museum");
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [locations, setLocations] = useState([]);

  const loadLocations = useCallback(async () => {
    try {
      const { data } = await api.get("/locations/safe");
      setLocations(data);
    } catch {
      setLocations([]);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const fetchRoute = async () => {
    setLoading(true);
    setErr("");
    try {
      const { data } = await api.get("/nav/route", {
        params: { from: fromPlace, to: toPlace },
      });
      setRoute(data);
    } catch (e) {
      setRoute(null);
      setErr(e.response?.data?.detail || e.message || "Route request failed");
    } finally {
      setLoading(false);
    }
  };

  const positions = useMemo(() => {
    if (!route?.geometry?.coordinates) return [];
    return route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
  }, [route]);

  const bounds = useMemo(() => {
    if (!positions.length) return null;
    const lats = positions.map((p) => p[0]);
    const lons = positions.map((p) => p[1]);
    return [
      [Math.min(...lats), Math.min(...lons)],
      [Math.max(...lats), Math.max(...lons)],
    ];
  }, [positions]);

  useEffect(() => {
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 20px",
          borderBottom: "1px solid #2f3336",
          background: "#16181c",
        }}
      >
        <div>
          <strong>Map &amp; navigation</strong>
          <span style={{ marginLeft: 12, color: "#71767b", fontSize: 13 }}>Role: {role}</span>
        </div>
        <button
          type="button"
          onClick={logout}
          style={{
            background: "transparent",
            border: "1px solid #536471",
            color: "#e7e9ea",
            borderRadius: 9999,
            padding: "8px 16px",
          }}
        >
          Sign out
        </button>
      </header>

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <aside
          style={{
            width: 320,
            flexShrink: 0,
            borderRight: "1px solid #2f3336",
            padding: 16,
            overflow: "auto",
            background: "#0f1419",
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Routing</h2>
          <p style={{ fontSize: 12, color: "#71767b", margin: "0 0 12px" }}>
            Place names resolve against SQLite first; OSRM provides the path. If coordinates are corrupted via SQLi,
            routes become wrong.
          </p>
          <label style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Start (name)</label>
          <input
            value={fromPlace}
            onChange={(e) => setFromPlace(e.target.value)}
            style={{
              width: "100%",
              marginBottom: 12,
              padding: 8,
              borderRadius: 8,
              border: "1px solid #2f3336",
              background: "#16181c",
              color: "#e7e9ea",
            }}
          />
          <label style={{ fontSize: 12, display: "block", marginBottom: 4 }}>End (name)</label>
          <input
            value={toPlace}
            onChange={(e) => setToPlace(e.target.value)}
            style={{
              width: "100%",
              marginBottom: 12,
              padding: 8,
              borderRadius: 8,
              border: "1px solid #2f3336",
              background: "#16181c",
              color: "#e7e9ea",
            }}
          />
          <button
            type="button"
            onClick={fetchRoute}
            disabled={loading}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 9999,
              border: "none",
              background: "#1d9bf0",
              color: "#fff",
              fontWeight: 600,
              marginBottom: 12,
            }}
          >
            {loading ? "Computing…" : "Get route"}
          </button>
          {err ? <p style={{ color: "#f4212e", fontSize: 13 }}>{err}</p> : null}
          {route ? (
            <div style={{ fontSize: 13, color: "#e7e9ea", lineHeight: 1.6 }}>
              <div>Distance: {(route.distance_m / 1000).toFixed(2)} km</div>
              <div>Time: {Math.round(route.duration_s / 60)} min</div>
              <div style={{ color: "#71767b", marginTop: 8 }}>Resolution: {route.source}</div>
            </div>
          ) : null}

          <h3 style={{ margin: "20px 0 8px", fontSize: 14 }}>Locations (safe list)</h3>
          <ul style={{ paddingLeft: 18, margin: 0, fontSize: 12, color: "#71767b" }}>
            {locations.map((loc) => (
              <li key={loc.id} style={{ marginBottom: 4 }}>
                {loc.name} — {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
              </li>
            ))}
          </ul>

          {isAdmin ? (
            <p style={{ fontSize: 11, color: "#536471", marginTop: 16 }}>
              Admins can use `/api/locations/coords`, `/api/locations/import-batch`, etc. (see backend) for SQLi labs.
            </p>
          ) : null}
        </aside>

        <div style={{ flex: 1, position: "relative" }}>
          <MapContainer
            center={defaultCenter}
            zoom={defaultZoom}
            style={{ height: "100%", width: "100%" }}
            scrollWheelZoom
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {positions.length > 0 ? (
              <>
                <Polyline positions={positions} pathOptions={{ color: "#1d9bf0", weight: 5 }} />
                <FitBounds bounds={bounds} />
                <Marker position={positions[0]}>
                  <Popup>Start</Popup>
                </Marker>
                <Marker position={positions[positions.length - 1]}>
                  <Popup>End</Popup>
                </Marker>
              </>
            ) : null}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
