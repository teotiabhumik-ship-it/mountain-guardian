import { HAZARD_TYPES } from '../data/regionData';

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function formatDistance(km) {
  if (typeof km !== 'number' || Number.isNaN(km)) {
    return 'Distance unknown';
  }
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatLastUpdated(timestamp) {
  if (!timestamp) {
    return 'Never';
  }
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) {
    return 'Just now';
  }
  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  });
}

export function formatExpiryRemaining(expiresAt) {
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) {
    return 'Expired';
  }
  const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
  return `Expires in ${hours}h`;
}

export function getConditionMeta(condition) {
  switch (condition) {
    case 'good':
      return {
        label: 'Good',
        color: '#22C55E',
        className: 'badge-good'
      };
    case 'moderate':
      return {
        label: 'Moderate',
        color: '#F59E0B',
        className: 'badge-moderate'
      };
    case 'blocked':
      return {
        label: 'Blocked',
        color: '#DC2626',
        className: 'badge-danger'
      };
    case 'poor':
    default:
      return {
        label: 'Poor',
        color: '#DC2626',
        className: 'badge-danger'
      };
  }
}

export function getHazardMeta(typeId) {
  const found = HAZARD_TYPES.find((item) => item.id === typeId);
  if (found) {
    return found;
  }
  return { id: typeId, label: 'Hazard', isDanger: true };
}

export function buildSosMessage(location) {
  const lat = location.lat.toFixed(5);
  const lng = location.lng.toFixed(5);
  const timeText = new Date(location.timestamp || Date.now()).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });
  const mapLink = `https://maps.google.com/?q=${lat},${lng}`;
  return `SOS EMERGENCY from Mountain Guardian! Need help at ${lat}, ${lng} (as of ${timeText}). Map: ${mapLink}`;
}

export function buildSmsHref(contacts, message) {
  const phones = contacts
    .map((contact) => contact.phone.trim())
    .filter(Boolean)
    .join(',');
  const encoded = encodeURIComponent(message);
  if (!phones) {
    return `sms:?body=${encoded}`;
  }
  return `sms:${phones}?body=${encoded}`;
}
