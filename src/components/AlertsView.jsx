import React, { useState } from 'react';
import { HAZARD_TYPES } from '../data/regionData';
import {
  formatExpiryRemaining,
  formatLastUpdated,
  getHazardMeta
} from '../utils/geo';
import { AlertIcon, CheckIcon, MapIcon } from './Icons';

export function AlertsView({
  hazards,
  userLocation,
  lastUpdated,
  onAddHazard,
  onVoteHazard,
  onShowHazardOnMap
}) {
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState('landslide');
  const [locationName, setLocationName] = useState('');
  const [note, setNote] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    await onAddHazard({
      type,
      locationName,
      lat: userLocation.lat,
      lng: userLocation.lng,
      note
    });
    setLocationName('');
    setNote('');
    setShowForm(false);
  }

  return (
    <section className="screen-container" aria-label="Live road updates and hazard alerts">
      <div className="screen-header">
        <h2 className="screen-title">Road Alerts</h2>
        <span className="badge badge-neutral">Last updated: {formatLastUpdated(lastUpdated)}</span>
      </div>

      <button
        type="button"
        className="btn btn-primary"
        onClick={() => setShowForm((prev) => !prev)}
      >
        <AlertIcon size={20} />
        {showForm ? 'Cancel Hazard Report' : 'Report a Road Hazard'}
      </button>

      {showForm && (
        <form className="card form-stack" onSubmit={handleSubmit}>
          <h3 className="card-title">New Hazard Report</h3>
          <div className="card-meta">
            Auto-filled GPS: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)} ({userLocation.source === 'gps' ? 'Live GPS' : 'Last known'})
          </div>

          <label className="field-label">
            Hazard Type
            <select
              className="input-control"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              {HAZARD_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            Landmark or Road Section
            <input
              type="text"
              className="input-control"
              placeholder="e.g. Near Dhundi Bridge"
              value={locationName}
              onChange={(event) => setLocationName(event.target.value)}
            />
          </label>

          <label className="field-label">
            Details (optional)
            <textarea
              className="input-control"
              placeholder="Single-lane open, slippery ice, boulders, etc."
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary">
            Submit Report (Works Offline)
          </button>
        </form>
      )}

      {hazards.length === 0 ? (
        <div className="card">
          <p className="card-meta">No active hazard reports right now.</p>
        </div>
      ) : (
        hazards.map((hazard) => {
          const meta = getHazardMeta(hazard.type);
          const badgeClass = meta.isDanger ? 'badge-danger' : 'badge-moderate';

          return (
            <article key={hazard.id} className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{hazard.locationName}</h3>
                  <div className="card-meta">
                    Reported {formatLastUpdated(hazard.createdAt)} · {formatExpiryRemaining(hazard.expiresAt)}
                  </div>
                </div>
                <span className={`badge ${badgeClass}`}>{meta.label}</span>
              </div>

              {hazard.note && <div className="card-meta">{hazard.note}</div>}

              <div className="card-meta">
                GPS: {hazard.lat.toFixed(4)}, {hazard.lng.toFixed(4)} · Status:{' '}
                <strong>{hazard.status === 'queued' ? 'Queued offline' : 'Cached'}</strong>
              </div>

              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onVoteHazard(hazard.id, 'confirm')}
                >
                  <CheckIcon size={18} />
                  Confirm ({hazard.confirms || 0})
                </button>
                <button
                  type="button"
                  className="btn btn-surface"
                  onClick={() => onVoteHazard(hazard.id, 'dismiss')}
                >
                  Dismiss ({hazard.dismisses || 0})
                </button>
                <button
                  type="button"
                  className="btn btn-surface"
                  onClick={() => onShowHazardOnMap(hazard)}
                >
                  <MapIcon size={18} />
                  Map
                </button>
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
