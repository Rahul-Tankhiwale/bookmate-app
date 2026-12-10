import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';

export default function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') || '';

  const [email, setEmail] = useState('');
  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [resetDone, setResetDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleForgot = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await authApi.resetPassword({ token: token.trim(), newPassword });
      setMessage(res.message);
      setResetDone(true);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 460, mx: 'auto' }}>
      <Card>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" gutterBottom>
            {tokenFromUrl ? 'Reset Password' : 'Forgot Password'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            {tokenFromUrl
              ? 'Enter your new password below. This link expires after 15 minutes.'
              : 'Enter your registered email address and we will send you a password reset link.'}
          </Typography>

          {message && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {message}
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {resetDone ? (
            <Button variant="contained" fullWidth component={RouterLink} to="/login">
              Proceed to Login
            </Button>
          ) : !tokenFromUrl ? (
            <Stack component="form" spacing={2} onSubmit={handleForgot}>
              <TextField
                label="Account Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </Stack>
          ) : (
            <Stack component="form" spacing={2} onSubmit={handleReset}>
              <TextField
                label="New Password"
                type="password"
                required
                helperText="Min 8 chars with uppercase, lowercase, number, and special symbol"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <TextField
                label="Confirm New Password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? 'Updating...' : 'Update Password'}
              </Button>
            </Stack>
          )}

          {!resetDone && (
            <Button component={RouterLink} to="/login" sx={{ mt: 2 }}>
              Back to Login
            </Button>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
