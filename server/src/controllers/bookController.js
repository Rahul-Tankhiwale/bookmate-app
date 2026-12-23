import * as aiBookService from '../services/aiBookService.js';
import * as bookService from '../services/bookService.js';
import * as isbnLookupService from '../services/isbnLookupService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createBook = asyncHandler(async (req, res) => {
  const book = await bookService.createBook(req.user.id, req.body, req.file || null);
  res.status(201).json({
    success: true,
    message: 'Book listed successfully',
    data: { book },
  });
});

export const getMyLibrary = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const status = req.query.status || undefined;

  const result = await bookService.getMyLibrary(req.user.id, { status, page, limit });
  res.status(200).json({
    success: true,
    message: 'Library fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const discoverBooks = asyncHandler(async (req, res) => {
  const result = await bookService.discoverBooks(req.validatedQuery, req.user || null);
  res.status(200).json({
    success: true,
    message: 'Nearby books retrieved',
    data: {
      items: result.items,
      categoryCounts: result.categoryCounts || [],
      searchCenterSet: result.searchCenterSet,
      searchZone: result.searchZone || null,
    },
    meta: result.meta,
  });
});

export const getBookById = asyncHandler(async (req, res) => {
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
  const viewerCoords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)
      ? [lng, lat]
      : null;

  const book = await bookService.getBookById(req.params.id, viewerCoords, req.user || null);
  res.status(200).json({
    success: true,
    message: 'Book details fetched',
    data: { book },
  });
});

export const updateBook = asyncHandler(async (req, res) => {
  const book = await bookService.updateBook(req.user.id, req.params.id, req.body, req.file || null);
  res.status(200).json({
    success: true,
    message: 'Book updated successfully',
    data: { book },
  });
});

export const updateBookStatus = asyncHandler(async (req, res) => {
  const book = await bookService.updateBookStatus(req.user.id, req.params.id, req.body.status);
  res.status(200).json({
    success: true,
    message: 'Book status updated',
    data: { book },
  });
});

export const deleteBook = asyncHandler(async (req, res) => {
  const result = await bookService.deleteBook(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Book deleted successfully',
    data: result,
  });
});

export const lookupIsbn = asyncHandler(async (req, res) => {
  const metadata = await isbnLookupService.lookupBookByIsbn(req.params.isbn);
  res.status(200).json({
    success: true,
    message: 'Book details loaded from Open Library',
    data: { book: metadata },
  });
});

export const getAiOverview = asyncHandler(async (req, res) => {
  const result = await aiBookService.getOrGenerateBookOverview(req.params.id);
  res.status(200).json({
    success: true,
    message: result.cached ? 'AI overview loaded from cache' : 'AI overview generated',
    data: result,
  });
});

export const scanCover = asyncHandler(async (req, res) => {
  const book = await aiBookService.scanBookCover(req.file || null);
  res.status(200).json({
    success: true,
    message: 'Book details extracted from cover photo',
    data: { book },
  });
});

export const checkDuplicate = asyncHandler(async (req, res) => {
  const result = await bookService.findOwnDuplicate(req.user.id, req.validatedQuery);
  res.status(200).json({
    success: true,
    message: result.hasDuplicate
      ? 'Potential duplicate found in your library'
      : 'No duplicate found',
    data: result,
  });
});
