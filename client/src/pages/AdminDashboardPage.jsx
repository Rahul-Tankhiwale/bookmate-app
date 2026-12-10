import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid2,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/apiClient.js';
import { adminApi } from '../api/bookApi.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { TrustBadge } from '../components/common/TrustBadge.jsx';

const STATUS_COLOR = {
  Open: 'error',
  UnderReview: 'warning',
  Resolved: 'success',
  Closed: 'default',
};

export default function AdminDashboardPage() {
  const [tab, setTab] = useState('disputes');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');

  const [disputes, setDisputes] = useState([]);
  const [summary, setSummary] = useState({
    openCount: 0,
    underReviewCount: 0,
    resolvedCount: 0,
    suspendedUsersCount: 0,
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [modDispute, setModDispute] = useState(null);
  const [modForm, setModForm] = useState({
    status: 'Resolved',
    resolutionNotes: '',
    suspendReportedUser: false,
    bookStatusOverride: '',
  });
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getDisputes({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
        limit: 24,
      });
      setDisputes(res.data.items);
      if (res.data.summary) setSummary(res.data.summary);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getUsers({
        ...(userStatusFilter ? { accountStatus: userStatusFilter } : {}),
        ...(userSearch.trim() ? { q: userSearch.trim() } : {}),
        limit: 24,
      });
      setUsers(res.data.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [userStatusFilter, userSearch]);

  useEffect(() => {
    if (tab === 'disputes') {
      loadDisputes();
    } else {
      loadUsers();
    }
  }, [tab, loadDisputes, loadUsers]);

  const openModerateModal = (d) => {
    setModDispute(d);
    setModForm({
      status: d.status === 'Open' ? 'UnderReview' : 'Resolved',
      resolutionNotes: d.resolutionNotes || '',
      suspendReportedUser: false,
      bookStatusOverride: '',
    });
  };

  const handleModerateSubmit = async (e) => {
    e.preventDefault();
    if (!modDispute) return;
    setBusy(true);
    setError('');
    setActionMsg('');
    try {
      await adminApi.moderateDispute(modDispute._id, {
        status: modForm.status,
        resolutionNotes: modForm.resolutionNotes.trim(),
        suspendReportedUser: modForm.suspendReportedUser,
        ...(modForm.bookStatusOverride ? { bookStatusOverride: modForm.bookStatusOverride } : {}),
      });
      setModDispute(null);
      setActionMsg('Dispute moderation decision saved.');
      await loadDisputes();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUserStatusUpdate = async (userId, nextStatus, reason = '') => {
    setBusy(true);
    setError('');
    setActionMsg('');
    try {
      await adminApi.updateUserStatus(userId, { status: nextStatus, reason });
      setSuspendTarget(null);
      setSuspendReason('');
      setActionMsg(`Account marked as ${nextStatus}.`);
      await Promise.all([loadUsers(), loadDisputes()]);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <ShieldOutlinedIcon color="primary" fontSize="large" />
        <Box>
          <Typography variant="h4">Admin Moderation & Dispute Resolution</Typography>
          <Typography variant="body2" color="text.secondary">
            Review damage/overdue disputes, resolve cases, and suspend repeat policy offenders.
          </Typography>
        </Box>
      </Stack>

      <Grid2 container spacing={2}>
        {[
          { label: 'Open Disputes', value: summary.openCount, color: 'error.main' },
          { label: 'Under Review', value: summary.underReviewCount, color: 'warning.main' },
          { label: 'Resolved / Closed', value: summary.resolvedCount, color: 'success.main' },
          { label: 'Suspended Accounts', value: summary.suspendedUsersCount, color: 'text.primary' },
        ].map((stat) => (
          <Grid2 key={stat.label} size={{ xs: 6, md: 3 }}>
            <Card>
              <CardContent>
                <Typography variant="h4" sx={{ color: stat.color }}>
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

      <Tabs
        value={tab}
        onChange={(_e, v) => setTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
      >
        <Tab label="Dispute Queue" value="disputes" />
        <Tab label="Users & Suspensions" value="users" />
      </Tabs>

      {error && <Alert severity="error">{error}</Alert>}
      {actionMsg && <Alert severity="success">{actionMsg}</Alert>}

      {tab === 'disputes' && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={statusFilter}
              label="Status"
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="Open">Open</MenuItem>
              <MenuItem value="UnderReview">Under Review</MenuItem>
              <MenuItem value="Resolved">Resolved</MenuItem>
              <MenuItem value="Closed">Closed</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 210 } }}>
            <InputLabel>Category</InputLabel>
            <Select
              value={categoryFilter}
              label="Category"
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <MenuItem value="">All Categories</MenuItem>
              <MenuItem value="DAMAGED_BOOK">Damaged Book</MenuItem>
              <MenuItem value="OVERDUE_UNRETURNED">Overdue / Unreturned</MenuItem>
              <MenuItem value="LOST_BOOK">Lost Book</MenuItem>
              <MenuItem value="WRONG_CONDITION">Wrong Condition</MenuItem>
              <MenuItem value="NO_SHOW_HANDOVER">No-Show at Handover</MenuItem>
              <MenuItem value="OTHER">Other</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      )}

      {tab === 'users' && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            size="small"
            label="Search user name or email"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 260 } }}
          />
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
            <InputLabel>Account Status</InputLabel>
            <Select
              value={userStatusFilter}
              label="Account Status"
              onChange={(e) => setUserStatusFilter(e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="suspended">Suspended</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : tab === 'disputes' ? (
        disputes.length === 0 ? (
          <EmptyState
            title="No disputes match these filters"
            description="Open damage or overdue reports filed by readers will appear here."
          />
        ) : (
          <Stack spacing={2}>
            {disputes.map((d) => (
              <Card key={d._id}>
                <CardContent>
                  <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ md: 'flex-start' }}
                    spacing={2}
                  >
                    <Box sx={{ flexGrow: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }} flexWrap="wrap" useFlexGap>
                        <Chip label={d.status} size="small" color={STATUS_COLOR[d.status] || 'default'} />
                        <Chip label={d.category} size="small" variant="outlined" />
                        {d.reportedUserId?.accountStatus === 'suspended' && (
                          <Chip label="Reported User Suspended" size="small" color="error" />
                        )}
                      </Stack>

                      <Typography variant="h6">
                        {d.bookId?.title || 'Book Listing'} ({d.bookId?.status || 'Unknown'})
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Reporter: <strong>{d.reporterId?.fullName}</strong> ({d.reporterId?.email}) →
                        Reported: <strong>{d.reportedUserId?.fullName}</strong> ({d.reportedUserId?.email})
                      </Typography>

                      <Typography variant="body2" sx={{ mb: 1 }}>
                        {d.description}
                      </Typography>

                      {d.evidenceImages?.length > 0 && (
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                          {d.evidenceImages.map((img, i) => (
                            <Box
                              key={img.publicId || i}
                              component="a"
                              href={img.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Box
                                component="img"
                                src={img.url}
                                alt={`Evidence ${i + 1}`}
                                sx={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
                              />
                            </Box>
                          ))}
                        </Stack>
                      )}

                      {d.resolutionNotes && (
                        <Alert severity={d.isOpen ? 'info' : 'success'} sx={{ mt: 1 }}>
                          <strong>Moderation Notes:</strong> {d.resolutionNotes}
                        </Alert>
                      )}
                    </Box>

                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<GavelOutlinedIcon />}
                      onClick={() => openModerateModal(d)}
                    >
                      Review / Moderate
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )
      ) : users.length === 0 ? (
        <EmptyState title="No users found" description="Try clearing the search query." />
      ) : (
        <Stack spacing={2}>
          {users.map((u) => (
            <Card key={u._id}>
              <CardContent>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ sm: 'center' }}
                  spacing={2}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }} flexWrap="wrap" useFlexGap>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {u.fullName}
                      </Typography>
                      <Chip
                        size="small"
                        label={u.accountStatus}
                        color={u.accountStatus === 'suspended' ? 'error' : 'success'}
                      />
                      {u.role === 'admin' && <Chip size="small" label="Admin" color="primary" />}
                      {u.disputesAgainstCount > 0 && (
                        <Chip
                          size="small"
                          color={u.openDisputesAgainstCount > 0 ? 'warning' : 'default'}
                          variant="outlined"
                          label={`${u.disputesAgainstCount} disputes (${u.openDisputesAgainstCount} open)`}
                        />
                      )}
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                      {u.email}
                      {u.location?.city ? ` · ${u.location.city}, ${u.location.state}` : ''}
                    </Typography>
                    <TrustBadge trustStats={u.trustStats} />
                    {u.suspensionReason && (
                      <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>
                        Suspension reason: {u.suspensionReason}
                      </Typography>
                    )}
                  </Box>

                  {u.role !== 'admin' && (
                    <Box>
                      {u.accountStatus === 'suspended' ? (
                        <Button
                          variant="outlined"
                          color="success"
                          size="small"
                          disabled={busy}
                          onClick={() => handleUserStatusUpdate(u._id, 'active')}
                        >
                          Reactivate User
                        </Button>
                      ) : (
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          disabled={busy}
                          onClick={() => {
                            setSuspendTarget(u);
                            setSuspendReason('');
                          }}
                        >
                          Suspend User
                        </Button>
                      )}
                    </Box>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      <Dialog open={Boolean(modDispute)} onClose={() => setModDispute(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Moderate Dispute Case</DialogTitle>
        <form onSubmit={handleModerateSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <FormControl fullWidth>
                <InputLabel>Dispute Status</InputLabel>
                <Select
                  value={modForm.status}
                  label="Dispute Status"
                  onChange={(e) => setModForm({ ...modForm, status: e.target.value })}
                >
                  <MenuItem value="Open">Open</MenuItem>
                  <MenuItem value="UnderReview">Under Review</MenuItem>
                  <MenuItem value="Resolved">Resolved</MenuItem>
                  <MenuItem value="Closed">Closed</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth>
                <InputLabel>Book Availability Override (Optional)</InputLabel>
                <Select
                  value={modForm.bookStatusOverride}
                  label="Book Availability Override (Optional)"
                  onChange={(e) => setModForm({ ...modForm, bookStatusOverride: e.target.value })}
                >
                  <MenuItem value="">Keep Current Status</MenuItem>
                  <MenuItem value="Available">Release Book as Available</MenuItem>
                  <MenuItem value="Inactive">Mark Book Inactive</MenuItem>
                </Select>
              </FormControl>

              <TextField
                label="Resolution Notes"
                required
                multiline
                rows={3}
                value={modForm.resolutionNotes}
                onChange={(e) => setModForm({ ...modForm, resolutionNotes: e.target.value })}
                placeholder="Document your findings and action taken..."
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={modForm.suspendReportedUser}
                    onChange={(e) =>
                      setModForm({ ...modForm, suspendReportedUser: e.target.checked })
                    }
                    color="error"
                  />
                }
                label={`Suspend reported user (${modDispute?.reportedUserId?.fullName || 'user'})`}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setModDispute(null)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" color="primary" disabled={busy}>
              {busy ? 'Saving...' : 'Save Moderation'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(suspendTarget)} onClose={() => setSuspendTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Suspend {suspendTarget?.fullName}?</DialogTitle>
        <DialogContent>
          <TextField
            label="Reason for suspension"
            fullWidth
            multiline
            rows={2}
            sx={{ mt: 1 }}
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
            placeholder="e.g. Repeated overdue returns / unreturned book"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSuspendTarget(null)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={busy}
            onClick={() =>
              handleUserStatusUpdate(suspendTarget._id, 'suspended', suspendReason.trim())
            }
          >
            Confirm Suspend
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
