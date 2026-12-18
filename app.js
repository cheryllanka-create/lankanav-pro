'use strict';

/*
 * LankaNav Pro v0.1
 * A small, dependency-light sat-nav prototype.
 *
 * Data/services:
 * - Map tiles and place data: OpenStreetMap contributors
 * - Geocoding: Nominatim (please respect its usage policy)
 * - Routing: OSRM public demo server (not for heavy/production use)
 */

const DEFAULT_CENTER = [51.8, -3.18]; // South Wales; replaced by GPS when available.
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';
const STORAGE_KEY = 'lankanav-pro:saved-places:v1';

const els = Object.fromEntries([
  'origin', 'destination', 'originResults', 'destinationResults', 'locateBtn',
  'routeBtn', 'swapBtn', 'clearBtn', 'summary', 'distance', 'duration', 'arrival',
  'speed', 'accuracy', 'nextTurn', 'followBtn', 'voiceBtn', 'speakBtn',
  'saveDestinationBtn', 'savedPlaces', 'turns', 'status', 'panelToggle'
].map((id) => [id, document.getElementById(id)]));

const state = {
  current: null,       // { lat, lng, label }
  origin: null,        // { lat, lng, label }
  destination: null,   // { lat, lng, label }
  routeSteps: [],
  following: false,
  voice: false,
  watchId: null,
  lastSpokenStep: -1
};

