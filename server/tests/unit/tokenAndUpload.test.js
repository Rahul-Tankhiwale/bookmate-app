import { describe, expect, it } from 'vitest';
import { assertValidImageMagicBytes } from '../../src/middleware/uploadMiddleware.js';
import { AppError } from '../../src/utils/AppError.js';
import { hashToken, signAccessToken, verifyAccessToken } from '../../src/utils/tokenUtils.js';

describe('Unit: Token & Upload Security Utilities', () => {
  it('signs and verifies JWT access tokens with tokenVersion', () => {
    const token = signAccessToken({
      _id: '6753f1a2b4c8d10012a00001',
      email: 'priya@example.com',
      refreshTokenVersion: 2,
    });
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('6753f1a2b4c8d10012a00001');
    expect(decoded.email).toBe('priya@example.com');
    expect(decoded.tokenVersion).toBe(2);
  });

  it('produces deterministic SHA-256 token hashes without storing raw token', () => {
    const h1 = hashToken('secret-token-123');
    const h2 = hashToken('secret-token-123');
    expect(h1).toBe(h2);
    expect(h1).not.toContain('secret-token-123');
    expect(h1).toHaveLength(64);
  });

  it('validates JPEG, PNG, and WebP magic bytes and rejects spoofed files', () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webpBuf = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');
    const svgSpoof = Buffer.from('<svg onload=alert(1)></svg>');

    expect(() => assertValidImageMagicBytes(jpegBuf)).not.toThrow();
    expect(() => assertValidImageMagicBytes(pngBuf)).not.toThrow();
    expect(() => assertValidImageMagicBytes(webpBuf)).not.toThrow();
    expect(() => assertValidImageMagicBytes(svgSpoof)).toThrow(AppError);
  });
});
