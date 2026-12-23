import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';
import { bookApi, notificationApi, requestApi, transactionApi } from '../api/bookApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BookGridSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { BookCard } from '../components/books/BookCard.jsx';

function getDeadlineStatusChip(txn) {
  const nowMs = Date.now();

  if (txn.status === 'Reserved') {
    const expMs = txn.reservationExpiresAt ? new Date(txn.reservationExpiresAt).getTime() : 0;
    const hoursLeft = expMs > nowMs ? Math.ceil((expMs - nowMs) / (1000 * 60 * 60)) : 0;
    const label =
      hoursLeft <= 0
        ? 'Handover window expiring'
        : hoursLeft === 1
        ? 'Handover due in 1 hr'
        : `Handover due in ${hoursLeft} hrs`;
    return { label, color: hoursLeft <= 12 ? 'error' : 'warning' };
  }

  if (txn.status === 'Borrowed') {
    const dueMs = txn.dueDate ? new Date(txn.dueDate).getTime() : 0;
    if (txn.isOverdue || (dueMs && dueMs < nowMs)) {
      const daysOver = dueMs ? Math.max(1, Math.floor((nowMs - dueMs) / (1000 * 60 * 60 * 24))) : 1;
      return {
        label: `OVERDUE (${daysOver}d)`,
        color: 'error',
      };
    }
    const daysLeft = dueMs ? Math.ceil((dueMs - nowMs) / (1000 * 60 * 60 * 24)) : null;
    if (daysLeft === 0) return { label: 'Due today', color: 'warning' };
    if (daysLeft !== null) {
      return {
        label: `Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
        color: daysLeft <= 2 ? 'warning' : 'info',
      };
    }
    return { label: 'Borrowed', color: 'info' };
  }

  if (txn.status === 'ReturnPending') {
    return txn.viewerRole === 'owner'
      ? { label: 'Action: Verify Return & Complete', color: 'success' }
      : { label: 'Awaiting owner return confirmation', color: 'info' };
  }

  return { label: txn.status, color: 'default' };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [resendBusy, setResendBusy] = useState(false);
  const [summary, setSummary] = useState({
    myBooks: [],
    nearbyBooks: [],
    genreCounts: [],
    localReaders: [],
    incoming: [],
    sent: [],
    activeTxns: [],
    notifications: [],
    impact: null,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [myLib, nearby, incoming, sent, txns, notifs, impactRes, readersRes] =
          await Promise.all([
            bookApi.getMyLibrary({ limit: 4 }),
            bookApi.discover({ radiusKm: 10, limit: 4 }),
            requestApi.getIncoming({ status: 'Pending', limit: 5 }),
            requestApi.getSent({ limit: 5 }),
            transactionApi.list({ status: 'active', limit: 5 }),
            notificationApi.list({ limit: 5 }),
            authApi.getMyImpact().catch(() => null),
            authApi.getLocalReaders({ scope: 'all', limit: 6 }).catch(() => null),
          ]);
        if (active) {
          const nearbyItems = nearby.data.items || [];
          let resolvedGenres = Array.isArray(nearby.data.categoryCounts)
            ? nearby.data.categoryCounts
            : [];
          if (resolvedGenres.length === 0 && nearbyItems.length > 0) {
            const countMap = new Map();
            for (const item of nearbyItems) {
              if (item.category) countMap.set(item.category, (countMap.get(item.category) || 0) + 1);
            }
            resolvedGenres = Array.from(countMap.entries())
              .map(([category, count]) => ({ category, count }))
              .sort((a, b) => b.count - a.count);
          }

          const rawReaders = readersRes?.data?.items || [];
          const samePinOrCity = rawReaders.filter(
            (r) => r.matchType === 'SAME_PIN' || r.matchType === 'SAME_CITY'
          );
          const localReaders = (samePinOrCity.length > 0 ? samePinOrCity : rawReaders).slice(0, 4);

          setError('');
          setSummary({
            myBooks: myLib.data.items,
            nearbyBooks: nearbyItems,
            genreCounts: resolvedGenres,
            localReaders,
            incoming: incoming.data.items,
            sent: sent.data.items,
            activeTxns: txns.data.items,
            notifications: notifs.data.items,
            impact: impactRes?.data?.impact || null,
          });
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <Stack spacing={4}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
      >
        <Box>
          <Typography variant="h4">Welcome, {user?.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">
            {user?.location?.hasLocation || user?.location?.hasCoordinates
              ? `Discovery area: ${[user.location.city, user.location.state, user.location.country]
                  .filter(Boolean)
                  .join(', ') || 'Local'} (${user.location.pinCode || 'GPS'})`
              : 'Set your location in Profile to list books and discover within 10 km.'}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
          <Button variant="outlined" component={RouterLink} to="/explore">
            Explore Nearby
          </Button>
          <Button variant="contained" component={RouterLink} to="/books/new">
            Add Book
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {verifyMsg && <Alert severity="info">{verifyMsg}</Alert>}

      {user && user.isEmailVerified === false && (
        <Alert
          severity="info"
          action={
            <Button
              color="inherit"
              size="small"
              disabled={resendBusy}
              onClick={async () => {
                setResendBusy(true);
                try {
                  const res = await authApi.resendVerification();
                  setVerifyMsg(res.message || 'Verification email sent!');
                } catch (err) {
                  setError(extractErrorMessage(err));
                } finally {
                  setResendBusy(false);
                }
              }}
            >
              {resendBusy ? 'Sending...' : 'Resend Email'}
            </Button>
          }
        >
          Please verify your email address ({user.email}) using the link sent to your inbox.
        </Alert>
      )}

      {user && !user.whatsappNumber && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" component={RouterLink} to="/profile">
              Add WhatsApp
            </Button>
          }
        >
          Add your WhatsApp number in Profile Settings so nearby readers can coordinate book
          handovers with you.
        </Alert>
      )}

      {!user?.location?.hasLocation && !user?.location?.hasCoordinates && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" component={RouterLink} to="/profile">
              Set Location
            </Button>
          }
        >
          Please set your PIN code or GPS coordinates before adding books.
        </Alert>
      )}

      <Box>
        <Typography variant="h6" gutterBottom>
          Your BookMate Impact
        </Typography>
        <Grid2 container spacing={2}>
          {[
            {
              icon: <AutoStoriesOutlinedIcon color="primary" />,
              label: 'Total Books Shared',
              value: summary.impact?.totalBooksShared ?? user?.trustStats?.completedShares ?? 0,
              hint: 'Completed lends & swaps',
              bg: 'surface.accent',
              border: 'surface.accentBorder',
            },
            {
              icon: <MenuBookOutlinedIcon color="primary" />,
              label: 'Books Read Locally',
              value: summary.impact?.booksReadLocally ?? 0,
              hint: 'Borrowed without buying',
              bg: 'surface.warmBg',
              border: 'surface.warmBorder',
            },
            {
              icon: <SavingsOutlinedIcon color="success" />,
              label: 'Estimated Money Saved',
              value: `₹${(summary.impact?.estimatedMoneySavedInr ?? 0).toLocaleString('en-IN')}`,
              hint: `~₹${summary.impact?.avgBookPriceInr ?? 350} avg. per book`,
              bg: 'surface.mintBg',
              border: 'surface.mintBorder',
            },
            {
              icon: <StarOutlineIcon color="secondary" />,
              label: 'Reader Trust Score',
              value:
                (summary.impact?.trustStats?.ratingsCount ?? user?.trustStats?.ratingsCount ?? 0) > 0
                  ? `${Number(
                      summary.impact?.trustStats?.averageRating ??
                        user?.trustStats?.averageRating ??
                        0
                    ).toFixed(1)} ★`
                  : 'New Reader',
              hint:
                (summary.impact?.trustStats?.ratingsCount ?? user?.trustStats?.ratingsCount ?? 0) > 0
                  ? `${summary.impact?.trustStats?.ratingsCount ?? user?.trustStats?.ratingsCount} peer reviews`
                  : 'Complete a swap to get rated',
              bg: 'background.paper',
              border: 'divider',
            },
          ].map((item) => (
            <Grid2 key={item.label} size={{ xs: 6, md: 3 }}>
              <Card sx={{ bgcolor: item.bg, borderColor: item.border, height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                    <Typography variant="caption" fontWeight={700} color="text.secondary">
                      {item.label}
                    </Typography>
                    {item.icon}
                  </Stack>
                  <Typography variant="h4" fontWeight={700} color="primary.main">
                    {item.value}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.hint}
                  </Typography>
                </CardContent>
              </Card>
            </Grid2>
          ))}
        </Grid2>
      </Box>

      <Grid2 container spacing={2}>
        {[
          {
            label: 'My Listed Books',
            value: summary.impact?.totalListedBooks ?? summary.myBooks.length,
            to: '/my-library',
          },
          {
            label: 'Pending Incoming',
            value: summary.impact?.pendingIncoming ?? summary.incoming.length,
            to: '/requests/incoming',
          },
          {
            label: 'Pending Sent',
            value: summary.impact?.pendingSent ?? summary.sent.length,
            to: '/requests/sent',
          },
          {
            label: 'Active Borrowings',
            value: summary.impact?.activeTransactions ?? summary.activeTxns.length,
            to: '/transactions',
          },
        ].map((stat) => (
          <Grid2 key={stat.label} size={{ xs: 6, md: 3 }}>
            <Card component={RouterLink} to={stat.to} sx={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
              <CardContent>
                <Typography variant="h4" color="primary.main">
                  {stat.value}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {stat.label}
                </Typography>
              </CardContent>
            </Card>
          </Grid2>
        ))}
      </Grid2>

      <Card>
        <CardContent>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1}
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <AccessTimeIcon color="primary" />
              <Typography variant="h6">Due &amp; Handover Alerts</Typography>
            </Stack>
            <Button size="small" component={RouterLink} to="/transactions">
              Open Transactions
            </Button>
          </Stack>

          {summary.activeTxns.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No pending handovers, active due dates, or return confirmations right now.
            </Typography>
          ) : (
            <List dense disablePadding>
              {summary.activeTxns.map((txn, idx) => {
                const counterparty =
                  txn.viewerRole === 'owner' ? txn.borrowerId : txn.ownerId;
                const deadlineChip = getDeadlineStatusChip(txn);

                return (
                  <ListItem
                    key={txn._id}
                    divider={idx < summary.activeTxns.length - 1}
                    sx={{
                      px: 0,
                      py: 1.25,
                      flexDirection: { xs: 'column', md: 'row' },
                      alignItems: { xs: 'flex-start', md: 'center' },
                      justifyContent: 'space-between',
                      gap: 1.25,
                    }}
                  >
                    <Box sx={{ flexGrow: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="subtitle2" fontWeight={700}>
                          {txn.bookId?.title || 'Book Transaction'}
                        </Typography>
                        <Chip
                          label={deadlineChip.label}
                          size="small"
                          color={deadlineChip.color}
                        />
                        {txn.returnOtpVerified && txn.status === 'ReturnPending' && (
                          <Chip
                            icon={<VerifiedUserOutlinedIcon />}
                            label="Return Code Verified"
                            size="small"
                            color="success"
                            variant="outlined"
                          />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Role: <strong>{txn.viewerRole}</strong> · With{' '}
                        <strong>{counterparty?.fullName || 'Reader'}</strong> ({txn.transactionType})
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      {txn.status === 'Reserved' &&
                        txn.viewerRole === 'borrower' &&
                        txn.myHandoverOtp && (
                          <Chip
                            label={`Handover Code: ${txn.myHandoverOtp}`}
                            size="small"
                            color="primary"
                            sx={{ fontWeight: 700, letterSpacing: 0.75 }}
                          />
                        )}

                      {txn.status === 'Borrowed' &&
                        txn.viewerRole === 'owner' &&
                        txn.myReturnOtp && (
                          <Chip
                            label={`Return Code: ${txn.myReturnOtp}`}
                            size="small"
                            color="warning"
                            variant="outlined"
                            sx={{ fontWeight: 700, letterSpacing: 0.75 }}
                          />
                        )}

                      {txn.status === 'Reserved' && txn.viewerRole === 'owner' && (
                        <Button
                          size="small"
                          variant="contained"
                          component={RouterLink}
                          to="/transactions"
                        >
                          Confirm Handover
                        </Button>
                      )}

                      {txn.status === 'ReturnPending' && txn.viewerRole === 'owner' && (
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          component={RouterLink}
                          to="/transactions"
                        >
                          Verify Return &amp; Complete
                        </Button>
                      )}

                      {txn.status === 'Borrowed' && txn.viewerRole === 'borrower' && (
                        <Button
                          size="small"
                          variant="outlined"
                          component={RouterLink}
                          to="/transactions"
                        >
                          View Due Date
                        </Button>
                      )}
                    </Stack>
                  </ListItem>
                );
              })}
            </List>
          )}
        </CardContent>
      </Card>

      <Box>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1}
          sx={{ mb: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <PeopleOutlineIcon color="primary" />
            <Typography variant="h5">Active Readers Near You</Typography>
          </Stack>
          <Button component={RouterLink} to="/explore">
            Browse Neighbors
          </Button>
        </Stack>

        {summary.localReaders.length === 0 ? (
          <Card>
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                {user?.location?.hasLocation || user?.location?.hasCoordinates
                  ? 'No other readers found in your PIN code or city yet. Invite a friend or explore nearby books.'
                  : 'Set your PIN code or city in Profile Settings to discover neighbors sharing books near you.'}
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <Grid2 container spacing={2}>
            {summary.localReaders.map((reader) => {
              const areaLabel = [reader.location?.city, reader.location?.pinCode]
                .filter(Boolean)
                .join(' · ');
              const matchLabel =
                reader.matchType === 'SAME_PIN'
                  ? 'Same PIN'
                  : reader.matchType === 'SAME_CITY'
                  ? 'Same City'
                  : 'Same State';
              const booksCount = reader.availableBooksCount ?? 0;

              return (
                <Grid2 key={reader._id} size={{ xs: 12, sm: 6, md: 3 }}>
                  <Card
                    component={RouterLink}
                    to={`/readers/${reader._id}`}
                    sx={{
                      display: 'block',
                      height: '100%',
                      textDecoration: 'none',
                      color: 'inherit',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                      '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
                    }}
                  >
                    <CardContent>
                      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.25 }}>
                        <Avatar
                          src={reader.profileImage?.url || undefined}
                          alt={reader.fullName}
                          sx={{ width: 44, height: 44, bgcolor: 'primary.main' }}
                        >
                          {reader.fullName?.[0]?.toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" fontWeight={700} noWrap>
                            {reader.fullName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap display="block">
                            {areaLabel || 'Local Reader'}
                          </Typography>
                        </Box>
                      </Stack>

                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                        <Chip
                          size="small"
                          label={matchLabel}
                          color={reader.matchType === 'SAME_PIN' ? 'primary' : 'secondary'}
                          variant={reader.matchType === 'SAME_PIN' ? 'filled' : 'outlined'}
                        />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`${booksCount} ${booksCount === 1 ? 'book' : 'books'}`}
                        />
                        {reader.trustStats?.ratingsCount > 0 && (
                          <Chip
                            size="small"
                            color="warning"
                            variant="outlined"
                            label={`${Number(reader.trustStats.averageRating).toFixed(1)} ★`}
                          />
                        )}
                      </Stack>

                      <Typography variant="caption" color="primary.main" fontWeight={600}>
                        View Reader Shelf →
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid2>
              );
            })}
          </Grid2>
        )}
      </Box>

      <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <Typography variant="h5">Nearby Books (10 km)</Typography>
          <Button component={RouterLink} to="/explore">View All</Button>
        </Stack>

        {!loading && summary.genreCounts.length > 0 && (
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ mb: 2 }}
            data-testid="dashboard-genre-filters"
          >
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mr: 0.5 }}>
              <LocalOfferOutlinedIcon fontSize="small" color="action" />
              <Typography variant="caption" fontWeight={700} color="text.secondary">
                Genres nearby:
              </Typography>
            </Stack>
            {summary.genreCounts.map((g) => (
              <Chip
                key={g.category}
                component={RouterLink}
                to={`/explore?category=${encodeURIComponent(g.category)}`}
                clickable
                size="small"
                color="primary"
                variant="outlined"
                label={`${g.category} (${g.count})`}
              />
            ))}
            <Chip
              component={RouterLink}
              to="/explore"
              clickable
              size="small"
              variant="outlined"
              label="All Genres"
            />
          </Stack>
        )}

        {loading ? (
          <BookGridSkeleton count={4} />
        ) : (
          <Grid2 container spacing={3}>
            {summary.nearbyBooks.map((b) => (
              <Grid2 key={b._id} size={{ xs: 12, sm: 6, md: 3 }}>
                <BookCard book={b} />
              </Grid2>
            ))}
          </Grid2>
        )}
      </Box>

      <Grid2 container spacing={3}>
        <Grid2 size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="h6">Incoming Requests</Typography>
                <Button size="small" component={RouterLink} to="/requests/incoming">Manage</Button>
              </Stack>
              <List dense>
                {summary.incoming.length === 0 && (
                  <Typography variant="body2" color="text.secondary">No pending incoming requests.</Typography>
                )}
                {summary.incoming.map((r) => (
                  <ListItem key={r._id} divider>
                    <ListItemText
                      primary={r.bookId?.title}
                      secondary={`${r.requesterId?.fullName} (${r.requestType})`}
                    />
                    <Chip label={r.status} size="small" color="warning" />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="h6">Recent Activity</Typography>
                <Button size="small" component={RouterLink} to="/notifications">All Alerts</Button>
              </Stack>
              <List dense>
                {summary.notifications.length === 0 && (
                  <Typography variant="body2" color="text.secondary">No recent notifications.</Typography>
                )}
                {summary.notifications.map((n) => (
                  <ListItem key={n._id} divider>
                    <ListItemText primary={n.title} secondary={n.message} />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>
    </Stack>
  );
}
