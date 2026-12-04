import React, { useEffect, useRef, useState } from 'react';
import { LngLatBounds, Map as MapLibreMap, Marker, Popup, addProtocol } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { PMTiles, Protocol } from 'pmtiles';
import { REGION_CONFIG } from '../data/regionData';
import { formatLastUpdated, getConditionMeta, getHazardMeta } from '../utils/geo';
import { CheckIcon, CrosshairIcon, DownloadIcon } from './Icons';

const MAP_CACHE_NAME = 'mg-offline-maps';

class OfflinePMTilesSource {
  constructor(url) {
    this.url = url;
    this.bufferPromise = null;
  }

  getKey() {
    return this.url;
  }

  async getBytes(offset, length) {
    if (!this.bufferPromise) {
      this.bufferPromise = loadOfflineMapBuffer(this.url);
    }
    const buffer = await this.bufferPromise;
    return { data: buffer.slice(offset, offset + length) };
  }
}

async function loadOfflineMapBuffer(url) {
  if ('caches' in window) {
    const cache = await caches.open(MAP_CACHE_NAME);
    const cached = await cache.match(url);
    if (cached) {
      return cached.arrayBuffer();
    }
    const response = await fetch(url);
    await cache.put(url, response.clone());
    return response.arrayBuffer();
  }
  const response = await fetch(url);
  return response.arrayBuffer();
}

let pmtilesRegistered = false;
function ensurePMTilesProtocol() {
  if (pmtilesRegistered) {
    return;
  }
  const protocol = new Protocol();
  const archive = new PMTiles(new OfflinePMTilesSource(REGION_CONFIG.pmtilesUrl));
  protocol.add(archive);
  addProtocol('pmtiles', protocol.tile);
  pmtilesRegistered = true;
}

function buildRoutesGeoJson(routes) {
  return {
    type: 'FeatureCollection',
    features: routes.map((route) => ({
      type: 'Feature',
      properties: {
        id: route.id,
        name: route.name,
        condition: route.condition
      },
      geometry: {
        type: 'LineString',
        coordinates: route.coordinates
      }
    }))
  };
}

function buildBreadcrumbsGeoJson(breadcrumbs) {
  if (breadcrumbs.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: breadcrumbs.map((point) => [point.lng, point.lat])
        }
      }
    ]
  };
}

function createPopupTextNode(title, subtitle) {
  const wrapper = document.createElement('div');
  wrapper.style.color = '#0F172A';
  wrapper.style.fontSize = '13px';
  wrapper.style.lineHeight = '1.4';

  const heading = document.createElement('strong');
  heading.textContent = title;
  wrapper.appendChild(heading);

  if (subtitle) {
    const detail = document.createElement('div');
    detail.textContent = subtitle;
    wrapper.appendChild(detail);
  }
  return wrapper;
}

