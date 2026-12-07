import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultUploadDirectory = path.resolve(__dirname, '../../uploads/website-content');

export const WEBSITE_UPLOAD_DIR = path.resolve(
  process.env.WEBSITE_UPLOAD_DIR || defaultUploadDirectory
);
