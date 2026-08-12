import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
  runTransaction
} from 'firebase/firestore';
import { db, auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const BENGALURU_REAL_HOSPITALS = [
  {
    name: "Apollo Hospital Bannerghatta",
    address: "154, 11, Bannerghatta Main Rd, Opp. IIM, Bengaluru, Karnataka 560076",
    location: { lat: 12.8958, lng: 77.5988 },
    totalBeds: 250,
    availableBeds: 28,
    icuBeds: 8,
    emergencyBeds: 12,
    occupancyRate: 88,
    waitingTimeMins: 10,
    doctorsOnDuty: 5,
    emergencyQueue: 3,
    emergencyServices: ["Trauma Center", "Cardiac Center", "Neurology", "Multi-Speciality"],
    contact: "+91 80 2630 4050",
    isFallbackData: true
  },
  {
    name: "Manipal Hospital Old Airport Road",
    address: "98, Rustum Bagh Main Rd, HAL 2nd Stage, Kodihalli, Bengaluru, Karnataka 560017",
    location: { lat: 12.9582, lng: 77.6482 },
    totalBeds: 300,
    availableBeds: 42,
    icuBeds: 12,
    emergencyBeds: 18,
    occupancyRate: 86,
    waitingTimeMins: 6,
    doctorsOnDuty: 8,
    emergencyQueue: 2,
    emergencyServices: ["Trauma Center", "Cardiac Center", "Burn Unit", "Multi-Speciality"],
    contact: "+91 80 2502 4444",
    isFallbackData: true
  },
  {
    name: "Fortis Hospital Bannerghatta",
    address: "154, 9, Bannerghatta Main Rd, Opp. IIM, Bengaluru, Karnataka 560076",
    location: { lat: 12.8942, lng: 77.5982 },
    totalBeds: 200,
    availableBeds: 19,
    icuBeds: 5,
    emergencyBeds: 8,
    occupancyRate: 90,
    waitingTimeMins: 12,
    doctorsOnDuty: 4,
    emergencyQueue: 4,
    emergencyServices: ["Cardiac Center", "Neurology", "Multi-Speciality"],
    contact: "+91 80 6621 4444",
    isFallbackData: true
  },
  {
    name: "Aster CMI Hospital Hebbal",
    address: "#43/2, NH 44, Sahakar Nagar, Hebbal, Bengaluru, Karnataka 560092",
    location: { lat: 13.0538, lng: 77.5925 },
    totalBeds: 220,
    availableBeds: 35,
    icuBeds: 10,
    emergencyBeds: 15,
    occupancyRate: 84,
    waitingTimeMins: 5,
    doctorsOnDuty: 6,
    emergencyQueue: 1,
    emergencyServices: ["Trauma Center", "Pediatric", "Neurology", "Multi-Speciality"],
    contact: "+91 80 4342 0100",
    isFallbackData: true
  },
  {
    name: "Narayana Health City",
    address: "258/A, Bommasandra Industrial Area, Hosur Road, Bengaluru, Karnataka 560099",
    location: { lat: 12.8122, lng: 77.6942 },
    totalBeds: 500,
    availableBeds: 65,
    icuBeds: 18,
    emergencyBeds: 24,
    occupancyRate: 87,
    waitingTimeMins: 8,
    doctorsOnDuty: 10,
    emergencyQueue: 3,
    emergencyServices: ["Cardiac Center", "Trauma Center", "Pediatric", "Burn Unit", "Multi-Speciality"],
    contact: "+91 80 7122 2222",
    isFallbackData: true
  },
  {
    name: "Ramaiah Memorial Hospital",
    address: "M S Ramaiah Nagar, MSRIT Post, Mathikere, Bengaluru, Karnataka 560054",
    location: { lat: 13.0298, lng: 77.5642 },
    totalBeds: 180,
    availableBeds: 22,
    icuBeds: 6,
    emergencyBeds: 9,
    occupancyRate: 88,
    waitingTimeMins: 9,
    doctorsOnDuty: 4,
    emergencyQueue: 2,
    emergencyServices: ["Trauma Center", "Neurology", "Multi-Speciality"],
    contact: "+91 80 2360 8888",
    isFallbackData: true
  },
  {
    name: "Vydehi Hospital Whitefield",
    address: "82, EPIP Zone, Whitefield, Bengaluru, Karnataka 560066",
    location: { lat: 12.9772, lng: 77.7282 },
    totalBeds: 350,
    availableBeds: 50,
    icuBeds: 14,
    emergencyBeds: 20,
    occupancyRate: 85,
    waitingTimeMins: 7,
    doctorsOnDuty: 7,
    emergencyQueue: 2,
    emergencyServices: ["Trauma Center", "Burn Unit", "Pediatric", "Multi-Speciality"],
    contact: "+91 80 2841 3381",
    isFallbackData: true
  },
  {
    name: "Columbia Asia / Manipal Hebbal",
    address: "Kirloskar Business Park, Bellary Rd, Hebbal, Bengaluru, Karnataka 560024",
    location: { lat: 13.0452, lng: 77.5912 },
    totalBeds: 140,
    availableBeds: 18,
    icuBeds: 5,
    emergencyBeds: 8,
    occupancyRate: 87,
    waitingTimeMins: 8,
    doctorsOnDuty: 4,
    emergencyQueue: 2,
    emergencyServices: ["Cardiac Center", "Multi-Speciality"],
    contact: "+91 80 4129 0000",
    isFallbackData: true
  },
  {
    name: "Sakra World Hospital",
    address: "SY No 52/2 & 52/3, Devarabeesanahalli, Outer Ring Rd, Marathahalli, Bengaluru 560103",
    location: { lat: 12.9282, lng: 77.6842 },
    totalBeds: 160,
    availableBeds: 21,
    icuBeds: 7,
    emergencyBeds: 10,
    occupancyRate: 86,
    waitingTimeMins: 6,
    doctorsOnDuty: 5,
    emergencyQueue: 1,
    emergencyServices: ["Cardiac Center", "Trauma Center", "Multi-Speciality"],
    contact: "+91 80 4969 4969",
    isFallbackData: true
  },
  {
    name: "Cloudnine Hospital Jayanagar",
    address: "1533, 9th Main Rd, 3rd Block, Jayanagar, Bengaluru, Karnataka 560011",
    location: { lat: 12.9288, lng: 77.5832 },
    totalBeds: 90,
    availableBeds: 14,
    icuBeds: 3,
    emergencyBeds: 6,
    occupancyRate: 84,
    waitingTimeMins: 4,
    doctorsOnDuty: 3,
    emergencyQueue: 1,
    emergencyServices: ["Pediatric", "Multi-Speciality"],
    contact: "+91 80 4020 2222",
    isFallbackData: true
  }
];

export const BENGALURU_REAL_TRAFFIC_SIGNALS = [
  {
    name: "Silk Board Junction Signal",
    roadName: "Hosur Road / Outer Ring Rd",
    signalId: "SIG-KA01-01",
    location: { lat: 12.9172, lng: 77.6228 },
    status: "normal",
    currentState: "red",
    countdownSecs: 42,
    isFallbackData: true
  },
  {
    name: "MG Road & Brigade Road Signal",
    roadName: "Mahatma Gandhi Road",
    signalId: "SIG-KA01-02",
    location: { lat: 12.9756, lng: 77.6068 },
    status: "normal",
    currentState: "green",
    countdownSecs: 18,
    isFallbackData: true
  },
  {
    name: "Dairy Circle Junction Signal",
    roadName: "Hosur Main Road / Marigowda Rd",
    signalId: "SIG-KA01-03",
    location: { lat: 12.9348, lng: 77.6012 },
    status: "normal",
    currentState: "red",
    countdownSecs: 35,
    isFallbackData: true
  },
  {
    name: "Hebbal Flyover Junction Signal",
    roadName: "NH 44 Bellary Road",
    signalId: "SIG-KA01-04",
    location: { lat: 13.0358, lng: 77.5975 },
    status: "normal",
    currentState: "green",
    countdownSecs: 22,
    isFallbackData: true
  },
  {
    name: "Tin Factory Junction Signal",
    roadName: "Old Madras Road / KR Puram Rd",
    signalId: "SIG-KA01-05",
    location: { lat: 12.9972, lng: 77.6698 },
    status: "normal",
    currentState: "yellow",
    countdownSecs: 4,
    isFallbackData: true
  },
  {
    name: "Mekhri Circle Traffic Signal",
    roadName: "C V Raman Road / Bellary Rd",
    signalId: "SIG-KA01-06",
    location: { lat: 13.0078, lng: 77.5812 },
    status: "normal",
    currentState: "red",
    countdownSecs: 28,
    isFallbackData: true
  },
  {
    name: "Domlur Flyover Junction Signal",
    roadName: "100 Feet Rd / Old Airport Rd",
    signalId: "SIG-KA01-07",
    location: { lat: 12.9608, lng: 77.6382 },
    status: "normal",
    currentState: "green",
    countdownSecs: 15,
    isFallbackData: true
  },
  {
    name: "Sony World Signal Koramangala",
    roadName: "80 Feet Rd / 100 Feet Rd",
    signalId: "SIG-KA01-08",
    location: { lat: 12.9372, lng: 77.6268 },
    status: "normal",
    currentState: "red",
    countdownSecs: 50,
    isFallbackData: true
  },
  {
    name: "Richmond Circle Signal",
    roadName: "Richmond Road / Residency Rd",
    signalId: "SIG-KA01-09",
    location: { lat: 12.9622, lng: 77.5982 },
    status: "normal",
    currentState: "green",
    countdownSecs: 30,
    isFallbackData: true
  },
  {
    name: "Goraguntepalya Junction Signal",
    roadName: "Tumkur Road / Outer Ring Rd",
    signalId: "SIG-KA01-10",
    location: { lat: 13.0288, lng: 77.5382 },
    status: "normal",
    currentState: "red",
    countdownSecs: 20,
    isFallbackData: true
  },
  {
    name: "Marathahalli Bridge Junction Signal",
    roadName: "Varthur Rd / Outer Ring Rd",
    signalId: "SIG-KA01-11",
    location: { lat: 12.9568, lng: 77.6982 },
    status: "normal",
    currentState: "green",
    countdownSecs: 25,
    isFallbackData: true
  },
  {
    name: "Corporation Circle Signal",
    roadName: "Kasturba Road / Nrupatunga Rd",
    signalId: "SIG-KA01-12",
    location: { lat: 12.9668, lng: 77.5882 },
    status: "normal",
    currentState: "red",
    countdownSecs: 38,
    isFallbackData: true
  }
];

export const seedHospitals = async () => {
  for (const h of BENGALURU_REAL_HOSPITALS) {
    const q = query(collection(db, 'hospitals'), where('name', '==', h.name));
    const snap = await getDocs(q);
    if (snap.empty) {
      await addDoc(collection(db, 'hospitals'), h);
    }
  }
};

export const seedTrafficSignals = async () => {
  const signals = [
    { location: { lat: 12.975, lng: 77.598 }, status: "normal" },
    { location: { lat: 12.978, lng: 77.602 }, status: "normal" },
    { location: { lat: 12.968, lng: 77.590 }, status: "normal" }
  ];

  for (const s of signals) {
    const q = query(collection(db, 'trafficSignals'), where('location.lat', '==', s.location.lat));
    const snap = await getDocs(q);
    if (snap.empty) {
      await addDoc(collection(db, 'trafficSignals'), s);
    }
  }
};

// --- Real World Integrations ---

export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

const OPERATIONAL_DATA_CACHE_KEY = 'ERS_STABLE_HOSPITAL_OPERATIONAL_DATA_V2';

export function getStableOperationalData(hospitalKey: string, hospitalName: string) {
  let cache: Record<string, any> = {};
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(OPERATIONAL_DATA_CACHE_KEY);
      if (raw) cache = JSON.parse(raw);
    } catch (e) {
      console.warn("Failed to read operational data cache:", e);
    }
  }

  const lookupKey = hospitalKey || hospitalName;

  if (cache[lookupKey]) {
    return cache[lookupKey];
  }

  // Deterministic hash generation so operational values remain completely stable
  let hash = 0;
  for (let i = 0; i < lookupKey.length; i++) {
    hash = (hash << 5) - hash + lookupKey.charCodeAt(i);
    hash |= 0;
  }
  const posHash = Math.abs(hash);

  const totalBeds = 80 + (posHash % 220); // 80 to 300 beds
  const availableBeds = 5 + (posHash % 35); // 5 to 40 beds
  const icuBeds = 2 + (posHash % 12);
  const emergencyBeds = 3 + (posHash % 15);
  const occupancyRate = Math.min(96, Math.max(55, Math.round(((totalBeds - availableBeds) / totalBeds) * 100)));
  const waitingTimeMins = 3 + (posHash % 12);
  const doctorsOnDuty = 3 + (posHash % 8);
  const emergencyQueue = 1 + (posHash % 5);

  const servicesPool = ["Trauma Center", "Cardiac Center", "Multi-Speciality", "Pediatric", "Neurology", "Burn Unit"];
  const emergencyServices: string[] = [];
  servicesPool.forEach((svc, idx) => {
    if ((posHash + idx) % 2 === 0 || emergencyServices.length === 0) {
      emergencyServices.push(svc);
    }
  });

  const generated = {
    totalBeds,
    availableBeds,
    icuBeds,
    emergencyBeds,
    occupancyRate,
    waitingTimeMins,
    doctorsOnDuty,
    emergencyQueue,
    emergencyServices
  };

  cache[lookupKey] = generated;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(OPERATIONAL_DATA_CACHE_KEY, JSON.stringify(cache));
    } catch (e) {
      console.warn("Failed to write operational data cache:", e);
    }
  }

  return generated;
}