export function MapView({
  routes,
  hazards,
  services,
  breadcrumbs,
  userLocation,
  offlineMapStatus,
  focusTarget,
  onSaveOfflineMap,
  onClearBreadcrumbs
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const userMarkerRef = useRef(null);
  const pinMarkersRef = useRef([]);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [showHelpPins, setShowHelpPins] = useState(false);
  const [savingMap, setSavingMap] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return undefined;
    }

    ensurePMTilesProtocol();

    let map;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        center: REGION_CONFIG.center,
        zoom: REGION_CONFIG.defaultZoom,
        minZoom: REGION_CONFIG.minZoom,
        maxZoom: REGION_CONFIG.maxZoom,
        maxBounds: REGION_CONFIG.bounds,
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            corridor: {
              type: 'vector',
              url: `pmtiles://${REGION_CONFIG.pmtilesUrl}`
            },
            'safe-routes': {
              type: 'geojson',
              data: buildRoutesGeoJson(routes)
            },
            'gps-breadcrumbs': {
              type: 'geojson',
              data: buildBreadcrumbsGeoJson(breadcrumbs)
            }
          },
          layers: [
            {
              id: 'bg',
              type: 'background',
              paint: { 'background-color': '#0F172A' }
            },
            {
              id: 'terrain-valley',
              type: 'fill',
              source: 'corridor',
              'source-layer': 'terrain',
              filter: ['==', ['get', 'class'], 'valley'],
              paint: { 'fill-color': '#132033' }
            },
            {
              id: 'terrain-forest',
              type: 'fill',
              source: 'corridor',
              'source-layer': 'terrain',
              filter: ['==', ['get', 'class'], 'forest'],
              paint: { 'fill-color': '#14532D', 'fill-opacity': 0.5 }
            },
            {
              id: 'terrain-alpine',
              type: 'fill',
              source: 'corridor',
              'source-layer': 'terrain',
              filter: ['==', ['get', 'class'], 'alpine'],
              paint: { 'fill-color': '#1E293B', 'fill-opacity': 0.75 }
            },
            {
              id: 'water-lines',
              type: 'line',
              source: 'corridor',
              'source-layer': 'water',
              paint: { 'line-color': '#38BDF8', 'line-width': 3, 'line-opacity': 0.75 }
            },
            {
              id: 'roads-base',
              type: 'line',
              source: 'corridor',
              'source-layer': 'roads',
              paint: { 'line-color': '#64748B', 'line-width': 3 }
            },
            {
              id: 'safe-routes-line',
              type: 'line',
              source: 'safe-routes',
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: {
                'line-color': [
                  'match',
                  ['get', 'condition'],
                  'good',
                  '#22C55E',
                  'moderate',
                  '#F59E0B',
                  '#DC2626'
                ],
                'line-width': 6,
                'line-opacity': 0.92
              }
            },
            {
              id: 'gps-breadcrumbs-line',
              type: 'line',
              source: 'gps-breadcrumbs',
              paint: {
                'line-color': '#F97316',
                'line-width': 3,
                'line-dasharray': [2, 2]
              }
            },
            {
              id: 'places-dots',
              type: 'circle',
              source: 'corridor',
              'source-layer': 'places',
              paint: {
                'circle-radius': 5,
                'circle-color': '#F8FAFC',
                'circle-stroke-width': 2,
                'circle-stroke-color': '#0F172A'
              }
            }
          ]
        }
      });

      map.on('load', () => {
        setMapReady(true);
      });

      map.on('error', () => {
        setMapError('Offline vector map preview unavailable on this device.');
      });

      mapRef.current = map;
    } catch {
      setMapError('Map graphics are unavailable on this browser.');
    }

    return () => {
      pinMarkersRef.current.forEach((m) => m.remove());
      pinMarkersRef.current = [];
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      setMapReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    const routeSource = map.getSource('safe-routes');
    if (routeSource) {
      routeSource.setData(buildRoutesGeoJson(routes));
    }
    const crumbSource = map.getSource('gps-breadcrumbs');
    if (crumbSource) {
      crumbSource.setData(buildBreadcrumbsGeoJson(breadcrumbs));
    }
  }, [mapReady, routes, breadcrumbs]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }

    if (!userMarkerRef.current) {
      const dot = document.createElement('div');
      dot.className = 'mg-user-dot';
      dot.title = 'Your location';
      userMarkerRef.current = new Marker({ element: dot })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([userLocation.lng, userLocation.lat]);
    }
  }, [mapReady, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }

    pinMarkersRef.current.forEach((marker) => marker.remove());
    pinMarkersRef.current = [];

    for (const hazard of hazards) {
      const meta = getHazardMeta(hazard.type);
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = `mg-pin ${meta.isDanger ? 'mg-pin-hazard-danger' : 'mg-pin-hazard-warn'}`;
      pin.textContent = meta.label;

      const popup = new Popup({ offset: 18 }).setDOMContent(
        createPopupTextNode(
          `${meta.label}: ${hazard.locationName}`,
          hazard.note || `Reported ${formatLastUpdated(hazard.createdAt)}`
        )
      );

      const marker = new Marker({ element: pin })
        .setLngLat([hazard.lng, hazard.lat])
        .setPopup(popup)
        .addTo(map);
      pinMarkersRef.current.push(marker);
    }

    const visibleServices = showHelpPins
      ? services
      : focusTarget && focusTarget.kind === 'service'
        ? services.filter((s) => s.id === focusTarget.item.id)
        : [];

    for (const service of visibleServices) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'mg-pin mg-pin-help';
      pin.textContent = service.category.toUpperCase();

      const popup = new Popup({ offset: 18 }).setDOMContent(
        createPopupTextNode(service.name, `${service.location} · ${service.phone}`)
      );

      const marker = new Marker({ element: pin })
        .setLngLat([service.lng, service.lat])
        .setPopup(popup)
        .addTo(map);
      pinMarkersRef.current.push(marker);
    }
  }, [mapReady, hazards, services, showHelpPins, focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusTarget) {
      return;
    }

    if (focusTarget.kind === 'route') {
      const coords = focusTarget.item.coordinates;
      const bounds = coords.reduce(
        (acc, point) => acc.extend(point),
        new LngLatBounds(coords[0], coords[0])
      );
      map.fitBounds(bounds, { padding: 60, maxZoom: 13.5 });
    } else if (focusTarget.kind === 'service' || focusTarget.kind === 'hazard') {
      map.flyTo({
        center: [focusTarget.item.lng, focusTarget.item.lat],
        zoom: 13.2
      });
    }
  }, [mapReady, focusTarget]);

  function handleRecenter() {
    if (!mapRef.current) {
      return;
    }
    mapRef.current.flyTo({
      center: [userLocation.lng, userLocation.lat],
      zoom: 12.8
    });
  }

  async function handleSaveMapClick() {
    setSavingMap(true);
    try {
      await loadOfflineMapBuffer(REGION_CONFIG.pmtilesUrl);
      onSaveOfflineMap();
    } finally {
      setSavingMap(false);
    }
  }

  return (
    <div className="map-wrapper">
      {mapError ? (
        <div className="screen-container">
          <div className="card">
            <h2 className="card-title">{REGION_CONFIG.name} — Cached Summary</h2>
            <p className="card-meta">{mapError}</p>
            <p className="card-meta">
              GPS Position: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
            </p>
            {routes.map((route) => {
              const cond = getConditionMeta(route.condition);
              return (
                <div key={route.id} className="contact-item">
                  <span>{route.name}</span>
                  <span className={`badge ${cond.className}`}>{cond.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div ref={containerRef} className="map-canvas" aria-label="Offline region map" />
      )}

      <div className="map-overlay-top">
        <div className="map-panel">
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>
              {REGION_CONFIG.mapPackSizeLabel}
            </div>
            <div className="last-updated-text">
              {offlineMapStatus.saved
                ? `Saved offline · ${formatLastUpdated(offlineMapStatus.savedAt)}`
                : 'Tap to cache map tiles for offline trips'}
            </div>
          </div>
          <button
            type="button"
            className={`btn ${offlineMapStatus.saved ? 'btn-secondary' : 'btn-primary'}`}
            onClick={handleSaveMapClick}
            disabled={savingMap}
          >
            {offlineMapStatus.saved ? <CheckIcon size={18} /> : <DownloadIcon size={18} />}
            {savingMap ? 'Saving...' : offlineMapStatus.saved ? 'Offline Ready' : 'Save Map'}
          </button>
        </div>

        <div className="map-panel" style={{ padding: '8px 12px' }}>
          <span className="card-meta" style={{ fontSize: '0.78rem' }}>
            GPS: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)} (
            {userLocation.source === 'gps' ? 'Live' : 'Cached'}) · Trail: {breadcrumbs.length} pts
          </span>
          <div className="btn-row">
            <button
              type="button"
              className={`btn ${showHelpPins ? 'btn-primary' : 'btn-surface'}`}
              onClick={() => setShowHelpPins((prev) => !prev)}
            >
              {showHelpPins ? 'Hide Help Pins' : 'Show Help Pins'}
            </button>
            {breadcrumbs.length > 0 && (
              <button type="button" className="btn btn-surface" onClick={onClearBreadcrumbs}>
                Clear Trail
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="map-controls-bottom">
        <div className="map-legend" aria-label="Road condition legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: '#22C55E' }} />
            Good
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: '#F59E0B' }} />
            Moderate
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: '#DC2626' }} />
            Poor
          </span>
        </div>

        <button type="button" className="btn btn-surface" onClick={handleRecenter}>
          <CrosshairIcon size={18} />
          Recenter GPS
        </button>
      </div>
    </div>
  );
}
