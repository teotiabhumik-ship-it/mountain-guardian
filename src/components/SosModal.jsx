import React, { useState } from 'react';
import { EMERGENCY_NUMBERS } from '../data/regionData';
import { buildSmsHref, buildSosMessage, formatLastUpdated } from '../utils/geo';
import { PhoneIcon, SosIcon } from './Icons';

export function SosModal({
  isOpen,
  onClose,
  userLocation,
  contacts,
  sosQueue,
  isOnline,
  onSaveContacts,
  onSendSos
}) {
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [statusNote, setStatusNote] = useState('');

  if (!isOpen) {
    return null;
  }

  const sosMessage = buildSosMessage(userLocation);
  const smsHref = buildSmsHref(contacts, sosMessage);

  async function handleTriggerSos() {
    await onSendSos({
      lat: userLocation.lat,
      lng: userLocation.lng,
      message: sosMessage,
      contactCount: contacts.length
    });

    if (isOnline) {
      setStatusNote('SOS logged and SMS composer opened.');
    } else {
      setStatusNote('You are offline: SOS alert saved to queue and SMS draft prepared.');
    }

    window.location.href = smsHref;
  }

  function handleAddContact(event) {
    event.preventDefault();
    if (!nameInput.trim() || !phoneInput.trim() || contacts.length >= 5) {
      return;
    }
    const nextContacts = [
      ...contacts,
      {
        id: `contact-${Date.now()}`,
        name: nameInput.trim(),
        phone: phoneInput.trim()
      }
    ];
    onSaveContacts(nextContacts);
    setNameInput('');
    setPhoneInput('');
  }

  function handleRemoveContact(contactId) {
    onSaveContacts(contacts.filter((item) => item.id !== contactId));
  }

  return (
    <div className="sos-overlay" role="dialog" aria-modal="true" aria-label="Emergency SOS screen">
      <div className="screen-header">
        <h2 className="screen-title">Emergency SOS</h2>
        <button type="button" className="btn btn-surface" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="sos-banner">
        <div className="card-meta" style={{ color: '#FFFFFF' }}>
          <strong>Location ready:</strong> {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}
          <br />
          Source: {userLocation.source === 'gps' ? 'Live GPS' : 'Last known saved location'} (
          {formatLastUpdated(userLocation.timestamp)})
        </div>

        <button type="button" className="btn btn-sos" onClick={handleTriggerSos}>
          <SosIcon size={22} />
          SEND SOS ALERT (SMS)
        </button>

        {statusNote && (
          <div className="card-meta" style={{ color: '#FEE2E2', fontWeight: 600 }}>
            {statusNote}
          </div>
        )}

        <div className="card-meta">
          Disclaimer: Calls and SMS require mobile network signal. Alerts triggered offline stay queued until connection returns.
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Local Emergency Numbers</h3>
        {EMERGENCY_NUMBERS.map((item) => (
          <a key={item.id} href={`tel:${item.number}`} className="btn btn-call">
            <PhoneIcon size={20} />
            Call {item.number} — {item.label}
          </a>
        ))}
      </div>

      <div className="card">
        <h3 className="card-title">Trusted Contacts ({contacts.length}/5)</h3>
        {contacts.length === 0 ? (
          <div className="card-meta">
            Add up to 5 trusted contacts below so SOS pre-fills them automatically.
          </div>
        ) : (
          contacts.map((contact) => (
            <div key={contact.id} className="contact-item">
              <div>
                <strong>{contact.name}</strong>
                <div className="card-meta">{contact.phone}</div>
              </div>
              <button
                type="button"
                className="btn btn-surface"
                onClick={() => handleRemoveContact(contact.id)}
              >
                Remove
              </button>
            </div>
          ))
        )}

        {contacts.length < 5 && (
          <form className="form-stack" onSubmit={handleAddContact}>
            <hr className="divider" />
            <input
              type="text"
              className="input-control"
              placeholder="Contact name (e.g. Mom)"
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
            />
            <input
              type="tel"
              className="input-control"
              placeholder="Phone number (e.g. +9198...)"
              value={phoneInput}
              onChange={(event) => setPhoneInput(event.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              Save Emergency Contact
            </button>
          </form>
        )}
      </div>

      {sosQueue.length > 0 && (
        <div className="card">
          <h3 className="card-title">SOS Alert Log</h3>
          {sosQueue.slice(0, 3).map((item) => (
            <div key={item.id} className="card-meta">
              {formatLastUpdated(item.createdAt)} ·{' '}
              <strong>{item.status === 'queued' ? 'Queued offline' : 'Sent / Prepared'}</strong> ·{' '}
              {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