export interface FetchHospitalsResult {
  hospitals: any[];
  radiusKm: number;
  error: string | null;
  isFallback: boolean;
}

/**
 * Helper to safely extract latitude and longitude from Overpass node/way/relation elements.
 * Overpass uses 'lat' and 'lon' for nodes, and 'center.lat' and 'center.lon' for ways/relations.
 */
export const extractOSMCoords = (el: any, fallbackLat: number, fallbackLng: number): { lat: number; lng: number } => {
  let latVal: number | undefined;
  let lngVal: number | undefined;

  if (typeof el.lat === 'number' && !isNaN(el.lat)) {
    latVal = el.lat;
  } else if (el.center && typeof el.center.lat === 'number' && !isNaN(el.center.lat)) {
    latVal = el.center.lat;
  }

  if (typeof el.lon === 'number' && !isNaN(el.lon)) {
    lngVal = el.lon;
  } else if (typeof el.lng === 'number' && !isNaN(el.lng)) {
    lngVal = el.lng;
  } else if (el.center) {
    if (typeof el.center.lon === 'number' && !isNaN(el.center.lon)) {
      lngVal = el.center.lon;
    } else if (typeof el.center.lng === 'number' && !isNaN(el.center.lng)) {
      lngVal = el.center.lng;
    }
  }

  return {
    lat: latVal !== undefined ? latVal : fallbackLat,
    lng: lngVal !== undefined ? lngVal : fallbackLng
  };
};

