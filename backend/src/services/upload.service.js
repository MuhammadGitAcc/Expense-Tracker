'use strict';

const path = require('path');
const crypto = require('crypto');
const logger = require('../config/logger');
const ApiError = require('../utils/ApiError');
const storage = require('./storage');
const { UPLOAD_ROOT } = require('./storage/local.driver');
const AVATAR_URL_PREFIX = '/uploads/avatars/';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CONTENT_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};
const AVATAR_FILENAME = /^[A-Za-z0-9-]+\.(jpg|png|webp)$/;

function contentTypeOf(filename) {
  const extension = path.extname(filename).slice(1).toLowerCase();
  return CONTENT_TYPES[extension] || 'application/octet-stream';
}

/**
 * Look at the first bytes of the file and return 'jpg', 'png' or 'webp', or null.
 * The file name and the Content-Type sent by the client are never trusted.
 */
function detectImageExtension(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png';
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/** Save an uploaded avatar (multer memory file). Resolves the public path to store in the database. */
async function saveAvatar(userId, file) {
  const extension = detectImageExtension(file.buffer);
  if (!extension) throw ApiError.badRequest('Only JPEG, PNG or WebP images are allowed');

  const filename = `${userId}-${crypto.randomUUID()}.${extension}`;
  await storage.put('avatars', filename, file.buffer, CONTENT_TYPES[extension]);
  return `${AVATAR_URL_PREFIX}${filename}`;
}

/** Delete a stored avatar file. Never throws: a leftover file is not worth failing a request. */
async function deleteAvatarFile(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith(AVATAR_URL_PREFIX)) return;
  const filename = path.basename(avatarUrl);
  try {
    await storage.remove('avatars', filename);
  } catch (err) {
    logger.warn('Could not delete avatar file', { filename, error: err.message });
  }
}

const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');

/** Like detectImageExtension, but PDF is allowed too. Resolves 'jpg', 'png', 'webp', 'pdf' or null. */
function detectReceiptExtension(buffer) {
  const image = detectImageExtension(buffer);
  if (image) return image;
  if (buffer.length >= 5 && buffer.subarray(0, 5).equals(PDF_SIGNATURE)) return 'pdf';
  return null;
}

/**
 * Save an uploaded receipt (multer memory file) after checking its real content.
 * Resolves the stored file NAME ("<userId>-<uuid>.<ext>"), not a public URL.
 */
async function saveReceipt(userId, file) {
  const extension = detectReceiptExtension(file.buffer);
  if (!extension) throw ApiError.badRequest('Only JPEG, PNG, WebP or PDF files are allowed');

  const filename = `${userId}-${crypto.randomUUID()}.${extension}`;
  await storage.put('receipts', filename, file.buffer, CONTENT_TYPES[extension]);
  return filename;
}

/** Delete a stored receipt file. Never throws: a leftover file is not worth failing a request. */
async function deleteReceiptFile(filename) {
  if (!filename) return;
  const safeName = path.basename(filename);
  try {
    await storage.remove('receipts', safeName);
  } catch (err) {
    logger.warn('Could not delete receipt file', { filename: safeName, error: err.message });
  }
}

/**
 * Read a stored receipt. Resolves { buffer, contentType }, or null when the file is missing.
 * Receipts are private financial documents: they are never served as static files, only by
 * GET /expenses/:id/receipt after an ownership check.
 */
async function readReceipt(filename) {
  if (!filename) return null;
  const safeName = path.basename(filename);
  const buffer = await storage.read('receipts', safeName);
  if (!buffer) return null;
  return { buffer, contentType: contentTypeOf(safeName) };
}

/** Read a stored avatar by file name. Resolves { buffer, contentType }, or null when missing. */
async function readAvatar(filename) {
  const safeName = path.basename(filename || '');
  if (!AVATAR_FILENAME.test(safeName)) return null;
  const buffer = await storage.read('avatars', safeName);
  if (!buffer) return null;
  return { buffer, contentType: contentTypeOf(safeName) };
}

/** Delete every receipt file of a user (used when the account is deleted). Never throws. */
async function deleteAllReceiptsOfUser(userId) {
  let names;
  try {
    names = await storage.list('receipts');
  } catch (err) {
    logger.warn('Could not list receipt files', { error: err.message });
    return;
  }
  await Promise.all(
    names.filter((name) => name.startsWith(`${userId}-`)).map((name) => deleteReceiptFile(name)),
  );
}

module.exports = {
  UPLOAD_ROOT,
  saveAvatar,
  deleteAvatarFile,
  saveReceipt,
  deleteReceiptFile,
  readReceipt,
  readAvatar,
  deleteAllReceiptsOfUser,
};
