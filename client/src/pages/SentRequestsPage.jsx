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
import { buildWhatsAppUrl } from '../utils/whatsapp.js';

export default function SentRequestsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestApi.getSent({ limit: 24 });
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

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await requestApi.cancel(cancelTarget._id, 'Cancelled by requester');
      setCancelTarget(null);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
      setCancelTarget(null);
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
      <Typography variant="h4">Sent Requests</Typography>
      {error && <Alert severity="error">{error}</Alert>}

      {items.length === 0 ? (
        <EmptyState
          title="No sent requests"
          description="Explore books within 10 km and send a borrow or exchange request."
          actionLabel="Explore Nearby Books"
          onAction={() => navigate('/explore')}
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
                    <Stack direction="row" spacing={1} sx={{ mb: 0.5 }}>
                      <Chip label={req.requestType.toUpperCase()} size="small" variant="outlined" />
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
                    <Typography variant="h6">{req.bookId?.title || 'Book Removed'}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Owner: {req.ownerId?.fullName} · {req.bookId?.approximateArea}
                    </Typography>
                    {req.closureReason && (
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                        Note: {req.closureReason}
                      </Typography>
                    )}
                  </Box>

                  {(() => {
                    const whatsappUrl =
                      req.status === 'Accepted'
                        ? buildWhatsAppUrl(
                            req.ownerId?.whatsappNumber,
                            `Hi ${req.ownerId?.fullName || ''}, thanks for accepting my BookMate request for "${req.bookId?.title || 'the book'}"! Let's coordinate pickup.`
                          )
                        : null;
                    const canCancel = ['Pending', 'Accepted'].includes(req.status);
                    if (!whatsappUrl && !canCancel) return null;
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
                        {canCancel && (
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            onClick={() => setCancelTarget(req)}
                          >
                            Cancel Request
                          </Button>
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
        open={Boolean(cancelTarget)}
        title="Cancel Request"
        message="Cancel this request? If the book was reserved for you, it will become Available again."
        confirmLabel="Yes, Cancel"
        confirmColor="error"
        loading={busy}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
    </Stack>
  );
}