/**
 * Remove any undefined values recursively from objects prior to Firestore operations
 */
export const sanitizeForFirestore = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeForFirestore);
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = sanitizeForFirestore(value);
      }
    }
    return cleaned;
  }
  return obj;
};

/**
 * Fetch real hospitals from OpenStreetMap Overpass API near a given coordinate with dynamic radius expansion (5km -> 10km -> 15km)
 */
export const fetchRealHospitalsNearMe = async (
  lat: number, 
  lng: number, 
  initialRadiusMeters: number = 5000
): Promise<FetchHospitalsResult> => {
  const radiiToTry = [initialRadiusMeters, 10000, 15000];

  for (const radius of radiiToTry) {
    try {
      const queryStr = `[out:json][timeout:20];(node(around:${radius},${lat},${lng})[amenity=hospital];way(around:${radius},${lat},${lng})[amenity=hospital];rel(around:${radius},${lat},${lng})[amenity=hospital];node(around:${radius},${lat},${lng})[healthcare=hospital];way(around:${radius},${lat},${lng})[healthcare=hospital];rel(around:${radius},${lat},${lng})[healthcare=hospital];);out center;`;
      const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(queryStr)}`;
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Overpass HTTP error ${response.status}`);
      }
      
      const data = await response.json();
      if (!data.elements || data.elements.length === 0) {
        continue;
      }

      const uniqueKeys = new Set<string>();

      const fetchedHospitals = data.elements
        .map((el: any) => {
          const coords = extractOSMCoords(el, lat, lng);
          const tags = el.tags || {};
          
          if (tags.amenity === 'pharmacy' || tags.amenity === 'dentist') return null;

          const name = tags.name || tags["name:en"] || tags.official_name || tags["name:hi"] || tags["name:kn"] || "Healthcare Hospital";
          const osmId = `osm-${el.type || 'node'}-${el.id}`;

          if (uniqueKeys.has(osmId) || uniqueKeys.has(name.toLowerCase())) return null;
          uniqueKeys.add(osmId);
          uniqueKeys.add(name.toLowerCase());

          const street = tags["addr:street"] || tags["addr:suburb"] || tags["addr:district"] || "";
          const city = tags["addr:city"] || tags["addr:town"] || "";
          const address = tags["addr:full"] || (street ? `${street}${city ? ', ' + city : ''}` : "Not available");

          const contact = tags.phone || tags["contact:phone"] || tags["phone:mobile"] || "Not available";
          const website = tags.website || tags["contact:website"] || tags["url"] || "Not available";
          const emergencyDeptStatus = tags.emergency === 'yes' 
            ? '24/7 Emergency Dept' 
            : tags.emergency === 'no' 
              ? 'No Emergency Dept' 
              : 'Emergency Dept Available';
          const healthcareType = tags["healthcare:speciality"] || tags.operator || tags.healthcare || "General Healthcare Facility";

          const stableOpData = getStableOperationalData(osmId, name);

          return {
            id: osmId,
            name,
            address,
            location: { lat: coords.lat, lng: coords.lng },
            contact,
            website,
            emergencyDeptStatus,
            healthcareType,
            totalBeds: stableOpData.totalBeds,
            availableBeds: stableOpData.availableBeds,
            icuBeds: stableOpData.icuBeds,
            emergencyBeds: stableOpData.emergencyBeds,
            occupancyRate: stableOpData.occupancyRate,
            waitingTimeMins: stableOpData.waitingTimeMins,
            doctorsOnDuty: stableOpData.doctorsOnDuty,
            emergencyQueue: stableOpData.emergencyQueue,
            emergencyServices: stableOpData.emergencyServices,
            isFallbackData: false,
            radiusKm: parseFloat((radius / 1000).toFixed(1))
          };
        })
        .filter((h: any) => h !== null);

      if (fetchedHospitals.length >= 2) {
        return {
          hospitals: fetchedHospitals,
          radiusKm: parseFloat((radius / 1000).toFixed(1)),
          error: null,
          isFallback: false
        };
      }
    } catch (e: any) {
      console.warn(`Overpass query failed at radius ${radius}m:`, e);
    }
  }

  return {
    hospitals: [],
    radiusKm: 15,
    error: "Unable to retrieve live hospital data from OpenStreetMap.",
    isFallback: false
  };
};

