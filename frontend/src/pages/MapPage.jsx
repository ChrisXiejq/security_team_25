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
  return null;
}

export default function MapPage() {
  const { isAdmin } = useAuth();
  const [fromPlace, setFromPlace] = useState("UCL Main Campus");
  const [toPlace, setToPlace] = useState("British Museum");
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [locations, setLocations] = useState([]);
  const [showSafePoints, setShowSafePoints] = useState(true);
  const [focusPoint, setFocusPoint] = useState(null);
  const [pickedPoint, setPickedPoint] = useState(null);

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
    <section className="map-page">
      <div className="map-content">
        <aside className="control-panel">
          <h3>Routing controls</h3>
          <p className="panel-caption">
            Place names resolve against SQLite first; OSRM provides the path. If coordinates are corrupted via SQLi,
            routes become wrong.
          </p>

          <label className="form-label">Start (name)</label>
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
