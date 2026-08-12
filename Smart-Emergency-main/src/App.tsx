import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  onSnapshot, 
  collection, 
  query, 
  where, 
  doc, 
  updateDoc,
  addDoc,
  getDocs
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User,
  signOut,
  signInAnonymously
} from 'firebase/auth';
import { 
  Ambulance as AmbulanceIcon, 
  Hospital as HospitalIcon, 
  TrafficCone, 
  AlertCircle, 
  MapPin, 
  Navigation, 
  Activity, 
  Clock, 
  CheckCircle2,
  LogOut,
  User as UserIcon,
  Phone,
  Bed,
  ChevronRight,
  Map as MapIcon,
  Wifi,
  WifiOff,
  AlertTriangle,
  Gauge,
  Zap,
  Maximize2,
  Minimize2,
  Crosshair,
  Layers,
  ArrowRight,
  Plus,
  Minus,
  TrendingUp,
  ShieldAlert,
  BarChart3,
  RefreshCw,
  HeartPulse,
  Siren,
  Sliders,
  Radio,
  Search,
  Trophy,
  Filter,
  Sparkles,
  Users,
  Stethoscope,
  Info,
  Compass,
  XCircle,
  ShieldCheck,
  FileText,
  Check,
  X,
  Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { 
  seedHospitals, 
  seedTrafficSignals, 
  createEmergency, 
  updateAmbulanceStatus,
  updateSignalStatus,
  seedAroundLocation,
  fetchRealRoute,
  calculateDistanceKm,
  createEmergencyBedRequest,
  acceptAndReserveBed,
  rejectEmergencyRequest,
  markPatientArrived,
  cancelEmergencyRequest,
  expireEmergencyRequest,
  subscribeEmergencyRequests,
  EmergencyRequest,
  EmergencyRequestStatus,
  EmergencyRequestSeverity
} from './services/emergencyService';

// Leaflet Imports
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, Circle } from 'react-leaflet';
import L from 'leaflet';