const map = L.map('map', { zoomControl: true }).setView(DEFAULT_CENTER, 12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

const currentIcon = L.divIcon({ className: '', html: '<div class="current-dot"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
let currentMarker = null;
let accuracyCircle = null;
let originMarker = null;
let destinationMarker = null;
let routeLine = null;

function setStatus(message) {
  els.status.textContent = message;
}

function formatDistance(metres) {
  if (!Number.isFinite(metres)) return '—';
  if (metres < 160) return `${Math.round(metres)} m`;
  return `${(metres / 1609.344).toFixed(metres < 16093 ? 1 : 0)} miles`;
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} hr ${mins % 60} min`;
}

function titleCase(value) {
  return String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());
}

function instructionFor(step) {
  const maneuver = step.maneuver || {};
  const type = maneuver.type || 'continue';
  const modifier = maneuver.modifier ? ` ${maneuver.modifier}` : '';
  const road = step.name ? ` onto ${step.name}` : '';
  const ref = step.ref ? ` (${step.ref})` : '';

  const verbs = {
    depart: 'Start',
    arrive: 'Arrive at your destination',
    turn: `Turn${modifier}`,
    'new name': `Continue${road}`,
    continue: `Continue${road}`,
    merge: `Merge${modifier}${road}`,
    'on ramp': `Take the slip road${modifier}${road}`,
    'off ramp': `Take the exit${modifier}${road}`,
    fork: `Keep${modifier}${road}`,
    'end of road': `At the end of the road, turn${modifier}${road}`,
    roundabout: `At the roundabout, take exit ${maneuver.exit || ''}${road}`,
    rotary: `At the roundabout, take exit ${maneuver.exit || ''}${road}`,
    'roundabout turn': `At the roundabout, turn${modifier}${road}`
  };

  return `${verbs[type] || `${titleCase(type)}${modifier}${road}`}${ref}`.replace(/\s+/g, ' ').trim();
}

function setPoint(kind, point, { updateInput = true } = {}) {
  state[kind] = point;
  if (updateInput) els[kind].value = point.label;

  const markerOptions = kind === 'origin'
    ? { title: 'Start' }
    : { title: 'Destination' };
  const existing = kind === 'origin' ? originMarker : destinationMarker;
  if (existing) existing.remove();

  const marker = L.marker([point.lat, point.lng], markerOptions)
    .addTo(map)
    .bindPopup(`<strong>${kind === 'origin' ? 'Start' : 'Destination'}</strong><br>${escapeHtml(point.label)}`);

  if (kind === 'origin') originMarker = marker;
  else destinationMarker = marker;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[char]));
}

async function searchPlaces(query) {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    countrycodes: 'gb'
  });
  const response = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error(`Place search failed (${response.status})`);
  const results = await response.json();
  return results.map((item) => ({
    lat: Number(item.lat),
    lng: Number(item.lon),
    label: item.display_name,
    shortLabel: item.name || item.display_name.split(',')[0]
  })).filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
}

function debounce(fn, wait = 450) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function wireSearch(kind) {
  const input = els[kind];
  const list = els[`${kind}Results`];

  const run = debounce(async () => {
    const query = input.value.trim();
    list.replaceChildren();
    if (query.length < 3 || query.toLowerCase() === 'current location') return;

    const loading = document.createElement('li');
    loading.textContent = 'Searching…';
    list.append(loading);

    try {
      const results = await searchPlaces(query);
      list.replaceChildren();
      if (!results.length) {
        const empty = document.createElement('li');
        empty.textContent = 'No UK places found. Try a postcode or nearby town.';
        list.append(empty);
        return;
      }
      for (const result of results) {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = `${escapeHtml(result.shortLabel)}<small>${escapeHtml(result.label)}</small>`;
        button.addEventListener('click', () => {
          setPoint(kind, result);
          list.replaceChildren();
          map.flyTo([result.lat, result.lng], Math.max(map.getZoom(), 14));
          setStatus(`${kind === 'origin' ? 'Start' : 'Destination'} set to ${result.shortLabel}.`);
        });
        li.append(button);
        list.append(li);
      }
    } catch (error) {
      list.replaceChildren();
      setStatus(`Search problem: ${error.message}`);
    }
  });

  input.addEventListener('input', () => {
    // Editing text invalidates the previously selected coordinates, except for
    // the special current-location origin which is resolved at route time.
    if (!(kind === 'origin' && input.value.trim().toLowerCase() === 'current location')) {
      state[kind] = null;
    }
    run();
  });
}

wireSearch('origin');
wireSearch('destination');

function updateCurrentPosition(position, { centre = false } = {}) {
  const { latitude, longitude, accuracy, speed } = position.coords;
  state.current = { lat: latitude, lng: longitude, label: 'Current location' };

  if (!currentMarker) {
    currentMarker = L.marker([latitude, longitude], { icon: currentIcon, title: 'You are here' }).addTo(map);
    accuracyCircle = L.circle([latitude, longitude], { radius: accuracy || 0, weight: 1 }).addTo(map);
  } else {
    currentMarker.setLatLng([latitude, longitude]);
    accuracyCircle.setLatLng([latitude, longitude]).setRadius(accuracy || 0);
  }

  els.accuracy.textContent = accuracy ? `±${Math.round(accuracy)} m` : '—';
  els.speed.textContent = Number.isFinite(speed) && speed !== null
    ? `${Math.max(0, Math.round(speed * 2.23694))} mph`
    : '— mph';

  if (!state.origin) {
    state.origin = state.current;
    els.origin.value = 'Current location';
  }

  if (centre || state.following) {
    map.flyTo([latitude, longitude], Math.max(map.getZoom(), 16), { duration: 0.7 });
  }

  updateNextTurn();
}

function locate({ centre = true, announce = true } = {}) {
  if (!('geolocation' in navigator)) {
    setStatus('This browser does not support geolocation. Search for a start place instead.');
    return;
  }
  if (announce) setStatus('Finding your location…');

  navigator.geolocation.getCurrentPosition(
    (position) => {
      updateCurrentPosition(position, { centre });
      state.origin = state.current;
      els.origin.value = 'Current location';
      setStatus('Location found. Search for a destination or tap the map.');
    },
    (error) => {
      setStatus(`Location unavailable: ${error.message}. You can still search for a start place.`);
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
  );

  if (state.watchId === null) {
    state.watchId = navigator.geolocation.watchPosition(
      (position) => updateCurrentPosition(position),
      () => {},
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
    );
  }
}

els.locateBtn.addEventListener('click', () => locate());

map.on('click', (event) => {
  const point = {
    lat: event.latlng.lat,
    lng: event.latlng.lng,
    label: `Map pin (${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)})`,
    shortLabel: 'Map pin'
  };
  setPoint('destination', point);
  setStatus('Destination pin set. Press Get route.');
});

async function resolvePoint(kind) {
  if (kind === 'origin' && els.origin.value.trim().toLowerCase() === 'current location') {
    if (state.current) return state.current;
    throw new Error('Current location is not available yet. Press Locate or search for a start.');
  }
  if (state[kind]) return state[kind];

  const query = els[kind].value.trim();
  if (query.length < 3) throw new Error(`Enter a ${kind === 'origin' ? 'start' : 'destination'} place.`);
  const [first] = await searchPlaces(query);
  if (!first) throw new Error(`Could not find that ${kind}.`);
  setPoint(kind, first);
  return first;
}

async function getRoute() {
  els.routeBtn.disabled = true;
  setStatus('Calculating route…');
  try {
    const origin = await resolvePoint('origin');
    const destination = await resolvePoint('destination');
    const coords = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
    const params = new URLSearchParams({
      overview: 'full',
      geometries: 'geojson',
      steps: 'true',
      alternatives: 'false'
    });
    const response = await fetch(`${OSRM_URL}/${coords}?${params}`);
    if (!response.ok) throw new Error(`Routing failed (${response.status})`);
    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes?.length) {
      throw new Error(data.message || 'No driving route found between those places.');
    }

    const route = data.routes[0];
    const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    if (routeLine) routeLine.remove();
    routeLine = L.polyline(latLngs, { color: '#0284c7', weight: 7, opacity: 0.9 }).addTo(map);
    map.fitBounds(routeLine.getBounds(), { padding: [35, 35] });

    state.routeSteps = route.legs.flatMap((leg) => leg.steps || []);
    state.lastSpokenStep = -1;
    renderSummary(route);
    renderTurns();
    updateNextTurn(true);
    setStatus(`Route ready: ${formatDistance(route.distance)}, about ${formatDuration(route.duration)}.`);
  } catch (error) {
    setStatus(error.message);
  } finally {
    els.routeBtn.disabled = false;
  }
}

function renderSummary(route) {
  els.summary.hidden = false;
  els.distance.textContent = formatDistance(route.distance);
  els.duration.textContent = formatDuration(route.duration);
  els.arrival.textContent = new Date(Date.now() + route.duration * 1000)
    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function renderTurns() {
  els.turns.replaceChildren();
  if (!state.routeSteps.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No turn instructions returned for this route.';
    els.turns.append(li);
    return;
  }
  state.routeSteps.forEach((step, index) => {
    const li = document.createElement('li');
    li.dataset.stepIndex = String(index);
    li.innerHTML = `${escapeHtml(instructionFor(step))}<small>${formatDistance(step.distance)} · ${formatDuration(step.duration)}</small>`;
    els.turns.append(li);
  });
}

function haversineMetres(a, b) {
  const rad = (degrees) => degrees * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function nearestUpcomingStep() {
  if (!state.routeSteps.length) return null;
  if (!state.current) return { step: state.routeSteps[0], index: 0, distance: null };

  let best = null;
  state.routeSteps.forEach((step, index) => {
    const [lng, lat] = step.maneuver.location;
    const distance = haversineMetres(state.current, { lat, lng });
    if (!best || distance < best.distance) best = { step, index, distance };
  });
  return best;
}

function updateNextTurn(forceSpeak = false) {
  const upcoming = nearestUpcomingStep();
  if (!upcoming) {
    els.nextTurn.textContent = 'No route yet';
    return;
  }
  const text = instructionFor(upcoming.step);
  els.nextTurn.textContent = upcoming.distance === null
    ? text
    : `${text} (${formatDistance(upcoming.distance)} away)`;

  document.querySelectorAll('#turns li').forEach((li) => {
    li.style.fontWeight = Number(li.dataset.stepIndex) === upcoming.index ? '800' : '';
  });

  if ((state.voice || forceSpeak) && upcoming.index !== state.lastSpokenStep) {
    speak(text);
    state.lastSpokenStep = upcoming.index;
  }
}

function speak(text) {
  if (!('speechSynthesis' in window)) {
    setStatus('Voice guidance is not supported in this browser.');
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-GB';
  utterance.rate = 0.98;
  window.speechSynthesis.speak(utterance);
}

els.routeBtn.addEventListener('click', getRoute);
els.destination.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') getRoute();
});

els.swapBtn.addEventListener('click', () => {
  const oldOrigin = state.origin;
  const oldDestination = state.destination;
  const oldOriginText = els.origin.value;
  els.origin.value = els.destination.value;
  els.destination.value = oldOriginText;
  state.origin = oldDestination;
  state.destination = oldOrigin;
  if (state.origin) setPoint('origin', state.origin, { updateInput: false });
  if (state.destination) setPoint('destination', state.destination, { updateInput: false });
  setStatus('Start and destination swapped.');
});

els.clearBtn.addEventListener('click', () => {
  state.destination = null;
  state.routeSteps = [];
  els.destination.value = '';
  els.summary.hidden = true;
  els.nextTurn.textContent = 'No route yet';
  if (destinationMarker) destinationMarker.remove();
  if (routeLine) routeLine.remove();
  destinationMarker = null;
  routeLine = null;
  renderTurns();
  setStatus('Route cleared.');
});

els.followBtn.addEventListener('click', () => {
  state.following = !state.following;
  els.followBtn.setAttribute('aria-pressed', String(state.following));
  els.followBtn.textContent = state.following ? 'Following' : 'Follow me';
  if (state.following) locate({ centre: true });
});

els.voiceBtn.addEventListener('click', () => {
  state.voice = !state.voice;
  els.voiceBtn.setAttribute('aria-pressed', String(state.voice));
  els.voiceBtn.textContent = state.voice ? 'Voice on' : 'Voice off';
  if (state.voice) updateNextTurn(true);
  else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
});

els.speakBtn.addEventListener('click', () => {
  const upcoming = nearestUpcomingStep();
  speak(upcoming ? instructionFor(upcoming.step) : 'No route yet. Search for a destination first.');
});

function loadSavedPlaces() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderSavedPlaces() {
  const places = loadSavedPlaces();
  els.savedPlaces.replaceChildren();
  if (!places.length) {
    const li = document.createElement('li');
    li.className = 'hint';
    li.textContent = 'No saved places yet.';
    els.savedPlaces.append(li);
    return;
  }
  places.forEach((place, index) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `${escapeHtml(place.shortLabel || place.label)}<small>Tap to use as destination · long list? Saved #${index + 1}</small>`;
    button.addEventListener('click', () => {
      setPoint('destination', place);
      map.flyTo([place.lat, place.lng], 14);
      setStatus('Saved place set as destination.');
    });
    li.append(button);
    els.savedPlaces.append(li);
  });
}

els.saveDestinationBtn.addEventListener('click', async () => {
  try {
    const destination = await resolvePoint('destination');
    const places = loadSavedPlaces();
    const exists = places.some((place) =>
      Math.abs(place.lat - destination.lat) < 0.00001 &&
      Math.abs(place.lng - destination.lng) < 0.00001
    );
    if (!exists) places.unshift(destination);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(places.slice(0, 20)));
    renderSavedPlaces();
    setStatus(exists ? 'That place is already saved.' : 'Destination saved on this device.');
  } catch (error) {
    setStatus(error.message);
  }
});

els.panelToggle.addEventListener('click', () => {
  const hidden = document.body.classList.toggle('panel-hidden');
  els.panelToggle.textContent = hidden ? 'Show panel' : 'Hide panel';
  els.panelToggle.setAttribute('aria-expanded', String(!hidden));
  setTimeout(() => map.invalidateSize(), 50);
});

renderSavedPlaces();
locate({ centre: true, announce: false });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {
      // The app still works online if service-worker registration is unavailable.
    });
  });
}
