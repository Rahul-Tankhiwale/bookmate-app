import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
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
  Grid2,
  Link,
  Rating,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { reviewApi } from '../api/bookApi.js';
import { BookCard } from '../components/books/BookCard.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { PageSeo } from '../components/common/PageSeo.jsx';
import { QrCodeBox } from '../components/common/QrCodeBox.jsx';
import { TrustBadge } from '../components/common/TrustBadge.jsx';
import { useLocationContext } from '../context/LocationContext.jsx';

const MATCH_LABEL = {
  SAME_PIN: 'Same PIN Code',
  SAME_CITY: 'Same City',
  SAME_STATE: 'Same State',
};

export default function ReaderShelfPage() {
  const { id } = useParams();
  const { searchLocation } = useLocationContext();

  const [shelf, setShelf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = searchLocation
      ? { lat: searchLocation.lat, lng: searchLocation.lng }
      : {};

    reviewApi
      .getReaderShelf(id, params)
      .then((res) => {
        if (active) setShelf(res.data);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, searchLocation]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !shelf?.reader) {
    return <Alert severity="error">{error || 'Reader profile not found'}</Alert>;
  }

  const { reader, availableBooks = [], reviews = [] } = shelf;
  const firstName = reader.fullName?.split(' ')[0] || 'Reader';
  const siteOrigin =
    import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://bookmate-app.pages.dev');
  const shelfShareUrl = `${siteOrigin}/readers/${id}`;
  const shelfSlug = (reader.fullName || 'reader')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Check out ${reader.fullName}'s BookMate shelf (${availableBooks.length} available book(s)) to borrow or exchange locally: ${shelfShareUrl}`
  )}`;

  const handleCopyShelfLink = async () => {
    try {
      await navigator.clipboard?.writeText(shelfShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const shelfJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: reader.fullName,
      ...(reader.profileImage?.url ? { image: reader.profileImage.url } : {}),
      ...(reader.approximateArea ? { homeLocation: { '@type': 'Place', name: reader.approximateArea } } : {}),
      ...(reader.trustStats?.ratingsCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: reader.trustStats.averageRating,
              ratingCount: reader.trustStats.ratingsCount,
            },
          }
        : {}),
    },
  };

  return (
    <Stack spacing={4}>
      <PageSeo
        title={`${reader.fullName}’s Public Shelf`}
        description={`Browse ${availableBooks.length} available book(s) shared by ${firstName} in ${reader.approximateArea || 'your area'} on BookMate.`}
        image={reader.profileImage?.url || undefined}
        type="profile"
        canonicalPath={`/readers/${id}`}
        jsonLd={shelfJsonLd}
      />
      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2.5}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            <Avatar
              src={reader.profileImage?.url || undefined}
              sx={{ width: 72, height: 72, fontSize: 28 }}
            >
              {reader.fullName?.[0]?.toUpperCase() || 'R'}
            </Avatar>

            <Box sx={{ flexGrow: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                <Typography variant="h4" component="h1">
                  {reader.fullName}
                </Typography>
                {reader.isEmailVerified && (
                  <Chip
                    size="small"
                    icon={<VerifiedOutlinedIcon />}
                    label="Verified Reader"
                    color="success"
                    variant="outlined"
                  />
                )}
                {reader.locationMatch && MATCH_LABEL[reader.locationMatch] && (
                  <Chip
                    size="small"
                    label={MATCH_LABEL[reader.locationMatch]}
                    color="secondary"
                    variant="outlined"
                  />
                )}
              </Stack>

              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 1.25 }}>
                <LocationOnOutlinedIcon fontSize="small" color="action" />
                <Typography variant="body2" color="text.secondary">
                  {reader.approximateArea || 'Local Reader'}
                  {reader.memberSince
                    ? ` · Member since ${new Date(reader.memberSince).toLocaleDateString()}`
                    : ''}
                </Typography>
              </Stack>

              <TrustBadge trustStats={reader.trustStats} />
            </Box>

            <Button
              variant="outlined"
              size="small"
              startIcon={<QrCode2Icon />}
              onClick={() => setQrOpen(true)}
              sx={{ alignSelf: { xs: 'stretch', sm: 'center' }, whiteSpace: 'nowrap' }}
            >
              Share Shelf QR
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Box>
        <Typography variant="h5" gutterBottom sx={{ mb: 2 }}>
          Available Books on {reader.fullName?.split(' ')[0]}’s Shelf ({availableBooks.length})
        </Typography>

        {availableBooks.length === 0 ? (
          <EmptyState
            title="No books available right now"
            description="This reader has no books currently marked Available. Check back soon or explore other nearby readers."
          />
        ) : (
          <Grid2 container spacing={3}>
            {availableBooks.map((book) => (
              <Grid2 key={book._id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <BookCard book={book} />
              </Grid2>
            ))}
          </Grid2>
        )}
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
          <Typography variant="h5" gutterBottom>
            Peer Review History ({reviews.length})
          </Typography>

          {reviews.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No peer reviews yet. Reviews appear after shared book transactions are completed.
            </Typography>
          ) : (
            <Stack spacing={2.5} divider={<Divider />} sx={{ mt: 2 }}>
              {reviews.map((rev) => (
                <Box key={rev._id}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    alignItems={{ sm: 'center' }}
                    sx={{ mb: 0.75 }}
                  >
                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ flexGrow: 1 }}>
                      <Avatar
                        src={rev.reviewerId?.profileImage?.url || undefined}
                        sx={{ width: 34, height: 34, fontSize: 14 }}
                      >
                        {rev.reviewerId?.fullName?.[0]?.toUpperCase() || 'R'}
                      </Avatar>
                      <Box>
                        <Typography variant="subtitle2" fontWeight={600}>
                          {rev.reviewerId?.fullName || 'BookMate Reader'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {rev.bookId?._id ? (
                            <>
                              Book:{' '}
                              <Link component={RouterLink} to={`/books/${rev.bookId._id}`} underline="hover">
                                {rev.bookId.title}
                              </Link>{' '}
                              ·{' '}
                            </>
                          ) : null}
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </Typography>
                      </Box>
                    </Stack>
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

      <Dialog open={qrOpen} onClose={() => setQrOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Share {firstName}’s Public Shelf</DialogTitle>
        <DialogContent>
          <Stack spacing={2} alignItems="center" sx={{ pt: 0.5, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Scan this QR code or share the link in your college or housing-society WhatsApp group
              so neighbors can browse {firstName}’s available books.
            </Typography>

            <QrCodeBox
              value={shelfShareUrl}
              size={200}
              alt={`${reader.fullName} BookMate Shelf QR Code`}
              downloadFilename={`bookmate-shelf-${shelfSlug || id}.png`}
              downloadLabel="Download QR (PNG)"
            />

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ wordBreak: 'break-all', px: 1 }}
            >
              {shelfShareUrl}
            </Typography>

            <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="center" useFlexGap>
              <Button
                size="small"
                variant="outlined"
                startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />}
                onClick={handleCopyShelfLink}
              >
                {copied ? 'Link Copied' : 'Copy Link'}
              </Button>
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<WhatsAppIcon />}
                component="a"
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share on WhatsApp
              </Button>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setQrOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
