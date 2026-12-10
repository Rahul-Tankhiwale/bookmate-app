import DoneAllIcon from '@mui/icons-material/DoneAll';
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
import { extractErrorMessage } from '../api/apiClient.js';
import { notificationApi } from '../api/bookApi.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';

export default function NotificationsPage() {
  const { setUnreadCount } = useNotifications();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationApi.list({ limit: 30 });
      setItems(res.data.items);
      setUnreadCount(res.data.unreadCount);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id) => {
    await notificationApi.markRead(id);
    await load();
  };

  const handleMarkAll = async () => {
    await notificationApi.markAllRead();
    await load();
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
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
        <Typography variant="h4">Notifications</Typography>
        {items.some((n) => !n.isRead) && (
          <Button startIcon={<DoneAllIcon />} variant="outlined" onClick={handleMarkAll}>
            Mark All Read
          </Button>
        )}
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {items.length === 0 ? (
        <EmptyState title="All caught up!" description="You have no notifications yet." />
      ) : (
        <Stack spacing={1.5}>
          {items.map((n) => (
            <Card key={n._id} sx={{ bgcolor: n.isRead ? 'background.paper' : 'surface.unread' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }} flexWrap="wrap" useFlexGap>
                      {!n.isRead && <Chip label="NEW" size="small" color="secondary" />}
                      {n.emailStatus === 'sent' && (
                        <Chip label="Emailed" size="small" color="success" variant="outlined" />
                      )}
                      <Typography variant="subtitle1" fontWeight={700}>
                        {n.title}
                      </Typography>
                    </Stack>
                    <Typography variant="body2">{n.message}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(n.createdAt).toLocaleString()}
                    </Typography>
                  </Box>
                  {!n.isRead && (
                    <Button size="small" onClick={() => handleMarkRead(n._id)}>
                      Mark Read
                    </Button>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
