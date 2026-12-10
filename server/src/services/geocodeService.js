import { env } from '../config/env.js';
import { GeoCache } from '../models/GeoCache.js';
import { AppError } from '../utils/AppError.js';

let lastNominatimCallAt = 0;

export function normalizeLocationFields({ country = 'India', state = '', city = '', pinCode = '' }) {
  const cleanCountry = String(country || '').trim();
  const cleanState = String(state || '').trim();
  const cleanCity = String(city || '').trim();
  const cleanPin = String(pinCode || '').trim().toUpperCase();

  return {
    country: cleanCountry || null,
    state: cleanState || null,
    city: cleanCity || null,
    pinCode: cleanPin || null,
    countryLower: cleanCountry ? cleanCountry.toLowerCase() : null,
    stateLower: cleanState ? cleanState.toLowerCase() : null,
    cityLower: cleanCity ? cleanCity.toLowerCase() : null,
  };
}

/**
 * Computes hierarchical match level between a viewer's location and another user/book location.
 * Returns 'SAME_PIN' | 'SAME_CITY' | 'SAME_STATE' | null.
 */
export function computeLocationMatch(viewerLoc, targetLoc) {
  if (!viewerLoc || !targetLoc) return null;

  const vCountry = (viewerLoc.countryLower || viewerLoc.country || '').trim().toLowerCase();
  const tCountry = (targetLoc.countryLower || targetLoc.country || '').trim().toLowerCase();
  if (vCountry && tCountry && vCountry !== tCountry) return null;

  const vState = (viewerLoc.stateLower || viewerLoc.state || '').trim().toLowerCase();
  const tState = (targetLoc.stateLower || targetLoc.state || '').trim().toLowerCase();
  const vCity = (viewerLoc.cityLower || viewerLoc.city || '').trim().toLowerCase();
  const tCity = (targetLoc.cityLower || targetLoc.city || '').trim().toLowerCase();
  const vPin = (viewerLoc.pinCode || '').trim().toUpperCase();
  const tPin = (targetLoc.pinCode || '').trim().toUpperCase();

  if (vPin && tPin && vPin === tPin && (!vState || !tState || vState === tState)) {
    return 'SAME_PIN';
  }
  if (vCity && tCity && vState && tState && vCity === tCity && vState === tState) {
    return 'SAME_CITY';
  }
  if (vState && tState && vState === tState) {
    return 'SAME_STATE';
  }
  return null;
}

/**
 * Resolves a 6-digit Indian PIN code to GeoJSON coordinates & area metadata.
 * Checks MongoDB GeoCache (90-day TTL) first to protect LocationIQ / Nominatim quotas.
 */
export async function geocodePinCode(pinCode) {
  const cleanPin = String(pinCode || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
    throw new AppError(400, 'PIN code must be a valid 6-digit Indian postal code', 'INVALID_PIN_CODE');
  }

  const cached = await GeoCache.findOne({ pinCode: cleanPin }).lean();
  if (cached) {
    return {
      pinCode: cached.pinCode,
      city: cached.city,
      state: cached.state,
      country: 'India',
      coordinates: cached.geo.coordinates,
      lat: cached.geo.coordinates[1],
      lng: cached.geo.coordinates[0],
      approximateArea: formatApproximateArea(cached.city, cached.state, cached.pinCode, 'India'),
      provider: cached.provider,
      fromCache: true,
    };
  }

  let resolved = null;
  if (env.LOCATIONIQ_API_KEY) {
    resolved = await queryLocationIQ(cleanPin);
  }
  if (!resolved) {
    resolved = await queryNominatim(cleanPin);
  }

  if (!resolved) {
    throw new AppError(
      400,
      `Could not resolve coordinates for PIN code ${cleanPin}. Please verify the PIN or use browser GPS.`,
      'PIN_NOT_FOUND'
    );
  }

  await GeoCache.findOneAndUpdate(
    { pinCode: cleanPin },
    {
      $set: {
        pinCode: cleanPin,
        city: resolved.city,
        state: resolved.state,
        geo: { type: 'Point', coordinates: [resolved.lng, resolved.lat] },
        provider: resolved.provider,
        createdAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  return {
    pinCode: cleanPin,
    city: resolved.city,
    state: resolved.state,
    country: 'India',
    coordinates: [resolved.lng, resolved.lat],
    lat: resolved.lat,
    lng: resolved.lng,
    approximateArea: formatApproximateArea(resolved.city, resolved.state, cleanPin, 'India'),
    provider: resolved.provider,
    fromCache: false,
  };
}

/**
 * Best-effort geocoding for signup/profile so offline/rural postal codes do not block account creation.
 */
export async function tryGeocodeLocation({ country = 'India', state = '', city = '', pinCode = '' }) {
  const cleanPin = String(pinCode || '').trim();
  if (/^[1-9][0-9]{5}$/.test(cleanPin) && country.trim().toLowerCase() === 'india') {
    try {
      return await geocodePinCode(cleanPin);
    } catch {
      // Fall through to city/state/country lookup or null
    }
  }

  const queryStr = [city, state, cleanPin, country].filter(Boolean).join(', ');
  if (!queryStr) return null;

  try {
    if (env.LOCATIONIQ_API_KEY) {
      const url = new URL('https://us1.locationiq.com/v1/search');
      url.searchParams.set('key', env.LOCATIONIQ_API_KEY);
      url.searchParams.set('q', queryStr);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '1');
      const res = await fetch(url, {
        headers: { 'User-Agent': env.GEOCODER_USER_AGENT },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const place = extractPlace(data[0], 'locationiq');
          if (place) return { coordinates: [place.lng, place.lat] };
        }
      }
    }
  } catch {
    return null;
  }

  return null;
}

async function queryLocationIQ(pinCode) {
  try {
    const url = new URL('https://us1.locationiq.com/v1/search');
    url.searchParams.set('key', env.LOCATIONIQ_API_KEY);
    url.searchParams.set('postalcode', pinCode);
    url.searchParams.set('countrycodes', 'in');
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '1');

    const res = await fetch(url, {
      headers: { 'User-Agent': env.GEOCODER_USER_AGENT },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    return extractPlace(data[0], 'locationiq');
  } catch {
    return null;
  }
}

async function queryNominatim(pinCode) {
  try {
    // Enforce OSM Nominatim public policy: max 1 request per second
    const now = Date.now();
    const waitMs = Math.max(0, 1050 - (now - lastNominatimCallAt));
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    lastNominatimCallAt = Date.now();

    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('postalcode', pinCode);
    url.searchParams.set('countrycodes', 'in');
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '1');

    const res = await fetch(url, {
      headers: { 'User-Agent': env.GEOCODER_USER_AGENT },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    return extractPlace(data[0], 'nominatim');
  } catch {
    return null;
  }
}

function extractPlace(item, provider) {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const addr = item.address || {};
  const city =
    addr.city || addr.town || addr.suburb || addr.village || addr.county || addr.state_district || '';
  const state = addr.state || '';
  return { lat, lng, city, state, provider };
}

export function formatApproximateArea(city, state, pinCode, country = '') {
  const parts = [city, state, country].filter(Boolean);
  const base = parts.length > 0 ? parts.join(', ') : 'Local Area';
  return pinCode ? `${base} (${pinCode})` : base;
}