/**
 * Fetch real traffic signals from OpenStreetMap Overpass API near a given coordinate (10 km radius)
 */
export const fetchRealSignalsNearMe = async (lat: number, lng: number): Promise<any[]> => {
  try {
    const queryStr = `[out:json][timeout:15];(node(around:10000,${lat},${lng})[highway=traffic_signals];node(around:10000,${lat},${lng})[highway=crossing][crossing=traffic_signals];);out;`;
    const response = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(queryStr)}`);
    if (!response.ok) throw new Error("Overpass traffic signals query failed");
    const data = await response.json();
    if (!data.elements || data.elements.length === 0) {
      return [];
    }

    const initialStates: Array<"red" | "yellow" | "green"> = ["red", "green", "red", "yellow", "green"];

    return data.elements.slice(0, 15).map((el: any, idx: number) => {
      const coords = extractOSMCoords(el, lat, lng);
      const tags = el.tags || {};
      const roadName = tags.name || tags["addr:street"] || tags.street || tags.ref || tags["name:en"] || `Traffic Corridor #${idx + 1}`;
      const junctionName = tags.junction || tags.description || `${roadName} Signal`;
      const signalId = `SIG-OSM-${el.id || Math.floor(1000 + Math.random() * 9000)}`;
      const currentState = initialStates[idx % initialStates.length];
      const countdownSecs = currentState === "red" 
        ? Math.floor(Math.random() * 35) + 15 
        : currentState === "green" 
          ? Math.floor(Math.random() * 25) + 10 
          : Math.floor(Math.random() * 3) + 2;

      return {
        name: junctionName,
        roadName: roadName,
        signalId: signalId,
        location: { lat: coords.lat, lng: coords.lng },
        status: "normal",
        currentState: currentState,
        countdownSecs: countdownSecs,
        isFallbackData: false
      };
    });
  } catch (e) {
    console.warn("Overpass traffic signals fetch failed, falling back to real signal dataset:", e);
    return [];
  }
};