// Custom Glowing DivIcons for Leaflet
const createPulsingIcon = (color: string, label: string) => L.divIcon({
  html: `
    <div class="relative flex items-center justify-center">
      <div class="absolute w-7 h-7 rounded-full animate-ping opacity-40" style="background-color: ${color};"></div>
      <div class="relative w-6 h-6 rounded-full border-2 border-white shadow-xl flex items-center justify-center text-[10px] font-black text-white" style="background-color: ${color}; font-family: sans-serif;">
        ${label}
      </div>
    </div>
  `,
  className: 'custom-leaflet-icon',
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const hospitalIcon = createPulsingIcon('#3b82f6', '🏥'); // Blue Standard
const selectedHospitalIcon = createPulsingIcon('#22c55e', '🟢'); // Green Selected
const recommendedHospitalIcon = createPulsingIcon('#eab308', '🏆'); // Gold Recommended
const ambulanceIcon = createPulsingIcon('#ef4444', '🚑'); // Red
const signalIcon = createPulsingIcon('#f59e0b', '🚦'); // Amber
const activeSignalIcon = createPulsingIcon('#22c55e', '⚡'); // Green

// Dynamic Traffic Signal Icons for Real Signals & States
const createSignalStateIcon = (
  status: 'normal' | 'emergency-green', 
  currentState: 'red' | 'yellow' | 'green' = 'green',
  countdownSecs?: number
) => {
  if (status === 'emergency-green') {
    return L.divIcon({
      html: `
        <div class="relative flex items-center justify-center cursor-pointer">
          <div class="absolute w-9 h-9 rounded-full bg-emerald-500 animate-ping opacity-60"></div>
          <div class="absolute w-7 h-7 rounded-full border-2 border-blue-400 animate-pulse bg-emerald-500/30"></div>
          <div class="relative w-7 h-7 rounded-full border-2 border-emerald-300 bg-emerald-600 shadow-2xl shadow-emerald-500/80 flex flex-col items-center justify-center text-white">
            <span class="text-[11px] leading-none font-black animate-bounce">⚡</span>
          </div>
        </div>
      `,
      className: 'custom-leaflet-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });
  }

  if (currentState === 'red') {
    return L.divIcon({
      html: `
        <div class="relative flex items-center justify-center cursor-pointer">
          <div class="absolute w-7 h-7 rounded-full bg-red-600/40 animate-pulse"></div>
          <div class="relative w-6 h-6 rounded-full border-2 border-red-300 bg-red-600 shadow-xl shadow-red-600/70 flex flex-col items-center justify-center text-white">
            <span class="text-[8px] leading-none font-black">🔴</span>
            ${countdownSecs !== undefined ? `<span class="text-[6px] font-mono font-black leading-none">${countdownSecs}s</span>` : ''}
          </div>
        </div>
      `,
      className: 'custom-leaflet-icon',
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
  }

  if (currentState === 'yellow') {
    return L.divIcon({
      html: `
        <div class="relative flex items-center justify-center cursor-pointer">
          <div class="absolute w-7 h-7 rounded-full bg-amber-500/40 animate-ping opacity-40"></div>
          <div class="relative w-6 h-6 rounded-full border-2 border-amber-300 bg-amber-500 shadow-xl shadow-amber-500/70 flex flex-col items-center justify-center text-slate-950">
            <span class="text-[8px] leading-none font-black">🟡</span>
            ${countdownSecs !== undefined ? `<span class="text-[6px] font-mono font-black leading-none">${countdownSecs}s</span>` : ''}
          </div>
        </div>
      `,
      className: 'custom-leaflet-icon',
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
  }

  // Normal Green
  return L.divIcon({
    html: `
      <div class="relative flex items-center justify-center cursor-pointer">
        <div class="absolute w-7 h-7 rounded-full bg-emerald-500/30 animate-pulse"></div>
        <div class="relative w-6 h-6 rounded-full border-2 border-emerald-300 bg-emerald-600 shadow-xl shadow-emerald-600/70 flex flex-col items-center justify-center text-white">
          <span class="text-[8px] leading-none font-black">🟢</span>
          ${countdownSecs !== undefined ? `<span class="text-[6px] font-mono font-black leading-none">${countdownSecs}s</span>` : ''}
        </div>
      </div>
    `,
    className: 'custom-leaflet-icon',
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
};

// Types
interface Hospital {
  id: string;
  name: string;
  address?: string;
  location: { lat: number; lng: number };
  totalBeds: number;
  availableBeds: number;
  icuBeds?: number;
  emergencyBeds?: number;
  occupancyRate?: number;
  waitingTimeMins?: number;
  doctorsOnDuty?: number;
  emergencyQueue?: number;
  emergencyServices: string[];
  contact: string;
  isFallbackData?: boolean;
}

interface Ambulance {
  id: string;
  driverName: string;
  location: { lat: number; lng: number };
  status: 'idle' | 'responding' | 'transporting';
  uid: string;
  currentEmergencyId?: string;
}

interface Emergency {
  id: string;
  ambulanceId: string;
  hospitalId: string;
  emergencyType: string;
  patientInfo: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  createdAt: string;
  eta: string;
  routeCoords?: { lat: number, lng: number }[];
  etaMins?: number;
}

interface TrafficSignal {
  id: string;
  signalId?: string;
  name?: string;
  roadName?: string;
  location: { lat: number; lng: number };
  status: 'normal' | 'emergency-green';
  currentState?: 'red' | 'yellow' | 'green';
  countdownSecs?: number;
  activeAmbulanceId?: string;
  isFallbackData?: boolean;
}

// Helper to calculate minimum distance from a signal location to a route polyline
export function getDistanceToRouteKm(
  signalLat: number,
  signalLng: number,
  routeCoords: [number, number][]
): number {
  if (!routeCoords || routeCoords.length === 0) return 999;
  let minD = 999;
  const step = Math.max(1, Math.floor(routeCoords.length / 40));
  for (let i = 0; i < routeCoords.length; i += step) {
    const pt = routeCoords[i];
    const d = parseFloat(calculateDistance(signalLat, signalLng, pt[0], pt[1]));
    if (d < minD) minD = d;
  }
  return minD;
}

// --- Distance Calculator Helper ---
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): string {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const d = R * c; // Distance in km
  return d.toFixed(1);
}

// --- Map Controls Overlay ---
function MapControls({ 
  onRecenter, 
  showHeatmap, 
  setShowHeatmap, 
  showLegend, 
  setShowLegend 
}: { 
  onRecenter: () => void;
  showHeatmap: boolean;
  setShowHeatmap: (v: boolean) => void;
  showLegend: boolean;
  setShowLegend: (v: boolean) => void;
}) {
  const map = useMap();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    const container = map.getContainer().parentElement;
    if (!container) return;
    if (!document.fullscreenElement) {
      container.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
      {/* Zoom Controls */}
      <div className="bg-[#111827]/90 backdrop-blur-md border border-[#1F2937] rounded-xl p-1 shadow-2xl flex flex-col gap-1">
        <button
          type="button"
          onClick={() => map.zoomIn()}
          className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#1F2937] rounded-lg transition-colors cursor-pointer"
          title="Zoom In"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => map.zoomOut()}
          className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#1F2937] rounded-lg transition-colors cursor-pointer"
          title="Zoom Out"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Map Feature Toggles */}
      <div className="bg-[#111827]/90 backdrop-blur-md border border-[#1F2937] rounded-xl p-1 shadow-2xl flex flex-col gap-1">
        <button
          type="button"
          onClick={onRecenter}
          className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#1F2937] rounded-lg transition-colors cursor-pointer"
          title="Recenter Map"
        >
          <Crosshair className="w-4 h-4 text-blue-400" />
        </button>
        <button
          type="button"
          onClick={() => setShowHeatmap(!showHeatmap)}
          className={cn(
            "w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
            showHeatmap ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "text-slate-400 hover:text-white hover:bg-[#1F2937]"
          )}
          title="Toggle Traffic Heatmap"
        >
          <Layers className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowLegend(!showLegend)}
          className={cn(
            "w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
            showLegend ? "bg-blue-500/20 text-blue-400 border border-blue-500/30" : "text-slate-400 hover:text-white hover:bg-[#1F2937]"
          )}
          title="Toggle Map Legend"
        >
          <MapIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#1F2937] rounded-lg transition-colors cursor-pointer"
          title="Toggle Fullscreen"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

// --- Map Component ---
function EmergencyMap({ 
  hospitals, 
  ambulances, 
  signals, 
  center,
  onSelectHospital,
  selectedHospital,
  recommendedHospitalId,
  emergencies = [],
  routeCoords = [],
  signalFilter = 'all'
}: { 
  hospitals: Hospital[], 
  ambulances: Ambulance[], 
  signals: TrafficSignal[], 
  center: [number, number],
  onSelectHospital?: (h: Hospital) => void,
  selectedHospital?: Hospital | null,
  recommendedHospitalId?: string,
  emergencies?: Emergency[],
  routeCoords?: [number, number][],
  signalFilter?: 'all' | 'route' | 'corridor' | 'hidden'
}) {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showLegend, setShowLegend] = useState(true);

  // Active route points for route filter distance calculation
  const activeRoutePts = useMemo(() => {
    if (routeCoords && routeCoords.length > 0) return routeCoords;
    const activeEmerg = emergencies.find(e => e.status === 'active');
    if (activeEmerg?.routeCoords && activeEmerg.routeCoords.length > 0) {
      return activeEmerg.routeCoords.map(pt => [pt.lat, pt.lng] as [number, number]);
    }
    return [];
  }, [routeCoords, emergencies]);

  // Filtered signals for rendering on map based on signalFilter
  const filteredSignals = useMemo(() => {
    if (signalFilter === 'hidden') return [];
    if (signalFilter === 'corridor') {
      return signals.filter(s => s.status === 'emergency-green');
    }
    if (signalFilter === 'route') {
      if (activeRoutePts.length === 0) return signals;
      return signals.filter(s => getDistanceToRouteKm(s.location.lat, s.location.lng, activeRoutePts) <= 0.35);
    }
    return signals;
  }, [signals, signalFilter, activeRoutePts]);

  return (
    <div className="h-[480px] w-full rounded-2xl overflow-hidden border border-[#1F2937] shadow-2xl relative bg-[#070B17]">
      <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={false}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {showHeatmap && filteredSignals.map(s => {
          const isEmergency = s.status === 'emergency-green';
          
          // GPS offsets for radiating street legs (approx 250m)
          const offset = 0.0022; 
          
          // Colors matching Google Maps traffic layer
          const googleGreen = '#0f9d58';
          const googleYellow = '#f4b400';
          const googleRed = '#db4437';
          const googleBurgundy = '#8b0000';

          const northColor = isEmergency ? googleBurgundy : googleRed;
          const southColor = isEmergency ? googleBurgundy : googleYellow;
          const eastColor = isEmergency ? googleGreen : googleGreen;
          const westColor = isEmergency ? googleGreen : googleBurgundy;

          return (
            <React.Fragment key={`heatmap-${s.id}`}>
              {/* Regional Ambient Traffic Glow Backdrop */}
              <Circle
                center={[s.location.lat, s.location.lng]}
                radius={320}
                pathOptions={{
                  color: isEmergency ? '#10b981' : '#f59e0b',
                  fillColor: isEmergency ? '#10b981' : '#f59e0b',
                  fillOpacity: 0.08,
                  stroke: false,
                  interactive: false
                }}
              />

              {/* Street-level traffic overlay polylines */}
              <Polyline
                positions={[
                  [s.location.lat, s.location.lng],
                  [s.location.lat + offset, s.location.lng]
                ]}
                color={northColor}
                weight={6}
                opacity={0.85}
                lineCap="round"
              />
              <Polyline
                positions={[
                  [s.location.lat, s.location.lng],
                  [s.location.lat - offset, s.location.lng]
                ]}
                color={southColor}
                weight={6}
                opacity={0.85}
                lineCap="round"
              />
              <Polyline
                positions={[
                  [s.location.lat, s.location.lng],
                  [s.location.lat, s.location.lng + offset]
                ]}
                color={eastColor}
                weight={6}
                opacity={0.85}
                lineCap="round"
              />
              <Polyline
                positions={[
                  [s.location.lat, s.location.lng],
                  [s.location.lat, s.location.lng - offset]
                ]}
                color={westColor}
                weight={6}
                opacity={0.85}
                lineCap="round"
              />
            </React.Fragment>
          );
        })}
        
        {hospitals.map(h => {
          const isSelected = selectedHospital?.id === h.id;
          const isRecommended = recommendedHospitalId === h.id;
          const markerIcon = isSelected 
            ? selectedHospitalIcon 
            : isRecommended 
              ? recommendedHospitalIcon 
              : hospitalIcon;

          const ambLoc = ambulances[0]?.location || { lat: center[0], lng: center[1] };
          const distKm = calculateDistance(ambLoc.lat, ambLoc.lng, h.location.lat, h.location.lng);
          const eta = Math.max(1, Math.round((parseFloat(distKm) / 40) * 60 + 2));
          const emergencyBedsCount = h.emergencyBeds || Math.ceil((h.availableBeds || 10) * 0.4);
          const occupancyPct = h.occupancyRate || Math.min(95, Math.max(50, Math.round((((h.totalBeds || 100) - (h.availableBeds || 10)) / (h.totalBeds || 100)) * 100)));

          return (
            <Marker 
              key={h.id} 
              position={[h.location.lat, h.location.lng]} 
              icon={markerIcon}
              eventHandlers={{
                click: () => {
                  if (onSelectHospital) {
                    onSelectHospital(h);
                  }
                }
              }}
            >
              <Popup>
                <div className="p-1 min-w-[200px]">
                  <div className="flex items-center gap-1.5 font-black text-slate-900 text-sm">
                    {isRecommended && <span>🏆</span>}
                    {isSelected && <span>🟢</span>}
                    <span className="truncate">{h.name}</span>
                  </div>
                  {h.address && <div className="text-slate-500 text-[10px] truncate mt-0.5">{h.address}</div>}

                  <div className="grid grid-cols-2 gap-1.5 mt-2 bg-slate-100 p-2 rounded-lg text-[11px] font-mono text-slate-800">
                    <div>
                      <span className="text-[9px] text-slate-500 uppercase block font-sans">Distance</span>
                      <span className="font-bold">{distKm} km</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-500 uppercase block font-sans">ETA</span>
                      <span className="font-bold text-red-600">{eta} mins</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-500 uppercase block font-sans">Available Beds</span>
                      <span className="font-bold text-blue-600">{h.availableBeds} ({emergencyBedsCount} ER)</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-500 uppercase block font-sans">Occupancy</span>
                      <span className="font-bold">{occupancyPct}%</span>
                    </div>
                  </div>

                  <div className="mt-1.5 text-[10px] text-slate-600 flex items-center justify-between">
                    <span>Queue: <strong>{h.emergencyQueue !== undefined ? h.emergencyQueue : 2} patients</strong></span>
                    <span>Wait: <strong>{h.waitingTimeMins || 8}m</strong></span>
                  </div>

                  {onSelectHospital && (
                    <button 
                      type="button"
                      className="w-full text-center px-2 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold mt-2 cursor-pointer transition-all shadow-md"
                      onClick={() => onSelectHospital(h)}
                    >
                      {isSelected ? "Target Hospital Selected" : "Select Hospital"}
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {ambulances.map(a => (
          <Marker key={a.id} position={[a.location.lat, a.location.lng]} icon={ambulanceIcon}>
            <Popup>
              <div className="text-slate-900 font-bold">Ambulance: {a.driverName}</div>
              <div className="text-slate-600 text-xs capitalize">Status: {a.status}</div>
              <div className="text-slate-500 text-[10px] font-mono mt-1">ID: {a.id.slice(-4)}</div>
            </Popup>
          </Marker>
        ))}

        {filteredSignals.map((s, idx) => {
          const ambLoc = ambulances[0]?.location || { lat: center[0], lng: center[1] };
          const distToAmb = calculateDistance(ambLoc.lat, ambLoc.lng, s.location.lat, s.location.lng);
          const isOnRoute = activeRoutePts.length > 0 && getDistanceToRouteKm(s.location.lat, s.location.lng, activeRoutePts) <= 0.35;
          const initialStates: Array<'red' | 'yellow' | 'green'> = ['red', 'green', 'red', 'yellow', 'green'];
          const currentState = s.currentState || initialStates[idx % initialStates.length];
          const countdown = s.countdownSecs !== undefined ? s.countdownSecs : (18 + (idx * 7) % 30);
          const sigIcon = createSignalStateIcon(s.status, currentState, countdown);

          return (
            <Marker 
              key={s.id} 
              position={[s.location.lat, s.location.lng]} 
              icon={sigIcon}
            >
              <Popup>
                <div className="p-1 min-w-[210px] space-y-2">
                  <div className="flex items-center justify-between border-b pb-1">
                    <div>
                      <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1">
                        <span>🚥</span> {s.name || `Junction Signal #${idx + 1}`}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">{s.roadName || 'Intersection Corridor'}</div>
                    </div>
                    <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border">
                      {s.signalId || `SIG-${s.id.slice(-4)}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-2 rounded-lg text-[10px] font-mono text-slate-800">
                    <div>
                      <span className="text-[8px] text-slate-500 uppercase block font-sans">Distance</span>
                      <span className="font-bold">{distToAmb} km</span>
                    </div>
                    <div>
                      <span className="text-[8px] text-slate-500 uppercase block font-sans">Route Status</span>
                      <span className={cn("font-bold", isOnRoute ? "text-emerald-600" : "text-slate-600")}>
                        {isOnRoute ? "On Emergency Route" : "Standard Area"}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between pt-1 border-t border-slate-200">
                      <span className="text-[8px] text-slate-500 uppercase font-sans">Signal State</span>
                      <span className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-full uppercase",
                        s.status === 'emergency-green'
                          ? "bg-emerald-600 text-white animate-pulse"
                          : currentState === 'red'
                            ? "bg-red-600 text-white"
                            : currentState === 'yellow'
                              ? "bg-amber-500 text-slate-950"
                              : "bg-emerald-600 text-white"
                      )}>
                        {s.status === 'emergency-green' ? '⚡ Emergency Override' : `${currentState.toUpperCase()} • ${countdown}s`}
                      </span>
                    </div>
                  </div>

                  {s.isFallbackData && (
                    <div className="text-[9px] text-slate-500 italic flex items-center gap-1">
                      <span>📍</span> Bengaluru Intersections Dataset
                    </div>
                  )}

                  <button 
                    type="button"
                    className={cn(
                      "w-full text-center px-2 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md cursor-pointer",
                      s.status === 'emergency-green'
                        ? "bg-slate-700 hover:bg-slate-800 text-white"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    )}
                    onClick={async () => {
                      const newStatus = s.status === 'emergency-green' ? 'normal' : 'emergency-green';
                      await updateSignalStatus(s.id, newStatus);
                    }}
                  >
                    {s.status === 'emergency-green' ? 'Restore Normal Cycle' : 'Trigger Emergency Override ⚡'}
                  </button>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Selected Route Path - Preview Polyline */}
        {selectedHospital && routeCoords && routeCoords.length > 0 && (
          <Polyline
            positions={routeCoords}
            color="#ef4444"
            weight={6}
            opacity={0.8}
            dashArray="1, 8"
          />
        )}

        {/* Active Emergency Routes - Driving Street Polyline */}
        {emergencies.filter(e => e.status === 'active').map(e => {
          const amb = ambulances.find(a => a.id === e.ambulanceId);
          const hosp = hospitals.find(h => h.id === e.hospitalId);
          if (amb && hosp) {
            if (e.routeCoords && e.routeCoords.length > 0) {
              const pts = e.routeCoords.map((pt: any) => [pt.lat, pt.lng] as [number, number]);
              return (
                <Polyline
                  key={e.id}
                  positions={pts}
                  color="#f43f5e"
                  weight={6}
                  opacity={0.9}
                />
              );
            }
            return (
              <Polyline
                key={e.id}
                positions={[
                  [amb.location.lat, amb.location.lng],
                  [hosp.location.lat, hosp.location.lng]
                ]}
                color="#f43f5e"
                weight={5}
                opacity={0.9}
                dashArray="5, 8"
              />
            );
          }
          return null;
        })}
        
        <MapControls 
          onRecenter={() => {}} 
          showHeatmap={showHeatmap} 
          setShowHeatmap={setShowHeatmap}
          showLegend={showLegend}
          setShowLegend={setShowLegend}
        />
        <MapUpdater center={center} />
      </MapContainer>

      {/* Floating Collapsible Legend Card */}
      <AnimatePresence>
        {showLegend && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute bottom-4 left-4 z-[1000] bg-[#111827]/95 backdrop-blur-md p-3.5 rounded-2xl border border-[#1F2937] text-[11px] space-y-2.5 w-52 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-2">
              <span className="font-bold text-white text-xs flex items-center gap-1.5">
                <Siren className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                Live Command Map
              </span>
              <button 
                onClick={() => setShowLegend(false)}
                className="text-slate-400 hover:text-white text-xs font-mono px-1"
              >
                ✕
              </button>
            </div>

            <button 
              type="button"
              onClick={() => setShowHeatmap(!showHeatmap)}
              className={cn(
                "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[10px] font-bold transition-all cursor-pointer",
                showHeatmap 
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20" 
                  : "bg-[#1F2937] text-slate-400 border-slate-700 hover:bg-slate-700"
              )}
            >
              <span className="flex items-center gap-1.5">
                <Layers className="w-3 h-3 text-amber-400" /> Google Traffic Layer
              </span>
              <span className="uppercase text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#070B17] text-slate-200">
                {showHeatmap ? 'ON' : 'OFF'}
              </span>
            </button>

            <div className="space-y-1.5 text-slate-300">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50" /> 
                <span className="font-medium">Hospital Facility</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-sm shadow-red-500/50" /> 
                <span className="font-medium">Active Ambulance</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50" /> 
                <span className="font-medium">Traffic Signal (Normal)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-sm shadow-emerald-500/50" /> 
                <span className="font-medium">Preemption Corridor</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-1 bg-red-500 rounded-full animate-pulse" /> 
                <span className="font-medium">OSM Route Path</span>
              </div>
            </div>

            {showHeatmap && (
              <div className="pt-2 border-t border-[#1F2937] space-y-1">
                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Traffic Flow Density</span>
                <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#0f9d58] via-[#f4b400] to-[#8b0000]" />
                <div className="flex items-center justify-between text-[8px] text-slate-400 font-mono">
                  <span>Free Flow</span>
                  <span>Severe Congestion</span>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<'ambulance' | 'hospital' | 'traffic' | 'admin' | null>(null);
  const [isTracking, setIsTracking] = useState(false); // Controls real-time GPS vs Simulation
  const [geoError, setGeoError] = useState<string | null>(null);

  // Live Clock State
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // GPS Syncing States
  const [isSyncedWithGps, setIsSyncedWithGps] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('emergency_gps_lat') !== null;
    }
    return false;
  });
  const [syncedCoords, setSyncedCoords] = useState<{lat: number, lng: number} | null>(() => {
    if (typeof window !== 'undefined') {
      const lat = localStorage.getItem('emergency_gps_lat');
      const lng = localStorage.getItem('emergency_gps_lng');
      if (lat && lng) {
        return { lat: parseFloat(lat), lng: parseFloat(lng) };
      }
    }
    return null;
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Live Geolocation & Hospital Query States
  const [liveLocation, setLiveLocation] = useState<{
    lat: number;
    lng: number;
    accuracy: number | null;
    lastUpdated: string | null;
  } | null>(null);

  const [gpsPermissionStatus, setGpsPermissionStatus] = useState<
    'prompt' | 'granted' | 'denied' | 'requesting' | 'unavailable' | 'error'
  >('prompt');

  const [lastSearchCoords, setLastSearchCoords] = useState<{ lat: number; lng: number } | null>(null);
  const lastSearchCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  const [hospitalSearchStatus, setHospitalSearchStatus] = useState<
    'idle' | 'searching' | 'success' | 'fallback' | 'error'
  >('idle');

  const [hospitalSearchInfo, setHospitalSearchInfo] = useState<{
    count: number;
    radiusKm: number;
    message: string;
  }>({ count: 0, radiusKm: 5, message: 'Ready to query hospitals' });

  // Online / Offline state tracking
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return navigator.onLine;
    }
    return true;
  });
  const [simulateOffline, setSimulateOffline] = useState<boolean>(false);
  const effectiveIsOnline = isOnline && !simulateOffline;

  // Sync window online/offline events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [trafficSignals, setTrafficSignals] = useState<TrafficSignal[]>([]);
  const [emergencyRequests, setEmergencyRequests] = useState<EmergencyRequest[]>([]);

  // Live dynamic states & timers for traffic signals (ticking countdowns & cycling red->green->yellow)
  const [signalDynamicStates, setSignalDynamicStates] = useState<Record<string, { currentState: 'red' | 'yellow' | 'green', countdownSecs: number }>>({});

  useEffect(() => {
    const interval = setInterval(() => {
      setSignalDynamicStates(prev => {
        const next = { ...prev };
        trafficSignals.forEach((s, idx) => {
          const initialStates: Array<'red' | 'yellow' | 'green'> = ['red', 'green', 'red', 'yellow', 'green'];
          const curr = next[s.id] || {
            currentState: s.currentState || initialStates[idx % initialStates.length],
            countdownSecs: s.countdownSecs !== undefined ? s.countdownSecs : (20 + (idx * 6) % 25)
          };

          if (s.status === 'emergency-green') {
            next[s.id] = { currentState: 'green', countdownSecs: 0 };
            return;
          }

          let newCount = curr.countdownSecs - 1;
          let newState = curr.currentState;

          if (newCount <= 0) {
            if (curr.currentState === 'red') {
              newState = 'green';
              newCount = 25;
            } else if (curr.currentState === 'green') {
              newState = 'yellow';
              newCount = 4;
            } else {
              newState = 'red';
              newCount = 35;
            }
          }

          next[s.id] = { currentState: newState, countdownSecs: newCount };
        });
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [trafficSignals]);

  // Merge dynamic countdown state into signals list
  const dynamicTrafficSignals = useMemo(() => {
    return trafficSignals.map((s) => {
      const dyn = signalDynamicStates[s.id];
      return {
        ...s,
        currentState: s.status === 'emergency-green' ? 'green' : (dyn?.currentState || s.currentState || 'green'),
        countdownSecs: s.status === 'emergency-green' ? 0 : (dyn?.countdownSecs !== undefined ? dyn.countdownSecs : (s.countdownSecs || 15))
      };
    });
  }, [trafficSignals, signalDynamicStates]);
  
  const [myAmbulance, setMyAmbulance] = useState<Ambulance | null>(null);
  const [myHospital, setMyHospital] = useState<Hospital | null>(null);

  // Active Emergency tracking based on selected role
  const hasActiveEmergency = useMemo(() => {
    if (!role) return false;
    if (role === 'ambulance') {
      return emergencies.some(e => e.ambulanceId === myAmbulance?.id && e.status === 'active');
    }
    if (role === 'hospital') {
      return emergencies.some(e => e.hospitalId === myHospital?.id && e.status === 'active');
    }
    return emergencies.some(e => e.status === 'active');
  }, [role, emergencies, myAmbulance?.id, myHospital?.id]);

  const guestId = useMemo(() => {
    if (typeof window === 'undefined') return 'guest';
    let id = localStorage.getItem('emergency_guest_id');
    if (!id) {
      id = 'guest_' + Math.random().toString(36).substring(2, 11);
      localStorage.setItem('emergency_guest_id', id);
    }
    return id;
  }, []);

  // Dynamic Hospital Query helper with movement threshold & status tracking
  const triggerHospitalRefetch = useCallback(async (lat: number, lng: number) => {
    setHospitalSearchStatus('searching');
    lastSearchCoordsRef.current = { lat, lng };
    setLastSearchCoords({ lat, lng });

    try {
      const result = await seedAroundLocation(lat, lng);
      if (result.isFallback) {
        setHospitalSearchStatus('fallback');
        setHospitalSearchInfo({
          count: result.hospitals.length,
          radiusKm: result.radiusKm || 5,
          message: result.error || "Synchronized curated hospitals around GPS location."
        });
      } else {
        setHospitalSearchStatus('success');
        setHospitalSearchInfo({
          count: result.hospitals.length,
          radiusKm: result.radiusKm || 5,
          message: `Found ${result.hospitals.length} real hospitals within ${result.radiusKm} km via OpenStreetMap Overpass.`
        });
      }
    } catch (err) {
      console.warn("Hospital refetch failed:", err);
      setHospitalSearchStatus('error');
      setHospitalSearchInfo({
        count: 0,
        radiusKm: 5,
        message: "Failed to retrieve hospital data from OpenStreetMap."
      });
    }
  }, []);

  // Continuous GPS watchPosition monitoring
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('geolocation' in navigator)) {
      setGpsPermissionStatus('unavailable');
      setSyncError("Geolocation is not supported by your browser.");
      return;
    }

    setGpsPermissionStatus('requesting');

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        setLiveLocation({
          lat: latitude,
          lng: longitude,
          accuracy: accuracy ? Math.round(accuracy) : null,
          lastUpdated: nowStr
        });
        setGpsPermissionStatus('granted');
        setGeoError(null);
        setSyncError(null);
        setIsSyncedWithGps(true);

        localStorage.setItem('emergency_gps_lat', latitude.toString());
        localStorage.setItem('emergency_gps_lng', longitude.toString());
        setSyncedCoords({ lat: latitude, lng: longitude });

        // Update current ambulance position in Firestore
        if (myAmbulance) {
          updateAmbulanceStatus(myAmbulance.id, myAmbulance.status, { lat: latitude, lng: longitude }).catch(() => {});
        }

        // Evaluate distance threshold (500 meters) before re-fetching nearby hospitals
        const last = lastSearchCoordsRef.current;
        if (!last) {
          triggerHospitalRefetch(latitude, longitude);
        } else {
          const distMeters = calculateDistanceKm(last.lat, last.lng, latitude, longitude) * 1000;
          if (distMeters >= 500) {
            console.log(`Moved ${Math.round(distMeters)}m (>= 500m threshold). Re-querying nearby hospitals.`);
            triggerHospitalRefetch(latitude, longitude);
          }
        }
      },
      (error) => {
        console.warn("Continuous GPS watchPosition error:", error);
        let status: 'denied' | 'unavailable' | 'error' = 'error';
        let msg = "Failed to retrieve real location.";
        if (error.code === 1) {
          status = 'denied';
          msg = "Location permission denied. Allow location access or click 'Open in New Tab' at top-right.";
        } else if (error.code === 2) {
          status = 'unavailable';
          msg = "GPS signal unavailable. Ensure location services are enabled on device.";
        } else if (error.code === 3) {
          status = 'error';
          msg = "GPS request timed out.";
        }
        setGpsPermissionStatus(status);
        setGeoError(msg);
        setSyncError(msg);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [triggerHospitalRefetch, myAmbulance?.id]);

  // Manual GPS Sync Trigger
  const handleGpsSync = () => {
    if (!('geolocation' in navigator)) {
      setSyncError("Geolocation is not supported by your browser.");
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    setGpsPermissionStatus('requesting');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        setLiveLocation({
          lat: latitude,
          lng: longitude,
          accuracy: accuracy ? Math.round(accuracy) : null,
          lastUpdated: nowStr
        });
        setGpsPermissionStatus('granted');
        localStorage.setItem('emergency_gps_lat', latitude.toString());
        localStorage.setItem('emergency_gps_lng', longitude.toString());
        
        setSyncedCoords({ lat: latitude, lng: longitude });
        setIsSyncedWithGps(true);
        setIsSyncing(false);

        await triggerHospitalRefetch(latitude, longitude);

        if (myAmbulance) {
          await updateAmbulanceStatus(myAmbulance.id, myAmbulance.status, { lat: latitude, lng: longitude });
        }
        
        if (role === 'ambulance') {
          setIsTracking(true);
        }
      },
      (error) => {
        console.warn("GPS Synchronization error:", error);
        let status: 'denied' | 'unavailable' | 'error' = 'error';
        let msg = "Failed to retrieve real location.";
        if (error.code === 1) {
          status = 'denied';
          msg = "Location permission denied. Please allow location access or click 'Open in New Tab' at top-right.";
        } else if (error.code === 2) {
          status = 'unavailable';
          msg = "GPS signal unavailable. Ensure location services are enabled.";
        } else if (error.code === 3) {
          status = 'error';
          msg = "GPS request timed out. Please try again.";
        }
        setGpsPermissionStatus(status);
        setSyncError(msg);
        setGeoError(msg);
        setIsSyncing(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleResetToDefault = async () => {
    setIsSyncing(true);
    localStorage.removeItem('emergency_gps_lat');
    localStorage.removeItem('emergency_gps_lng');
    setSyncedCoords(null);
    setIsSyncedWithGps(false);
    setSyncError(null);
    setIsTracking(false);

    // Reseed default Bengaluru components
    await seedHospitals();
    await seedTrafficSignals();

    // Reset my ambulance location to Bengaluru default
    if (myAmbulance) {
      await updateAmbulanceStatus(myAmbulance.id, myAmbulance.status, { lat: 12.9716, lng: 77.5946 });
    }
    
    setIsSyncing(false);
  };

  // Auth & Seeding
  useEffect(() => {
    let authTimeout: NodeJS.Timeout;

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      clearTimeout(authTimeout);
      
      if (!u) {
        try {
          await signInAnonymously(auth);
        } catch (e) {
          console.warn("Firebase Anonymous Auth restricted. Operating in local guest mode.", e);
          setLoading(false);
        }
        return;
      }
      
      setUser(u);
      setLoading(false);
    });

    const initData = async () => {
      try {
        const savedLat = localStorage.getItem('emergency_gps_lat');
        const savedLng = localStorage.getItem('emergency_gps_lng');
        if (savedLat && savedLng) {
          await seedAroundLocation(parseFloat(savedLat), parseFloat(savedLng));
        } else {
          await seedHospitals();
          await seedTrafficSignals();
        }
      } catch (e) {
        console.error("Data seeding failed.", e);
      }
    };
    initData();

    authTimeout = setTimeout(() => {
      if (loading) {
        console.warn("Auth timeout reached. Starting in guest mode.");
        setLoading(false);
      }
    }, 5000);

    return () => {
      unsubscribe();
      clearTimeout(authTimeout);
    };
  }, []);

  const effectiveUid = user?.uid || guestId;

  // Ensure ambulance record exists for current UID
  useEffect(() => {
    if (loading || !effectiveUid) return;
    
    const checkAmbulance = async () => {
      const q = query(collection(db, 'ambulances'), where('uid', '==', effectiveUid));
      const snap = await getDocs(q);
      
      if (snap.empty) {
        const savedLat = localStorage.getItem('emergency_gps_lat');
        const savedLng = localStorage.getItem('emergency_gps_lng');
        const initialLocation = savedLat && savedLng
          ? { lat: parseFloat(savedLat), lng: parseFloat(savedLng) }
          : { lat: 12.9716, lng: 77.5946 };

        await addDoc(collection(db, 'ambulances'), {
          driverName: user?.isAnonymous ? 'Emergency Driver (Guest)' : (user?.displayName || 'Emergency Driver'),
          location: initialLocation,
          status: 'idle',
          uid: effectiveUid
        });
      }
    };
    
    checkAmbulance();
  }, [effectiveUid, loading, user]);

  // Real-time listeners
  useEffect(() => {
    const unsubHospitals = onSnapshot(collection(db, 'hospitals'), (snap) => {
      setHospitals(snap.docs.map(d => ({ id: d.id, ...d.data() } as Hospital)));
    });

    const unsubAmbulances = onSnapshot(collection(db, 'ambulances'), (snap) => {
      const ambs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Ambulance));
      setAmbulances(ambs);
      const mine = ambs.find(a => a.uid === effectiveUid);
      if (mine) setMyAmbulance(mine);
    });

    const unsubEmergencies = onSnapshot(collection(db, 'emergencies'), (snap) => {
      setEmergencies(snap.docs.map(d => ({ id: d.id, ...d.data() } as Emergency)));
    });

    const unsubSignals = onSnapshot(collection(db, 'trafficSignals'), (snap) => {
      setTrafficSignals(snap.docs.map(d => ({ id: d.id, ...d.data() } as TrafficSignal)));
    });

    const unsubRequests = subscribeEmergencyRequests((reqs) => {
      setEmergencyRequests(reqs);
    });

    return () => {
      unsubHospitals();
      unsubAmbulances();
      unsubEmergencies();
      unsubSignals();
      unsubRequests();
    };
  }, [effectiveUid]);

  // Real-time Geolocation tracking for ambulance role
  useEffect(() => {
    if (role !== 'ambulance' || !myAmbulance || !isTracking) {
      if (!isTracking) {
        setGeoError(null);
      }
      return;
    }

    if ('geolocation' in navigator) {
      console.log("Starting real-time geolocation tracking for ambulance:", myAmbulance.id);
      const watchId = navigator.geolocation.watchPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          console.log("New physical geolocation coords received:", latitude, longitude);
          setGeoError(null);
          
          await updateAmbulanceStatus(myAmbulance.id, myAmbulance.status, {
            lat: latitude,
            lng: longitude
          });
        },
        (error) => {
          console.warn("Real-time geolocation tracking error:", error);
          let userFriendlyMessage = "GPS tracking unavailable.";
          if (error.code === 1) {
            userFriendlyMessage = "Location access denied. Click 'Open in New Tab' to grant GPS permissions outside the frame.";
          } else if (error.code === 2) {
            userFriendlyMessage = "GPS position unavailable. Ensure device location services are enabled.";
          } else if (error.code === 3) {
            userFriendlyMessage = "GPS tracking request timed out.";
          }
          setGeoError(userFriendlyMessage);
          setIsTracking(false);
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 5000 }
      );

      return () => {
        navigator.geolocation.clearWatch(watchId);
      };
    } else {
      setGeoError("Geolocation is not supported by your browser.");
      setIsTracking(false);
    }
  }, [role, myAmbulance?.id, myAmbulance?.status, isTracking]);

  // Simulated movement for ambulance (fallback when isTracking is false)
  useEffect(() => {
    if (isTracking) return;

    const interval = setInterval(async () => {
      const activeAmbs = ambulances.filter(a => a.status !== 'idle' && a.uid === effectiveUid);
      for (const amb of activeAmbs) {
        const emergency = emergencies.find(e => e.ambulanceId === amb.id && (e.status === 'pending' || e.status === 'active'));
        if (emergency) {
          const hosp = hospitals.find(h => h.id === emergency.hospitalId);
          if (hosp) {
            const step = 0.0005;
            const dLat = hosp.location.lat - amb.location.lat;
            const dLng = hosp.location.lng - amb.location.lng;
            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
            
            if (dist < 0.001) {
              if (amb.status === 'responding') {
                await updateAmbulanceStatus(amb.id, 'transporting', hosp.location);
              }
            } else {
              const moveLat = amb.location.lat + (dLat / dist) * step;
              const moveLng = amb.location.lng + (dLng / dist) * step;
              await updateAmbulanceStatus(amb.id, amb.status, { lat: moveLat, lng: moveLng });
            }
          }
        }
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [effectiveUid, ambulances, emergencies, hospitals, isTracking]);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const logout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070B17] flex flex-col items-center justify-center space-y-4">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-14 h-14 border-4 border-red-500 border-t-transparent rounded-full shadow-2xl shadow-red-500/50"
        />
        <p className="text-slate-400 font-mono text-xs uppercase tracking-widest animate-pulse">Initializing Command Center...</p>
      </div>
    );
  }

  // Summary Metrics calculations
  const totalAvailableBeds = hospitals.reduce((acc, h) => acc + h.availableBeds, 0);
  const activeEmergenciesCount = emergencies.filter(e => e.status === 'active').length;
  const preemptedSignalsCount = trafficSignals.filter(s => s.status === 'emergency-green').length;

  return (
    <div className="min-h-screen bg-[#070B17] text-slate-100 font-sans selection:bg-red-500/30 selection:text-white">
      {/* Sticky Enterprise Command Navbar */}
      <header className="bg-[#111827]/90 backdrop-blur-md border-b border-[#1F2937] sticky top-0 z-[2000] shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
          {/* Left: Logo & Brand */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setRole(null)}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-rose-700 flex items-center justify-center shadow-lg shadow-red-500/20">
              <Siren className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-white flex items-center gap-1.5">
                SmartResponse <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded font-mono uppercase">Command</span>
              </span>
              <span className="text-[10px] text-slate-400 block font-mono">City Emergency Grid v2.4</span>
            </div>
          </div>
          
          {/* Center: Live Grid Status Banner */}
          <div className="hidden lg:flex items-center gap-2 bg-[#070B17] px-3.5 py-1.5 rounded-full border border-[#1F2937] text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-semibold text-slate-300">
              {activeEmergenciesCount > 0 ? `${activeEmergenciesCount} Active Dispatch Corridors` : 'System Operational • All Nodes Online'}
            </span>
          </div>

          {/* Right: Live Meta Info & Controls */}
          <div className="flex items-center gap-3">
            {/* Live Clock Badge */}
            <div className="hidden sm:flex items-center gap-1.5 bg-[#070B17] px-3 py-1 rounded-xl border border-[#1F2937] text-xs font-mono text-slate-300">
              <Clock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>{currentTime || '12:00:00 PM'}</span>
            </div>

            {/* GPS Location Status Badge */}
            <div className="hidden md:flex items-center gap-1.5 bg-[#070B17] px-3 py-1 rounded-xl border border-[#1F2937] text-xs text-slate-300">
              <MapPin className={cn("w-3.5 h-3.5 shrink-0", isSyncedWithGps ? "text-emerald-400" : "text-amber-400")} />
              <span>{isSyncedWithGps ? "Device GPS Active" : "Bengaluru Demo Grid"}</span>
            </div>

            {/* Connection Status & Disconnect Simulator */}
            <button
              type="button"
              onClick={() => setSimulateOffline(!simulateOffline)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer shadow-sm",
                effectiveIsOnline
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-rose-500/10 hover:text-rose-400 hover:border-rose-500/20 group"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-emerald-500/10 hover:text-emerald-400 hover:border-emerald-500/20"
              )}
              title={effectiveIsOnline ? "Click to simulate network outage" : "Click to restore network connection"}
            >
              {effectiveIsOnline ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="group-hover:hidden">Connected</span>
                  <span className="hidden group-hover:inline">Simulate Outage</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
                  <span>Offline</span>
                </>
              )}
            </button>

            {/* User Profile / Logout */}
            <div className="hidden sm:flex flex-col items-end pl-2 border-l border-[#1F2937]">
              <span className="text-xs font-bold text-white">
                {user?.isAnonymous ? 'Guest Dispatcher' : (user?.displayName || 'Authorized User')}
              </span>
              <span className="text-[10px] text-slate-400 capitalize">{role || 'Select Portal'}</span>
            </div>

            {user && !user.isAnonymous ? (
              <button 
                onClick={logout}
                className="p-2 hover:bg-[#1F2937] rounded-xl text-slate-400 transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button 
                onClick={login}
                className="text-xs font-bold text-red-400 hover:text-white px-3 py-1.5 rounded-xl border border-red-500/30 hover:bg-red-500/20 transition-all cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Connection Lost Notification Banner */}
      <AnimatePresence>
        {!effectiveIsOnline && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className={cn(
              "relative overflow-hidden border-b transition-colors duration-300 z-[1900]",
              hasActiveEmergency 
                ? "bg-red-950/80 border-red-800 text-red-200" 
                : "bg-[#111827] border-[#1F2937] text-slate-300"
            )}
          >
            {hasActiveEmergency && (
              <div className="absolute inset-0 bg-red-500/5 animate-pulse pointer-events-none" />
            )}
            
            <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
                  <WifiOff className="w-4 h-4 animate-bounce" />
                </div>
                <div>
                  <h4 className="font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                    Offline Resilience Layer Active
                  </h4>
                  <p className="text-slate-400 mt-0.5">
                    Updates are queued locally via Firestore persistence and will auto-synchronize when connection is re-established.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSimulateOffline(false)}
                className="bg-[#1F2937] hover:bg-slate-700 text-slate-200 font-bold px-3 py-1.5 rounded-lg border border-slate-700 transition-all cursor-pointer shrink-0"
              >
                Reconnect
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        {/* GPS Synchronization Bar */}
        <div className="bg-[#111827] border border-[#1F2937] rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl relative overflow-hidden">
          <div className="flex items-center gap-3.5 z-10 w-full sm:w-auto">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md",
              isSyncedWithGps ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-[#1F2937] text-slate-400 border border-slate-700"
            )}>
              <MapPin className={cn("w-5 h-5", isSyncing && "animate-bounce")} />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm md:text-base flex items-center gap-2">
                {isSyncedWithGps ? "Physical Device Location Synced" : "Default Simulation Coordinates (Bengaluru)"}
                {isSyncedWithGps && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 max-w-md">
                {isSyncedWithGps 
                  ? `Active at ${syncedCoords?.lat.toFixed(4)}, ${syncedCoords?.lng.toFixed(4)}. Surrounding hospitals & traffic nodes generated around you.`
                  : "Synchronize to use your device's actual GPS location or keep using the pre-configured Bengaluru demo grid."
                }
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 z-10 shrink-0 w-full sm:w-auto">
            {isSyncedWithGps && (
              <button
                type="button"
                onClick={handleResetToDefault}
                disabled={isSyncing}
                className="w-full sm:w-auto text-xs font-bold bg-[#1F2937] hover:bg-slate-700 text-slate-300 px-4 py-2.5 rounded-xl border border-slate-700 hover:border-slate-600 transition-all cursor-pointer"
              >
                Reset to Demo Grid
              </button>
            )}
            
            <button
              type="button"
              onClick={handleGpsSync}
              disabled={isSyncing}
              className={cn(
                "w-full sm:w-auto text-xs font-bold px-4 py-2.5 rounded-xl border transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg",
                isSyncedWithGps
                  ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20"
                  : "bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white border-red-500/30 shadow-red-950/40"
              )}
            >
              {isSyncing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Syncing GPS...
                </>
              ) : isSyncedWithGps ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Update Physical GPS
                </>
              ) : (
                <>
                  <Navigation className="w-3.5 h-3.5 animate-pulse" />
                  Sync My Device Location
                </>
              )}
            </button>
          </div>

          {/* Sync Error Display */}
          {syncError && (
            <div className="absolute bottom-0 left-0 right-0 bg-red-950/95 border-t border-red-800 px-4 py-2 text-[11px] text-red-200 flex items-center justify-between z-20">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                {syncError}
              </span>
              <button 
                onClick={() => setSyncError(null)} 
                className="font-bold text-red-400 hover:text-white px-1"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        {!role ? (
          /* Landing Dashboard & Role Selection */
          <div className="space-y-10">
            {/* Hero Banner */}
            <div className="text-center max-w-3xl mx-auto pt-4 space-y-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono font-bold uppercase tracking-wider"
              >
                <Activity className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                Next-Gen Emergency Dispatch Architecture
              </motion.div>
              
              <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight">
                Smart Emergency Response System
              </h1>
              
              <p className="text-slate-400 text-base md:text-lg leading-relaxed">
                Real-time ambulance coordination, hospital bed management and intelligent traffic signal control.
              </p>
            </div>

            {/* Live System Statistics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <motion.div 
                whileHover={{ y: -4 }}
                className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <AmbulanceIcon className="w-16 h-16 text-red-500" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-3">
                  <AmbulanceIcon className="w-5 h-5" />
                </div>
                <div className="text-3xl font-extrabold text-white font-mono">
                  {ambulances.length}
                </div>
                <div className="text-xs font-bold text-slate-300 mt-1">Active Ambulances</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {ambulances.filter(a => a.status !== 'idle').length} currently responding
                </div>
              </motion.div>

              <motion.div 
                whileHover={{ y: -4 }}
                className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <HospitalIcon className="w-16 h-16 text-blue-500" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
                  <HospitalIcon className="w-5 h-5" />
                </div>
                <div className="text-3xl font-extrabold text-white font-mono">
                  {hospitals.length}
                </div>
                <div className="text-xs font-bold text-slate-300 mt-1">Connected Hospitals</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  24/7 Emergency trauma care
                </div>
              </motion.div>

              <motion.div 
                whileHover={{ y: -4 }}
                className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Bed className="w-16 h-16 text-emerald-500" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-3">
                  <Bed className="w-5 h-5" />
                </div>
                <div className="text-3xl font-extrabold text-white font-mono">
                  {totalAvailableBeds}
                </div>
                <div className="text-xs font-bold text-slate-300 mt-1">Available Beds</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Live Firestore inventory
                </div>
              </motion.div>

              <motion.div 
                whileHover={{ y: -4 }}
                className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <TrafficCone className="w-16 h-16 text-amber-500" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-3">
                  <TrafficCone className="w-5 h-5" />
                </div>
                <div className="text-3xl font-extrabold text-white font-mono">
                  {trafficSignals.length}
                </div>
                <div className="text-xs font-bold text-slate-300 mt-1">Smart Traffic Signals</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {preemptedSignalsCount} signals in Green Corridor
                </div>
              </motion.div>
            </div>

            {/* Role Portals Selection Cards */}
            <div className="space-y-4">
              <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                <Radio className="w-5 h-5 text-red-500 animate-pulse" />
                Select Command Module
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <RoleCard 
                  title="Ambulance Operator" 
                  description="Emergency vehicle navigation, live traffic preemption, hospital selection, and patient status logging."
                  icon={<AmbulanceIcon className="w-8 h-8" />}
                  color="from-red-500 to-rose-700 text-white"
                  buttonText="Open Operator Dashboard"
                  onClick={() => {
                    setRole('ambulance');
                    if (localStorage.getItem('emergency_gps_lat')) {
                      setIsTracking(true);
                    }
                  }}
                />
                <RoleCard 
                  title="Hospital Staff" 
                  description="Manage real-time ICU/Emergency bed availability, monitor incoming ambulance ETAs, and prepare trauma bays."
                  icon={<HospitalIcon className="w-8 h-8" />}
                  color="from-blue-500 to-indigo-700 text-white"
                  buttonText="Open Hospital Portal"
                  onClick={() => setRole('hospital')}
                />
                <RoleCard 
                  title="Traffic Control" 
                  description="Monitor active emergency corridors, manually override signal cycles, and clear intersections in real-time."
                  icon={<TrafficCone className="w-8 h-8" />}
                  color="from-amber-500 to-orange-700 text-white"
                  buttonText="Open Control Center"
                  onClick={() => setRole('traffic')}
                />
                <RoleCard 
                  title="Admin & Dispatch" 
                  description="System-wide real-time monitoring of hospital bed availability, emergency bed reservations, fleet telematics, and audit logs."
                  icon={<ShieldCheck className="w-8 h-8" />}
                  color="from-purple-600 to-indigo-800 text-white"
                  buttonText="Open Admin Dashboard"
                  onClick={() => setRole('admin')}
                />
              </div>
            </div>
          </div>
        ) : (
          /* Active Role View Header */
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-[#111827] px-5 py-3 rounded-2xl border border-[#1F2937]">
              <button 
                onClick={() => setRole(null)}
                className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                ← Back to Command Overview
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Current Dashboard:</span>
                <span className="text-xs font-bold uppercase tracking-wider bg-red-500/10 text-red-400 border border-red-500/20 px-2.5 py-1 rounded-lg">
                  {role} Portal
                </span>
              </div>
            </div>

            {role === 'ambulance' && (
              <AmbulanceDashboard 
                ambulance={myAmbulance} 
                hospitals={hospitals} 
                emergencies={emergencies}
                signals={dynamicTrafficSignals}
                emergencyRequests={emergencyRequests}
                isTracking={isTracking}
                setIsTracking={setIsTracking}
                geoError={geoError}
                setGeoError={setGeoError}
                liveLocation={liveLocation}
                gpsPermissionStatus={gpsPermissionStatus}
                hospitalSearchStatus={hospitalSearchStatus}
                hospitalSearchInfo={hospitalSearchInfo}
                onRefreshHospitals={() => {
                  const lat = liveLocation?.lat ?? syncedCoords?.lat ?? 12.9716;
                  const lng = liveLocation?.lng ?? syncedCoords?.lng ?? 77.5946;
                  triggerHospitalRefetch(lat, lng);
                }}
                onRetryGps={handleGpsSync}
              />
            )}
            {role === 'hospital' && (
              <HospitalDashboard 
                hospitals={hospitals} 
                emergencies={emergencies}
                ambulances={ambulances}
                signals={dynamicTrafficSignals}
                emergencyRequests={emergencyRequests}
                center={syncedCoords ? [syncedCoords.lat, syncedCoords.lng] : [12.9716, 77.5946]}
              />
            )}
            {role === 'traffic' && (
              <TrafficDashboard 
                signals={dynamicTrafficSignals} 
                ambulances={ambulances}
                emergencies={emergencies}
                hospitals={hospitals}
                center={syncedCoords ? [syncedCoords.lat, syncedCoords.lng] : [12.9716, 77.5946]}
              />
            )}
            {role === 'admin' && (
              <AdminDashboard 
                hospitals={hospitals}
                ambulances={ambulances}
                emergencies={emergencies}
                emergencyRequests={emergencyRequests}
                signals={dynamicTrafficSignals}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// --- Role Card Component ---
function RoleCard({ title, description, icon, color, buttonText, onClick }: any) {
  return (
    <motion.button
      whileHover={{ y: -6 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="bg-[#111827] p-7 rounded-2xl border border-[#1F2937] text-left hover:border-red-500/40 hover:shadow-2xl hover:shadow-red-500/10 transition-all group flex flex-col justify-between cursor-pointer relative overflow-hidden"
    >
      <div className="space-y-4 relative z-10">
        <div className={cn("w-14 h-14 rounded-2xl bg-gradient-to-br flex items-center justify-center shadow-lg transition-transform group-hover:scale-110", color)}>
          {icon}
        </div>
        <div>
          <h3 className="text-xl font-bold text-white group-hover:text-red-400 transition-colors mb-2">{title}</h3>
          <p className="text-slate-400 text-xs leading-relaxed">{description}</p>
        </div>
      </div>

      <div className="pt-6 mt-6 border-t border-[#1F2937] flex items-center justify-between text-xs font-bold text-slate-300 group-hover:text-white transition-colors relative z-10">
        <span>{buttonText || 'Open Dashboard'}</span>
        <ArrowRight className="w-4 h-4 text-red-500 group-hover:translate-x-1 transition-transform" />
      </div>
    </motion.button>
  );
}

// --- Compact GPS Info Card ---
function GpsStatusCard({ 
  isTracking, 
  setIsTracking, 
  geoError, 
  setGeoError, 
  location,
  liveLocation,
  gpsPermissionStatus,
  hospitalSearchStatus,
  hospitalSearchInfo,
  onRefreshHospitals,
  onRetryGps
}: { 
  isTracking: boolean;
  setIsTracking: (v: boolean) => void;
  geoError: string | null;
  setGeoError: (err: string | null) => void;
  location?: { lat: number; lng: number };
  liveLocation?: { lat: number; lng: number; accuracy: number | null; lastUpdated: string | null } | null;
  gpsPermissionStatus?: 'prompt' | 'granted' | 'denied' | 'requesting' | 'unavailable' | 'error';
  hospitalSearchStatus?: 'idle' | 'searching' | 'success' | 'fallback' | 'error';
  hospitalSearchInfo?: { count: number; radiusKm: number; message: string };
  onRefreshHospitals?: () => void;
  onRetryGps?: () => void;
}) {
  const effectiveLat = liveLocation?.lat ?? location?.lat ?? 12.9716;
  const effectiveLng = liveLocation?.lng ?? location?.lng ?? 77.5946;

  return (
    <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
      {/* Header Badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Navigation className={cn(
            "w-4 h-4", 
            gpsPermissionStatus === 'granted' || isTracking ? "text-emerald-400 animate-pulse" : "text-amber-400"
          )} />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Live Telematics & GPS</span>
        </div>
        <span className={cn(
          "text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1.5",
          gpsPermissionStatus === 'granted'
            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" 
            : gpsPermissionStatus === 'requesting'
              ? "bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse"
              : gpsPermissionStatus === 'denied'
                ? "bg-red-500/10 text-red-400 border-red-500/30"
                : "bg-amber-500/10 text-amber-400 border-amber-500/20"
        )}>
          <span className={cn(
            "w-2 h-2 rounded-full",
            gpsPermissionStatus === 'granted' ? "bg-emerald-400 animate-ping" : "bg-amber-400"
          )} />
          {gpsPermissionStatus === 'granted' 
            ? "LIVE GPS CONNECTED" 
            : gpsPermissionStatus === 'requesting'
              ? "GETTING LOCATION..."
              : gpsPermissionStatus === 'denied'
                ? "LOCATION ACCESS DENIED"
                : "GPS SIMULATION"}
        </span>
      </div>

      {/* Lat/Lng Grid with Accuracy & Timestamp */}
      <div className="space-y-2 bg-[#070B17] p-3 rounded-xl border border-[#1F2937]">
        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div>
            <span className="text-[9px] text-slate-500 uppercase block font-sans">Latitude</span>
            <span className="text-white font-extrabold">{effectiveLat.toFixed(5)}</span>
          </div>
          <div>
            <span className="text-[9px] text-slate-500 uppercase block font-sans">Longitude</span>
            <span className="text-white font-extrabold">{effectiveLng.toFixed(5)}</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-[#1F2937] pt-2 mt-2">
          <span>Accuracy: <strong className="text-emerald-400 font-mono">{liveLocation?.accuracy ? `± ${liveLocation.accuracy} m` : '± 10 m'}</strong></span>
          <span>Updated: <strong className="text-slate-200 font-mono">{liveLocation?.lastUpdated || 'Just now'}</strong></span>
        </div>
      </div>

      {/* Hospital Dynamic Query Status */}
      <div className="p-3 bg-[#070B17] rounded-xl border border-[#1F2937] text-xs space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <HospitalIcon className="w-3.5 h-3.5 text-red-400" /> Nearby Hospital Search
          </span>
          {hospitalSearchStatus === 'searching' && (
            <span className="text-[10px] text-amber-400 font-mono animate-pulse flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" /> Querying OSM...
            </span>
          )}
        </div>

        <p className="text-slate-300 text-[11px] font-medium leading-tight">
          {hospitalSearchStatus === 'searching' 
            ? `Searching OpenStreetMap Overpass API within 10 km...`
            : hospitalSearchStatus === 'fallback'
              ? `${hospitalSearchInfo?.count || 10} hospitals synchronized around GPS coordinates.`
              : hospitalSearchInfo?.message || `${hospitalSearchInfo?.count || 10} real hospitals found near your GPS position.`}
        </p>
      </div>

      {/* Buttons */}
      <div className="space-y-2">
        {onRefreshHospitals && (
          <button
            type="button"
            onClick={onRefreshHospitals}
            disabled={hospitalSearchStatus === 'searching'}
            className="w-full text-xs font-extrabold py-2.5 px-3 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-red-950/30"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", hospitalSearchStatus === 'searching' && "animate-spin")} />
            {hospitalSearchStatus === 'searching' ? "Querying Real Hospitals..." : "Refresh Nearby Hospitals"}
          </button>
        )}

        {gpsPermissionStatus === 'denied' && onRetryGps && (
          <button
            type="button"
            onClick={onRetryGps}
            className="w-full text-xs font-extrabold py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20"
          >
            <Compass className="w-3.5 h-3.5" />
            Retry Location Access Permission
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setGeoError(null);
            setIsTracking(!isTracking);
          }}
          className={cn(
            "w-full text-xs font-bold py-2 px-3 rounded-xl border transition-all flex items-center justify-center gap-2 cursor-pointer",
            isTracking
              ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30"
              : "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
          )}
        >
          <MapIcon className="w-3.5 h-3.5" />
          {isTracking ? "Switch to Simulation Mode" : "Force Re-sync Device Geolocation"}
        </button>
      </div>

      {geoError && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-300 leading-relaxed space-y-1">
          <p className="font-bold flex items-center gap-1.5 text-red-400">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Geolocation Alert
          </p>
          <p className="text-[11px] text-red-200/90">{geoError}</p>
        </div>
      )}
    </div>
  );
}

// --- Ambulance Dashboard ---
function AmbulanceDashboard({ 
  ambulance, 
  hospitals, 
  emergencies, 
  signals,
  emergencyRequests,
  isTracking,
  setIsTracking,
  geoError,
  setGeoError,
  liveLocation,
  gpsPermissionStatus,
  hospitalSearchStatus,
  hospitalSearchInfo,
  onRefreshHospitals,
  onRetryGps
}: { 
  ambulance: Ambulance | null, 
  hospitals: Hospital[], 
  emergencies: Emergency[], 
  signals: TrafficSignal[],
  emergencyRequests?: EmergencyRequest[],
  isTracking: boolean,
  setIsTracking: (t: boolean) => void,
  geoError: string | null,
  setGeoError: (err: string | null) => void,
  liveLocation?: { lat: number; lng: number; accuracy: number | null; lastUpdated: string | null } | null,
  gpsPermissionStatus?: 'prompt' | 'granted' | 'denied' | 'requesting' | 'unavailable' | 'error',
  hospitalSearchStatus?: 'idle' | 'searching' | 'success' | 'fallback' | 'error',
  hospitalSearchInfo?: { count: number; radiusKm: number; message: string },
  onRefreshHospitals?: () => void,
  onRetryGps?: () => void
}) {
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [emergencyType, setEmergencyType] = useState('Cardiac Arrest');
  const [patientInfo, setPatientInfo] = useState('');
  const [reqDepartment, setReqDepartment] = useState('Emergency / Trauma');
  const [reqSeverity, setReqSeverity] = useState<EmergencyRequestSeverity>('high');
  const [reqNotes, setReqNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reservationNotice, setReservationNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'nearest' | 'beds' | 'eta' | 'trauma' | 'cardiac' | 'multispeciality'>('all');

  const [previewRouteCoords, setPreviewRouteCoords] = useState<[number, number][]>([]);
  const [previewDistance, setPreviewDistance] = useState<number | null>(null);
  const [previewEta, setPreviewEta] = useState<number | null>(null);

  const activeEmergency = emergencies.find(e => e.ambulanceId === ambulance?.id && e.status === 'active');

  // Calculate scores and recommendation rationale
  const scoredHospitals = useMemo(() => {
    if (!ambulance || hospitals.length === 0) return [];
    
    return hospitals.map(h => {
      const distKm = parseFloat(calculateDistance(ambulance.location.lat, ambulance.location.lng, h.location.lat, h.location.lng));
      const etaMins = Math.max(1, Math.round((distKm / 40) * 60 + 2));
      const availBeds = h.availableBeds || 10;
      const totalBeds = h.totalBeds || 100;
      const emergencyBeds = h.emergencyBeds || Math.ceil(availBeds * 0.4);
      const queue = h.emergencyQueue !== undefined ? h.emergencyQueue : 2;
      const waitTime = h.waitingTimeMins || 8;
      const occupancyRate = h.occupancyRate || Math.min(95, Math.max(50, Math.round(((totalBeds - availBeds) / totalBeds) * 100)));

      // Matches selected emergency type?
      const matchesEmergencyType = h.emergencyServices?.some(svc => 
        svc.toLowerCase().includes(emergencyType.toLowerCase()) ||
        (emergencyType.includes('Cardiac') && svc.toLowerCase().includes('cardiac')) ||
        (emergencyType.includes('Trauma') && svc.toLowerCase().includes('trauma'))
      );

      // Score calculation
      let score = 100 + (availBeds * 4) + (emergencyBeds * 8) - (distKm * 15) - (etaMins * 3) - (queue * 6) - (waitTime * 2);
      if (matchesEmergencyType) score += 25;

      return {
        hospital: h,
        distKm,
        etaMins,
        availBeds,
        totalBeds,
        emergencyBeds,
        queue,
        waitTime,
        occupancyRate,
        matchesEmergencyType,
        score
      };
    });
  }, [hospitals, ambulance, emergencyType]);

  // Top recommended hospital
  const recommendedMatch = useMemo(() => {
    if (scoredHospitals.length === 0) return null;
    return [...scoredHospitals].sort((a, b) => b.score - a.score)[0];
  }, [scoredHospitals]);

  // Auto-select recommended or first hospital when operator dashboard opens if none selected
  useEffect(() => {
    if (!selectedHospital && hospitals.length > 0) {
      if (recommendedMatch?.hospital) {
        setSelectedHospital(recommendedMatch.hospital);
      } else if (hospitals[0]) {
        setSelectedHospital(hospitals[0]);
      }
    }
  }, [hospitals, recommendedMatch, selectedHospital]);

  // Fallback dataset detection
  const hasFallbackData = useMemo(() => {
    return hospitals.some(h => h.isFallbackData);
  }, [hospitals]);

  // Filtered & sorted hospital list for rendering
  const filteredHospitals = useMemo(() => {
    if (scoredHospitals.length === 0) return [];

    let list = scoredHospitals.filter(item => {
      const queryStr = searchQuery.toLowerCase().trim();
      if (!queryStr) return true;
      return (
        item.hospital.name.toLowerCase().includes(queryStr) ||
        (item.hospital.address && item.hospital.address.toLowerCase().includes(queryStr)) ||
        item.hospital.emergencyServices.some(s => s.toLowerCase().includes(queryStr)) ||
        `${item.distKm} km`.includes(queryStr)
      );
    });

    if (activeFilter === 'nearest') {
      list = [...list].sort((a, b) => a.distKm - b.distKm);
    } else if (activeFilter === 'beds') {
      list = [...list].sort((a, b) => b.availBeds - a.availBeds);
    } else if (activeFilter === 'eta') {
      list = [...list].sort((a, b) => a.etaMins - b.etaMins);
    } else if (activeFilter === 'trauma') {
      list = list.filter(item => item.hospital.emergencyServices.some(s => s.toLowerCase().includes('trauma')));
    } else if (activeFilter === 'cardiac') {
      list = list.filter(item => item.hospital.emergencyServices.some(s => s.toLowerCase().includes('cardiac')));
    } else if (activeFilter === 'multispeciality') {
      list = list.filter(item => item.hospital.emergencyServices.some(s => s.toLowerCase().includes('multi') || s.toLowerCase().includes('general')));
    }

    return list;
  }, [scoredHospitals, searchQuery, activeFilter]);

  // Fetch preview route
  useEffect(() => {
    if (!ambulance || !selectedHospital) {
      setPreviewRouteCoords([]);
      setPreviewDistance(null);
      setPreviewEta(null);
      return;
    }

    let isCancelled = false;
    const fetchRoute = async () => {
      const res = await fetchRealRoute(
        ambulance.location.lat,
        ambulance.location.lng,
        selectedHospital.location.lat,
        selectedHospital.location.lng
      );
      if (isCancelled) return;
      if (res) {
        setPreviewRouteCoords(res.coordinates);
        setPreviewDistance(res.distanceKm);
        setPreviewEta(res.durationMins);
      } else {
        setPreviewRouteCoords([
          [ambulance.location.lat, ambulance.location.lng],
          [selectedHospital.location.lat, selectedHospital.location.lng]
        ]);
        const dist = parseFloat(calculateDistance(
          ambulance.location.lat,
          ambulance.location.lng,
          selectedHospital.location.lat,
          selectedHospital.location.lng
        ));
        setPreviewDistance(dist);
        setPreviewEta(Math.max(1, Math.round((dist / 40) * 60 + 2)));
      }
    };
    fetchRoute();
    return () => {
      isCancelled = true;
    };
  }, [ambulance?.id, ambulance?.location.lat, ambulance?.location.lng, selectedHospital?.id]);

  const sortedHospitals = useMemo(() => {
    if (!ambulance) return hospitals;
    return [...hospitals].sort((a, b) => {
      const distA = parseFloat(calculateDistance(ambulance.location.lat, ambulance.location.lng, a.location.lat, a.location.lng));
      const distB = parseFloat(calculateDistance(ambulance.location.lat, ambulance.location.lng, b.location.lat, b.location.lng));
      return distA - distB;
    });
  }, [hospitals, ambulance]);

  const targetHospitalForRoute = useMemo(() => {
    if (activeEmergency) {
      return hospitals.find(h => h.id === activeEmergency.hospitalId) || null;
    }
    return selectedHospital;
  }, [activeEmergency, selectedHospital, hospitals]);

  const mapCenter = useMemo<[number, number]>(() => {
    if (ambulance) {
      if (targetHospitalForRoute) {
        return [
          (ambulance.location.lat + targetHospitalForRoute.location.lat) / 2,
          (ambulance.location.lng + targetHospitalForRoute.location.lng) / 2
        ];
      }
      return [ambulance.location.lat, ambulance.location.lng];
    }
    return [12.9716, 77.5946];
  }, [ambulance, targetHospitalForRoute]);

  const activeDynamicEta = useMemo(() => {
    if (!ambulance || !activeEmergency) return null;
    const route = activeEmergency.routeCoords;
    if (route && route.length > 0) {
      let closestIndex = 0;
      let minDist = Infinity;
      for (let i = 0; i < route.length; i++) {
        const dLat = route[i].lat - ambulance.location.lat;
        const dLng = route[i].lng - ambulance.location.lng;
        const distSq = dLat * dLat + dLng * dLng;
        if (distSq < minDist) {
          minDist = distSq;
          closestIndex = i;
        }
      }
      const fraction = (route.length - 1 - closestIndex) / (route.length - 1 || 1);
      const originalDuration = activeEmergency.etaMins || 15;
      return Math.max(0, Math.round(originalDuration * fraction));
    }

    const hosp = hospitals.find(h => h.id === activeEmergency.hospitalId);
    if (!hosp) return null;
    const dist = parseFloat(calculateDistance(
      ambulance.location.lat, 
      ambulance.location.lng, 
      hosp.location.lat, 
      hosp.location.lng
    ));
    return Math.max(1, Math.round((dist / 40) * 60 + 2));
  }, [ambulance?.location.lat, ambulance?.location.lng, activeEmergency, hospitals]);

  const handleStartEmergency = async () => {
    if (!ambulance || !selectedHospital) return;
    setIsSubmitting(true);
    try {
      const routeData = await fetchRealRoute(
        ambulance.location.lat,
        ambulance.location.lng,
        selectedHospital.location.lat,
        selectedHospital.location.lng
      );
      
      let routeCoordsForDb = null;
      let durationMins = 15;

      if (routeData) {
        routeCoordsForDb = routeData.coordinates.map(coord => ({ lat: coord[0], lng: coord[1] }));
        durationMins = routeData.durationMins;
      } else {
        routeCoordsForDb = [
          { lat: ambulance.location.lat, lng: ambulance.location.lng },
          { lat: selectedHospital.location.lat, lng: selectedHospital.location.lng }
        ];
        const dist = parseFloat(calculateDistance(
          ambulance.location.lat,
          ambulance.location.lng,
          selectedHospital.location.lat,
          selectedHospital.location.lng
        ));
        durationMins = Math.max(1, Math.round((dist / 40) * 60 + 2));
      }

      const id = await createEmergency(
        ambulance.id, 
        selectedHospital.id, 
        emergencyType, 
        patientInfo,
        routeCoordsForDb,
        durationMins
      );
      await updateAmbulanceStatus(ambulance.id, 'responding', ambulance.location);
      for (const signal of signals) {
        await updateSignalStatus(signal.id, 'emergency-green', ambulance.id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendBedRequest = async () => {
    if (!ambulance || !selectedHospital) return;
    setIsSubmitting(true);
    setReservationNotice(null);
    try {
      await createEmergencyBedRequest({
        ambulanceId: ambulance.id,
        ambulanceDriverName: ambulance.driverName || 'Ambulance Unit',
        patientId: 'PAT-' + Math.floor(1000 + Math.random() * 9000),
        hospitalId: selectedHospital.id,
        hospitalName: selectedHospital.name,
        emergencyType,
        severity: reqSeverity,
        requiredDepartment: reqDepartment,
        patientCondition: patientInfo || 'Emergency Patient',
        notes: reqNotes,
        ambulanceLocation: ambulance.location,
        etaMins: previewEta || 10,
        distanceKm: previewDistance || 2.5
      });

      // Also trigger emergency transport preemption
      await handleStartEmergency();
      setReservationNotice(`Emergency bed request successfully transmitted to ${selectedHospital.name}. Hospital notified in real-time.`);
    } catch (e: any) {
      console.error("Failed to submit emergency bed request", e);
      setReservationNotice("Request Error: " + (e?.message || String(e)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!ambulance || !activeEmergency) return;
    await updateDoc(doc(db, 'emergencies', activeEmergency.id), { status: 'completed' });
    await updateAmbulanceStatus(ambulance.id, 'idle', ambulance.location);
    for (const signal of signals) {
      if (signal.activeAmbulanceId === ambulance.id) {
        await updateSignalStatus(signal.id, 'normal');
      }
    }
  };

  const simulatedSpeed = ambulance?.status === 'idle' ? 0 : 54;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Map & Hospital Selection (~65% width) */}
      <div className="lg:col-span-2 space-y-6">
        <EmergencyMap 
          hospitals={hospitals} 
          ambulances={ambulance ? [ambulance] : []} 
          signals={signals} 
          center={mapCenter}
          onSelectHospital={setSelectedHospital}
          selectedHospital={targetHospitalForRoute}
          recommendedHospitalId={recommendedMatch?.hospital.id}
          emergencies={emergencies}
          routeCoords={activeEmergency ? undefined : previewRouteCoords}
        />

        {/* Fallback Data Notification Banner */}
        {hasFallbackData && (
          <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-4 rounded-2xl text-xs flex items-center justify-between shadow-xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 animate-pulse" />
              <div>
                <span className="font-bold text-white text-sm block">Live Overpass Hospital Lookup Fallback</span>
                <span className="text-amber-200/80">Using real curated hospital dataset synchronized around your GPS coordinates.</span>
              </div>
            </div>
            <span className="text-[10px] font-mono bg-amber-500/20 px-3 py-1 rounded-xl border border-amber-500/30 text-amber-200 font-extrabold uppercase shrink-0">
              Active GPS Fallback
            </span>
          </div>
        )}

        {/* Smart Recommendation Target Card */}
        {recommendedMatch && (
          <div className="bg-gradient-to-r from-amber-500/15 via-[#111827] to-amber-500/10 border-2 border-amber-500/40 rounded-2xl p-5 shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-amber-400 font-extrabold text-sm uppercase tracking-wider">
                <Trophy className="w-5 h-5 text-amber-400 animate-bounce" />
                <span>🏆 Recommended Emergency Hospital</span>
              </div>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full font-extrabold uppercase tracking-wider">
                Rank #1 Score ({Math.round(recommendedMatch.score)} pts)
              </span>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  {recommendedMatch.hospital.name}
                </h3>
                {recommendedMatch.hospital.address && (
                  <p className="text-xs text-slate-300 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{recommendedMatch.hospital.address}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="bg-[#070B17] px-3.5 py-2 rounded-xl border border-amber-500/30 text-center">
                  <span className="text-[9px] text-slate-400 block font-mono uppercase">Distance</span>
                  <span className="text-sm font-extrabold text-amber-400 font-mono">{recommendedMatch.distKm} km</span>
                </div>
                <div className="bg-[#070B17] px-3.5 py-2 rounded-xl border border-amber-500/30 text-center">
                  <span className="text-[9px] text-slate-400 block font-mono uppercase">ETA</span>
                  <span className="text-sm font-extrabold text-emerald-400 font-mono">{recommendedMatch.etaMins} mins</span>
                </div>
                <div className="bg-[#070B17] px-3.5 py-2 rounded-xl border border-amber-500/30 text-center">
                  <span className="text-[9px] text-slate-400 block font-mono uppercase">Beds</span>
                  <span className="text-sm font-extrabold text-blue-400 font-mono">{recommendedMatch.availBeds} Avail</span>
                </div>
              </div>
            </div>

            {/* Recommendation Rationale */}
            <div className="mt-3.5 space-y-2">
              <span className="text-[10px] font-extrabold uppercase text-amber-400 tracking-wider block">Recommendation Rationale:</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">Optimal Proximity ({recommendedMatch.distKm} km)</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{recommendedMatch.emergencyBeds} ER Bays Available</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">Fast Intake ({recommendedMatch.waitTime}m wait)</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{emergencyType} Unit</span>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => setSelectedHospital(recommendedMatch.hospital)}
                className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-amber-500/20"
              >
                <Zap className="w-4 h-4 fill-current" />
                Select Recommended Target ({recommendedMatch.hospital.name})
              </button>
            </div>
          </div>
        )}

        {/* Dispatch Details Panel - Prominent at start of dashboard */}
        {selectedHospital && !activeEmergency && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-red-500 fill-red-500/20 animate-pulse" />
                Dispatch Details for {selectedHospital.name}
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                  <Bed className="w-3.5 h-3.5 text-emerald-400" />
                  {selectedHospital.availableBeds} Beds Avail
                </span>
              </div>
            </div>
            
            {/* Distance & ETA Row */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-red-950/20 border border-red-500/20 rounded-xl text-xs font-mono">
              <div>
                <span className="text-slate-400 font-sans font-bold block uppercase tracking-wider text-[9px]">Road Distance</span>
                <span className="text-lg font-black text-white block mt-0.5">
                  {previewDistance !== null ? `${previewDistance} km` : `${parseFloat(calculateDistance(ambulance?.location.lat || 12.9716, ambulance?.location.lng || 77.5946, selectedHospital.location.lat, selectedHospital.location.lng))} km`}
                </span>
              </div>
              <div className="border-l border-red-500/20 pl-4">
                <span className="text-slate-400 font-sans font-bold block uppercase tracking-wider text-[9px]">Calculated ETA</span>
                <span className="text-lg font-black text-red-400 block mt-0.5 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-red-500" /> 
                  {previewEta !== null ? `${previewEta} mins` : `${Math.max(1, Math.round((parseFloat(calculateDistance(ambulance?.location.lat || 12.9716, ambulance?.location.lng || 77.5946, selectedHospital.location.lat, selectedHospital.location.lng)) / 40) * 60 + 2))} mins`}
                </span>
              </div>
            </div>

            {/* Emergency Classification & Patient Info Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Emergency Classification</label>
                <select 
                  value={emergencyType}
                  onChange={(e) => setEmergencyType(e.target.value)}
                  className="w-full bg-[#070B17] border border-[#1F2937] rounded-xl px-3.5 py-2.5 text-xs text-white focus:ring-2 focus:ring-red-500 outline-none font-medium"
                >
                  <option>Cardiac Arrest</option>
                  <option>Trauma / Accident</option>
                  <option>Stroke</option>
                  <option>Respiratory Distress</option>
                  <option>Other Emergency</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Patient Info (Optional)</label>
                <input 
                  type="text"
                  placeholder="Age, symptoms, vitals..."
                  value={patientInfo}
                  onChange={(e) => setPatientInfo(e.target.value)}
                  className="w-full bg-[#070B17] border border-[#1F2937] rounded-xl px-3.5 py-2.5 text-xs text-white focus:ring-2 focus:ring-red-500 outline-none"
                />
              </div>
            </div>

            {/* Department Bed & Severity Level Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Required Department Bed</label>
                <select 
                  value={reqDepartment}
                  onChange={(e) => setReqDepartment(e.target.value)}
                  className="w-full bg-[#070B17] border border-[#1F2937] rounded-xl px-3.5 py-2.5 text-xs text-white focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                >
                  <option>Emergency / Trauma</option>
                  <option>Cardiac ICU</option>
                  <option>Surgical ICU</option>
                  <option>Neuro ICU</option>
                  <option>Pediatric ICU</option>
                  <option>General Emergency Ward</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Patient Clinical Severity</label>
                <select 
                  value={reqSeverity}
                  onChange={(e) => setReqSeverity(e.target.value as EmergencyRequestSeverity)}
                  className="w-full bg-[#070B17] border border-[#1F2937] rounded-xl px-3.5 py-2.5 text-xs text-white focus:ring-2 focus:ring-amber-500 outline-none font-medium"
                >
                  <option value="critical">🔴 CRITICAL (Immediate Life Threat)</option>
                  <option value="high">🟠 HIGH (Urgent Resuscitation)</option>
                  <option value="moderate">🟡 MODERATE (Stable Monitoring)</option>
                </select>
              </div>
            </div>

            {reservationNotice && (
              <div className="p-3.5 bg-blue-500/10 border border-blue-500/30 rounded-xl text-xs text-blue-300 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span>{reservationNotice}</span>
              </div>
            )}

            {/* Big Action Button */}
            <div className="space-y-2 pt-1">
              <button 
                type="button"
                onClick={async () => {
                  await handleSendBedRequest();
                }}
                disabled={isSubmitting}
                className="w-full bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-rose-500 disabled:opacity-50 text-white font-extrabold py-4 px-4 rounded-xl transition-all flex items-center justify-center gap-2.5 shadow-xl shadow-red-950/60 cursor-pointer text-sm tracking-wide"
              >
                <Navigation className="w-5 h-5 text-white fill-current" />
                Initiate Emergency Transport & Preemption
              </button>

              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 pt-1">
                <span className="flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-400" /> Preempts {signals.length} Traffic Signals along route to Green
                </span>
                <span className="text-slate-500">Auto-reserves ER bed at target facility</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Hospital Selector List */}
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <HospitalIcon className="w-5 h-5 text-red-500" />
              Nearby Real Hospitals
            </h2>
            <span className="text-xs font-mono font-bold bg-[#070B17] text-slate-400 px-3 py-1.5 rounded-full border border-[#1F2937] self-start sm:self-auto">
              {filteredHospitals.length} Facilities Found
            </span>
          </div>

          {/* Search & Filter Bar */}
          <div className="space-y-3 pt-1">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input 
                type="text"
                placeholder="Search hospitals by name, facility, or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#070B17] border border-[#1F2937] focus:border-red-500 focus:outline-none text-white text-xs rounded-xl pl-10 pr-8 py-2.5 transition-colors placeholder:text-slate-600"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs font-mono"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'all', label: 'All' },
                { id: 'nearest', label: 'Nearest' },
                { id: 'beds', label: 'Beds Avail' },
                { id: 'eta', label: 'Lowest ETA' },
                { id: 'trauma', label: 'Trauma' },
                { id: 'cardiac', label: 'Cardiac' },
                { id: 'multispeciality', label: 'Multi-Spec' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id as any)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border",
                    activeFilter === f.id
                      ? "bg-red-600 text-white border-red-500 shadow-md shadow-red-600/20"
                      : "bg-[#070B17] text-slate-400 border-[#1F2937] hover:border-slate-700 hover:text-white"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          
          <div className="space-y-4 pt-2">
            {filteredHospitals.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs border border-dashed border-[#1F2937] rounded-2xl">
                No hospitals match your active search or filter criteria.
              </div>
            ) : (
              filteredHospitals.map(({ hospital: h, distKm, etaMins, availBeds, totalBeds, emergencyBeds, queue, waitTime, occupancyRate }) => {
                const isSelected = selectedHospital?.id === h.id;
                const isRecommended = recommendedMatch?.hospital.id === h.id;

                return (
                  <div
                    key={h.id}
                    className={cn(
                      "p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group shadow-lg",
                      isSelected 
                        ? "bg-gradient-to-r from-red-500/15 via-[#111827] to-red-500/10 border-red-500 ring-2 ring-red-500/40 shadow-red-500/20" 
                        : isRecommended 
                          ? "bg-gradient-to-r from-amber-500/10 via-[#111827] to-amber-500/5 border-amber-500/40 hover:border-amber-500/70"
                          : "bg-[#070B17]/80 backdrop-blur-md border-[#1F2937] hover:border-slate-600 hover:-translate-y-0.5"
                    )}
                  >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <div className={cn(
                          "w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl shrink-0 shadow-md transition-transform group-hover:scale-105",
                          isSelected 
                            ? "bg-red-600 text-white shadow-red-600/40" 
                            : isRecommended 
                              ? "bg-amber-500 text-slate-950 shadow-amber-500/30"
                              : "bg-[#1F2937] text-blue-400 border border-slate-700"
                        )}>
                          {isRecommended ? "🏆" : "🏥"}
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-extrabold text-white text-base group-hover:text-red-400 transition-colors">
                              {h.name}
                            </h3>
                            {isRecommended && (
                              <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                                🏆 Recommended
                              </span>
                            )}
                            {isSelected && (
                              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                                🟢 Target Selected
                              </span>
                            )}
                          </div>

                          {h.address && (
                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="truncate max-w-md">{h.address}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Distance & ETA Badges */}
                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                        <div className="bg-[#070B17] px-3 py-1.5 rounded-xl border border-[#1F2937] text-center">
                          <span className="text-[9px] text-slate-500 uppercase block font-mono">Distance</span>
                          <span className="text-xs font-bold text-white font-mono flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-red-400" /> {distKm} km
                          </span>
                        </div>
                        <div className="bg-[#070B17] px-3 py-1.5 rounded-xl border border-[#1F2937] text-center">
                          <span className="text-[9px] text-slate-500 uppercase block font-mono">ETA</span>
                          <span className="text-xs font-bold text-red-400 font-mono flex items-center gap-1">
                            <Clock className="w-3 h-3 text-red-500" /> {etaMins} mins
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Operational Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-3.5 p-3 bg-[#070B17] rounded-xl border border-[#1F2937] text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-sans block">Total / Avail Beds</span>
                        <span className="font-bold text-blue-400 font-mono text-xs flex items-center gap-1 mt-0.5">
                          <Bed className="w-3.5 h-3.5" /> {availBeds} / {totalBeds} Beds
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-sans block">ER / ICU Bays</span>
                        <span className="font-bold text-amber-400 font-mono text-xs flex items-center gap-1 mt-0.5">
                          <AmbulanceIcon className="w-3.5 h-3.5" /> {emergencyBeds} ER • {h.icuBeds || 3} ICU
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-sans block">ER Queue & Wait</span>
                        <span className="font-bold text-emerald-400 font-mono text-xs flex items-center gap-1 mt-0.5">
                          <Clock className="w-3.5 h-3.5" /> {queue} waiting ({waitTime}m)
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-sans block">Doctors On Duty</span>
                        <span className="font-bold text-purple-400 font-mono text-xs flex items-center gap-1 mt-0.5">
                          <Activity className="w-3.5 h-3.5" /> {h.doctorsOnDuty || 5} Specialists
                        </span>
                      </div>
                    </div>

                    {/* Occupancy Rate Bar */}
                    <div className="space-y-1 mb-3.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-bold">
                          Capacity & Occupancy
                        </span>
                        <span className={cn(
                          "font-mono font-bold px-2 py-0.5 rounded text-[10px]",
                          occupancyRate < 75 ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : occupancyRate < 88 ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"
                        )}>
                          {occupancyRate}% Occupied ({occupancyRate < 75 ? "Optimal Capacity" : occupancyRate < 88 ? "Moderate Volume" : "High Demand"})
                        </span>
                      </div>
                      <div className="w-full bg-[#070B17] h-2 rounded-full overflow-hidden border border-[#1F2937]">
                        <div 
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            occupancyRate < 75 ? "bg-emerald-500" : occupancyRate < 88 ? "bg-amber-500" : "bg-red-500"
                          )}
                          style={{ width: `${occupancyRate}%` }}
                        />
                      </div>
                    </div>

                    {/* Footer Buttons */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1F2937]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {h.emergencyServices?.map((svc, i) => (
                          <span key={i} className="text-[10px] bg-[#1F2937] text-slate-300 px-2.5 py-0.5 rounded-md border border-slate-700 font-medium">
                            {svc}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedHospital(h)}
                          className={cn(
                            "px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-md",
                            isSelected 
                              ? "bg-emerald-600 text-white hover:bg-emerald-500" 
                              : "bg-red-600 hover:bg-red-500 text-white"
                          )}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          {isSelected ? "Selected" : "Select Hospital"}
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedHospital(h)}
                          className="px-3 py-2 bg-[#1F2937] hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition-colors flex items-center gap-1 border border-slate-700 cursor-pointer"
                        >
                          <Navigation className="w-3.5 h-3.5 text-blue-400" />
                          View Route
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Telematics & Controls Panel */}
      <div className="space-y-6">
        {/* Compact GPS Card */}
        <GpsStatusCard 
          isTracking={isTracking}
          setIsTracking={setIsTracking}
          geoError={geoError}
          setGeoError={setGeoError}
          location={ambulance?.location}
          liveLocation={liveLocation}
          gpsPermissionStatus={gpsPermissionStatus}
          hospitalSearchStatus={hospitalSearchStatus}
          hospitalSearchInfo={hospitalSearchInfo}
          onRefreshHospitals={onRefreshHospitals}
          onRetryGps={onRetryGps}
        />

        {/* Real-Time Bed Reservation Tracker Card */}
        {(() => {
          const activeReq = (emergencyRequests || []).find(
            r => r.ambulanceId === ambulance?.id && ['pending', 'accepted', 'bed_reserved', 'rejected'].includes(r.status)
          );
          if (!activeReq) return null;

          return (
            <div className={cn(
              "p-5 rounded-2xl border shadow-xl space-y-3.5 transition-all",
              activeReq.status === 'bed_reserved' || activeReq.status === 'accepted'
                ? "bg-emerald-500/10 border-emerald-500/30"
                : activeReq.status === 'pending'
                ? "bg-amber-500/10 border-amber-500/30"
                : "bg-red-500/10 border-red-500/30"
            )}>
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <Bed className={cn(
                    "w-5 h-5",
                    activeReq.status === 'bed_reserved' ? "text-emerald-400" : activeReq.status === 'pending' ? "text-amber-400 animate-pulse" : "text-red-400"
                  )} />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Bed Reservation Status</h3>
                </div>
                <span className={cn(
                  "text-[10px] font-bold uppercase font-mono px-2.5 py-0.5 rounded-full border",
                  activeReq.status === 'bed_reserved' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" :
                  activeReq.status === 'pending' ? "bg-amber-500/20 text-amber-300 border-amber-500/30" :
                  "bg-red-500/20 text-red-300 border-red-500/30"
                )}>
                  {activeReq.status === 'bed_reserved' ? "BED CONFIRMED" : activeReq.status === 'pending' ? "AWAITING CONFIRMATION" : "REQUEST DECLINED"}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Target Hospital:</span>
                  <span className="font-extrabold text-white">{activeReq.hospitalName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Department:</span>
                  <span className="font-bold text-blue-300">{activeReq.requiredDepartment}</span>
                </div>
                {activeReq.reservedBedId && (
                  <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 rounded-xl flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" /> Reserved Bed Code:
                    </span>
                    <span className="font-mono text-sm font-black text-emerald-300 tracking-wider bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/40">
                      {activeReq.reservedBedId}
                    </span>
                  </div>
                )}
                {activeReq.rejectionReason && (
                  <div className="p-2 bg-red-950/60 border border-red-500/30 rounded-xl text-red-300 text-[11px]">
                    <strong>Hospital Reason:</strong> {activeReq.rejectionReason}
                  </div>
                )}
              </div>

              {['pending', 'accepted', 'bed_reserved'].includes(activeReq.status) && (
                <button
                  type="button"
                  onClick={async () => {
                    await cancelEmergencyRequest(activeReq.requestId, "Cancelled by ambulance driver");
                  }}
                  className="w-full bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold py-2 rounded-xl text-xs transition-colors border border-red-500/30 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel Bed Reservation
                </button>
              )}
            </div>
          );
        })()}

        {/* Current Vehicle Status Card */}
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-red-500" /> Telematics Status
            </h3>
            <span className={cn(
              "text-[10px] font-bold font-mono uppercase px-2.5 py-0.5 rounded-full border",
              ambulance?.status === 'idle' 
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                : "bg-red-500/10 text-red-400 border-red-500/20 animate-pulse"
            )}>
              {ambulance?.status || 'OFFLINE'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#070B17] p-3 rounded-xl border border-[#1F2937]">
              <span className="text-[9px] text-slate-500 uppercase block">Vehicle Unit ID</span>
              <span className="font-extrabold text-white font-mono text-sm">AMB-{ambulance?.id.slice(-4).toUpperCase() || '702'}</span>
            </div>
            <div className="bg-[#070B17] p-3 rounded-xl border border-[#1F2937]">
              <span className="text-[9px] text-slate-500 uppercase block">Driver Operator</span>
              <span className="font-bold text-slate-200 text-xs truncate block">{ambulance?.driverName}</span>
            </div>
            <div className="bg-[#070B17] p-3 rounded-xl border border-[#1F2937]">
              <span className="text-[9px] text-slate-500 uppercase block">Current Speed</span>
              <span className="font-extrabold text-blue-400 font-mono text-sm">{simulatedSpeed} km/h</span>
            </div>
            <div className="bg-[#070B17] p-3 rounded-xl border border-[#1F2937]">
              <span className="text-[9px] text-slate-500 uppercase block">Target Hospital</span>
              <span className="font-bold text-slate-200 text-xs truncate block">
                {hospitals.find(h => h.id === activeEmergency?.hospitalId)?.name || 'None'}
              </span>
            </div>
          </div>

          {activeEmergency && (
            <div className="space-y-3 pt-3 border-t border-[#1F2937]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold">Estimated Arrival</span>
                <span className="font-extrabold text-red-400 font-mono flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                  {activeDynamicEta !== null ? `${activeDynamicEta} mins` : 'Calculating...'}
                </span>
              </div>

              {/* Animated Route Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span>En Route</span>
                  <span>100% Hospital Arrival</span>
                </div>
                <div className="w-full bg-[#070B17] h-2 rounded-full overflow-hidden border border-[#1F2937]">
                  <motion.div 
                    initial={{ width: '0%' }}
                    animate={{ width: '65%' }}
                    transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                    className="h-full bg-gradient-to-r from-red-600 to-rose-500 rounded-full"
                  />
                </div>
              </div>

              <button 
                type="button"
                onClick={handleComplete}
                className="w-full bg-[#1F2937] hover:bg-slate-700 text-white font-bold py-3 rounded-xl border border-slate-700 transition-all cursor-pointer text-xs"
              >
                Mark Case Completed
              </button>
            </div>
          )}
        </div>

        {/* Signal Preemption Overview */}
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-3">
          <h3 className="font-extrabold text-white text-xs uppercase tracking-wider flex items-center gap-2">
            <TrafficCone className="w-4 h-4 text-amber-500" />
            Corridor Preemption Status
          </h3>
          <div className="space-y-2">
            {signals.map((s, i) => (
              <div key={s.id} className="flex items-center justify-between p-2.5 bg-[#070B17] rounded-xl border border-[#1F2937] text-xs">
                <span className="font-mono text-slate-400">Junction #{i + 1}</span>
                <span className={cn(
                  "text-[10px] font-bold font-mono uppercase px-2 py-0.5 rounded-full",
                  s.status === 'emergency-green' ? "bg-emerald-500/10 text-emerald-400" : "bg-[#1F2937] text-slate-500"
                )}>
                  {s.status === 'emergency-green' ? 'Emergency Green' : 'Normal Cycle'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Hospital Dashboard ---
function HospitalDashboard({ 
  hospitals, 
  emergencies, 
  ambulances,
  signals,
  emergencyRequests = [],
  center
}: { 
  hospitals: Hospital[], 
  emergencies: Emergency[], 
  ambulances: Ambulance[],
  signals: TrafficSignal[],
  emergencyRequests?: EmergencyRequest[],
  center: [number, number]
}) {
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(hospitals[0]?.id || '');
  const [actionError, setActionError] = useState<string | null>(null);

  const activeAlerts = emergencies.filter(e => e.status === 'pending' || e.status === 'active');
  
  // Pending and Reserved bed requests for the selected hospital or all
  const filteredRequests = emergencyRequests.filter(r => 
    (!selectedHospitalId || r.hospitalId === selectedHospitalId) &&
    ['pending', 'accepted', 'bed_reserved'].includes(r.status)
  );

  const handleUpdateBeds = async (hospitalId: string, change: number) => {
    const h = hospitals.find(h => h.id === hospitalId);
    if (!h) return;
    const newCount = Math.max(0, Math.min(h.totalBeds, h.availableBeds + change));
    await updateDoc(doc(db, 'hospitals', hospitalId), { availableBeds: newCount });
  };

  const handleAcceptBed = async (req: EmergencyRequest) => {
    setActionError(null);
    try {
      await acceptAndReserveBed(req.requestId, req.hospitalId, req.requiredDepartment);
    } catch (e: any) {
      console.error("Failed to reserve bed", e);
      setActionError(e?.message || "Failed to reserve bed. No beds available.");
    }
  };

  const handleRejectBed = async (req: EmergencyRequest) => {
    setActionError(null);
    try {
      await rejectEmergencyRequest(req.requestId, "Emergency Ward at Maximum Capacity");
    } catch (e: any) {
      console.error("Failed to reject request", e);
      setActionError(e?.message || "Failed to reject request.");
    }
  };

  const handleArrived = async (req: EmergencyRequest) => {
    setActionError(null);
    try {
      await markPatientArrived(req.requestId);
    } catch (e: any) {
      console.error("Failed to mark patient arrived", e);
      setActionError(e?.message || "Failed to update arrival state.");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <EmergencyMap 
          hospitals={hospitals} 
          ambulances={ambulances} 
          signals={signals} 
          center={center}
          emergencies={emergencies}
        />

        {/* Real-Time Emergency Bed Reservation Requests */}
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1F2937] pb-4">
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Bed className="w-5 h-5 text-blue-400 animate-pulse" />
                Emergency Bed Reservation Requests Desk
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Atomic pre-arrival bed lock & triage confirmation</p>
            </div>

            <div className="flex items-center gap-2">
              <select 
                value={selectedHospitalId}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                className="bg-[#070B17] border border-[#1F2937] rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">All Hospital Wards</option>
                {hospitals.map(h => (
                  <option key={h.id} value={h.id}>{h.name} ({h.availableBeds} beds)</option>
                ))}
              </select>
            </div>
          </div>

          {actionError && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-300">
              {actionError}
            </div>
          )}

          <div className="space-y-4">
            {filteredRequests.length === 0 ? (
              <div className="text-center py-10 border border-dashed border-[#1F2937] rounded-2xl bg-[#070B17]/40">
                <CheckCircle2 className="w-10 h-10 text-blue-500/30 mx-auto mb-2" />
                <p className="text-slate-400 text-sm font-semibold">No pending bed reservation requests.</p>
                <p className="text-xs text-slate-600 mt-0.5">Hospital ER desks in standby mode.</p>
              </div>
            ) : (
              filteredRequests.map(req => {
                const isPending = req.status === 'pending';
                const isReserved = req.status === 'bed_reserved' || req.status === 'accepted';
                const severityColor = req.severity === 'critical' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                                      req.severity === 'high' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                      'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';

                return (
                  <motion.div
                    key={req.requestId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      "p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg transition-all",
                      isReserved ? "bg-emerald-500/5 border-emerald-500/20" : "bg-blue-500/5 border-blue-500/20"
                    )}
                  >
                    <div className="flex items-start gap-4">
                      <div className={cn(
                        "w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0 shadow-lg",
                        isReserved ? "bg-gradient-to-br from-emerald-600 to-teal-700 shadow-emerald-600/30" : "bg-gradient-to-br from-blue-600 to-indigo-700 shadow-blue-600/30"
                      )}>
                        <Bed className="w-6 h-6" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-extrabold text-white text-base">{req.emergencyType}</h4>
                          <span className={cn("text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded-full border", severityColor)}>
                            {(req.severity || 'high').toUpperCase()} SEVERITY
                          </span>
                          <span className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            {req.requiredDepartment}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300">
                          <strong>Patient Info:</strong> {req.patientCondition || 'Emergency Intake'}
                        </p>
                        {req.notes && (
                          <p className="text-xs text-slate-400 italic">
                            "{req.notes}"
                          </p>
                        )}

                        <div className="flex items-center gap-4 text-xs pt-1">
                          <span className="font-bold text-slate-300 flex items-center gap-1">
                            <AmbulanceIcon className="w-3.5 h-3.5 text-blue-400" /> {req.ambulanceDriverName}
                          </span>
                          <span className="font-mono font-bold text-red-400 flex items-center gap-1 bg-red-500/10 px-2 py-0.5 rounded-md">
                            <Clock className="w-3.5 h-3.5 text-red-500" /> ETA: {req.etaMins || 10} mins ({req.distanceKm || 2.5} km)
                          </span>
                          <span className="text-slate-500 text-[11px] font-mono">
                            Target: {req.hospitalName}
                          </span>
                        </div>

                        {req.reservedBedId && (
                          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs font-mono font-bold text-emerald-300">
                            <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            CONFIRMED BED: <span className="text-emerald-200 underline">{req.reservedBedId}</span> ({req.reservedBedDept})
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isPending ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAcceptBed(req)}
                            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-4 h-4" /> ACCEPT & RESERVE BED
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectBed(req)}
                            className="bg-[#1F2937] hover:bg-slate-700 text-slate-300 font-bold text-xs px-3 py-2.5 rounded-xl border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5 text-red-400" /> Decline
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleArrived(req)}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-1.5 cursor-pointer font-mono"
                        >
                          <CheckCircle2 className="w-4 h-4" /> MARK PATIENT ARRIVED / ADMITTED
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        {/* Incoming Emergency Alerts */}
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
            Incoming Emergency Patients Queue
          </h2>
          
          <div className="space-y-4">
            {activeAlerts.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-[#1F2937] rounded-2xl bg-[#070B17]/40">
                <CheckCircle2 className="w-12 h-12 text-emerald-500/30 mx-auto mb-3" />
                <p className="text-slate-400 text-sm font-semibold">No active incoming emergency dispatches.</p>
                <p className="text-xs text-slate-600 mt-0.5">Trauma bays clear & standing by.</p>
              </div>
            ) : (
              activeAlerts.map(alert => {
                const amb = ambulances.find(a => a.id === alert.ambulanceId);
                return (
                  <motion.div 
                    key={alert.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="p-5 rounded-2xl border border-red-500/20 bg-red-500/5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-red-600 to-rose-700 rounded-xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-red-600/30">
                        <Activity className="w-6 h-6 animate-pulse" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-white text-base">{alert.emergencyType}</h4>
                          <span className={cn(
                            "text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded-full border",
                            alert.status === 'active' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
                          )}>
                            {alert.status === 'active' ? 'Active Rescue' : 'Pending Intake'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{alert.patientInfo || 'No patient details provided'}</p>
                        <div className="flex items-center gap-4 mt-2 text-xs">
                          <span className="font-bold text-slate-300 flex items-center gap-1">
                            <AmbulanceIcon className="w-3.5 h-3.5 text-red-400" /> {amb?.driverName || 'Ambulance'}
                          </span>
                          <span className="font-extrabold text-red-400 flex items-center gap-1 bg-red-500/10 px-2 py-0.5 rounded-md font-mono">
                            <Clock className="w-3.5 h-3.5 text-red-500" /> ETA: 8 mins
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {alert.status === 'pending' ? (
                        <button 
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'emergencies', alert.id), { status: 'active' });
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-lg cursor-pointer"
                        >
                          Acknowledge Alert
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="bg-emerald-500/10 text-emerald-400 text-xs font-bold px-3 py-2 rounded-xl border border-emerald-500/20 flex items-center gap-1.5 font-mono">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                            Trauma Team Ready
                          </span>
                          <button 
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'emergencies', alert.id), { status: 'completed' });
                              if (amb) {
                                await updateAmbulanceStatus(amb.id, 'idle', amb.location);
                              }
                            }}
                            className="bg-[#1F2937] hover:bg-slate-700 text-white text-xs font-bold px-3 py-2 rounded-xl border border-slate-700 transition-colors cursor-pointer"
                          >
                            Complete Intake
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bed Management Sidebar */}
      <div className="space-y-6">
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-6">
          <h3 className="font-extrabold text-white text-base flex items-center gap-2">
            <Bed className="w-5 h-5 text-blue-400" /> Bed Management Center
          </h3>

          <div className="space-y-5">
            {hospitals.map(h => {
              const occupancy = Math.round(((h.totalBeds - h.availableBeds) / h.totalBeds) * 100);
              return (
                <div key={h.id} className="p-4 rounded-xl border border-[#1F2937] bg-[#070B17]/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-white text-sm">{h.name}</h4>
                      <span className="text-[10px] text-slate-500 font-mono">Occupancy: {occupancy}%</span>
                    </div>
                    <span className={cn(
                      "text-xs font-bold font-mono px-2.5 py-0.5 rounded-full border",
                      h.availableBeds < 5 
                        ? "bg-red-500/10 text-red-400 border-red-500/20" 
                        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    )}>
                      {h.availableBeds} Available
                    </span>
                  </div>

                  {/* Bed Occupancy Progress Bar */}
                  <div className="w-full bg-[#1F2937] h-2 rounded-full overflow-hidden">
                    <div 
                      className={cn("h-full transition-all duration-500", h.availableBeds < 5 ? "bg-red-500" : "bg-blue-500")}
                      style={{ width: `${(h.availableBeds / h.totalBeds) * 100}%` }}
                    />
                  </div>

                  {/* Icon Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <button 
                      onClick={() => handleUpdateBeds(h.id, -1)}
                      className="flex-1 bg-[#1F2937] hover:bg-slate-700 text-white font-bold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-700"
                      title="Decrease Available Bed"
                    >
                      <Minus className="w-3.5 h-3.5" /> Bed
                    </button>
                    <button 
                      onClick={() => handleUpdateBeds(h.id, 1)}
                      className="flex-1 bg-[#1F2937] hover:bg-slate-700 text-white font-bold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-700"
                      title="Increase Available Bed"
                    >
                      <Plus className="w-3.5 h-3.5" /> Bed
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Traffic Dashboard ---
function TrafficDashboard({ 
  signals, 
  ambulances, 
  emergencies, 
  hospitals,
  center
}: { 
  signals: TrafficSignal[], 
  ambulances: Ambulance[], 
  emergencies: Emergency[], 
  hospitals: Hospital[],
  center: [number, number]
}) {
  const [signalFilter, setSignalFilter] = useState<'all' | 'route' | 'corridor' | 'hidden'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeEmergencyAmbs = ambulances.filter(a => a.status !== 'idle');
  const preemptedSignalsCount = signals.filter(s => s.status === 'emergency-green').length;

  // Find active emergency route polyline
  const activeRoutePts = useMemo(() => {
    const activeE = emergencies.find(e => e.status === 'active' && e.routeCoords && e.routeCoords.length > 0);
    if (activeE?.routeCoords) {
      return activeE.routeCoords.map(pt => [pt.lat, pt.lng] as [number, number]);
    }
    return [];
  }, [emergencies]);

  // Route signals
  const routeSignals = useMemo(() => {
    if (activeRoutePts.length === 0) return [];
    return signals.filter(s => getDistanceToRouteKm(s.location.lat, s.location.lng, activeRoutePts) <= 0.35);
  }, [signals, activeRoutePts]);

  // Filter signals list based on user selection & search
  const displayedSignals = useMemo(() => {
    let result = signals;
    if (signalFilter === 'corridor') {
      result = result.filter(s => s.status === 'emergency-green');
    } else if (signalFilter === 'route') {
      result = activeRoutePts.length > 0 ? routeSignals : result;
    } else if (signalFilter === 'hidden') {
      result = [];
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s => 
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.roadName && s.roadName.toLowerCase().includes(q)) ||
        (s.signalId && s.signalId.toLowerCase().includes(q))
      );
    }

    return result;
  }, [signals, signalFilter, activeRoutePts, routeSignals, searchQuery]);

  // Telemetry metrics
  const signalsCleared = routeSignals.filter(s => s.status === 'emergency-green').length;
  const estimatedDelaySavedMins = Math.round((signalsCleared * 1.5) * 10) / 10;

  return (
    <div className="space-y-6">
      {/* Top Telemetry Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
            <TrafficCone className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Real Intersection Signals</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-white font-mono">{signals.length}</span>
              <span className="text-[10px] text-emerald-400 font-mono">10km OSM Grid</span>
            </div>
          </div>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <Zap className="w-6 h-6 animate-bounce" />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Preempted Green Corridor</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-400 font-mono">{preemptedSignalsCount}</span>
              <span className="text-[10px] text-slate-400">/ {signals.length} Signals Active</span>
            </div>
          </div>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center shrink-0">
            <Navigation className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Route Corridor Signals</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-white font-mono">{routeSignals.length}</span>
              <span className="text-[10px] text-blue-400 font-mono">{signalsCleared} Cleared</span>
            </div>
          </div>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Estimated Delay Saved</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-rose-400 font-mono">~{estimatedDelaySavedMins}m</span>
              <span className="text-[10px] text-slate-400">Time Saved</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Map & Controls Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Map Filter Controls Toolbar */}
          <div className="bg-[#111827] p-4 rounded-2xl border border-[#1F2937] shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSignalFilter('all')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border",
                  signalFilter === 'all'
                    ? "bg-blue-600 text-white border-blue-500 shadow-md"
                    : "bg-[#070B17] text-slate-400 border-[#1F2937] hover:text-white"
                )}
              >
                All Signals ({signals.length})
              </button>
              <button
                type="button"
                onClick={() => setSignalFilter('route')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border",
                  signalFilter === 'route'
                    ? "bg-amber-600 text-white border-amber-500 shadow-md"
                    : "bg-[#070B17] text-slate-400 border-[#1F2937] hover:text-white"
                )}
              >
                Route Signals ({routeSignals.length})
              </button>
              <button
                type="button"
                onClick={() => setSignalFilter('corridor')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border",
                  signalFilter === 'corridor'
                    ? "bg-emerald-600 text-white border-emerald-500 shadow-md"
                    : "bg-[#070B17] text-slate-400 border-[#1F2937] hover:text-white"
                )}
              >
                Green Corridor ({preemptedSignalsCount})
              </button>
              <button
                type="button"
                onClick={() => setSignalFilter('hidden')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border",
                  signalFilter === 'hidden'
                    ? "bg-slate-700 text-white border-slate-600 shadow-md"
                    : "bg-[#070B17] text-slate-400 border-[#1F2937] hover:text-white"
                )}
              >
                Hide Signals
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search junction / road..."
                className="w-full sm:w-48 pl-8 pr-3 py-1.5 bg-[#070B17] text-white placeholder-slate-500 border border-[#1F2937] rounded-xl text-xs focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <EmergencyMap 
            hospitals={hospitals} 
            ambulances={ambulances} 
            signals={signals} 
            center={center}
            emergencies={emergencies}
            signalFilter={signalFilter}
          />

          {/* Traffic Signal Junction Overrides Grid */}
          <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Navigation className="w-5 h-5 text-amber-500" />
                Real Traffic Signal Junction Controllers
              </h2>
              <span className="text-xs font-mono font-bold bg-[#070B17] text-amber-400 px-2.5 py-1 rounded-full border border-[#1F2937]">
                {preemptedSignalsCount} / {signals.length} Preempted Green
              </span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayedSignals.length === 0 ? (
                <div className="col-span-2 text-center py-8 text-slate-500 border border-dashed border-[#1F2937] rounded-xl bg-[#070B17]/40 text-xs">
                  No signals match the current map filter or search query.
                </div>
              ) : (
                displayedSignals.map((signal, idx) => {
                  const ambLoc = ambulances[0]?.location || { lat: center[0], lng: center[1] };
                  const distToAmb = calculateDistance(ambLoc.lat, ambLoc.lng, signal.location.lat, signal.location.lng);
                  const isOnRoute = activeRoutePts.length > 0 && getDistanceToRouteKm(signal.location.lat, signal.location.lng, activeRoutePts) <= 0.35;
                  const isPreempted = signal.status === 'emergency-green';
                  const currentState = signal.currentState || 'green';
                  const countdown = signal.countdownSecs !== undefined ? signal.countdownSecs : 15;

                  return (
                    <div key={signal.id} className={cn(
                      "p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3",
                      isPreempted 
                        ? "bg-emerald-500/10 border-emerald-500/30 shadow-lg shadow-emerald-500/10" 
                        : isOnRoute
                          ? "bg-amber-500/5 border-amber-500/20"
                          : "bg-[#070B17]/60 border-[#1F2937]"
                    )}>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-extrabold text-white flex items-center gap-1.5 truncate">
                            <span>🚦</span> {signal.name || `Junction Signal #${idx + 1}`}
                          </span>
                          <span className="text-[10px] font-mono font-bold bg-[#1F2937] text-slate-300 px-2 py-0.5 rounded border border-slate-700 shrink-0">
                            {signal.signalId || `SIG-${signal.id.slice(-4)}`}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 font-mono truncate">{signal.roadName || 'Intersection Corridor'}</p>
                        
                        <div className="grid grid-cols-2 gap-2 mt-3 p-2 bg-[#070B17] rounded-xl border border-[#1F2937] text-xs font-mono">
                          <div>
                            <span className="text-[9px] text-slate-500 uppercase block font-sans">Distance</span>
                            <span className="text-white font-bold">{distToAmb} km</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-500 uppercase block font-sans">Signal State</span>
                            <span className={cn(
                              "font-bold uppercase text-[10px]",
                              isPreempted 
                                ? "text-emerald-400 animate-pulse" 
                                : currentState === 'red' 
                                  ? "text-red-400" 
                                  : currentState === 'yellow' 
                                    ? "text-amber-400" 
                                    : "text-emerald-400"
                            )}>
                              {isPreempted ? '⚡ Override' : `${currentState} (${countdown}s)`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          const newStatus = isPreempted ? 'normal' : 'emergency-green';
                          await updateSignalStatus(signal.id, newStatus);
                        }}
                        className={cn(
                          "w-full text-xs font-bold py-2.5 rounded-xl transition-all border cursor-pointer shadow-md",
                          isPreempted
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500"
                            : "bg-[#1F2937] hover:bg-slate-700 text-slate-200 border-slate-700"
                        )}
                      >
                        {isPreempted ? 'Restore Normal Cycle' : 'Trigger Emergency Green Corridor ⚡'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
            <h3 className="font-extrabold text-white text-base flex items-center gap-2">
              <Radio className="w-5 h-5 text-red-500 animate-pulse" />
              Active Emergency Green Corridors
            </h3>
            
            {activeEmergencyAmbs.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-[#1F2937] rounded-xl bg-[#070B17]/40 space-y-1">
                <p className="text-xs text-slate-400 font-semibold">No active emergency dispatches.</p>
                <p className="text-[10px] text-slate-600">Signals operating on normal traffic cycles.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeEmergencyAmbs.map(amb => {
                  const ambEmerg = emergencies.find(e => e.ambulanceId === amb.id && e.status === 'active');
                  const ambHosp = hospitals.find(h => h.id === ambEmerg?.hospitalId);

                  return (
                    <div key={amb.id} className="p-4 rounded-xl border border-red-500/20 bg-red-500/5 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-red-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-red-600/30 shrink-0">
                          <AmbulanceIcon className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-white">{amb.driverName}</p>
                          <p className="text-[10px] text-red-400 font-mono font-bold uppercase">{amb.status}</p>
                        </div>
                      </div>

                      {ambHosp && (
                        <div className="p-2 bg-[#070B17] rounded-lg border border-[#1F2937] text-xs">
                          <span className="text-[9px] text-slate-500 uppercase block font-mono">Target Hospital</span>
                          <span className="font-bold text-slate-200 truncate block">{ambHosp.name}</span>
                        </div>
                      )}

                      <div className="space-y-1 text-[11px] font-mono text-slate-400 pt-2 border-t border-[#1F2937]">
                        <div className="flex justify-between">
                          <span>Corridor Signals:</span>
                          <span className="text-emerald-400 font-bold">{routeSignals.length} Preempted</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Saved Time:</span>
                          <span className="text-rose-400 font-bold">~{estimatedDelaySavedMins} mins</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Admin & Dispatch Dashboard ---
function AdminDashboard({
  hospitals,
  ambulances,
  emergencies,
  emergencyRequests = [],
  signals
}: {
  hospitals: Hospital[];
  ambulances: Ambulance[];
  emergencies: Emergency[];
  emergencyRequests?: EmergencyRequest[];
  signals: TrafficSignal[];
}) {
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedDept, setSelectedDept] = useState<string>('all');

  const totalBeds = hospitals.reduce((acc, h) => acc + h.totalBeds, 0);
  const totalAvailBeds = hospitals.reduce((acc, h) => acc + h.availableBeds, 0);
  const activeReservations = emergencyRequests.filter(r => r.status === 'bed_reserved' || r.status === 'accepted').length;
  const pendingRequestsCount = emergencyRequests.filter(r => r.status === 'pending').length;
  const totalArrivedCount = emergencyRequests.filter(r => r.status === 'arrived').length;
  const systemOccupancyRate = totalBeds > 0 ? Math.round(((totalBeds - totalAvailBeds) / totalBeds) * 100) : 0;

  const filteredRequests = emergencyRequests.filter(r => {
    if (filterStatus !== 'all' && r.status !== filterStatus) return false;
    if (selectedDept !== 'all' && r.requiredDepartment !== selectedDept) return false;
    return true;
  });

  const handleForceCancel = async (reqId: string) => {
    try {
      await cancelEmergencyRequest(reqId, "Cancelled by System Administrator");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Network KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase mb-2">
            <span>Total Network Beds</span>
            <Bed className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">{totalAvailBeds} / {totalBeds}</div>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">{systemOccupancyRate}% Total Occupancy</p>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase mb-2">
            <span>Bed Reservations</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono">{activeReservations}</div>
          <p className="text-[11px] text-emerald-500/80 mt-1 font-mono">Active Pre-Arrival Locks</p>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase mb-2">
            <span>Pending Approvals</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 font-mono">{pendingRequestsCount}</div>
          <p className="text-[11px] text-amber-500/80 mt-1 font-mono">Awaiting Hospital Action</p>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase mb-2">
            <span>Admitted Intakes</span>
            <CheckCircle2 className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-400 font-mono">{totalArrivedCount}</div>
          <p className="text-[11px] text-purple-500/80 mt-1 font-mono">Completed Arrivals Today</p>
        </div>

        <div className="bg-[#111827] p-5 rounded-2xl border border-[#1F2937] shadow-xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase mb-2">
            <span>Active Ambulances</span>
            <AmbulanceIcon className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-black text-red-400 font-mono">
            {ambulances.filter(a => a.status !== 'idle').length} / {ambulances.length}
          </div>
          <p className="text-[11px] text-red-500/80 mt-1 font-mono">Live In-Transit Units</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Bed Reservation Lifecycle Table */}
        <div className="lg:col-span-2 bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1F2937] pb-4">
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                Emergency Bed Requests Audit Stream
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Real-time sync state across ambulances, hospitals, and central dispatch</p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select 
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-[#070B17] border border-[#1F2937] rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="bed_reserved">Bed Reserved</option>
                <option value="arrived">Arrived</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <select 
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="bg-[#070B17] border border-[#1F2937] rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="all">All Departments</option>
                <option value="Emergency / Trauma">Emergency / Trauma</option>
                <option value="Cardiac ICU">Cardiac ICU</option>
                <option value="Surgical ICU">Surgical ICU</option>
                <option value="Neuro ICU">Neuro ICU</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-slate-400 font-mono uppercase text-[10px] bg-[#070B17]/60">
                  <th className="p-3">Request ID</th>
                  <th className="p-3">Ambulance</th>
                  <th className="p-3">Hospital</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">Bed Code</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937] text-slate-300">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-500 font-semibold">
                      No emergency bed requests match current filters.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map(req => {
                    const statusBadge = 
                      req.status === 'bed_reserved' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                      req.status === 'pending' ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                      req.status === 'arrived' ? "bg-purple-500/10 text-purple-400 border-purple-500/20" :
                      req.status === 'rejected' ? "bg-red-500/10 text-red-400 border-red-500/20" :
                      "bg-slate-500/10 text-slate-400 border-slate-500/20";

                    return (
                      <tr key={req.requestId} className="hover:bg-slate-800/30 transition-colors">
                        <td className="p-3 font-mono font-bold text-slate-400">{req.requestId.slice(0, 8)}</td>
                        <td className="p-3 font-bold text-white">{req.ambulanceDriverName}</td>
                        <td className="p-3 font-semibold text-slate-200">{req.hospitalName}</td>
                        <td className="p-3 text-blue-300">{req.requiredDepartment}</td>
                        <td className="p-3 font-mono font-bold text-emerald-400">{req.reservedBedId || '—'}</td>
                        <td className="p-3">
                          <span className={cn("text-[10px] font-bold font-mono uppercase px-2.5 py-1 rounded-full border", statusBadge)}>
                            {req.status}
                          </span>
                        </td>
                        <td className="p-3">
                          {['pending', 'accepted', 'bed_reserved'].includes(req.status) && (
                            <button
                              type="button"
                              onClick={() => handleForceCancel(req.requestId)}
                              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[10px] font-bold px-2.5 py-1 rounded-lg border border-red-500/20 transition-colors cursor-pointer"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Hospital Network Bed Capacity Breakdown */}
        <div className="bg-[#111827] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
          <h3 className="font-extrabold text-white text-sm flex items-center gap-2">
            <HospitalIcon className="w-5 h-5 text-blue-400" />
            Hospital Network Real-Time Bed Matrix
          </h3>

          <div className="space-y-4">
            {hospitals.map(h => {
              const occ = Math.round(((h.totalBeds - h.availableBeds) / h.totalBeds) * 100);
              const activeHospReqs = emergencyRequests.filter(r => r.hospitalId === h.id && ['pending', 'bed_reserved'].includes(r.status));

              return (
                <div key={h.id} className="p-4 rounded-xl border border-[#1F2937] bg-[#070B17]/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-white text-xs">{h.name}</h4>
                      <span className="text-[10px] text-slate-500 font-mono">{occ}% Occupied</span>
                    </div>
                    <span className={cn(
                      "text-xs font-bold font-mono px-2 py-0.5 rounded-full border",
                      h.availableBeds < 5 ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    )}>
                      {h.availableBeds} Avail
                    </span>
                  </div>

                  <div className="w-full bg-[#1F2937] h-2 rounded-full overflow-hidden">
                    <div 
                      className={cn("h-full transition-all duration-500", h.availableBeds < 5 ? "bg-red-500" : "bg-blue-500")}
                      style={{ width: `${(h.availableBeds / h.totalBeds) * 100}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-1">
                    <span>Total Capacity: {h.totalBeds} Beds</span>
                    <span className="text-amber-400 font-bold">{activeHospReqs.length} Active Reservations</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
