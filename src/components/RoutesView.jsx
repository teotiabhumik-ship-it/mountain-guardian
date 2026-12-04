import React from 'react';
import { formatLastUpdated, getConditionMeta } from '../utils/geo';
import { MapIcon } from './Icons';

export function RoutesView({ routes, lastUpdated, onViewRouteOnMap }) {
  return (
    <section className="screen-container" aria-label="Safe verified routes">
      <div className="screen-header">
        <h2 className="screen-title">Safe Verified Routes</h2>
        <span className="badge badge-neutral">Last updated: {formatLastUpdated(lastUpdated)}</span>
      </div>

      {routes.map((route) => {
        const condition = getConditionMeta(route.condition);
        return (
          <article key={route.id} className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{route.name}</h3>
                <div className="card-meta">{route.highway}</div>
              </div>
              <span className={`badge ${condition.className}`}>{condition.label}</span>
            </div>

            <div className="card-meta">
              <strong>Distance:</strong> {route.distanceKm} km · <strong>Altitude:</strong> {route.altitudeRange}
            </div>

            <div className="card-meta">
              <strong>Fuel stops:</strong> {route.fuelStops.join(', ')}
            </div>

            <div className="card-meta">
              <strong>Risk zones:</strong> {route.riskZones.join('; ')}
            </div>

            <div className="card-meta">{route.notes}</div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onViewRouteOnMap(route)}
            >
              <MapIcon size={18} />
              Show Route on Map
            </button>
          </article>
        );
      })}
    </section>
  );
}