/**
 * Fetch real-world driving route geometry and driving metrics from OSRM Routing API
 */
export const fetchRealRoute = async (startLat: number, startLng: number, endLat: number, endLng: number) => {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("OSRM routing request failed");
    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error("No route found in OSRM response");
    }
    const route = data.routes[0];
    const coordinates = route.geometry.coordinates.map((coord: [number, number]) => [coord[1], coord[0]] as [number, number]);
    return {
      coordinates,
      distanceKm: parseFloat((route.distance / 1000).toFixed(2)),
      durationMins: Math.max(1, Math.round(route.duration / 60))
    };
  } catch (e) {
    console.warn("Failed to fetch OSRM route:", e);
    return null;
  }
};

export const createEmergency = async (
  ambulanceId: string, 
  hospitalId: string, 
  emergencyType: string, 
  patientInfo: string,
  routeCoords?: { lat: number, lng: number }[],
  etaMins?: number
) => {
  const path = 'emergencies';
  try {
    const docRef = await addDoc(collection(db, path), sanitizeForFirestore({
      ambulanceId,
      hospitalId,
      emergencyType,
      patientInfo,
      status: 'active',
      createdAt: new Date().toISOString(),
      eta: new Date(Date.now() + (etaMins || 15) * 60000).toISOString(),
      routeCoords: routeCoords || null,
      etaMins: etaMins || 15
    }));
    return docRef.id;
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, path);
  }
};

