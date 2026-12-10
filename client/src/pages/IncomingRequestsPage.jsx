import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { requestApi } from '../api/bookApi.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { buildWhatsAppUrl } from '../utils/whatsapp.js';

export default function IncomingRequestsPage() {
  const { refreshUnreadCount } = useNotifications();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'accept'|'reject', req }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestApi.getIncoming({ limit: 24 });
      setItems(res.data.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const executeAction = async () => {
    if (!confirmAction) return;
    setBusy(true);
    setError('');
    setSuccessMsg('');
    try {
      if (confirmAction.type === 'accept') {
        const res = await requestApi.accept(confirmAction.req._id);
        setSuccessMsg(
          `Request accepted! Book reserved (${res.data.closedCompetingRequests} competing request(s) closed).`
        );
      } else {
        await requestApi.reject(confirmAction.req._id, 'Declined by owner');
        setSuccessMsg('Request rejected.');
      }
      setConfirmAction(null);
      await Promise.all([load(), refreshUnreadCount()]);
    } catch (err) {
      setError(extractErrorMessage(err));
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h4">Incoming Requests</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {successMsg && (
        <Alert
          severity="success"
          action={
            <Button color="inherit" size="small" onClick={() => navigate('/transactions')}>
              Go to Transactions
            </Button>
          }
        >
          {successMsg}
        </Alert>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="No incoming requests yet"
          description="When nearby readers request to borrow or exchange your listed books, they appear here."
          actionLabel="View My Library"
          onAction={() => navigate('/my-library')}
        />
      ) : (
        <Stack spacing={2}>
          {items.map((req) => (
            <Card key={req._id}>
              <CardContent>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={2}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                      <Chip label={req.requestType.toUpperCase()} size="small" color="primary" />
                      <Chip
                        label={req.status}
                        size="small"
                        color={
                          req.status === 'Accepted'
                            ? 'success'
                            : req.status === 'Pending'
                            ? 'warning'
                            : 'default'
                        }
                      />
                    </Stack>
                    <Typography variant="h6">{req.bookId?.title}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      From: <strong>{req.requesterId?.fullName}</strong> · Duration:{' '}
                      {req.requestedDurationDays} days
                    </Typography>
                    {req.offeredBookId && (
                      <Typography variant="body2" color="secondary.dark">
                        Offered in exchange: <strong>{req.offeredBookId.title}</strong> (
                        {req.offeredBookId.condition})
                      </Typography>
                    )}
                    {req.message && (
                      <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
                        “{req.message}”
                      </Typography>
                    )}
                  </Box>

                  {(() => {
                    const whatsappUrl = ['Pending', 'Accepted'].includes(req.status)
                      ? buildWhatsAppUrl(
                          req.requesterId?.whatsappNumber,
                          `Hi ${req.requesterId?.fullName || ''}, regarding your BookMate ${(req.requestType || 'borrow').toLowerCase()} request for "${req.bookId?.title || 'my book'}".`
                        )
                      : null;
                    if (!whatsappUrl && req.status !== 'Pending') return null;
                    return (
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        {whatsappUrl && (
                          <Button
                            variant="outlined"
                            color="success"
                            size="small"
                            startIcon={<WhatsAppIcon />}
                            component="a"
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Chat on WhatsApp
                          </Button>
                        )}
                        {req.status === 'Pending' && (
                          <>
                            <Button
                              variant="contained"
                              color="primary"
                              onClick={() => setConfirmAction({ type: 'accept', req })}
                            >
                              Accept
                            </Button>
                            <Button
                              variant="outlined"
                              color="error"
                              onClick={() => setConfirmAction({ type: 'reject', req })}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </Stack>
                    );
                  })()}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'accept' ? 'Accept & Reserve Book' : 'Reject Request'}
        message={
          confirmAction?.type === 'accept'
            ? `Accept ${confirmAction?.req?.requesterId?.fullName}'s request for "${confirmAction?.req?.bookId?.title}"? This atomically reserves the book and closes any competing pending requests.`
            : 'Are you sure you want to reject this request?'
        }
        confirmLabel={confirmAction?.type === 'accept' ? 'Confirm Accept' : 'Reject'}
        confirmColor={confirmAction?.type === 'accept' ? 'primary' : 'error'}
        loading={busy}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeAction}
      />
    </Stack>
  );
}
