import DownloadIcon from '@mui/icons-material/Download';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';

export function parseBookMateQrPayload(rawValue) {
  const text = String(rawValue || '').trim();
  const match = text.match(/^BOOKMATE:(?:HANDOVER|RETURN):[^:]+:(\d{4})$/i);
  if (match) return match[1];
  const fourDigits = text.match(/\b(\d{4})\b/);
  return fourDigits ? fourDigits[1] : null;
}

export function QrCodeBox({
  value,
  size = 200,
  alt = 'QR Code',
  downloadFilename,
  downloadLabel = 'Download QR (PNG)',
}) {
  const [dataUrl, setDataUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return () => {
        active = false;
      };
    }

    QRCode.toString(String(value), {
      type: 'svg',
      width: size * 2,
      margin: 2,
      color: {
        dark: '#1B4332',
        light: '#FFFFFF',
      },
    })
      .then((svgMarkup) => {
        if (active) {
          setDataUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`);
          setError('');
        }
      })
      .catch(() => {
        if (active) setError('Could not generate QR code');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const targetName = downloadFilename || 'bookmate-qr.png';

    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size * 2;
        canvas.height = size * 2;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = targetName;
          document.body.appendChild(link);
          link.click();
          link.remove();
          return;
        }
      } catch {
        // Fallback to SVG download below
      }
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = targetName.replace(/\.png$/i, '.svg');
      document.body.appendChild(link);
      link.click();
      link.remove();
    };
    img.src = dataUrl;
  };

  if (error) {
    return <Alert severity="warning">{error}</Alert>;
  }

  return (
    <Stack spacing={1.5} alignItems="center">
      <Box
        sx={{
          p: 1.5,
          bgcolor: '#FFFFFF',
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: size + 24,
          minHeight: size + 24,
        }}
      >
        {dataUrl ? (
          <Box
            component="img"
            src={dataUrl}
            alt={alt}
            sx={{ width: size, height: size, display: 'block' }}
          />
        ) : (
          <CircularProgress size={28} />
        )}
      </Box>

      {downloadFilename && dataUrl && (
        <Button
          variant="contained"
          size="small"
          startIcon={<DownloadIcon />}
          onClick={handleDownload}
        >
          {downloadLabel}
        </Button>
      )}
    </Stack>
  );
}

export function QrScannerDialog({ open, onClose, onDetected }) {
  const videoRef = useRef(null);
  const [scanError, setScanError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    let stream = null;
    let timerId = null;

    const startScanner = async () => {
      setScanError('');
      if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
        setScanError(
          'Live QR camera scanning is not supported in this browser. Please type the 4-digit code shown on the other device.'
        );
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError('Camera access is unavailable. Please enter the 4-digit code manually.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanFrame = async () => {
          if (!active || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              for (const code of codes) {
                const otp = parseBookMateQrPayload(code.rawValue);
                if (otp) {
                  onDetected(otp);
                  onClose();
                  return;
                }
              }
            }
          } catch {
            // Keep scanning next frame
          }
          if (active) {
            timerId = window.setTimeout(scanFrame, 350);
          }
        };
        timerId = window.setTimeout(scanFrame, 350);
      } catch {
        if (active) {
          setScanError(
            'Could not access camera. Please allow camera permission or enter the 4-digit code manually.'
          );
        }
      }
    };

    startScanner();

    return () => {
      active = false;
      if (timerId) window.clearTimeout(timerId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onDetected]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <QrCodeScannerIcon color="primary" />
        Scan Meetup QR Code
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {scanError ? (
            <Alert severity="info">{scanError}</Alert>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                Point your camera at the 4-digit BookMate QR code shown on the other reader’s screen.
              </Typography>
              <Box
                component="video"
                ref={videoRef}
                muted
                playsInline
                sx={{
                  width: '100%',
                  borderRadius: 2,
                  bgcolor: 'black',
                  maxHeight: 260,
                  objectFit: 'cover',
                }}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
