import { createContext, useCallback, useContext, useState } from 'react';
import { authApi } from '../api/authApi.js';
import { useAuth } from './AuthContext.jsx';

const LocationContext = createContext(null);

export function LocationProvider({ children }) {
  const { isAuthenticated, refreshProfile } = useAuth();
  const [searchLocation, setSearchLocation] = useState(() => {
    try {
      const saved = sessionStorage.getItem('bm_search_loc');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [radiusKm, setRadiusKm] = useState(
    Number(import.meta.env.VITE_DEFAULT_RADIUS_KM) || 10
  );

  const persistSearchLoc = useCallback((loc) => {
    setSearchLocation(loc);
    try {
      if (loc) sessionStorage.setItem('bm_search_loc', JSON.stringify(loc));
      else sessionStorage.removeItem('bm_search_loc');
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const setByPinCode = useCallback(
    async (pinCode, saveToProfile = false) => {
      if (saveToProfile && isAuthenticated) {
        const res = await authApi.updateLocation({ mode: 'pin', pinCode });
        await refreshProfile();
        const geo = await authApi.geocodePin(pinCode);
        persistSearchLoc({
          lat: geo.data.lat,
          lng: geo.data.lng,
          pinCode: geo.data.pinCode,
          label: res.data.approximateArea,
        });
        return res.data;
      }
      const res = await authApi.geocodePin(pinCode);
      persistSearchLoc({
        lat: res.data.lat,
        lng: res.data.lng,
        pinCode: res.data.pinCode,
        label: res.data.approximateArea,
      });
      return res.data;
    },
    [isAuthenticated, persistSearchLoc, refreshProfile]
  );

  const setByBrowserGPS = useCallback(
    (saveToProfile = false) =>
      new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          return reject(new Error('Geolocation is not supported by your browser.'));
        }
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              const lat = Number(pos.coords.latitude.toFixed(5));
              const lng = Number(pos.coords.longitude.toFixed(5));
              if (saveToProfile && isAuthenticated) {
                await authApi.updateLocation({ mode: 'gps', lat, lng });
                await refreshProfile();
              }
              const loc = { lat, lng, label: 'Current GPS Location' };
              persistSearchLoc(loc);
              resolve(loc);
            } catch (err) {
              reject(err);
            }
          },
          (geoErr) => {
            if (geoErr.code === 1) {
              reject(new Error('Location permission denied. Please enter your 6-digit PIN code.'));
            } else {
              reject(new Error('Unable to fetch GPS location. Please enter your PIN code instead.'));
            }
          },
          { enableHighAccuracy: false, timeout: 10000 }
        );
      }),
    [isAuthenticated, persistSearchLoc, refreshProfile]
  );

  return (
    <LocationContext.Provider
      value={{
        searchLocation,
        setSearchLocation: persistSearchLoc,
        radiusKm,
        setRadiusKm,
        setByPinCode,
        setByBrowserGPS,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used inside LocationProvider');
  return ctx;
}
