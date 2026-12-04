import React, { useMemo, useState } from 'react';
import { calculateDistanceKm, formatDistance, formatLastUpdated } from '../utils/geo';
import { MapIcon, PhoneIcon } from './Icons';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'fuel', label: 'Fuel' },
  { id: 'puncture', label: 'Puncture' },
  { id: 'mechanic', label: 'Mechanic' },
  { id: 'tow', label: 'Tow' },
  { id: 'hospital', label: 'Hospital' }
];

export function HelpView({ services, userLocation, lastUpdated, onShowServiceOnMap }) {
  const [selectedCategory, setSelectedCategory] = useState('all');

  const sortedServices = useMemo(() => {
    const filtered =
      selectedCategory === 'all'
        ? services
        : services.filter((item) => item.category === selectedCategory);

    return filtered
      .map((item) => ({
        ...item,
        distanceKm: calculateDistanceKm(userLocation.lat, userLocation.lng, item.lat, item.lng)
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [services, selectedCategory, userLocation]);

  return (
    <section className="screen-container" aria-label="Roadside assistance directory">
      <div className="screen-header">
        <h2 className="screen-title">Roadside Help</h2>
        <span className="badge badge-neutral">Last updated: {formatLastUpdated(lastUpdated)}</span>
      </div>

      <div className="filter-row" role="tablist" aria-label="Filter roadside assistance by category">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={selectedCategory === cat.id}
            className={`filter-btn ${selectedCategory === cat.id ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {sortedServices.map((service) => (
        <article key={service.id} className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{service.name}</h3>
              <div className="card-meta">{service.location}</div>
            </div>
            <span className="badge badge-accent">{service.category.toUpperCase()}</span>
          </div>

          <div className="card-meta">
            <strong>Distance:</strong> {formatDistance(service.distanceKm)} · <strong>Phone:</strong> {service.phone}
          </div>

          <div className="btn-row">
            <a href={`tel:${service.phone}`} className="btn btn-call">
              <PhoneIcon size={20} />
              Call {service.phone}
            </a>
            <button
              type="button"
              className="btn btn-surface"
              style={{ width: '100%' }}
              onClick={() => onShowServiceOnMap(service)}
            >
              <MapIcon size={18} />
              Locate on Map
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
