import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { BUSINESS_RULES } from '../config/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXT_BY_MIME = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png' };

export const uploadsDir = path.resolve(__dirname, '../../storage/uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    // Name by the declared type, never the client's extension.
    const ext = EXT_BY_MIME[file.mimetype] || '.bin';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `orcr-${uniqueSuffix}${ext}`);
  },
});

export const uploadOrCr = multer({
  storage,
  limits: {
    fileSize: BUSINESS_RULES.MAX_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    if (BUSINESS_RULES.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error('Invalid file format. Only PDF, JPG, and PNG files are accepted.');
      err.statusCode = 400;
      cb(err);
    }
  },
});

const SIGNATURES = [
  { mime: ['application/pdf'], bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { mime: ['image/png'], bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: ['image/jpeg', 'image/jpg'], bytes: [0xff, 0xd8, 0xff] },
];

/** True when the file's first bytes match its declared type. */
export function hasValidSignature(buffer, mimetype) {
  const sig = SIGNATURES.find((s) => s.mime.includes(mimetype));
  if (!sig || !buffer || buffer.length < sig.bytes.length) return false;
  return sig.bytes.every((b, i) => buffer[i] === b);
}

/**
 * Runs after multer: rejects (and deletes) uploads whose contents don't match
 * their declared type, so a renamed executable or HTML file can't be stored.
 */
export function verifyUploadSignature(req, res, next) {
  if (!req.file) return next();
  const filePath = req.file.path;
  try {
    const fd = fs.openSync(filePath, 'r');
    const head = Buffer.alloc(8);
    fs.readSync(fd, head, 0, 8, 0);
    fs.closeSync(fd);
    if (hasValidSignature(head, req.file.mimetype)) return next();
  } catch {
    // fall through to rejection
  }
  try {
    fs.unlinkSync(filePath);
  } catch {
    /* already gone */
  }
  res.status(400).json({ success: false, message: 'That file isn’t a valid PDF, JPG or PNG. Upload a photo or scan of the OR/CR.' });
}
