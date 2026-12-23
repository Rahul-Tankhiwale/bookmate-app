import CameraAltIcon from '@mui/icons-material/CameraAlt';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { canvasToFile } from '../../utils/imageCompress.js';

export function LiveCoverScannerDialog({ open, onClose, onCapture }) {
  const videoRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    let stream = null;
    setCameraError('');
    setCameraReady(false);

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera preview is unavailable in this browser. Use "Upload / Scan Photo" instead.'
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          if (active) setCameraReady(true);
        }
      } catch {
        if (active) {
          setCameraError(
            'Could not access camera. Please allow camera permission or use "Upload / Scan Photo" instead.'
          );
        }
      }
    };

    startCamera();

    return () => {
      active = false;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open]);

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    setCapturing(true);
    setCameraError('');
    try {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to capture frame from camera.');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const capturedFile = await canvasToFile(canvas, 'book-cover-scan.jpg', 0.85);
      onClose();
      await onCapture(capturedFile);
    } catch (err) {
      setCameraError(err?.message || 'Failed to capture cover photo.');
    } finally {
      setCapturing(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CameraAltIcon color="primary" />
        Live Book Cover Scanner
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {cameraError ? (
            <Alert severity="info">{cameraError}</Alert>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                Point your camera clearly at the book’s front cover, then tap{' '}
                <strong>Capture &amp; Auto-Fill</strong>.
              </Typography>
              <Box
                sx={{
                  position: 'relative',
                  borderRadius: 2,
                  overflow: 'hidden',
                  bgcolor: 'black',
                }}
              >
                <Box
                  component="video"
                  ref={videoRef}
                  muted
                  playsInline
                  sx={{
                    width: '100%',
                    maxHeight: 360,
                    display: 'block',
                    objectFit: 'cover',
                  }}
                />
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    inset: '10% 16%',
                    border: '2px dashed rgba(255,255,255,0.75)',
                    borderRadius: 2,
                    pointerEvents: 'none',
                  }}
                />
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={capturing}>
          Cancel
        </Button>
        {!cameraError && (
          <Button
            variant="contained"
            startIcon={<CameraAltIcon />}
            disabled={!cameraReady || capturing}
            onClick={handleCaptureFrame}
          >
            {capturing ? 'Capturing...' : 'Capture & Auto-Fill'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