export const updateAmbulanceStatus = async (ambulanceId: string, status: string, location: { lat: number, lng: number }) => {
  const path = `ambulances/${ambulanceId}`;
  try {
    await updateDoc(doc(db, 'ambulances', ambulanceId), {
      status,
      location
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, path);
  }
};

export const updateSignalStatus = async (signalId: string, status: string, ambulanceId?: string) => {
  const path = `trafficSignals/${signalId}`;
  try {
    await updateDoc(doc(db, 'trafficSignals', signalId), {
      status,
      activeAmbulanceId: ambulanceId || null
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, path);
  }
};

export const seedAroundLocation = async (lat: number, lng: number) => {
  try {
    // 1. Try to fetch real hospitals around user's location via OSM Overpass with radius expansion
    const fetchResult = await fetchRealHospitalsNearMe(lat, lng, 5000);
    let hospitals = fetchResult.hospitals;
    let isFallback = false;

    // If Overpass is empty or fails, generate fallback dataset around current GPS location
    if (hospitals.length === 0) {
      console.log("No real OSM hospitals found or API query offline. Seeding fallback dataset around location.");
      isFallback = true;
      hospitals = BENGALURU_REAL_HOSPITALS.map((h, i) => {
        const angle = (i / BENGALURU_REAL_HOSPITALS.length) * 2 * Math.PI;
        const radius = 0.015 + (i * 0.006); // ~1.5km to 7km
        const latOffset = Math.sin(angle) * radius;
        const lngOffset = Math.cos(angle) * radius;
        return {
          ...h,
          id: `demo-${i + 1}`,
          location: { lat: lat + latOffset, lng: lng + lngOffset },
          isFallbackData: true
        };
      });
    }

    // Clear existing hospitals
    const hospSnap = await getDocs(collection(db, 'hospitals'));
    for (const d of hospSnap.docs) {
      await deleteDoc(doc(db, 'hospitals', d.id));
    }

    // Add new hospitals to Firestore
    for (const h of hospitals) {
      await addDoc(collection(db, 'hospitals'), sanitizeForFirestore(h));
    }

    // 2. Fetch real traffic signals around user's location via OSM Overpass
    let signals = await fetchRealSignalsNearMe(lat, lng);

    if (signals.length === 0) {
      signals = BENGALURU_REAL_TRAFFIC_SIGNALS.map((s, i) => {
        const angle = (i / BENGALURU_REAL_TRAFFIC_SIGNALS.length) * 2 * Math.PI;
        const radius = 0.008 + (i * 0.0025);
        const latOffset = Math.sin(angle) * radius;
        const lngOffset = Math.cos(angle) * radius;
        return {
          ...s,
          location: { lat: lat + latOffset, lng: lng + lngOffset },
          isFallbackData: true
        };
      });
    }

    // Clear existing signals
    const sigSnap = await getDocs(collection(db, 'trafficSignals'));
    for (const d of sigSnap.docs) {
      await deleteDoc(doc(db, 'trafficSignals', d.id));
    }

    for (const s of signals) {
      await addDoc(collection(db, 'trafficSignals'), sanitizeForFirestore(s));
    }

    return {
      hospitals,
      signals,
      isFallback,
      radiusKm: fetchResult.radiusKm,
      error: fetchResult.error
    };
  } catch (e) {
    console.error("Failed to seed around user location", e);
    return {
      hospitals: [],
      signals: [],
      isFallback: true,
      radiusKm: 5,
      error: String(e)
    };
  }
};

// ============================================================================
// REAL-TIME EMERGENCY BED RESERVATION SYSTEM (SERS)
// ============================================================================

export type EmergencyRequestSeverity = 'critical' | 'high' | 'moderate';

export type EmergencyRequestStatus = 
  | 'pending' 
  | 'accepted' 
  | 'rejected' 
  | 'bed_reserved' 
  | 'arrived' 
  | 'admitted' 
  | 'cancelled' 
  | 'expired';

export interface EmergencyRequest {
  id: string;
  requestId: string;
  ambulanceId: string;
  ambulanceDriverName?: string;
  patientId: string;
  hospitalId: string;
  hospitalName?: string;
  emergencyType: string;
  severity: EmergencyRequestSeverity;
  requiredDepartment: string;
  patientCondition: string;
  notes?: string;
  ambulanceLocation: { lat: number; lng: number };
  etaMins?: number;
  distanceKm?: number;
  status: EmergencyRequestStatus;
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  arrivedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  expiresAt?: string;
  reservedBedId?: string;
  reservedBedDept?: string;
}

/**
  1. Ambulance creates an Emergency Request
 */
export const createEmergencyBedRequest = async (
  requestData: Omit<EmergencyRequest, 'id' | 'requestId' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> => {
  const path = 'emergencyRequests';
  try {
    const nowISO = new Date().toISOString();
    const docRef = await addDoc(collection(db, path), sanitizeForFirestore({
      ...requestData,
      status: 'pending',
      createdAt: nowISO,
      updatedAt: nowISO
    }));
    
    // Set requestId matching doc ID
    await updateDoc(docRef, { requestId: docRef.id });
    return docRef.id;
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, path);
    throw e;
  }
};

/**
  2. Hospital Accepts & Reserves Bed (Concurrency-safe via Firestore Transaction)
 */
export const acceptAndReserveBed = async (
  requestId: string,
  hospitalId: string,
  requiredDepartment?: string
): Promise<{ success: boolean; reservedBedId: string; hospitalName: string; remainingBeds: number }> => {
  const reqPath = `emergencyRequests/${requestId}`;
  const hospPath = `hospitals/${hospitalId}`;

  try {
    return await runTransaction(db, async (transaction) => {
      const hospRef = doc(db, 'hospitals', hospitalId);
      const reqRef = doc(db, 'emergencyRequests', requestId);

      const hospSnap = await transaction.get(hospRef);
      const reqSnap = await transaction.get(reqRef);

      if (!hospSnap.exists()) {
        throw new Error("Selected hospital record not found in database.");
      }
      if (!reqSnap.exists()) {
        throw new Error("Emergency request record not found.");
      }

      const hospData = hospSnap.data();
      const reqData = reqSnap.data();

      // Check current available beds
      const availableBeds = hospData.availableBeds ?? 0;
      if (availableBeds <= 0) {
        throw new Error("No suitable emergency bed currently available.");
      }

      const newAvailableBeds = Math.max(0, availableBeds - 1);
      const newEmergencyBeds = typeof hospData.emergencyBeds === 'number' && hospData.emergencyBeds > 0 
        ? hospData.emergencyBeds - 1 
        : hospData.emergencyBeds;

      const dept = requiredDepartment || reqData.requiredDepartment || 'Emergency / Trauma';
      const bedCode = `BED-${(hospData.name || 'HOS').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
      const nowISO = new Date().toISOString();
      const expiresISO = new Date(Date.now() + 25 * 60 * 1000).toISOString(); // 25 min timeout window

      // 1. Update hospital bed count atomically
      transaction.update(hospRef, sanitizeForFirestore({
        availableBeds: newAvailableBeds,
        ...(newEmergencyBeds !== undefined ? { emergencyBeds: newEmergencyBeds } : {})
      }));

      // 2. Update Emergency Request status and reservation metadata
      transaction.update(reqRef, sanitizeForFirestore({
        status: 'bed_reserved',
        reservedBedId: bedCode,
        reservedBedDept: dept,
        hospitalName: hospData.name || reqData.hospitalName || 'Emergency Medical Center',
        acceptedAt: nowISO,
        expiresAt: expiresISO,
        updatedAt: nowISO
      }));

      return {
        success: true,
        reservedBedId: bedCode,
        hospitalName: hospData.name || 'Hospital',
        remainingBeds: newAvailableBeds
      };
    });
  } catch (e) {
    console.error("Bed reservation transaction failed:", e);
    handleFirestoreError(e, OperationType.UPDATE, `${reqPath} & ${hospPath}`);
    throw e;
  }
};

/**
  3. Hospital Rejects Request
 */
export const rejectEmergencyRequest = async (requestId: string, reason?: string) => {
  const path = `emergencyRequests/${requestId}`;
  try {
    const nowISO = new Date().toISOString();
    await updateDoc(doc(db, 'emergencyRequests', requestId), sanitizeForFirestore({
      status: 'rejected',
      rejectedAt: nowISO,
      rejectionReason: reason || 'Hospital emergency department at maximum capacity.',
      updatedAt: nowISO
    }));
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, path);
    throw e;
  }
};

/**
  4. Hospital Marks Patient Arrived / Admitted
 */
export const markPatientArrived = async (requestId: string) => {
  const path = `emergencyRequests/${requestId}`;
  try {
    const nowISO = new Date().toISOString();
    // Do NOT decrease the bed count again because the bed was already removed from availability when reserved
    await updateDoc(doc(db, 'emergencyRequests', requestId), sanitizeForFirestore({
      status: 'arrived',
      arrivedAt: nowISO,
      updatedAt: nowISO
    }));
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, path);
    throw e;
  }
};

/**
  5. Ambulance Cancels Emergency Request (Restores bed if it was reserved)
 */
export const cancelEmergencyRequest = async (requestId: string, reason?: string) => {
  const reqPath = `emergencyRequests/${requestId}`;
  try {
    await runTransaction(db, async (transaction) => {
      const reqRef = doc(db, 'emergencyRequests', requestId);
      const reqSnap = await transaction.get(reqRef);

      if (!reqSnap.exists()) return;
      const reqData = reqSnap.data();

      // If a bed was previously reserved, release it back to the hospital
      if ((reqData.status === 'accepted' || reqData.status === 'bed_reserved') && reqData.hospitalId) {
        const hospRef = doc(db, 'hospitals', reqData.hospitalId);
        const hospSnap = await transaction.get(hospRef);
        if (hospSnap.exists()) {
          const hospData = hospSnap.data();
          const restoredBeds = (hospData.availableBeds ?? 0) + 1;
          const restoredEmergencyBeds = typeof hospData.emergencyBeds === 'number' 
            ? hospData.emergencyBeds + 1 
            : hospData.emergencyBeds;

          transaction.update(hospRef, sanitizeForFirestore({
            availableBeds: restoredBeds,
            ...(restoredEmergencyBeds !== undefined ? { emergencyBeds: restoredEmergencyBeds } : {})
          }));
        }
      }

      const nowISO = new Date().toISOString();
      transaction.update(reqRef, sanitizeForFirestore({
        status: 'cancelled',
        cancelledAt: nowISO,
        cancellationReason: reason || 'Cancelled by ambulance crew.',
        updatedAt: nowISO
      }));
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, reqPath);
    throw e;
  }
};

/**
  6. Automatic Reservation Expiration (Timeout Release)
 */
export const expireEmergencyRequest = async (requestId: string) => {
  const reqPath = `emergencyRequests/${requestId}`;
  try {
    await runTransaction(db, async (transaction) => {
      const reqRef = doc(db, 'emergencyRequests', requestId);
      const reqSnap = await transaction.get(reqRef);

      if (!reqSnap.exists()) return;
      const reqData = reqSnap.data();

      // If still in reserved state past expiration time, release bed
      if ((reqData.status === 'accepted' || reqData.status === 'bed_reserved') && reqData.hospitalId) {
        const hospRef = doc(db, 'hospitals', reqData.hospitalId);
        const hospSnap = await transaction.get(hospRef);
        if (hospSnap.exists()) {
          const hospData = hospSnap.data();
          const restoredBeds = (hospData.availableBeds ?? 0) + 1;
          transaction.update(hospRef, sanitizeForFirestore({
            availableBeds: restoredBeds
          }));
        }
      }

      const nowISO = new Date().toISOString();
      transaction.update(reqRef, sanitizeForFirestore({
        status: 'expired',
        updatedAt: nowISO
      }));
    });
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, reqPath);
    throw e;
  }
};

/**
  7. Subscribe to Real-Time Emergency Requests
 */
export const subscribeEmergencyRequests = (
  callback: (requests: EmergencyRequest[]) => void
) => {
  const path = 'emergencyRequests';
  const q = collection(db, path);
  return onSnapshot(
    q,
    (snapshot) => {
      const list: EmergencyRequest[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          requestId: data.requestId || d.id,
          ambulanceId: data.ambulanceId || '',
          ambulanceDriverName: data.ambulanceDriverName || 'Ambulance Unit',
          patientId: data.patientId || `PAT-${d.id.slice(0, 4)}`,
          hospitalId: data.hospitalId || '',
          hospitalName: data.hospitalName || '',
          emergencyType: data.emergencyType || 'General Emergency',
          severity: (data.severity as EmergencyRequestSeverity) || 'high',
          requiredDepartment: data.requiredDepartment || 'Emergency',
          patientCondition: data.patientCondition || 'Stable',
          notes: data.notes || '',
          ambulanceLocation: data.ambulanceLocation || { lat: 12.9716, lng: 77.5946 },
          etaMins: data.etaMins || 10,
          distanceKm: data.distanceKm || 2.5,
          status: (data.status as EmergencyRequestStatus) || 'pending',
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString(),
          acceptedAt: data.acceptedAt,
          rejectedAt: data.rejectedAt,
          rejectionReason: data.rejectionReason,
          arrivedAt: data.arrivedAt,
          cancelledAt: data.cancelledAt,
          cancellationReason: data.cancellationReason,
          expiresAt: data.expiresAt,
          reservedBedId: data.reservedBedId,
          reservedBedDept: data.reservedBedDept
        };
      });

      // Sort by newest first
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
};
