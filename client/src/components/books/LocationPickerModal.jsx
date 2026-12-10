import MyLocationIcon from '@mui/icons-material/MyLocation';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { extractErrorMessage } from '../../api/apiClient.js';
import { useLocationContext } from '../../context/LocationContext.jsx';

export function LocationPickerModal({ open, onClose, saveToProfile = false, onSuccess }) {
  const { setByPinCode, setByBrowserGPS } = useLocationContext();
  const [pinCode, setPinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleGps = async () => {
    setError('');
    setBusy(true);
    try {
      const loc = await setByBrowserGPS(saveToProfile);
      onSuccess?.(loc);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^[1-9][0-9]{5}$/.test(pinCode.trim())) {
      setError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    setBusy(true);
    try {
      const loc = await setByPinCode(pinCode.trim(), saveToProfile);
      onSuccess?.(loc);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Set Your Discovery Location</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            Your exact coordinates are never shared publicly. Readers only see approximate distance.
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          <Button
            variant="outlined"
            startIcon={<MyLocationIcon />}
            onClick={handleGps}
            disabled={busy}
            fullWidth
          >
            {busy ? 'Detecting...' : 'Use Browser GPS Location'}
          </Button>

          <Divider>OR</Divider>

          <form id="pin-loc-form" onSubmit={handlePinSubmit}>
            <TextField
              label="6-Digit PIN Code"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              placeholder="e.g. 411038"
              fullWidth
              inputProps={{ maxLength: 6 }}
            />
          </form>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" form="pin-loc-form" variant="contained" disabled={busy}>
          Apply PIN Code
        </Button>
      </DialogActions>
    </Dialog>
  );
}
