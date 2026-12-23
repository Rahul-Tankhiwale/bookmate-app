import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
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
  const navigate = useNavigate();
  const [localError, setLocalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [duplicateDialog, setDuplicateDialog] = useState({ open: false, title: '', message: '' });
  const [duplicateMatch, setDuplicateMatch] = useState(null);
  const [ignoredDuplicateKey, setIgnoredDuplicateKey] = useState('');
  const [reactivating, setReactivating] = useState(false);
  const dupAbortRef = useRef(null);
  const dupRequestSeqRef = useRef(0);
  const lastCheckedKeyRef = useRef('');

  const runDuplicatePrecheck = useCallback(
    async ({ isbnVal, titleVal, authorVal }) => {
      const cleanedIsbn = String(isbnVal || '').trim().replace(/[-\s]/g, '').toUpperCase();
      const validIsbnLength = cleanedIsbn.length === 10 || cleanedIsbn.length === 13;
      const cleanTitle = String(titleVal || '').trim();
      const cleanAuthor = String(authorVal || '').trim();

      if (!validIsbnLength && (cleanTitle.length < 2 || cleanAuthor.length < 2)) {
        lastCheckedKeyRef.current = '';
        setDuplicateMatch(null);
        return;
      }

      const queryKey = `${validIsbnLength ? cleanedIsbn : ''}|${cleanTitle}|${cleanAuthor}|${initialValues._id || ''}`;
      if (lastCheckedKeyRef.current === queryKey) {
        return;
      }
      lastCheckedKeyRef.current = queryKey;

      if (dupAbortRef.current) {
        dupAbortRef.current.abort();
      }
      const controller = new AbortController();
      dupAbortRef.current = controller;
      const reqSeq = ++dupRequestSeqRef.current;

      try {
        const res = await bookApi.checkDuplicate(
          {
            ...(validIsbnLength ? { isbn: cleanedIsbn } : {}),
            ...(cleanTitle ? { title: cleanTitle } : {}),
            ...(cleanAuthor ? { author: cleanAuthor } : {}),
            ...(initialValues._id ? { excludeBookId: initialValues._id } : {}),
          },
          controller.signal
        );
        if (reqSeq !== dupRequestSeqRef.current) return;
        const data = res?.data;
        if (data?.hasDuplicate && data?.existingBook) {
          setDuplicateMatch(data);
        } else {
          setDuplicateMatch(null);
        }
      } catch {
        // Pre-check is best-effort and non-blocking; ignore aborted or offline failures
      }
    },
    [initialValues._id]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      runDuplicatePrecheck({ isbnVal: isbn, titleVal: title, authorVal: author });
    }, 450);
    return () => {
      clearTimeout(timer);
    };
  }, [isbn, title, author, runDuplicatePrecheck]);

  useEffect(() => {
    return () => {
      if (dupAbortRef.current) dupAbortRef.current.abort();
    };
  }, []);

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
        runDuplicatePrecheck({
          isbnVal: scanned.isbn || isbn,
          titleVal: scanned.title || title,
          authorVal: scanned.author || author,
        });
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
        runDuplicatePrecheck({
          isbnVal: found.isbn || cleaned,
          titleVal: found.title || title,
          authorVal: found.author || author,
        });
      }
    } catch (err) {
      setLocalError(extractErrorMessage(err));
    } finally {
      setLookupBusy(false);
    }
  };

  const currentDuplicateKey = duplicateMatch?.existingBook
    ? `${duplicateMatch.existingBook._id}:${duplicateMatch.matchReason}`
    : '';
  const showDuplicateBanner = Boolean(
    duplicateMatch?.existingBook && ignoredDuplicateKey !== currentDuplicateKey
  );

  const handleReactivateExisting = async () => {
    const existing = duplicateMatch?.existingBook;
    if (!existing?._id) return;
    setReactivating(true);
    setLocalError('');
    try {
      await bookApi.updateStatus(existing._id, 'Available');
      navigate('/my-library');
    } catch (err) {
      setLocalError(extractErrorMessage(err));
    } finally {
      setReactivating(false);
    }
  };

  const submitForm = async (confirmDuplicateFlag = false) => {
    setLocalError('');
    if (!title.trim() || !author.trim()) {
      setLocalError('Title and author are required.');
      return;
    }

    const userAlreadyConfirmed =
      confirmDuplicateFlag ||
      Boolean(currentDuplicateKey && ignoredDuplicateKey === currentDuplicateKey);

    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('author', author.trim());
    fd.append('description', description.trim());
    fd.append('category', category);
    if (isbn.trim()) fd.append('isbn', isbn.trim());
    fd.append('condition', condition);
    fd.append('listingMode', listingMode);
    fd.append('borrowDurationDays', String(borrowDurationDays));
    if (userAlreadyConfirmed) {
      fd.append('confirmDuplicateIsbn', 'true');
      fd.append('confirmDuplicate', 'true');
    }
    if (coverFile) {
      fd.append('coverImage', coverFile);
    } else if (autoCoverUrl) {
      fd.append('coverUrl', autoCoverUrl);
    }

    setSubmitting(true);
    try {
      await onSubmit(fd);
    } catch (err) {
      const code = err?.response?.data?.code;
      if (code === 'DUPLICATE_OWN_ISBN' || code === 'DUPLICATE_OWN_BOOK') {
        const detail = err?.response?.data?.errors?.[0];
        if (detail?.existingBook) {
          setDuplicateMatch({
            hasDuplicate: true,
            matchReason: detail.matchReason || 'isbn',
            matchMessage: err.response.data.message,
            existingBook: detail.existingBook,
          });
        }
        setDuplicateDialog({
          open: true,
          title:
            code === 'DUPLICATE_OWN_ISBN'
              ? 'Duplicate ISBN in Your Library'
              : 'Duplicate Book in Your Library',
          message: err.response.data.message,
        });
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
        {showDuplicateBanner && (
          <Alert severity="warning" data-testid="duplicate-book-warning">
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="subtitle2" fontWeight={700}>
                  {duplicateMatch.existingBook.status === 'Inactive'
                    ? 'Inactive Copy Already in Your Library'
                    : 'Possible Duplicate in Your Library'}
                </Typography>
                <Chip
                  size="small"
                  label={`Status: ${duplicateMatch.existingBook.status}`}
                  color={duplicateMatch.existingBook.status === 'Inactive' ? 'default' : 'warning'}
                />
                {duplicateMatch.existingBook.condition && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Condition: ${duplicateMatch.existingBook.condition}`}
                  />
                )}
              </Stack>
              <Typography variant="body2">{duplicateMatch.matchMessage}</Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  component={RouterLink}
                  to={`/books/${duplicateMatch.existingBook._id}`}
                >
                  View Existing
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  component={RouterLink}
                  to={`/books/${duplicateMatch.existingBook._id}/edit`}
                >
                  Edit Existing
                </Button>
                {duplicateMatch.existingBook.status === 'Inactive' && (
                  <Button
                    size="small"
                    variant="contained"
                    color="warning"
                    disabled={reactivating}
                    onClick={handleReactivateExisting}
                  >
                    {reactivating ? 'Reactivating...' : 'Reactivate Copy'}
                  </Button>
                )}
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => setIgnoredDuplicateKey(currentDuplicateKey)}
                >
                  List Second Copy Anyway
                </Button>
              </Stack>
            </Stack>
          </Alert>
        )}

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
        open={duplicateDialog.open}
        title={duplicateDialog.title}
        message={duplicateDialog.message}
        confirmLabel="Add Second Copy Anyway"
        onClose={() => setDuplicateDialog({ open: false, title: '', message: '' })}
        onConfirm={() => {
          setDuplicateDialog({ open: false, title: '', message: '' });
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
