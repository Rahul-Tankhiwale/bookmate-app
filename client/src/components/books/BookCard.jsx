import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardMedia,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import { memo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { TrustBadge } from '../common/TrustBadge.jsx';

const STATUS_COLOR = {
  Available: 'success',
  Reserved: 'warning',
  Borrowed: 'info',
  Inactive: 'default',
};

const MATCH_LABEL = {
  SAME_PIN: 'Same PIN',
  SAME_CITY: 'Same City',
  SAME_STATE: 'Same State',
};

export const BookCard = memo(function BookCard({ book }) {
  const coverUrl = book.coverImage?.url;

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {coverUrl ? (
        <CardMedia
          component="img"
          height="190"
          image={coverUrl}
          alt={book.title}
          sx={{ objectFit: 'cover' }}
        />
      ) : (
        <Box
          sx={{
            height: 190,
            bgcolor: 'surface.muted',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'primary.main',
            px: 2,
            textAlign: 'center',
          }}
        >
          <MenuBookIcon sx={{ fontSize: 44, mb: 0.5 }} />
          <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: '100%' }}>
            {book.category}
          </Typography>
        </Box>
      )}

      <CardContent sx={{ flexGrow: 1 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1 }} flexWrap="wrap" useFlexGap>
          <Chip
            label={book.status}
            color={STATUS_COLOR[book.status] || 'default'}
            size="small"
          />
          <Chip label={book.condition} size="small" variant="outlined" />
          {book.locationMatch && MATCH_LABEL[book.locationMatch] && (
            <Chip
              label={MATCH_LABEL[book.locationMatch]}
              size="small"
              color="secondary"
              variant="outlined"
            />
          )}
        </Stack>

        <Typography variant="subtitle1" fontWeight={700} noWrap title={book.title}>
          {book.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap gutterBottom>
          by {book.author}
        </Typography>

        {book.owner && (
          <TrustBadge
            trustStats={book.owner.trustStats}
            ownerName={book.owner.fullName}
            ownerId={book.owner._id || book.ownerId}
            compact
          />
        )}

        <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 1.25 }}>
          <LocationOnOutlinedIcon fontSize="small" color="action" />
          <Typography variant="caption" color="text.secondary" noWrap>
            {book.distanceKm !== null && book.distanceKm !== undefined
              ? `${book.distanceKm} km away · ${book.approximateArea || ''}`
              : book.approximateArea || 'Local area'}
          </Typography>
        </Stack>
      </CardContent>

      <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
        <Button
          size="small"
          variant="outlined"
          fullWidth
          component={RouterLink}
          to={`/books/${book._id}`}
        >
          View Details
        </Button>
      </CardActions>
    </Card>
  );
});
