import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2,
  Stack,
  Typography,
} from '@mui/material';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { TrustBadge } from '../common/TrustBadge.jsx';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function NeighborhoodMap({ books = [], searchCenter = null, radiusKm = 10 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [selectedZoneKey, setSelectedZoneKey] = useState(null);

  const zones = useMemo(() => {
    const map = new Map();
    for (const book of books) {
      const z = book.approximateZone;
      if (!z || typeof z.lat !== 'number' || typeof z.lng !== 'number') continue;
      const key = `${z.lat},${z.lng}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          lat: z.lat,
          lng: z.lng,
          radiusMeters: z.radiusMeters || 900,
          approximateArea: book.approximateArea || 'Local neighborhood',
          books: [],
        });
      }
      map.get(key).books.push(book);
    }
    return Array.from(map.values());
  }, [books]);

  const activeZone = useMemo(
    () => zones.find((z) => z.key === selectedZoneKey) || zones[0] || null,
    [zones, selectedZoneKey]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const fallbackCenter =
      searchCenter && typeof searchCenter.lat === 'number' && typeof searchCenter.lng === 'number'
        ? [searchCenter.lat, searchCenter.lng]
        : zones[0]
        ? [zones[0].lat, zones[0].lng]
        : [18.5204, 73.8567];

    let mapInstance = null;
    try {
      mapInstance = L.map(el, {
        center: fallbackCenter,
        zoom: 12,
        scrollWheelZoom: false,
      });
      mapRef.current = mapInstance;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapInstance);

      const boundsPoints = [];

      if (searchCenter && typeof searchCenter.lat === 'number' && typeof searchCenter.lng === 'number') {
        L.circle([searchCenter.lat, searchCenter.lng], {
          radius: radiusKm * 1000,
          color: '#D97706',
          weight: 1.5,
          dashArray: '6 6',
          fillColor: '#FEF3C7',
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(mapInstance);
        boundsPoints.push([searchCenter.lat, searchCenter.lng]);
      }

      zones.forEach((zone) => {
        const isSelected = activeZone?.key === zone.key;
        const circle = L.circle([zone.lat, zone.lng], {
          radius: zone.radiusMeters,
          color: isSelected ? '#D97706' : '#1B4332',
          weight: isSelected ? 2.5 : 2,
          dashArray: '4 4',
          fillColor: isSelected ? '#F59E0B' : '#2D6A4F',
          fillOpacity: isSelected ? 0.34 : 0.24,
        }).addTo(mapInstance);

        const titlesPreview = zone.books
          .slice(0, 3)
          .map((b) => `<li><strong>${escapeHtml(b.title)}</strong> (${escapeHtml(b.condition)})</li>`)
          .join('');
        const extra =
          zone.books.length > 3 ? `<li>+${zone.books.length - 3} more nearby</li>` : '';

        circle.bindPopup(
          `<div style="min-width:180px;">
            <div style="font-weight:700;color:#1B4332;margin-bottom:4px;">Approximate Zone (${zone.books.length} ${zone.books.length === 1 ? 'book' : 'books'})</div>
            <div style="font-size:12px;color:#4B5563;margin-bottom:6px;">${escapeHtml(zone.approximateArea)}</div>
            <ul style="margin:0;padding-left:16px;font-size:12px;">${titlesPreview}${extra}</ul>
          </div>`
        );

        circle.on('click', () => {
          setSelectedZoneKey(zone.key);
        });

        boundsPoints.push([zone.lat, zone.lng]);
      });

      if (boundsPoints.length > 1) {
        mapInstance.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
      } else if (boundsPoints.length === 1) {
        mapInstance.setView(boundsPoints[0], 13);
      }
    } catch {
      // Non-visual test environments (e.g. JSDOM without layout dimensions) may skip Leaflet canvas init
    }

    return () => {
      if (mapInstance) {
        try {
          mapInstance.remove();
        } catch {
          // Ignore teardown errors if Leaflet layers did not mount in a headless DOM
        }
        mapRef.current = null;
      }
    };
  }, [zones, searchCenter, radiusKm, activeZone?.key]);

  return (
    <Stack spacing={2.5}>
      <Alert severity="info" icon={<InfoOutlinedIcon />}>
        <strong>Privacy-Safe Neighborhood Map:</strong> Shaded circles show blurred ~900 m
        neighborhood zones—never exact home addresses or pins. Click any zone circle to inspect
        books in that area.
      </Alert>

      <Box
        sx={{
          borderRadius: 3,
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
          bgcolor: 'surface.muted',
        }}
      >
        <Box
          ref={containerRef}
          data-testid="neighborhood-map-canvas"
          sx={{ width: '100%', height: { xs: 340, md: 440 } }}
        />
      </Box>

      {activeZone && (
        <Card>
          <CardContent>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ sm: 'center' }}
              spacing={1}
              sx={{ mb: 2 }}
            >
              <Stack direction="row" spacing={1} alignItems="center">
                <LocationOnOutlinedIcon color="primary" />
                <Box>
                  <Typography variant="subtitle1" fontWeight={700}>
                    Books in Selected Zone ({activeZone.books.length})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {activeZone.approximateArea} · Approximate ~900 m zone
                  </Typography>
                </Box>
              </Stack>

              {zones.length > 1 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {zones.map((z, idx) => (
                    <Chip
                      key={z.key}
                      size="small"
                      clickable
                      label={`Zone ${idx + 1} (${z.books.length})`}
                      color={activeZone.key === z.key ? 'primary' : 'default'}
                      variant={activeZone.key === z.key ? 'filled' : 'outlined'}
                      onClick={() => setSelectedZoneKey(z.key)}
                    />
                  ))}
                </Stack>
              )}
            </Stack>

            <Grid2 container spacing={2}>
              {activeZone.books.map((book) => (
                <Grid2 key={book._id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'background.default',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 1,
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700} noWrap>
                        {book.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" noWrap>
                        by {book.author} · {book.condition}
                        {book.distanceKm !== null && book.distanceKm !== undefined
                          ? ` · ${book.distanceKm} km away`
                          : ''}
                      </Typography>
                      {book.owner && (
                        <TrustBadge
                          trustStats={book.owner.trustStats}
                          ownerName={book.owner.fullName}
                          compact
                        />
                      )}
                    </Box>
                    <Button
                      size="small"
                      variant="outlined"
                      component={RouterLink}
                      to={`/books/${book._id}`}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      View Book Details
                    </Button>
                  </Box>
                </Grid2>
              ))}
            </Grid2>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
}
