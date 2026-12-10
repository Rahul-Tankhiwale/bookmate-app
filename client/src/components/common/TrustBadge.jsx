import StarIcon from '@mui/icons-material/Star';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { Chip, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

export function TrustBadge({ trustStats, ownerName = '', ownerId = '', compact = false }) {
  const avg = Number(trustStats?.averageRating || 0);
  const count = Number(trustStats?.ratingsCount || 0);
  const shares = Number(trustStats?.completedShares || 0);
  const isTrustedSharer = (avg >= 4.5 && count >= 2) || (shares >= 3 && (count === 0 || avg >= 4.0));

  return (
    <Stack
      direction="row"
      spacing={0.75}
      alignItems="center"
      flexWrap="wrap"
      useFlexGap
      sx={{ mt: compact ? 0.75 : 0 }}
    >
      {ownerName && compact && (
        ownerId ? (
          <Link
            component={RouterLink}
            to={`/readers/${ownerId}`}
            variant="caption"
            color="primary"
            underline="hover"
            fontWeight={700}
            noWrap
          >
            {ownerName} ·
          </Link>
        ) : (
          <Typography variant="caption" color="text.secondary" fontWeight={600} noWrap>
            {ownerName} ·
          </Typography>
        )
      )}

      <Chip
        size="small"
        icon={<StarIcon sx={{ fontSize: 15, color: count > 0 ? '#D97706 !important' : 'inherit' }} />}
        label={count > 0 ? `${avg.toFixed(1)} (${count})` : 'New Reader'}
        variant="outlined"
        sx={{
          height: 22,
          fontSize: '0.72rem',
          fontWeight: 600,
          borderColor: count > 0 ? 'surface.warmBorder' : 'divider',
          bgcolor: count > 0 ? 'surface.warmBg' : 'transparent',
          color: count > 0 ? 'surface.warmText' : 'text.secondary',
        }}
      />

      <Chip
        size="small"
        label={`${shares} ${shares === 1 ? 'share' : 'shares'}`}
        variant="outlined"
        sx={{
          height: 22,
          fontSize: '0.72rem',
          fontWeight: 600,
          borderColor: 'divider',
          color: 'text.secondary',
        }}
      />

      {isTrustedSharer && (
        <Chip
          size="small"
          icon={<VerifiedUserOutlinedIcon sx={{ fontSize: 14 }} />}
          label="Trusted Sharer"
          color="success"
          variant="filled"
          sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600 }}
        />
      )}
    </Stack>
  );
}
