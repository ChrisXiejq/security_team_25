import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  Circle,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useNavigation } from "../navigation/NavigationContext.jsx";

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

<<<<<<< HEAD
function FlyToPoint({ point }) {
  const map = useMap();
  useEffect(() => {
    if (!point) return;
    map.flyTo(point, Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, point]);
  return null;
}

function MapClickCapture({ onPick }) {
  const map = useMap();
  useEffect(() => {
    const handler = (event) => onPick([event.latlng.lat, event.latlng.lng]);
    map.on("click", handler);
    return () => {
      map.off("click", handler);
    };
  }, [map, onPick]);
=======
/** Fly to user on first fix (no route), or whenever panToUser increments (manual refresh; ignores skipFly). */
function FlyToUserOnce({ position, skipFly, panToUser }) {
  const map = useMap();
  const didFly = useRef(false);
  const prevPan = useRef(0);
  useEffect(() => {
    if (!position) return;
    if (panToUser > prevPan.current) {
      map.flyTo(position, 16, { duration: 0.5 });
      prevPan.current = panToUser;
      return;
    }
    if (skipFly) return;
    if (!didFly.current) {
      map.flyTo(position, 15, { duration: 0.7 });
      didFly.current = true;
    }
  }, [map, position, skipFly, panToUser]);
>>>>>>> 61ef6e1a0a3c1229c07a13639857d4bbca0d1f11
  return null;
}

export default function MapPage() {
<<<<<<< HEAD
  const { isAdmin } = useAuth();
=======
  const { logout, isAdmin, role } = useAuth();
  const { pendingRoute, clearPendingRoute } = useNavigation();
>>>>>>> 61ef6e1a0a3c1229c07a13639857d4bbca0d1f11
  const [fromPlace, setFromPlace] = useState("UCL Main Campus");
  const [toPlace, setToPlace] = useState("British Museum");
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [locations, setLocations] = useState([]);
<<<<<<< HEAD
  const [showSafePoints, setShowSafePoints] = useState(true);
  const [focusPoint, setFocusPoint] = useState(null);
  const [pickedPoint, setPickedPoint] = useState(null);
=======
  /** Browser geolocation: { lat, lng, accuracy } */
  const [myLocation, setMyLocation] = useState(null);
  const [geoStatus, setGeoStatus] = useState("idle"); // idle | pending | ok | denied | error
  const [geoError, setGeoError] = useState("");
  const [panToUser, setPanToUser] = useState(0);
>>>>>>> 61ef6e1a0a3c1229c07a13639857d4bbca0d1f11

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

  useEffect(() => {
    if (!pendingRoute) return;
    setFromPlace(pendingRoute.route_from);
    setToPlace(pendingRoute.route_to);
    setRoute(pendingRoute.route);
    setErr("");
    clearPendingRoute();
  }, [pendingRoute, clearPendingRoute]);

  const locateMe = useCallback((fromButton = false) => {
    if (!navigator.geolocation) {
      setGeoStatus("error");
      setGeoError("Geolocation is not supported by this browser.");
      return;
    }
    setGeoStatus("pending");
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setGeoStatus("ok");
        if (fromButton) setPanToUser((n) => n + 1);
      },
      (geoErr) => {
        setMyLocation(null);
        setGeoStatus(geoErr.code === 1 ? "denied" : "error");
        setGeoError(geoErr.message || "Unable to read location.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    locateMe(false);
  }, [locateMe]);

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
    <section className="map-page">
      <div className="map-content">
        <aside className="control-panel">
          <h3>Routing controls</h3>
          <p className="panel-caption">
            Place names resolve against SQLite first; OSRM provides the path. If coordinates are corrupted via SQLi,
            routes become wrong.
          </p>
<<<<<<< HEAD

          <label className="form-label">Start (name)</label>
=======
          <div
            style={{
              marginBottom: 14,
              padding: 10,
              borderRadius: 8,
              border: "1px solid #2f3336",
              background: "#16181c",
              fontSize: 12,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 6, color: "#e7e9ea" }}>My location</div>
            <p style={{ margin: "0 0 8px", color: "#71767b", lineHeight: 1.45 }}>
              Uses your browser&apos;s location (HTTPS or localhost). The map shows a blue marker and accuracy ring.
            </p>
            {geoStatus === "pending" ? (
              <p style={{ margin: 0, color: "#71767b" }}>Locating…</p>
            ) : null}
            {geoStatus === "ok" && myLocation ? (
              <p style={{ margin: "0 0 8px", color: "#e7e9ea" }}>
                {myLocation.lat.toFixed(5)}, {myLocation.lng.toFixed(5)}
                {myLocation.accuracy != null ? ` (±${Math.round(myLocation.accuracy)} m)` : ""}
              </p>
            ) : null}
            {(geoStatus === "denied" || geoStatus === "error") && geoError ? (
              <p style={{ margin: "0 0 8px", color: "#f4212e" }}>{geoError}</p>
            ) : null}
            <button
              type="button"
              onClick={() => locateMe(true)}
              disabled={geoStatus === "pending"}
              style={{
                width: "100%",
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #536471",
                background: "transparent",
                color: "#e7e9ea",
                fontSize: 12,
              }}
            >
              {geoStatus === "pending" ? "Locating…" : "Refresh my location"}
            </button>
          </div>
          <label style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Start (name)</label>
>>>>>>> 61ef6e1a0a3c1229c07a13639857d4bbca0d1f11
          <input
            value={fromPlace}
            onChange={(e) => setFromPlace(e.target.value)}
            className="text-input compact"
          />
          <label className="form-label">End (name)</label>
          <input
            value={toPlace}
            onChange={(e) => setToPlace(e.target.value)}
            className="text-input compact"
          />
          <button
            type="button"
            onClick={fetchRoute}
            disabled={loading}
            className="primary-btn"
          >
            {loading ? "Computing..." : "Get route"}
          </button>

          {err ? <p className="error-text">{err}</p> : null}

          {route ? (
            <div className="route-stats">
              <div className="stat-box">
                <span>Distance</span>
                <strong>{(route.distance_m / 1000).toFixed(2)} km</strong>
              </div>
              <div className="stat-box">
                <span>Time</span>
                <strong>{Math.round(route.duration_s / 60)} min</strong>
              </div>
              <div className="stat-box wide">
                <span>Resolution source</span>
                <strong>{route.source}</strong>
              </div>
            </div>
          ) : null}

          <h4>Locations (safe list)</h4>
          <ul className="location-list">
            {locations.map((loc) => (
              <li key={loc.id}>
                <button
                  type="button"
                  className="location-btn"
                  onClick={() => setFocusPoint([loc.latitude, loc.longitude])}
                >
                  <span className="location-name">{loc.name}</span>
                  <span className="location-coord">
                    {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {isAdmin ? (
            <p className="admin-note">
              Admins can use `/api/locations/coords`, `/api/locations/import-batch`, etc. (see backend) for SQLi labs.
            </p>
          ) : null}
        </aside>

        <div className="map-stage">
          <div className="map-actions">
            <button type="button" className="ghost-btn map-action-btn" onClick={() => setFocusPoint(defaultCenter)}>
              Reset view
            </button>
            <button
              type="button"
              className="ghost-btn map-action-btn"
              onClick={() => setShowSafePoints((value) => !value)}
            >
              {showSafePoints ? "Hide safe points" : "Show safe points"}
            </button>
          </div>

          <MapContainer
            center={defaultCenter}
            zoom={defaultZoom}
            className="leaflet-map"
            scrollWheelZoom
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {myLocation ? (
              <>
                {myLocation.accuracy != null && myLocation.accuracy > 0 && (
                  <Circle
                    center={[myLocation.lat, myLocation.lng]}
                    radius={Math.min(Math.max(myLocation.accuracy, 5), 2000)}
                    pathOptions={{
                      color: "#1d9bf0",
                      fillColor: "#1d9bf0",
                      fillOpacity: 0.12,
                      weight: 1,
                    }}
                  />
                )}
                <Marker position={[myLocation.lat, myLocation.lng]}>
                  <Popup>You are here</Popup>
                </Marker>
                <FlyToUserOnce
                  position={[myLocation.lat, myLocation.lng]}
                  skipFly={positions.length > 0}
                  panToUser={panToUser}
                />
              </>
            ) : null}
            {positions.length > 0 ? (
              <>
                <Polyline positions={positions} pathOptions={{ color: "#993bff", weight: 5 }} />
                <FitBounds bounds={bounds} />
                <Marker position={positions[0]}>
                  <Popup>Start</Popup>
                </Marker>
                <Marker position={positions[positions.length - 1]}>
                  <Popup>End</Popup>
                </Marker>
              </>
            ) : null}

            {showSafePoints
              ? locations.map((loc) => (
                  <Marker key={`safe-${loc.id}`} position={[loc.latitude, loc.longitude]}>
                    <Popup>
                      <strong>{loc.name}</strong>
                      <br />
                      {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                    </Popup>
                  </Marker>
                ))
              : null}

            {pickedPoint ? (
              <Marker position={pickedPoint}>
                <Popup>
                  Picked point
                  <br />
                  {pickedPoint[0].toFixed(4)}, {pickedPoint[1].toFixed(4)}
                </Popup>
              </Marker>
            ) : null}

            <MapClickCapture onPick={setPickedPoint} />
            <FlyToPoint point={focusPoint} />
          </MapContainer>

          <div className="map-overlay">
            <p>Live map canvas</p>
            <span>Pan, zoom, click map to pick coordinates, and inspect safe-point markers.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
