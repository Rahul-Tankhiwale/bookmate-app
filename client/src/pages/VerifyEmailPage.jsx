import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { isAuthenticated, refreshProfile } = useAuth();

  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('missing');
      return;
    }

    let active = true;
    (async () => {
      try {
        const res = await authApi.verifyEmail(token);
        if (!active) return;
        setStatus('success');
        setMessage(res.message || 'Email verified successfully!');
        if (isAuthenticated) {
          refreshProfile().catch(() => {});
        }
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setMessage(extractErrorMessage(err));
      }
    })();

    return () => {
      active = false;
    };
  }, [token, isAuthenticated, refreshProfile]);

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await authApi.resendVerification();
      setMessage(res.message || 'Verification email sent!');
    } catch (err) {
      setMessage(extractErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <Card sx={{ maxWidth: 520, mx: 'auto', mt: 4 }}>
      <CardContent sx={{ p: 4, textAlign: 'center' }}>
        <Stack spacing={2.5} alignItems="center">
          <MarkEmailReadOutlinedIcon color="primary" sx={{ fontSize: 48 }} />
          <Typography variant="h5">Email Verification</Typography>

          {status === 'verifying' && (
            <Box sx={{ py: 2 }}>
              <CircularProgress size={32} />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                Verifying your email address...
              </Typography>
            </Box>
          )}

          {status === 'success' && (
            <Alert severity="success" sx={{ width: '100%', textAlign: 'left' }}>
              {message}
            </Alert>
          )}

          {status === 'error' && (
            <Alert severity="error" sx={{ width: '100%', textAlign: 'left' }}>
              {message || 'This verification link is invalid or has expired.'}
            </Alert>
          )}

          {status === 'missing' && (
            <Alert severity="warning" sx={{ width: '100%', textAlign: 'left' }}>
              No verification token found in the URL. Open the link from your verification email or
              request a fresh link below.
            </Alert>
          )}

          <Stack direction="row" spacing={1.5} justifyContent="center" flexWrap="wrap" useFlexGap>
            <Button
              variant="contained"
              component={RouterLink}
              to={isAuthenticated ? '/dashboard' : '/login'}
            >
              {isAuthenticated ? 'Go to Dashboard' : 'Continue to Login'}
            </Button>

            {isAuthenticated && status !== 'success' && (
              <Button variant="outlined" onClick={handleResend} disabled={resending}>
                {resending ? 'Sending...' : 'Resend Verification Email'}
              </Button>
            )}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
