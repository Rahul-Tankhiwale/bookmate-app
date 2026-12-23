import GridViewIcon from '@mui/icons-material/GridView';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid2,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Slider,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';
import { bookApi } from '../api/bookApi.js';
import { BookCard } from '../components/books/BookCard.jsx';
import { BOOK_CATEGORIES, BOOK_CONDITIONS } from '../components/books/BookForm.jsx';
import { LocationPickerModal } from '../components/books/LocationPickerModal.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { BookGridSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { PageSeo } from '../components/common/PageSeo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationContext } from '../context/LocationContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';

const NeighborhoodMap = lazy(() =>
  import('../components/books/NeighborhoodMap.jsx').then((m) => ({
    default: m.NeighborhoodMap,
  }))
);

export default function ExplorePage() {
  const { isAuthenticated } = useAuth();
  const { searchLocation, radiusKm, setRadiusKm } = useLocationContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [locModalOpen, setLocModalOpen] = useState(false);

  const initialCategory = searchParams.get('category') || '';
  const validInitialCategory = BOOK_CATEGORIES.includes(initialCategory) ? initialCategory : '';
  const initialQuery = searchParams.get('q') || '';
  const initialMode = ['borrow', 'exchange'].includes(searchParams.get('listingMode'))
    ? searchParams.get('listingMode')
    : '';
  const initialScope = ['all', 'same_pin', 'same_city', 'same_state'].includes(
    searchParams.get('matchScope')
  )
    ? searchParams.get('matchScope')
    : 'all';

  const [queryText, setQueryText] = useState(initialQuery);
  const debouncedQuery = useDebounce(queryText, 350);

  const [category, setCategory] = useState(validInitialCategory);
  const [condition, setCondition] = useState('');
  const [listingMode, setListingMode] = useState(initialMode);
  const [matchScope, setMatchScope] = useState(initialScope);
  const [sort, setSort] = useState('distance');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramCat = searchParams.get('category') || '';
    const nextCat = BOOK_CATEGORIES.includes(paramCat) ? paramCat : '';
    setCategory(nextCat);
    setPage(1);
  }, [searchParams]);

  const [items, setItems] = useState([]);
  const [matchedReaders, setMatchedReaders] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [searchCenterSet, setSearchCenterSet] = useState(false);
  const [searchZone, setSearchZone] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBooks = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const params = {
          radiusKm,
          sort,
          page,
          limit: 12,
          ...(matchScope !== 'all' ? { matchScope } : {}),
          ...(searchLocation ? { lat: searchLocation.lat, lng: searchLocation.lng } : {}),
          ...(debouncedQuery ? { q: debouncedQuery } : {}),
          ...(category ? { category } : {}),
          ...(condition ? { condition } : {}),
          ...(listingMode ? { listingMode } : {}),
        };
        const res = await bookApi.discover(params, signal);
        setItems(res.data.items);
        setSearchCenterSet(res.data.searchCenterSet);
        setSearchZone(res.data.searchZone || null);
        setMeta(res.meta);
      } catch (err) {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setError(extractErrorMessage(err));
        }
      } finally {
        setLoading(false);
      }
    },
    [searchLocation, radiusKm, debouncedQuery, category, condition, listingMode, matchScope, sort, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchBooks(controller.signal);
    return () => controller.abort();
  }, [fetchBooks]);

  useEffect(() => {
    if (!isAuthenticated) {
      setMatchedReaders([]);
      return;
    }
    authApi
      .getLocalReaders({ scope: matchScope, limit: 6 })
      .then((res) => setMatchedReaders(res.data.items || []))
      .catch(() => setMatchedReaders([]));
  }, [isAuthenticated, matchScope]);

  const clearFilters = () => {
    setQueryText('');
    setCategory('');
    setCondition('');
    setListingMode('');
    setMatchScope('all');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  return (
    <Stack spacing={3}>
      <PageSeo
        title="Explore Nearby Books"
        description="Search and filter books available to borrow or exchange near your PIN code or city on BookMate."
        canonicalPath="/explore"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Explore Nearby Books — BookMate',
          description: 'Browse nearby books available for local borrowing and book exchange.',
        }}
      />
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
      >
        <Box>
          <Typography variant="h4">Explore Nearby Books</Typography>
          <Typography variant="body2" color="text.secondary">
            {searchLocation?.label
              ? `Showing books within ${radiusKm} km of ${searchLocation.label}`
              : searchCenterSet
              ? `Showing books within ${radiusKm} km of your saved location`
              : 'Showing recently listed books — set PIN or GPS for distance sorting'}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            size="small"
            onChange={(_e, next) => {
              if (next) setViewMode(next);
            }}
            aria-label="Explore view mode"
          >
            <ToggleButton value="grid" aria-label="Grid view">
              <GridViewIcon fontSize="small" sx={{ mr: 0.5 }} />
              Grid
            </ToggleButton>
            <ToggleButton value="map" aria-label="Map view">
              <MapOutlinedIcon fontSize="small" sx={{ mr: 0.5 }} />
              Map
            </ToggleButton>
          </ToggleButtonGroup>

          <Button
            variant="outlined"
            startIcon={<LocationOnIcon />}
            onClick={() => setLocModalOpen(true)}
          >
            {searchLocation ? 'Change Location' : 'Set PIN / GPS'}
          </Button>
        </Stack>
      </Stack>

      <Grid2 container spacing={2} alignItems="center">
        <Grid2 size={{ xs: 12, md: 4 }}>
          <TextField
            label="Search title, author, or ISBN"
            fullWidth
            size="small"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setPage(1);
            }}
          />
        </Grid2>
        <Grid2 size={{ xs: 6, md: 2 }}>
          <FormControl fullWidth size="small">
            <InputLabel>Category</InputLabel>
            <Select
              value={category}
              label="Category"
              onChange={(e) => {
                const nextCat = e.target.value;
                setCategory(nextCat);
                setPage(1);
                const nextParams = new URLSearchParams(searchParams);
                if (nextCat) nextParams.set('category', nextCat);
                else nextParams.delete('category');
                setSearchParams(nextParams, { replace: true });
              }}
            >
              <MenuItem value="">All</MenuItem>
              {BOOK_CATEGORIES.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid2>
        <Grid2 size={{ xs: 6, md: 2 }}>
          <FormControl fullWidth size="small">
            <InputLabel>Condition</InputLabel>
            <Select
              value={condition}
              label="Condition"
              onChange={(e) => {
                setCondition(e.target.value);
                setPage(1);
              }}
            >
              <MenuItem value="">All</MenuItem>
              {BOOK_CONDITIONS.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid2>
        <Grid2 size={{ xs: 6, md: 2 }}>
          <FormControl fullWidth size="small">
            <InputLabel>Mode</InputLabel>
            <Select
              value={listingMode}
              label="Mode"
              onChange={(e) => {
                setListingMode(e.target.value);
                setPage(1);
              }}
            >
              <MenuItem value="">Any</MenuItem>
              <MenuItem value="borrow">Borrow</MenuItem>
              <MenuItem value="exchange">Exchange</MenuItem>
            </Select>
          </FormControl>
        </Grid2>
        <Grid2 size={{ xs: 6, md: 2 }}>
          <FormControl fullWidth size="small">
            <InputLabel>Sort</InputLabel>
            <Select value={sort} label="Sort" onChange={(e) => setSort(e.target.value)}>
              <MenuItem value="distance">Nearest First</MenuItem>
              <MenuItem value="newest">Newest First</MenuItem>
            </Select>
          </FormControl>
        </Grid2>
      </Grid2>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} flexWrap="wrap" useFlexGap>
        <Box sx={{ px: 1, flexGrow: 1, maxWidth: 340 }}>
          <Typography variant="caption" color="text.secondary">
            Search Radius: {radiusKm} km
          </Typography>
          <Slider
            value={radiusKm}
            min={1}
            max={50}
            step={1}
            valueLabelDisplay="auto"
            onChange={(_e, val) => {
              setRadiusKm(val);
              setPage(1);
            }}
          />
        </Box>

        {isAuthenticated && (
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 200 } }}>
            <InputLabel>Area Match</InputLabel>
            <Select
              value={matchScope}
              label="Area Match"
              onChange={(e) => {
                setMatchScope(e.target.value);
                setPage(1);
              }}
            >
              <MenuItem value="all">All Nearby (Radius)</MenuItem>
              <MenuItem value="same_pin">Same PIN Code</MenuItem>
              <MenuItem value="same_city">Same City</MenuItem>
              <MenuItem value="same_state">Same State</MenuItem>
            </Select>
          </FormControl>
        )}
      </Stack>

      {isAuthenticated && matchedReaders.length > 0 && (
        <Box>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            Matched Local Readers ({matchedReaders.length})
          </Typography>
          <Stack direction="row" spacing={1.5} sx={{ overflowX: 'auto', pb: 1 }}>
            {matchedReaders.map((reader) => (
              <Card
                key={reader._id}
                component={RouterLink}
                to={`/readers/${reader._id}`}
                sx={{
                  minWidth: 220,
                  flexShrink: 0,
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'transform 0.15s ease',
                  '&:hover': { transform: 'translateY(-2px)' },
                }}
              >
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Avatar src={reader.profileImage?.url || undefined} sx={{ width: 40, height: 40 }}>
                      {reader.fullName?.[0]?.toUpperCase()}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700} noWrap>
                        {reader.fullName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap display="block">
                        {[reader.location?.city, reader.location?.pinCode].filter(Boolean).join(' · ')}
                      </Typography>
                      <Chip
                        size="small"
                        color="secondary"
                        variant="outlined"
                        label={
                          reader.matchType === 'SAME_PIN'
                            ? 'Same PIN'
                            : reader.matchType === 'SAME_CITY'
                            ? 'Same City'
                            : 'Same State'
                        }
                        sx={{ mt: 0.5, height: 20, fontSize: '0.7rem' }}
                      />
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </Box>
      )}

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <BookGridSkeleton count={8} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No books found in this radius"
          description="Try increasing your search radius to 25 km or clearing some filters."
          actionLabel={radiusKm < 25 ? 'Expand Radius to 25 km' : 'Clear Filters'}
          onAction={() => {
            if (radiusKm < 25) setRadiusKm(25);
            else clearFilters();
          }}
        />
      ) : (
        <>
          {viewMode === 'map' ? (
            <Suspense fallback={<BookGridSkeleton count={4} />}>
              <NeighborhoodMap
                books={items}
                searchCenter={searchLocation || searchZone}
                radiusKm={radiusKm}
              />
            </Suspense>
          ) : (
            <Grid2 container spacing={3}>
              {items.map((book) => (
                <Grid2 key={book._id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                  <BookCard book={book} />
                </Grid2>
              ))}
            </Grid2>
          )}

          {meta.totalPages > 1 && (
            <Stack alignItems="center" sx={{ pt: 2 }}>
              <Pagination
                count={meta.totalPages}
                page={page}
                onChange={(_e, val) => setPage(val)}
                color="primary"
              />
            </Stack>
          )}
        </>
      )}

      <LocationPickerModal open={locModalOpen} onClose={() => setLocModalOpen(false)} />
    </Stack>
  );
}
