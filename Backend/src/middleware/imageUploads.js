import multer from 'multer';
import { ApiError } from '../utils/apiError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10, fields: 2, parts: 12 },
  fileFilter(_req, file, callback) {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new ApiError(400, 'Only JPEG, PNG, and WebP image files are supported.'));
    }
    return callback(null, true);
  },
});

export function parseImageUploads(req, res, next) {
  upload.array('images', 10)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Each image must be 5 MB or smaller.'
        : error.code === 'LIMIT_FILE_COUNT'
          ? 'Upload no more than 10 images at a time.'
          : error.message;
      return next(new ApiError(400, message));
    }
    return next(error);
  });
}
