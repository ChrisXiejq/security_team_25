import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, ZoomControl, useMap } from "react-leaflet";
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

  return null;
}

export default function MapPage() {
  const { isAdmin } = useAuth();
  const { pendingRoute, clearPendingRoute } = useNavigation();
  const [fromPlace, setFromPlace] = useState("UCL Main Campus");
  const [toPlace, setToPlace] = useState("British Museum");
  const [travelMode, setTravelMode] = useState("walking");
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [locations, setLocations] = useState([]);
  const [showSafePoints, setShowSafePoints] = useState(true);
  const [focusPoint, setFocusPoint] = useState(null);
  const [pickedPoint, setPickedPoint] = useState(null);
  const [myLocation, setMyLocation] = useState(null);
  const [geoStatus, setGeoStatus] = useState("idle");
  const [geoError, setGeoError] = useState("");
  const [panToUser, setPanToUser] = useState(0);
  const [fromFocused, setFromFocused] = useState(false);
  const [toFocused, setToFocused] = useState(false);
  const [fromSuggestions, setFromSuggestions] = useState([]);
  const [toSuggestions, setToSuggestions] = useState([]);

  const userIcon = useMemo(
    () =>
      L.divIcon({
        className: "map-dot-wrapper user-marker",
        html: '<span class="marker-wave user-wave wave-1"></span><span class="marker-wave user-wave wave-2"></span><span class="marker-wave user-wave wave-3"></span><span class="map-dot user-dot"></span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
    []
  );

  const safeIcon = useMemo(
    () =>
      L.divIcon({
        className: "map-dot-wrapper safe-marker",
        html: '<span class="map-dot safe-dot"></span>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    []
  );

  const routePinIcon = useMemo(
    () =>
      L.divIcon({
        className: "map-pin-marker",
        html: '<svg class="route-pin-svg" viewBox="0 0 24 30" aria-hidden="true"><path class="pin-body" d="M12 1.6C6.9 1.6 2.8 5.7 2.8 10.8c0 6.5 8.4 14.7 9 15.3a.3.3 0 0 0 .4 0c.6-.6 9-8.8 9-15.3 0-5.1-4.1-9.2-9.2-9.2Z"/><circle class="pin-center" cx="12" cy="10.8" r="3.4"/></svg>',
        iconSize: [26, 38],
        iconAnchor: [13, 38],
        popupAnchor: [0, -32],
      }),
    []
  );

  const pickedPinWaveIcon = useMemo(
    () =>
      L.divIcon({
        className: "map-pin-marker picked-pin-marker",
        html: '<span class="marker-wave picked-wave wave-1"></span><span class="marker-wave picked-wave wave-2"></span><span class="marker-wave picked-wave wave-3"></span><svg class="route-pin-svg" viewBox="0 0 24 30" aria-hidden="true"><path class="pin-body" d="M12 1.6C6.9 1.6 2.8 5.7 2.8 10.8c0 6.5 8.4 14.7 9 15.3a.3.3 0 0 0 .4 0c.6-.6 9-8.8 9-15.3 0-5.1-4.1-9.2-9.2-9.2Z"/><circle class="pin-center" cx="12" cy="10.8" r="3.4"/></svg>',
        iconSize: [26, 38],
        iconAnchor: [13, 38],
        popupAnchor: [0, -32],
      }),
    []
  );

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
    if (pendingRoute.route?.mode) setTravelMode(pendingRoute.route.mode);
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
        params: { from: fromPlace, to: toPlace, mode: travelMode },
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
    if (!fromFocused) {
      setFromSuggestions([]);
      return;
    }
    const q = fromPlace.trim();
    if (q.length < 2) {
      setFromSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await api.get("/nav/suggest", { params: { q, limit: 8 } });
        if (!cancelled) setFromSuggestions(Array.isArray(data) ? data : []);
      } catch {
        if (cancelled) return;
        const fallback = locations
          .filter((loc) => loc.name.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 8)
          .map((loc) => ({ ...loc, source: "safe_list" }));
        setFromSuggestions(fallback);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fromFocused, fromPlace, locations]);

  useEffect(() => {
    if (!toFocused) {
      setToSuggestions([]);
      return;
    }
    const q = toPlace.trim();
    if (q.length < 2) {
      setToSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await api.get("/nav/suggest", { params: { q, limit: 8 } });
        if (!cancelled) setToSuggestions(Array.isArray(data) ? data : []);
      } catch {
        if (cancelled) return;
        const fallback = locations
          .filter((loc) => loc.name.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 8)
          .map((loc) => ({ ...loc, source: "safe_list" }));
        setToSuggestions(fallback);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [toFocused, toPlace, locations]);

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
          <h3>Plan Your Route</h3>
          <p className="panel-caption">
            Plan routes between key locations, compare travel estimates, and inspect safe-point coverage on the map in
            real time.
          </p>

          <div className="geo-panel">
            <div className="geo-title">My location</div>
            <p className="geo-help">
              Uses your browser location to shows your marker and an accuracy circle.
            </p>
            {geoStatus === "pending" ? <p className="geo-muted">Locating...</p> : null}
            {geoStatus === "ok" && myLocation ? (
              <p className="geo-ok">
                {myLocation.lat.toFixed(5)}, {myLocation.lng.toFixed(5)}
                {myLocation.accuracy != null ? ` (±${Math.round(myLocation.accuracy)} m)` : ""}
              </p>
            ) : null}
            {(geoStatus === "denied" || geoStatus === "error") && geoError ? (
              <p className="geo-error">{geoError}</p>
            ) : null}
            <button
              type="button"
              onClick={() => locateMe(true)}
              disabled={geoStatus === "pending"}
              className="ghost-btn geo-btn"
            >
              {geoStatus === "pending" ? "Locating..." : "Refresh my location"}
            </button>
          </div>

          <label className="form-label">Where from</label>
          <div className="combo-wrap">
            <input
              value={fromPlace}
              onChange={(e) => setFromPlace(e.target.value)}
              onFocus={() => setFromFocused(true)}
              onBlur={() => window.setTimeout(() => setFromFocused(false), 90)}
              className="text-input compact"
            />
            {fromFocused && fromSuggestions.length ? (
              <div className="suggestion-menu">
                {fromSuggestions.map((loc, idx) => (
                  <button
                    key={`from-suggest-${loc.id ?? `${loc.name}-${idx}`}`}
                    type="button"
                    className="suggestion-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setFromPlace(loc.name);
                      setFromFocused(false);
                    }}
                  >
                    <span>{loc.name}</span>
                    <small>
                      {Number(loc.latitude).toFixed(4)}, {Number(loc.longitude).toFixed(4)} ·{" "}
                      {loc.source === "nominatim" ? "Nominatim" : "Safe list"}
                    </small>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <label className="form-label">Where to</label>
          <div className="combo-wrap">
            <input
              value={toPlace}
              onChange={(e) => setToPlace(e.target.value)}
              onFocus={() => setToFocused(true)}
              onBlur={() => window.setTimeout(() => setToFocused(false), 90)}
              className="text-input compact"
            />
            {toFocused && toSuggestions.length ? (
              <div className="suggestion-menu">
                {toSuggestions.map((loc, idx) => (
                  <button
                    key={`to-suggest-${loc.id ?? `${loc.name}-${idx}`}`}
                    type="button"
                    className="suggestion-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setToPlace(loc.name);
                      setToFocused(false);
                    }}
                  >
                    <span>{loc.name}</span>
                    <small>
                      {Number(loc.latitude).toFixed(4)}, {Number(loc.longitude).toFixed(4)} ·{" "}
                      {loc.source === "nominatim" ? "Nominatim" : "Safe list"}
                    </small>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <label className="form-label">Travel mode</label>
          <select
            value={travelMode}
            onChange={(e) => setTravelMode(e.target.value)}
            className="text-input compact mode-select"
          >
            <option value="walking">Walking</option>
            <option value="driving">Driving</option>
            <option value="cycling">Cycling</option>
          </select>

          <button type="button" onClick={fetchRoute} disabled={loading} className="primary-btn">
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
                <span>Estimated {route.mode || travelMode} time</span>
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
              Admin tools can update location datasets and coordinates to keep navigation results accurate.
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
            <button type="button" className="ghost-btn map-action-btn" onClick={() => locateMe(true)}>
              Center on me
            </button>
          </div>

          <MapContainer
            center={defaultCenter}
            zoom={defaultZoom}
            className="leaflet-map"
            scrollWheelZoom
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <ZoomControl position="topright" />

            {myLocation ? (
              <>
                {myLocation.accuracy != null && myLocation.accuracy > 0 ? (
                  <Circle
                    center={[myLocation.lat, myLocation.lng]}
                    radius={Math.min(Math.max(myLocation.accuracy, 5), 2000)}
                    pathOptions={{ color: "#30d6ff", fillColor: "#30d6ff", fillOpacity: 0.18, weight: 1.5 }}
                  />
                ) : null}
                <Marker position={[myLocation.lat, myLocation.lng]} icon={userIcon}>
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
                <Polyline positions={positions} pathOptions={{ color: "#30d6ff", weight: 5 }} />
                <FitBounds bounds={bounds} />
                <Marker position={positions[0]} icon={routePinIcon}>
                  <Popup>Start</Popup>
                </Marker>
                <Marker position={positions[positions.length - 1]} icon={routePinIcon}>
                  <Popup>End</Popup>
                </Marker>
              </>
            ) : null}

            {showSafePoints
              ? locations.map((loc) => (
                  <Marker key={`safe-${loc.id}`} position={[loc.latitude, loc.longitude]} icon={safeIcon}>
                    <Popup>
                      <strong>{loc.name}</strong>
                      <br />
                      {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                    </Popup>
                  </Marker>
                ))
              : null}

            {pickedPoint ? (
              <Marker position={pickedPoint} icon={pickedPinWaveIcon}>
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
