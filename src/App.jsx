import React, { useEffect, useState } from 'react';
import {
  INITIAL_ROUTES,
  INITIAL_SERVICES,
  REGION_CONFIG,
  createInitialHazards
} from './data/regionData';
import {
  addHazardReport,
  appendBreadcrumb,
  clearBreadcrumbs,
  getEmergencyContacts,
  getLastKnownLocation,
  getOfflineMapStatus,
  initAndLoadCachedData,
  queueSosAlert,
  saveEmergencyContacts,
  saveLastKnownLocation,
  saveOfflineMapStatus,
  syncQueuedItemsWhenOnline,
  voteHazardReport
} from './services/storage';
import { calculateDistanceKm, formatLastUpdated } from './utils/geo';
import { AlertsView } from './components/AlertsView';
import { HelpView } from './components/HelpView';
import { AlertIcon, HelpIcon, MapIcon, RouteIcon, SosIcon } from './components/Icons';
import { MapView } from './components/MapView';
import { RoutesView } from './components/RoutesView';
import { SosModal } from './components/SosModal';

const TABS = [
  { id: 'map', label: 'Map', Icon: MapIcon },
  { id: 'routes', label: 'Routes', Icon: RouteIcon },
  { id: 'help', label: 'Help', Icon: HelpIcon },
  { id: 'alerts', label: 'Alerts', Icon: AlertIcon }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('map');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [sosOpen, setSosOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);

  const [routes, setRoutes] = useState(INITIAL_ROUTES);
  const [services, setServices] = useState(INITIAL_SERVICES);
  const [hazards, setHazards] = useState(() => createInitialHazards());
  const [sosQueue, setSosQueue] = useState([]);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(Date.now());
  const [contacts, setContacts] = useState(() => getEmergencyContacts());
  const [userLocation, setUserLocation] = useState(() => getLastKnownLocation());
  const [offlineMapStatus, setOfflineMapStatus] = useState(() => getOfflineMapStatus());

  useEffect(() => {
    let active = true;

    initAndLoadCachedData().then((cached) => {
      if (!active) {
        return;
      }
      setRoutes(cached.routes);
      setServices(cached.services);
      setHazards(cached.hazards);
      setSosQueue(cached.sosQueue);
      setBreadcrumbs(cached.breadcrumbs);
      setLastUpdated(cached.lastUpdated);
      setContacts(cached.contacts);
      setUserLocation(cached.lastLocation);
      setOfflineMapStatus(cached.offlineMapStatus);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      syncQueuedItemsWhenOnline().then((synced) => {
        if (!synced) {
          return;
        }
        setHazards(synced.hazards);
        setSosQueue(synced.sosQueue);
        setLastUpdated(synced.lastUpdated);
      });
    }

    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      return undefined;
    }

    let lastTrailPoint = null;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const nextLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy || 20),
          source: 'gps',
          timestamp: Date.now()
        };

        setUserLocation(nextLocation);
        saveLastKnownLocation(nextLocation);

        const movedEnough =
          !lastTrailPoint ||
          calculateDistanceKm(
            lastTrailPoint.lat,
            lastTrailPoint.lng,
            nextLocation.lat,
            nextLocation.lng
          ) >= 0.05;

        if (movedEnough) {
          lastTrailPoint = nextLocation;
          appendBreadcrumb({
            lat: nextLocation.lat,
            lng: nextLocation.lng,
            timestamp: nextLocation.timestamp
          }).then(setBreadcrumbs);
        }
      },
      () => {
        // Keep last-known cached location silently if GPS permission is denied or unavailable
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  function handleSaveOfflineMap() {
    const nextStatus = saveOfflineMapStatus({ saved: true, savedAt: Date.now() });
    setOfflineMapStatus(nextStatus);
  }

  async function handleClearBreadcrumbs() {
    const cleared = await clearBreadcrumbs();
    setBreadcrumbs(cleared);
  }

  async function handleAddHazard(payload) {
    const result = await addHazardReport(payload);
    setHazards(result.hazards);
    setLastUpdated(result.lastUpdated);
  }

  async function handleVoteHazard(id, action) {
    const updated = await voteHazardReport(id, action);
    if (updated) {
      setHazards(updated);
    }
  }

  function handleSaveContacts(nextContacts) {
    const saved = saveEmergencyContacts(nextContacts);
    setContacts(saved);
  }

  async function handleSendSos(payload) {
    const nextQueue = await queueSosAlert(payload);
    setSosQueue(nextQueue);
  }

  function openTargetOnMap(kind, item) {
    setFocusTarget({ kind, item, requestedAt: Date.now() });
    setActiveTab('map');
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-block">
          <h1 className="brand-title">Mountain Guardian</h1>
          <span className="brand-region">{REGION_CONFIG.name}</span>
        </div>

        <div className="status-block">
          <span className={`status-pill ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? 'Online · Cached' : 'Offline Mode'}
          </span>
          <span className="last-updated-text">
            Last updated: {formatLastUpdated(lastUpdated)}
          </span>
        </div>
      </header>

      <main className={`main-content ${activeTab === 'map' ? 'map-mode' : ''}`}>
        {activeTab === 'map' && (
          <MapView
            routes={routes}
            hazards={hazards}
            services={services}
            breadcrumbs={breadcrumbs}
            userLocation={userLocation}
            offlineMapStatus={offlineMapStatus}
            focusTarget={focusTarget}
            onSaveOfflineMap={handleSaveOfflineMap}
            onClearBreadcrumbs={handleClearBreadcrumbs}
          />
        )}

        {activeTab === 'routes' && (
          <RoutesView
            routes={routes}
            lastUpdated={lastUpdated}
            onViewRouteOnMap={(route) => openTargetOnMap('route', route)}
          />
        )}

        {activeTab === 'help' && (
          <HelpView
            services={services}
            userLocation={userLocation}
            lastUpdated={lastUpdated}
            onShowServiceOnMap={(service) => openTargetOnMap('service', service)}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertsView
            hazards={hazards}
            userLocation={userLocation}
            lastUpdated={lastUpdated}
            onAddHazard={handleAddHazard}
            onVoteHazard={handleVoteHazard}
            onShowHazardOnMap={(hazard) => openTargetOnMap('hazard', hazard)}
          />
        )}
      </main>

      <button
        type="button"
        className="floating-sos"
        aria-label="Open Emergency SOS"
        onClick={() => setSosOpen(true)}
      >
        <SosIcon size={22} />
        SOS
      </button>

      <nav className="bottom-nav" aria-label="Main navigation">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-tab ${activeTab === id ? 'active' : ''}`}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <SosModal
        isOpen={sosOpen}
        onClose={() => setSosOpen(false)}
        userLocation={userLocation}
        contacts={contacts}
        sosQueue={sosQueue}
        isOnline={isOnline}
        onSaveContacts={handleSaveContacts}
        onSendSos={handleSendSos}
      />
    </div>
  );
}
