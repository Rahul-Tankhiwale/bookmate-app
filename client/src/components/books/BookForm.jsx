import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { extractErrorMessage } from '../../api/apiClient.js';
import { bookApi } from '../../api/bookApi.js';
import { compressImageFile } from '../../utils/imageCompress.js';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';
import { LiveCoverScannerDialog } from './LiveCoverScannerDialog.jsx';

export const BOOK_CATEGORIES = [
  'Fiction',
  'Non-Fiction',
  'Academic',
  'Technology',
  'Biography',
  'Self-Help',
  'Science',
  'History',
  'Children',
  'Other',
];

export const BOOK_CONDITIONS = ['New', 'Like New', 'Good', 'Acceptable'];

export function BookForm({ initialValues = {}, onSubmit, submitLabel = 'Save Book', error }) {
  const [title, setTitle] = useState(initialValues.title || '');
  const [author, setAuthor] = useState(initialValues.author || '');
  const [description, setDescription] = useState(initialValues.description || '');
  const [category, setCategory] = useState(initialValues.category || 'Fiction');
  const [isbn, setIsbn] = useState(initialValues.isbn || '');
  const [condition, setCondition] = useState(initialValues.condition || 'Good');
  const [listingMode, setListingMode] = useState(initialValues.listingMode || 'both');
  const [borrowDurationDays, setBorrowDurationDays] = useState(
    initialValues.borrowDurationDays || 14
  );
  const [coverFile, setCoverFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [autoCoverUrl, setAutoCoverUrl] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [liveScannerOpen, setLiveScannerOpen] = useState(false);
  const [lookupNotice, setLookupNotice] = useState('');
  const [localError, setLocalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isbnWarnMsg, setIsbnWarnMsg] = useState('');

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL?.(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const applySelectedCoverFile = async (file) => {
    if (!file) {
      if (localPreviewUrl) URL.revokeObjectURL?.(localPreviewUrl);
      setLocalPreviewUrl('');
      setCoverFile(null);
      return null;
    }
    if (!file.type?.startsWith('image/')) {
      setLocalError('Please choose a valid image file (JPEG, PNG, or WebP).');
      return null;
    }

    let processed;
    try {
      processed = await compressImageFile(file);
    } catch (err) {
      setLocalError(err?.message || 'Could not process image file.');
      return null;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(processed.type)) {
      setLocalError('Cover image must be JPEG, PNG, or WebP.');
      return null;
    }
    if (processed.size > 2 * 1024 * 1024) {
      setLocalError('Cover image must be 2 MB or smaller.');
      return null;
    }

    setLocalError('');
    if (localPreviewUrl) URL.revokeObjectURL?.(localPreviewUrl);
    setLocalPreviewUrl(URL.createObjectURL(processed));
    setCoverFile(processed);
    return processed;
  };

  const handleFileChange = async (e) => {
    await applySelectedCoverFile(e.target.files?.[0]);
  };

  const runCoverScan = async (file) => {
    setLocalError('');
    setLookupNotice('');
    setScanBusy(true);
    try {
      const readyFile = await applySelectedCoverFile(file);
      if (!readyFile) return;

      const fd = new FormData();
      fd.append('coverImage', readyFile);
      const res = await bookApi.scanCover(fd);
      const scanned = res?.data?.book;
      if (scanned) {
        if (scanned.title) setTitle(scanned.title);
        if (scanned.author) setAuthor(scanned.author);
        if (scanned.category && BOOK_CATEGORIES.includes(scanned.category)) {
          setCategory(scanned.category);
        }
        if (scanned.condition && BOOK_CONDITIONS.includes(scanned.condition)) {
          setCondition(scanned.condition);
        }
        if (scanned.description) setDescription(scanned.description);
        if (scanned.isbn) setIsbn(scanned.isbn);
        setLookupNotice(
          `Auto-filled details and suggested "${scanned.condition || 'Good'}" condition from your cover photo. Review before saving.`
        );
      }
    } catch (err) {
      setLocalError(extractErrorMessage(err));
    } finally {
      setScanBusy(false);
    }
  };

  const handleScanCoverInput = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await runCoverScan(file);
  };

  const handleLookupIsbn = async () => {
    const cleaned = isbn.trim().replace(/[-\s]/g, '');
    if (!cleaned) {
      setLocalError('Enter an ISBN first to auto-fill from Open Library.');
      return;
    }
    setLocalError('');
    setLookupNotice('');
    setLookupBusy(true);
    try {
      const res = await bookApi.lookupIsbn(cleaned);
      const found = res?.data?.book;
      if (found) {
        if (found.isbn) setIsbn(found.isbn);
        if (found.title) setTitle(found.title);
        if (found.author) setAuthor(found.author);
        if (found.category && BOOK_CATEGORIES.includes(found.category)) {
          setCategory(found.category);
        }
        if (found.description) setDescription(found.description);
        if (found.coverUrl && !coverFile) {
          setAutoCoverUrl(found.coverUrl);
        }
        setLookupNotice('Auto-filled details from Open Library. Review fields before saving.');
      }
    } catch (err) {
      setLocalError(extractErrorMessage(err));
    } finally {
      setLookupBusy(false);
    }
  };

  const submitForm = async (confirmDuplicateIsbn = false) => {
    setLocalError('');
    if (!title.trim() || !author.trim()) {
      setLocalError('Title and author are required.');
      return;
    }

    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('author', author.trim());
    fd.append('description', description.trim());
    fd.append('category', category);
    if (isbn.trim()) fd.append('isbn', isbn.trim());
    fd.append('condition', condition);
    fd.append('listingMode', listingMode);
    fd.append('borrowDurationDays', String(borrowDurationDays));
    if (confirmDuplicateIsbn) fd.append('confirmDuplicateIsbn', 'true');
    if (coverFile) {
      fd.append('coverImage', coverFile);
    } else if (autoCoverUrl) {
      fd.append('coverUrl', autoCoverUrl);
    }

    setSubmitting(true);
    try {
      await onSubmit(fd);
    } catch (err) {
      if (err?.response?.data?.code === 'DUPLICATE_OWN_ISBN') {
        setIsbnWarnMsg(err.response.data.message);
      } else {
        setLocalError(err?.response?.data?.message || err?.message || 'Could not save book');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activePreviewUrl = localPreviewUrl || autoCoverUrl || initialValues.coverImage?.url || '';

  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        submitForm(false);
      }}
    >
      <Stack spacing={2.5}>
        {(localError || error) && <Alert severity="error">{localError || error}</Alert>}
        {lookupNotice && <Alert severity="success">{lookupNotice}</Alert>}

        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            bgcolor: 'surface.accent',
            border: '1px solid',
            borderColor: 'surface.accentBorder',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1.5}
          >
            <Box>
              <Typography variant="subtitle2" fontWeight={700}>
                Live Camera or Photo Scan (Works Without ISBN)
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Point your live camera or upload any cover photo (automatically compressed) to auto-fill Title, Author, Category, Description, and suggested Condition.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                type="button"
                variant="contained"
                size="small"
                startIcon={
                  scanBusy ? <CircularProgress size={16} color="inherit" /> : <CameraAltIcon />
                }
                disabled={scanBusy}
                onClick={() => setLiveScannerOpen(true)}
                sx={{ whiteSpace: 'nowrap' }}
              >
                Live Camera Scan
              </Button>
              <Button
                component="label"
                variant="outlined"
                size="small"
                startIcon={
                  scanBusy ? <CircularProgress size={16} color="inherit" /> : <PhotoCameraIcon />
                }
                disabled={scanBusy}
                sx={{ whiteSpace: 'nowrap' }}
              >
                {scanBusy ? 'Scanning Cover...' : 'Scan Cover Photo (AI)'}
                <input
                  type="file"
                  hidden
                  accept="image/*"
                  capture="environment"
                  onChange={handleScanCoverInput}
                />
              </Button>
              {coverFile && (
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  disabled={scanBusy}
                  onClick={() => runCoverScan(coverFile)}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  Re-Scan Photo
                </Button>
              )}
            </Stack>
          </Stack>
        </Box>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
          <TextField
            label="ISBN (Optional, 10 or 13 digits)"
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            placeholder="9780134685991"
            fullWidth
          />
          <Button
            type="button"
            variant="outlined"
            color="secondary"
            startIcon={lookupBusy ? <CircularProgress size={16} color="inherit" /> : <AutoFixHighIcon />}
            onClick={handleLookupIsbn}
            disabled={lookupBusy || !isbn.trim()}
            sx={{ whiteSpace: 'nowrap', minHeight: 56, px: 2.5 }}
          >
            {lookupBusy ? 'Looking up...' : 'Auto-Fill by ISBN'}
          </Button>
        </Stack>

        <TextField label="Book Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextField label="Author" required value={author} onChange={(e) => setAuthor(e.target.value)} />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <FormControl fullWidth>
            <InputLabel>Category</InputLabel>
            <Select value={category} label="Category" onChange={(e) => setCategory(e.target.value)}>
              {BOOK_CATEGORIES.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel>Condition</InputLabel>
            <Select value={condition} label="Condition" onChange={(e) => setCondition(e.target.value)}>
              {BOOK_CONDITIONS.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <FormControl fullWidth>
            <InputLabel>Listing Mode</InputLabel>
            <Select
              value={listingMode}
              label="Listing Mode"
              onChange={(e) => setListingMode(e.target.value)}
            >
              <MenuItem value="both">Borrow & Exchange</MenuItem>
              <MenuItem value="borrow">Borrow Only</MenuItem>
              <MenuItem value="exchange">Exchange Only</MenuItem>
            </Select>
          </FormControl>

          <TextField
            label="Default Borrow Days"
            type="number"
            inputProps={{ min: 3, max: 60 }}
            value={borrowDurationDays}
            onChange={(e) => setBorrowDurationDays(Number(e.target.value))}
            fullWidth
          />
        </Stack>

        <TextField
          label="Description"
          multiline
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Share condition notes or edition details..."
        />

        <Box>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Button variant="outlined" component="label">
              {coverFile ? `Selected: ${coverFile.name}` : 'Upload Cover Image (Optional — auto-compressed)'}
              <input type="file" hidden accept="image/*" onChange={handleFileChange} />
            </Button>
            {autoCoverUrl && !coverFile && (
              <Button size="small" color="inherit" onClick={() => setAutoCoverUrl('')}>
                Remove Auto Cover
              </Button>
            )}
          </Stack>

          {activePreviewUrl && (
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1.5 }}>
              <Box
                component="img"
                src={activePreviewUrl}
                alt="Book cover preview"
                onError={() => {
                  if (autoCoverUrl) setAutoCoverUrl('');
                }}
                sx={{
                  width: 84,
                  height: 118,
                  objectFit: 'cover',
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'surface.muted',
                }}
              />
              <Typography variant="caption" color="text.secondary">
                {coverFile
                  ? 'Custom uploaded cover preview'
                  : autoCoverUrl
                  ? 'Open Library cover preview (will be saved unless you upload a custom image)'
                  : 'Current cover image will be kept unless replaced.'}
              </Typography>
            </Stack>
          )}
        </Box>

        <Button type="submit" variant="contained" size="large" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </Button>
      </Stack>

      <ConfirmDialog
        open={Boolean(isbnWarnMsg)}
        title="Duplicate ISBN in Your Library"
        message={isbnWarnMsg}
        confirmLabel="Add Second Copy Anyway"
        onClose={() => setIsbnWarnMsg('')}
        onConfirm={() => {
          setIsbnWarnMsg('');
          submitForm(true);
        }}
      />

      <LiveCoverScannerDialog
        open={liveScannerOpen}
        onClose={() => setLiveScannerOpen(false)}
        onCapture={runCoverScan}
      />
    </Box>
  );
}
