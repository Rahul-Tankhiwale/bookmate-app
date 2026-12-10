import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();

export const uploadSingleImage = (fieldName) =>
  multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIMES.has(file.mimetype)) {
        return cb(new AppError(400, 'Only JPEG, PNG, and WebP images are allowed', 'INVALID_FILE_TYPE'));
      }
      return cb(null, true);
    },
  }).single(fieldName);

export const uploadMultipleImages = (fieldName, maxCount = 3) =>
  multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE_BYTES, files: maxCount },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIMES.has(file.mimetype)) {
        return cb(new AppError(400, 'Only JPEG, PNG, and WebP images are allowed', 'INVALID_FILE_TYPE'));
      }
      return cb(null, true);
    },
  }).array(fieldName, maxCount);

/**
 * Verifies magic bytes of uploaded buffers so spoofed extensions/MIME types are rejected.
 */
export function assertValidImageMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    throw new AppError(400, 'Corrupted or empty image file', 'INVALID_IMAGE_CONTENT');
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    throw new AppError(
      400,
      'Invalid image file content. Supported formats: JPEG, PNG, WebP.',
      'INVALID_IMAGE_MAGIC_BYTES'
    );
  }
}
