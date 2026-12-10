import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Grid2,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    whatsappNumber: '',
    password: '',
    country: 'India',
    state: '',
    city: '',
    pinCode: '',
  });
  const [profileFile, setProfileFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Profile picture must be JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile picture must be 2 MB or smaller.');
      return;
    }
    setError('');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProfileFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProfileFile(null);
    setPreviewUrl('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('fullName', form.fullName.trim());
      fd.append('email', form.email.trim());
      fd.append('whatsappNumber', form.whatsappNumber.trim());
      fd.append('password', form.password);
      fd.append('country', form.country.trim());
      fd.append('state', form.state.trim());
      fd.append('city', form.city.trim());
      fd.append('pinCode', form.pinCode.trim());
      if (profileFile) {
        fd.append('profileImage', profileFile);
      }
      await register(fd);
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 540, mx: 'auto' }}>
      <Card>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" gutterBottom>
            Join BookMate
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Borrow, lend, and exchange physical books with readers in your state, city, and PIN code.
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Stack component="form" spacing={2} onSubmit={handleSubmit}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar src={previewUrl || undefined} sx={{ width: 64, height: 64 }}>
                {form.fullName ? form.fullName[0]?.toUpperCase() : 'B'}
              </Avatar>
              <Box>
                <Button
                  variant="outlined"
                  size="small"
                  component="label"
                  startIcon={<PhotoCameraIcon />}
                >
                  {profileFile ? 'Change Photo' : 'Add Profile Picture (Optional)'}
                  <input
                    type="file"
                    hidden
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                  />
                </Button>
                {profileFile && (
                  <Button size="small" color="inherit" onClick={clearPhoto} sx={{ ml: 1 }}>
                    Remove
                  </Button>
                )}
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                  JPEG, PNG, or WebP up to 2 MB
                </Typography>
              </Box>
            </Stack>

            <TextField
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            <TextField
              label="Email Address"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <TextField
              label="WhatsApp Number"
              required
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              placeholder="9876543210 or +919876543210"
              helperText="Used for 1-click WhatsApp chat once a book request is sent/accepted"
            />
            <TextField
              label="Password"
              type="password"
              required
              helperText="Min 8 chars with uppercase, lowercase, number, and special symbol"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />

            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Country"
                  required
                  fullWidth
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="State"
                  required
                  fullWidth
                  placeholder="e.g. Maharashtra"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="City"
                  required
                  fullWidth
                  placeholder="e.g. Pune"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="PIN / Postal Code"
                  required
                  fullWidth
                  placeholder="e.g. 411038"
                  inputProps={{ maxLength: 12 }}
                  value={form.pinCode}
                  onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                />
              </Grid2>
            </Grid2>

            <Button type="submit" variant="contained" size="large" disabled={busy}>
              {busy ? 'Creating Account...' : 'Create Account'}
            </Button>
          </Stack>

          <Typography variant="body2" sx={{ mt: 2.5, textAlign: 'center' }}>
            Already have an account?{' '}
            <Link component={RouterLink} to="/login">
              Log in
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
