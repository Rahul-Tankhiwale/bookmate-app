import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  FormControl,
  Grid2,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { bookApi } from '../api/bookApi.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { BookGridSkeleton } from '../components/common/LoadingSkeleton.jsx';

export default function MyLibraryPage() {
  const [books, setBooks] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookApi.getMyLibrary({
        ...(statusFilter ? { status: statusFilter } : {}),
        limit: 24,
      });
      setBooks(res.data.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleToggleStatus = async (book) => {
    const nextStatus = book.status === 'Available' ? 'Inactive' : 'Available';
    try {
      await bookApi.updateStatus(book._id, nextStatus);
      await loadLibrary();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await bookApi.remove(deleteTarget._id);
      setDeleteTarget(null);
      await loadLibrary();
    } catch (err) {
      setError(extractErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
        <Typography variant="h4">My Library</Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ width: { xs: '100%', sm: 'auto' } }}>
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={statusFilter}
              label="Status"
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="Available">Available</MenuItem>
              <MenuItem value="Reserved">Reserved</MenuItem>
              <MenuItem value="Borrowed">Borrowed</MenuItem>
              <MenuItem value="Inactive">Inactive</MenuItem>
            </Select>
          </FormControl>
          <Button variant="contained" component={RouterLink} to="/books/new">
            Add Book
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {loading ? (
        <BookGridSkeleton count={4} />
      ) : books.length === 0 ? (
        <EmptyState
          title="Your personal library is empty"
          description="List books you've finished reading so neighbors within 10 km can borrow or exchange them."
          actionLabel="Add Your First Book"
          onAction={() => (window.location.href = '/books/new')}
        />
      ) : (
        <Grid2 container spacing={3}>
          {books.map((book) => {
            const locked = ['Reserved', 'Borrowed'].includes(book.status);
            return (
              <Grid2 key={book._id} size={{ xs: 12, sm: 6, md: 4 }}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Chip label={book.status} size="small" color={book.status === 'Available' ? 'success' : 'warning'} />
                      <Chip label={book.condition} size="small" variant="outlined" />
                    </Stack>
                    <Typography variant="h6" noWrap>
                      {book.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      by {book.author}
                    </Typography>
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="caption" color="text.secondary">
                        {book.category} · {book.listingMode}
                      </Typography>
                    </Box>
                  </CardContent>
                  <CardActions sx={{ px: 2, pb: 2, flexWrap: 'wrap', gap: 1 }}>
                    <Button size="small" component={RouterLink} to={`/books/${book._id}/edit`} disabled={locked}>
                      Edit
                    </Button>
                    <Button size="small" onClick={() => handleToggleStatus(book)} disabled={locked}>
                      {book.status === 'Available' ? 'Mark Inactive' : 'Mark Available'}
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      onClick={() => setDeleteTarget(book)}
                      disabled={locked}
                    >
                      Delete
                    </Button>
                  </CardActions>
                </Card>
              </Grid2>
            );
          })}
        </Grid2>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Book Listing"
        message={`Delete "${deleteTarget?.title}"? Any pending requests for this book will be cancelled.`}
        confirmLabel="Delete"
        confirmColor="error"
        loading={busy}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Stack>
  );
}
