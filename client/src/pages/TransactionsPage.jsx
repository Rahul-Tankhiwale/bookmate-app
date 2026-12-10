import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import {
  Alert,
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
  FormControl,
  InputLabel,
  MenuItem,
  Rating,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { disputeApi, transactionApi } from '../api/bookApi.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { buildWhatsAppUrl } from '../utils/whatsapp.js';

const REVIEW_TAGS = [
  'Punctual Handover',
  'Condition As Described',
  'Friendly Communication',
  'Smooth Return',
];

export default function TransactionsPage() {
  const { pathname } = useLocation();
  const { refreshUnreadCount } = useNotifications();
  const [tab, setTab] = useState(pathname === '/history' ? 'history' : 'active');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [disputeTxn, setDisputeTxn] = useState(null);
  const [disputeCat, setDisputeCat] = useState('DAMAGED_BOOK');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [reviewTxn, setReviewTxn] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewTags, setReviewTags] = useState([]);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await transactionApi.list({ status: tab, limit: 24 });
      setItems(res.data.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (id, fn, msg) => {
    setBusyId(id);
    setError('');
    setActionMsg('');
    try {
      await fn(id);
      setActionMsg(msg);
      await Promise.all([load(), refreshUnreadCount()]);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  const submitDispute = async (e) => {
    e.preventDefault();
    if (!disputeTxn) return;
    setError('');
    try {
      const fd = new FormData();
      fd.append('transactionId', disputeTxn._id);
      fd.append('category', disputeCat);
      fd.append('description', disputeDesc);
      await disputeApi.create(fd);
      setDisputeTxn(null);
      setDisputeDesc('');
      setActionMsg('Dispute logged successfully.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const openReviewModal = (txn) => {
    setReviewTxn(txn);
    setReviewRating(5);
    setReviewComment('');
    setReviewTags([]);
  };

  const toggleReviewTag = (tag) => {
    setReviewTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 4)
    );
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTxn) return;
    setError('');
    setReviewBusy(true);
    try {
      await transactionApi.submitReview(reviewTxn._id, {
        rating: reviewRating,
        comment: reviewComment.trim(),
        tags: reviewTags,
      });
      setReviewTxn(null);
      setActionMsg('Thank you! Your rating & review have been published.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h4">Borrowing Transactions & History</Typography>

      <Tabs
        value={tab}
        onChange={(_e, v) => setTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
      >
        <Tab label="Active Transactions" value="active" />
        <Tab label="Borrowing History" value="history" />
      </Tabs>

      {error && <Alert severity="error">{error}</Alert>}
      {actionMsg && <Alert severity="success">{actionMsg}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === 'active' ? 'No active borrowings or reservations' : 'No completed history yet'}
          description="Accepted borrow and exchange requests appear here with handover and return controls."
        />
      ) : (
        <Stack spacing={2}>
          {items.map((txn) => {
            const counterparty = txn.viewerRole === 'owner' ? txn.borrowerId : txn.ownerId;
            return (
              <Card key={txn._id}>
                <CardContent>
                  <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    justifyContent="space-between"
                    spacing={2}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ mb: 1 }} flexWrap="wrap" useFlexGap>
                        <Chip label={txn.transactionType.toUpperCase()} size="small" variant="outlined" />
                        <Chip
                          label={txn.status}
                          size="small"
                          color={
                            txn.status === 'Completed'
                              ? 'success'
                              : txn.status === 'Reserved'
                              ? 'warning'
                              : 'info'
                          }
                        />
                        {txn.isOverdue && <Chip label="OVERDUE" size="small" color="error" />}
                      </Stack>

                      <Typography variant="h6">{txn.bookId?.title}</Typography>
                      {txn.offeredBookId && (
                        <Typography variant="body2" color="secondary.dark">
                          Exchanged with: {txn.offeredBookId.title}
                        </Typography>
                      )}
                      <Typography variant="body2" color="text.secondary">
                        Your Role: <strong>{txn.viewerRole}</strong> · Counterparty:{' '}
                        <strong>{counterparty?.fullName}</strong>
                        {counterparty?.email ? ` (${counterparty.email})` : ''}
                        {counterparty?.phone ? ` · ${counterparty.phone}` : ''}
                      </Typography>

                      {txn.status === 'Reserved' && (
                        <Typography variant="caption" color="warning.dark" display="block" sx={{ mt: 0.5 }}>
                          Handover deadline: {new Date(txn.reservationExpiresAt).toLocaleString()}
                        </Typography>
                      )}
                      {txn.dueDate && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          Due date: {new Date(txn.dueDate).toLocaleDateString()}
                        </Typography>
                      )}
                      {txn.myReview && (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                          <Rating value={txn.myReview.rating} readOnly size="small" />
                          <Chip label="Reviewed" size="small" color="success" variant="outlined" />
                          {txn.myReview.comment && (
                            <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                              “{txn.myReview.comment}”
                            </Typography>
                          )}
                        </Stack>
                      )}
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      {(() => {
                        const whatsappUrl = ['Reserved', 'Borrowed', 'ReturnPending'].includes(txn.status)
                          ? buildWhatsAppUrl(
                              counterparty?.whatsappNumber,
                              `Hi ${counterparty?.fullName || ''}, regarding our BookMate transaction for "${txn.bookId?.title || 'the book'}" (${txn.status}).`
                            )
                          : null;
                        if (!whatsappUrl) return null;
                        return (
                          <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            startIcon={<WhatsAppIcon />}
                            component="a"
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Chat on WhatsApp
                          </Button>
                        );
                      })()}
                      {txn.viewerRole === 'owner' && txn.status === 'Reserved' && (
                        <Button
                          variant="contained"
                          size="small"
                          disabled={busyId === txn._id}
                          onClick={() =>
                            runAction(txn._id, transactionApi.handover, 'Handover confirmed!')
                          }
                        >
                          Confirm Handover
                        </Button>
                      )}

                      {txn.viewerRole === 'borrower' && txn.status === 'Borrowed' && (
                        <Button
                          variant="contained"
                          size="small"
                          disabled={busyId === txn._id}
                          onClick={() =>
                            runAction(
                              txn._id,
                              (id) => transactionApi.initiateReturn(id, 'Returned to owner'),
                              'Return initiated! Waiting for owner confirmation.'
                            )
                          }
                        >
                          Mark as Returned
                        </Button>
                      )}

                      {txn.viewerRole === 'owner' &&
                        ['Borrowed', 'ReturnPending'].includes(txn.status) && (
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            disabled={busyId === txn._id}
                            onClick={() =>
                              runAction(
                                txn._id,
                                (id) => transactionApi.confirmReturn(id, 'Received in good condition'),
                                'Return confirmed! Book is Available again.'
                              )
                            }
                          >
                            Confirm Return
                          </Button>
                        )}

                      {txn.status === 'Reserved' && (
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          disabled={busyId === txn._id}
                          onClick={() =>
                            runAction(
                              txn._id,
                              (id) => transactionApi.cancelReservation(id, 'Cancelled before handover'),
                              'Reservation cancelled.'
                            )
                          }
                        >
                          Cancel Reservation
                        </Button>
                      )}

                      {txn.status === 'Completed' && !txn.myReview && (
                        <Button
                          variant="contained"
                          color="secondary"
                          size="small"
                          startIcon={<RateReviewOutlinedIcon />}
                          onClick={() => openReviewModal(txn)}
                        >
                          Rate & Review
                        </Button>
                      )}

                      {['Reserved', 'Borrowed', 'ReturnPending', 'Completed'].includes(
                        txn.status
                      ) && (
                        <Button
                          variant="text"
                          color="warning"
                          size="small"
                          onClick={() => setDisputeTxn(txn)}
                        >
                          Report Issue
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      <Dialog open={Boolean(disputeTxn)} onClose={() => setDisputeTxn(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Report Transaction Issue</DialogTitle>
        <form onSubmit={submitDispute}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <FormControl fullWidth>
                <InputLabel>Issue Category</InputLabel>
                <Select
                  value={disputeCat}
                  label="Issue Category"
                  onChange={(e) => setDisputeCat(e.target.value)}
                >
                  <MenuItem value="DAMAGED_BOOK">Damaged Book</MenuItem>
                  <MenuItem value="OVERDUE_UNRETURNED">Overdue / Unreturned</MenuItem>
                  <MenuItem value="LOST_BOOK">Lost Book</MenuItem>
                  <MenuItem value="WRONG_CONDITION">Wrong Condition</MenuItem>
                  <MenuItem value="NO_SHOW_HANDOVER">No-Show at Handover</MenuItem>
                  <MenuItem value="OTHER">Other</MenuItem>
                </Select>
              </FormControl>
              <TextField
                label="Details (min 10 chars)"
                required
                multiline
                rows={3}
                value={disputeDesc}
                onChange={(e) => setDisputeDesc(e.target.value)}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDisputeTxn(null)}>Cancel</Button>
            <Button type="submit" variant="contained" color="warning">
              Submit Report
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(reviewTxn)} onClose={() => setReviewTxn(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Rate Your Experience with{' '}
          {reviewTxn?.viewerRole === 'owner'
            ? reviewTxn?.borrowerId?.fullName
            : reviewTxn?.ownerId?.fullName}
        </DialogTitle>
        <form onSubmit={submitReview}>
          <DialogContent>
            <Stack spacing={2.5} sx={{ mt: 0.5 }}>
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Star Rating (1–5)
                </Typography>
                <Rating
                  name="transaction-rating"
                  size="large"
                  value={reviewRating}
                  onChange={(_e, val) => setReviewRating(val || 5)}
                />
              </Box>

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Quick Highlights (Optional)
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {REVIEW_TAGS.map((tag) => (
                    <Chip
                      key={tag}
                      label={tag}
                      clickable
                      size="small"
                      color={reviewTags.includes(tag) ? 'primary' : 'default'}
                      variant={reviewTags.includes(tag) ? 'filled' : 'outlined'}
                      onClick={() => toggleReviewTag(tag)}
                    />
                  ))}
                </Stack>
              </Box>

              <TextField
                label="Short Review (Optional)"
                multiline
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="e.g. Punctual handover and book condition matched the listing!"
                inputProps={{ maxLength: 400 }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setReviewTxn(null)} disabled={reviewBusy}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" color="primary" disabled={reviewBusy}>
              {reviewBusy ? 'Submitting...' : 'Submit Review'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
}
