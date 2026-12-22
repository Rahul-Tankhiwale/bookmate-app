import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid2,
  InputLabel,
  Link,
  MenuItem,
  Rating,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { bookApi, requestApi } from '../api/bookApi.js';
import { PageSeo } from '../components/common/PageSeo.jsx';
import { TrustBadge } from '../components/common/TrustBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLocationContext } from '../context/LocationContext.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { buildSuggestedRequestNotes } from '../utils/requestNoteTemplates.js';

export default function BookDetailsPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { searchLocation } = useLocationContext();
  const { refreshUnreadCount } = useNotifications();
  const navigate = useNavigate();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  const [modalType, setModalType] = useState(null); // 'borrow' | 'exchange'
  const [message, setMessage] = useState('');
  const [myAvailableBooks, setMyAvailableBooks] = useState([]);
  const [offeredBookId, setOfferedBookId] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedNoteId, setCopiedNoteId] = useState('');

  const [aiOverview, setAiOverview] = useState(null);
  const [aiCached, setAiCached] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const loadBook = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = searchLocation
        ? { lat: searchLocation.lat, lng: searchLocation.lng }
        : {};
      const res = await bookApi.getById(id, params);
      setBook(res.data.book);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, searchLocation]);

  useEffect(() => {
    setAiOverview(null);
    setAiCached(false);
    setAiError('');
    loadBook();
  }, [loadBook]);

  const handleFetchAiOverview = async () => {
    if (!book?._id) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await bookApi.getAiOverview(book._id);
      setAiOverview(res.data?.overview || null);
      setAiCached(Boolean(res.data?.cached));
    } catch (err) {
      setAiError(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  const openRequestModal = async (type) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/books/${id}` } });
      return;
    }
    setActionErr('');
    setCopiedNoteId('');
    setIdempotencyKey(crypto.randomUUID());
    setModalType(type);
    if (type === 'exchange') {
      try {
        const res = await bookApi.getMyLibrary({ status: 'Available', limit: 24 });
        setMyAvailableBooks(res.data.items);
      } catch {
        setMyAvailableBooks([]);
      }
    }
  };

  const selectedOfferedBook = useMemo(
    () => myAvailableBooks.find((b) => b._id === offeredBookId) || null,
    [myAvailableBooks, offeredBookId]
  );

  const suggestedNotes = useMemo(() => {
    if (!book || !modalType) return [];
    return buildSuggestedRequestNotes({
      modalType,
      listingMode: book.listingMode,
      ownerName: book.owner?.fullName,
      bookTitle: book.title,
      offeredBook: selectedOfferedBook,
      borrowDurationDays: book.borrowDurationDays,
    });
  }, [book, modalType, selectedOfferedBook]);

  const handleCopySuggestedNote = async (note) => {
    try {
      await navigator.clipboard?.writeText(note.text);
      setCopiedNoteId(note.id);
      setTimeout(() => setCopiedNoteId((curr) => (curr === note.id ? '' : curr)), 2000);
    } catch {
      setCopiedNoteId('');
    }
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    setActionErr('');
    setSubmitting(true);
    try {
      await requestApi.create({
        bookId: book._id,
        requestType: modalType,
        ...(modalType === 'exchange' ? { offeredBookId } : {}),
        message: message.trim(),
        idempotencyKey,
      });
      setModalType(null);
      setMessage('');
      setActionMsg('Your request was sent to the book owner!');
      await Promise.all([loadBook(), refreshUnreadCount()]);
    } catch (err) {
      setActionErr(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !book) {
    return <Alert severity="error">{error || 'Book not found'}</Alert>;
  }

  const isOwner = user && book.ownerId === user._id;
  const hasActiveReq = Boolean(book.activeUserRequest);
  const ownerTrust = book.owner?.trustStats;
  const bookDescription =
    book.description?.trim() ||
    `${book.title} by ${book.author} (${book.condition} condition) — available to borrow or exchange near ${book.approximateArea || 'your neighborhood'} on BookMate.`;

  const bookJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: book.title,
    author: {
      '@type': 'Person',
      name: book.author,
    },
    ...(book.isbn ? { isbn: book.isbn } : {}),
    ...(book.category ? { genre: book.category } : {}),
    ...(book.coverImage?.url ? { image: book.coverImage.url } : {}),
    description: bookDescription,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
      availability:
        book.status === 'Available'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition:
        book.condition === 'New'
          ? 'https://schema.org/NewCondition'
          : 'https://schema.org/UsedCondition',
    },
    ...(ownerTrust?.ratingsCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: ownerTrust.averageRating,
            ratingCount: ownerTrust.ratingsCount,
          },
        }
      : {}),
  };

  return (
    <Stack spacing={3}>
      <PageSeo
        title={`${book.title} by ${book.author}`}
        description={bookDescription.slice(0, 160)}
        image={book.coverImage?.url || undefined}
        type="book"
        canonicalPath={`/books/${book._id}`}
        jsonLd={bookJsonLd}
      />
      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
        <Grid2 container spacing={4}>
          <Grid2 size={{ xs: 12, md: 4 }}>
            {book.coverImage?.url ? (
              <Box
                component="img"
                src={book.coverImage.url}
                alt={book.title}
                sx={{ width: '100%', borderRadius: 2, objectFit: 'cover', maxHeight: 380 }}
              />
            ) : (
              <Box
                sx={{
                  height: 320,
                  bgcolor: 'surface.muted',
                  borderRadius: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MenuBookIcon sx={{ fontSize: 72, color: 'primary.main' }} />
              </Box>
            )}
          </Grid2>

          <Grid2 size={{ xs: 12, md: 8 }}>
            <Stack spacing={2}>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip label={book.status} color={book.status === 'Available' ? 'success' : 'warning'} />
                <Chip label={book.condition} variant="outlined" />
                <Chip label={book.category} variant="outlined" />
              </Stack>

              <Typography variant="h4">{book.title}</Typography>
              <Typography variant="subtitle1" color="text.secondary">
                by {book.author}
              </Typography>

              <Stack direction="row" alignItems="center" spacing={0.5}>
                <LocationOnOutlinedIcon color="action" fontSize="small" />
                <Typography variant="body2" color="text.secondary">
                  {book.distanceKm !== null && book.distanceKm !== undefined
                    ? `${book.distanceKm} km away · ${book.approximateArea}`
                    : book.approximateArea}
                </Typography>
              </Stack>

              <Box
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  bgcolor: 'background.default',
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Avatar src={book.owner?.profileImage?.url || undefined} sx={{ width: 40, height: 40 }}>
                    {book.owner?.fullName?.[0]?.toUpperCase() || 'B'}
                  </Avatar>
                  <Box sx={{ flexGrow: 1, minWidth: 180 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      Owner:{' '}
                      {(book.owner?._id || book.ownerId) ? (
                        <Link
                          component={RouterLink}
                          to={`/readers/${book.owner?._id || book.ownerId}`}
                          color="primary"
                          underline="hover"
                          fontWeight={700}
                        >
                          {book.owner?.fullName || 'BookMate Member'}
                        </Link>
                      ) : (
                        book.owner?.fullName || 'BookMate Member'
                      )}
                    </Typography>
                    <TrustBadge trustStats={book.owner?.trustStats} />
                  </Box>
                  {(book.owner?._id || book.ownerId) && (
                    <Button
                      size="small"
                      variant="outlined"
                      component={RouterLink}
                      to={`/readers/${book.owner?._id || book.ownerId}`}
                    >
                      View Reader Shelf
                    </Button>
                  )}
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  <strong>Max Borrow Duration:</strong> {book.borrowDurationDays} days
                  {book.isbn ? ` · ISBN: ${book.isbn}` : ''}
                </Typography>
              </Box>

              {book.description && (
                <Typography variant="body1" sx={{ whiteSpace: 'pre-line' }}>
                  {book.description}
                </Typography>
              )}

              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: 'surface.accent',
                  border: '1px solid',
                  borderColor: 'surface.accentBorder',
                }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1.5}
                >
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>
                      Quick AI Overview &amp; Reading Fit
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Get a 3-bullet spoiler-free summary, reading vibe &amp; pace, and similar book picks.
                    </Typography>
                  </Box>
                  {!aiOverview && (
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={aiLoading ? <CircularProgress size={16} /> : <AutoAwesomeIcon />}
                      onClick={handleFetchAiOverview}
                      disabled={aiLoading}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      {aiLoading ? 'Generating...' : 'Quick AI Overview'}
                    </Button>
                  )}
                </Stack>

                {aiError && (
                  <Alert severity="info" sx={{ mt: 1.5 }}>
                    {aiError}
                  </Alert>
                )}

                {aiOverview && (
                  <Stack spacing={1.25} sx={{ mt: 1.75 }}>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                      <Chip
                        label={`Reading Vibe & Pace: ${aiOverview.readingVibeAndPace}`}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                      {aiCached && (
                        <Chip label="Cached" size="small" color="success" variant="outlined" />
                      )}
                    </Stack>

                    <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
                      {aiOverview.summaryBullets?.map((bullet, idx) => (
                        <Typography
                          key={idx}
                          component="li"
                          variant="body2"
                          sx={{ mb: 0.5, lineHeight: 1.5 }}
                        >
                          {bullet}
                        </Typography>
                      ))}
                    </Box>

                    {aiOverview.idealFor && (
                      <Typography variant="body2" color="text.secondary">
                        <strong>Ideal for:</strong> {aiOverview.idealFor}
                      </Typography>
                    )}

                    {aiOverview.similarBooks?.length > 0 && (
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="caption" fontWeight={700} color="text.secondary">
                          Great if you liked:
                        </Typography>
                        {aiOverview.similarBooks.map((title) => (
                          <Chip key={title} label={title} size="small" />
                        ))}
                      </Stack>
                    )}
                  </Stack>
                )}
              </Box>

              {actionMsg && <Alert severity="success">{actionMsg}</Alert>}
              {actionErr && <Alert severity="error">{actionErr}</Alert>}

              {isOwner ? (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <Button variant="outlined" component={RouterLink} to={`/books/${book._id}/edit`}>
                    Edit My Book
                  </Button>
                  <Button variant="contained" component={RouterLink} to="/requests/incoming">
                    View Incoming Requests
                  </Button>
                </Stack>
              ) : hasActiveReq ? (
                <Alert severity="info">
                  You already have a <strong>{book.activeUserRequest.status}</strong>{' '}
                  {book.activeUserRequest.requestType} request for this book.{' '}
                  <Button size="small" component={RouterLink} to="/requests/sent">
                    View Sent Requests
                  </Button>
                </Alert>
              ) : book.status !== 'Available' ? (
                <Alert severity="warning">
                  This book is currently {book.status} and unavailable for new requests.
                </Alert>
              ) : (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  {(book.listingMode === 'borrow' || book.listingMode === 'both') && (
                    <Button
                      variant="contained"
                      size="large"
                      onClick={() => openRequestModal('borrow')}
                    >
                      Request to Borrow
                    </Button>
                  )}
                  {(book.listingMode === 'exchange' || book.listingMode === 'both') && (
                    <Button
                      variant="outlined"
                      color="secondary"
                      size="large"
                      onClick={() => openRequestModal('exchange')}
                    >
                      Propose Exchange
                    </Button>
                  )}
                </Stack>
              )}
            </Stack>
          </Grid2>
        </Grid2>
      </CardContent>

      <Dialog open={Boolean(modalType)} onClose={() => setModalType(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {modalType === 'exchange' ? 'Propose a Book Exchange' : 'Request to Borrow'}
        </DialogTitle>
        <form onSubmit={handleSubmitRequest}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              {actionErr && <Alert severity="error">{actionErr}</Alert>}
              {modalType === 'exchange' && (
                <FormControl fullWidth required>
                  <InputLabel>Select Your Book to Offer</InputLabel>
                  <Select
                    value={offeredBookId}
                    label="Select Your Book to Offer"
                    onChange={(e) => setOfferedBookId(e.target.value)}
                  >
                    {myAvailableBooks.length === 0 && (
                      <MenuItem disabled value="">
                        No Available books in your library
                      </MenuItem>
                    )}
                    {myAvailableBooks.map((b) => (
                      <MenuItem key={b._id} value={b._id}>
                        {b.title} ({b.condition})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}

              {suggestedNotes.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" sx={{ mb: 1 }}>
                    Suggested Polite Notes (click Use Note to customize or Copy):
                  </Typography>
                  <Stack spacing={1}>
                    {suggestedNotes.map((note) => (
                      <Box
                        key={note.id}
                        sx={{
                          p: 1.25,
                          borderRadius: 1.5,
                          bgcolor: 'background.default',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          spacing={1}
                          sx={{ mb: 0.5 }}
                        >
                          <Chip label={note.label} size="small" color="primary" variant="outlined" />
                          <Stack direction="row" spacing={0.5}>
                            <Button
                              type="button"
                              size="small"
                              variant="text"
                              startIcon={copiedNoteId === note.id ? <CheckIcon /> : <ContentCopyIcon />}
                              onClick={() => handleCopySuggestedNote(note)}
                            >
                              {copiedNoteId === note.id ? 'Copied' : 'Copy'}
                            </Button>
                            <Button
                              type="button"
                              size="small"
                              variant="outlined"
                              onClick={() => setMessage(note.text)}
                            >
                              Use Note
                            </Button>
                          </Stack>
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.45 }}>
                          {note.text}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              )}

              <TextField
                label="Message to Owner (Optional)"
                multiline
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Suggest a convenient pickup spot or timing..."
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setModalType(null)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting || (modalType === 'exchange' && !offeredBookId)}
            >
              {submitting ? 'Sending...' : 'Submit Request'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      </Card>

      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={1}
            sx={{ mb: 2 }}
          >
            <Typography variant="h6">
              Reader Reviews for {book.owner?.fullName || 'Book Owner'}
            </Typography>
            <TrustBadge trustStats={book.owner?.trustStats} />
          </Stack>

          {!book.ownerReviews || book.ownerReviews.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No reader reviews yet for this owner. Ratings and reviews appear after transactions are
              completed.
            </Typography>
          ) : (
            <Stack spacing={2} divider={<Divider />}>
              {book.ownerReviews.map((rev) => (
                <Box key={rev._id}>
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.75 }}>
                    <Avatar
                      src={rev.reviewerId?.profileImage?.url || undefined}
                      sx={{ width: 32, height: 32, fontSize: 14 }}
                    >
                      {rev.reviewerId?.fullName?.[0]?.toUpperCase() || 'R'}
                    </Avatar>
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography variant="subtitle2" fontWeight={600}>
                        {rev.reviewerId?.fullName || 'BookMate Reader'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {rev.bookId?.title ? `Book: ${rev.bookId.title} · ` : ''}
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </Typography>
                    </Box>
                    <Rating value={rev.rating} readOnly size="small" />
                  </Stack>

                  {rev.tags?.length > 0 && (
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                      {rev.tags.map((tag) => (
                        <Chip key={tag} label={tag} size="small" variant="outlined" color="primary" />
                      ))}
                    </Stack>
                  )}

                  {rev.comment && (
                    <Typography variant="body2" color="text.secondary">
                      “{rev.comment}”
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
