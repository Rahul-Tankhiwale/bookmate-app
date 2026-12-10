import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';
import { LocationPickerModal } from '../components/books/LocationPickerModal.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfileSettingsPage() {
  const { user, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [whatsappNumber, setWhatsappNumber] = useState(user?.whatsappNumber || '');
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    user?.emailNotificationsEnabled !== false
  );
  const [avatarFile, setAvatarFile] = useState(null);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [locOpen, setLocOpen] = useState(false);

  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [resendBusy, setResendBusy] = useState(false);

  const [delPwd, setDelPwd] = useState('');
  const [delConfirmOpen, setDelConfirmOpen] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('fullName', fullName.trim());
      if (phone.trim()) fd.append('phone', phone.trim());
      if (whatsappNumber.trim()) fd.append('whatsappNumber', whatsappNumber.trim());
      fd.append('emailNotificationsEnabled', String(emailNotificationsEnabled));
      if (avatarFile) fd.append('profileImage', avatarFile);
      await authApi.updateMe(fd);
      setAvatarFile(null);
      await refreshProfile();
      setMsg('Profile updated.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await authApi.changePassword(passwords);
      await logout();
      navigate('/login');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDeleteAccount = async () => {
    setError('');
    try {
      await authApi.deleteAccount({ password: delPwd, confirmationText: 'DELETE' });
      await logout();
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err));
      setDelConfirmOpen(false);
    }
  };

  return (
    <Stack spacing={3} sx={{ maxWidth: 680, mx: 'auto' }}>
      <Typography variant="h4">Profile & Settings</Typography>
      {msg && <Alert severity="success">{msg}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Personal Information</Typography>
          <Stack component="form" spacing={2} onSubmit={handleSaveProfile}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar src={user?.profileImage?.url || undefined} sx={{ width: 56, height: 56 }}>
                {user?.fullName?.[0]?.toUpperCase()}
              </Avatar>
              <Button variant="outlined" size="small" component="label" startIcon={<PhotoCameraIcon />}>
                {avatarFile ? `Selected: ${avatarFile.name}` : 'Update Profile Picture'}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                />
              </Button>
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
              <TextField label="Email" value={user?.email || ''} disabled fullWidth />
              {user?.isEmailVerified ? (
                <Chip
                  icon={<VerifiedOutlinedIcon />}
                  label="Email Verified"
                  color="success"
                  variant="outlined"
                  sx={{ flexShrink: 0 }}
                />
              ) : (
                <Button
                  variant="outlined"
                  size="small"
                  disabled={resendBusy}
                  sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                  onClick={async () => {
                    setError('');
                    setMsg('');
                    setResendBusy(true);
                    try {
                      const res = await authApi.resendVerification();
                      setMsg(res.message || 'Verification email sent!');
                    } catch (err) {
                      setError(extractErrorMessage(err));
                    } finally {
                      setResendBusy(false);
                    }
                  }}
                >
                  {resendBusy ? 'Sending...' : 'Resend Verification'}
                </Button>
              )}
            </Stack>
            {user && !user.whatsappNumber && (
              <Alert severity="warning">
                Your profile does not have a WhatsApp number yet. Add one below to enable 1-click
                WhatsApp coordination on borrow/exchange requests.
              </Alert>
            )}
            <TextField
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <TextField
              label="WhatsApp Number"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="9876543210 or +919876543210"
              helperText="Shared with the book owner when you request, and with both users upon acceptance"
            />
            <TextField
              label="Phone (Optional, revealed only on accepted requests)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={emailNotificationsEnabled}
                  onChange={(e) => setEmailNotificationsEnabled(e.target.checked)}
                />
              }
              label="Receive email notifications for requests, approvals, handovers & returns"
            />
            <Button type="submit" variant="contained" sx={{ alignSelf: 'flex-start' }}>
              Save Profile
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Saved Location</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {user?.location?.hasLocation || user?.location?.hasCoordinates
              ? `${[user.location.city, user.location.state, user.location.country]
                  .filter(Boolean)
                  .join(', ')} · PIN: ${user.location.pinCode || 'GPS'}`
              : 'No location saved yet.'}
          </Typography>
          <Button variant="outlined" onClick={() => setLocOpen(true)}>
            Update Location (GPS / PIN)
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Change Password</Typography>
          <Stack component="form" spacing={2} onSubmit={handleChangePassword}>
            <TextField
              label="Current Password"
              type="password"
              required
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
            <TextField
              label="New Password"
              type="password"
              required
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
            <Button type="submit" variant="outlined" sx={{ alignSelf: 'flex-start' }}>
              Change Password
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card sx={{ borderColor: 'error.light' }}>
        <CardContent>
          <Typography variant="h6" color="error" gutterBottom>
            Danger Zone
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              label="Confirm Password to Delete"
              type="password"
              size="small"
              value={delPwd}
              onChange={(e) => setDelPwd(e.target.value)}
            />
            <Button
              variant="contained"
              color="error"
              disabled={!delPwd}
              onClick={() => setDelConfirmOpen(true)}
            >
              Delete Account
            </Button>
          </Box>
        </CardContent>
      </Card>

      <LocationPickerModal
        open={locOpen}
        onClose={() => setLocOpen(false)}
        saveToProfile
        onSuccess={() => setMsg('Location updated and synced to your books!')}
      />

      <ConfirmDialog
        open={delConfirmOpen}
        title="Delete Account Permanently"
        message="This will anonymize your profile and mark your Available books Inactive. Active borrowings must be completed first."
        confirmLabel="Confirm Delete"
        confirmColor="error"
        onClose={() => setDelConfirmOpen(false)}
        onConfirm={handleDeleteAccount}
      />
    </Stack>
  );
}
