import { openDB } from 'idb';
import {
  REGION_CONFIG,
  INITIAL_ROUTES,
  INITIAL_SERVICES,
  createInitialHazards
} from '../data/regionData';

const DB_NAME = 'mountain-guardian-db';
const DB_VERSION = 1;

const LS_KEYS = {
  contacts: 'mg_emergency_contacts',
  location: 'mg_last_known_location',
  mapCached: 'mg_offline_map_status'
};

function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors safely so the app never crashes
  }
}

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('routes')) {
        db.createObjectStore('routes', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('services')) {
        db.createObjectStore('services', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('hazards')) {
        db.createObjectStore('hazards', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sosQueue')) {
        db.createObjectStore('sosQueue', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('breadcrumbs')) {
        db.createObjectStore('breadcrumbs', { keyPath: 'timestamp' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    }
  });
}

function filterActiveHazards(list) {
  const now = Date.now();
  return list
    .filter((item) => item.expiresAt > now && (item.dismisses || 0) < 3)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function initAndLoadCachedData() {
  const db = await getDb();
  const existingRoutes = await db.getAll('routes');

  if (existingRoutes.length === 0) {
    const now = Date.now();
    const tx = db.transaction(['routes', 'services', 'hazards', 'meta'], 'readwrite');
    for (const route of INITIAL_ROUTES) {
      await tx.objectStore('routes').put(route);
    }
    for (const service of INITIAL_SERVICES) {
      await tx.objectStore('services').put(service);
    }
    for (const hazard of createInitialHazards()) {
      await tx.objectStore('hazards').put(hazard);
    }
    await tx.objectStore('meta').put({ key: 'lastUpdated', value: now });
    await tx.done;
  }

  return loadAllCachedData();
}

export async function loadAllCachedData() {
  const db = await getDb();
  const [routes, services, hazards, sosQueue, breadcrumbs, metaRecord] = await Promise.all([
    db.getAll('routes'),
    db.getAll('services'),
    db.getAll('hazards'),
    db.getAll('sosQueue'),
    db.getAll('breadcrumbs'),
    db.get('meta', 'lastUpdated')
  ]);

  const sortedSos = [...sosQueue].sort((a, b) => b.createdAt - a.createdAt);
  const sortedCrumbs = [...breadcrumbs].sort((a, b) => a.timestamp - b.timestamp);

  return {
    routes,
    services,
    hazards: filterActiveHazards(hazards),
    sosQueue: sortedSos,
    breadcrumbs: sortedCrumbs,
    lastUpdated: metaRecord ? metaRecord.value : Date.now(),
    contacts: getEmergencyContacts(),
    lastLocation: getLastKnownLocation(),
    offlineMapStatus: getOfflineMapStatus()
  };
}

export async function addHazardReport({ type, locationName, lat, lng, note }) {
  const db = await getDb();
  const now = Date.now();
  const newHazard = {
    id: `haz-${now}`,
    type,
    locationName: locationName.trim() || 'Current GPS Location',
    lat,
    lng,
    note: note.trim(),
    createdAt: now,
    expiresAt: now + 36 * 60 * 60 * 1000,
    confirms: 1,
    dismisses: 0,
    status: navigator.onLine ? 'synced' : 'queued'
  };

  await db.put('hazards', newHazard);
  await db.put('meta', { key: 'lastUpdated', value: now });
  const allHazards = await db.getAll('hazards');

  return {
    hazards: filterActiveHazards(allHazards),
    lastUpdated: now
  };
}

export async function voteHazardReport(id, action) {
  const db = await getDb();
  const hazard = await db.get('hazards', id);
  if (!hazard) {
    return null;
  }

  const updated = {
    ...hazard,
    confirms: action === 'confirm' ? (hazard.confirms || 0) + 1 : hazard.confirms || 0,
    dismisses: action === 'dismiss' ? (hazard.dismisses || 0) + 1 : hazard.dismisses || 0
  };

  await db.put('hazards', updated);
  const allHazards = await db.getAll('hazards');
  return filterActiveHazards(allHazards);
}

export async function queueSosAlert({ lat, lng, message, contactCount }) {
  const db = await getDb();
  const now = Date.now();
  const item = {
    id: `sos-${now}`,
    lat,
    lng,
    message,
    contactCount,
    createdAt: now,
    status: navigator.onLine ? 'sent' : 'queued'
  };

  await db.put('sosQueue', item);
  const allSos = await db.getAll('sosQueue');
  return [...allSos].sort((a, b) => b.createdAt - a.createdAt);
}

export async function appendBreadcrumb(point) {
  const db = await getDb();
  await db.put('breadcrumbs', point);
  const all = await db.getAll('breadcrumbs');
  const sorted = [...all].sort((a, b) => a.timestamp - b.timestamp);

  // Keep only the most recent 100 points to save local storage space
  if (sorted.length > 100) {
    const excess = sorted.slice(0, sorted.length - 100);
    const tx = db.transaction('breadcrumbs', 'readwrite');
    for (const oldPoint of excess) {
      await tx.store.delete(oldPoint.timestamp);
    }
    await tx.done;
    return sorted.slice(sorted.length - 100);
  }

  return sorted;
}

export async function clearBreadcrumbs() {
  const db = await getDb();
  await db.clear('breadcrumbs');
  return [];
}

export async function syncQueuedItemsWhenOnline() {
  if (!navigator.onLine) {
    return null;
  }

  // Later phase: push queued items to Supabase tables and pull fresh community hazards
  const db = await getDb();
  const now = Date.now();
  const [hazards, sosQueue] = await Promise.all([db.getAll('hazards'), db.getAll('sosQueue')]);

  let changed = false;
  const tx = db.transaction(['hazards', 'sosQueue', 'meta'], 'readwrite');

  for (const hazard of hazards) {
    if (hazard.status === 'queued') {
      await tx.objectStore('hazards').put({ ...hazard, status: 'synced' });
      changed = true;
    }
  }

  for (const sos of sosQueue) {
    if (sos.status === 'queued') {
      await tx.objectStore('sosQueue').put({ ...sos, status: 'sent' });
      changed = true;
    }
  }

  if (changed) {
    await tx.objectStore('meta').put({ key: 'lastUpdated', value: now });
  }
  await tx.done;

  return loadAllCachedData();
}

export function getEmergencyContacts() {
  return readLocalJson(LS_KEYS.contacts, []);
}

export function saveEmergencyContacts(contacts) {
  const trimmed = contacts.slice(0, 5);
  writeLocalJson(LS_KEYS.contacts, trimmed);
  return trimmed;
}

export function getLastKnownLocation() {
  return readLocalJson(LS_KEYS.location, REGION_CONFIG.defaultLocation);
}

export function saveLastKnownLocation(location) {
  writeLocalJson(LS_KEYS.location, location);
  return location;
}

export function getOfflineMapStatus() {
  return readLocalJson(LS_KEYS.mapCached, {
    saved: false,
    savedAt: null
  });
}

export function saveOfflineMapStatus(status) {
  writeLocalJson(LS_KEYS.mapCached, status);
  return status;
}
