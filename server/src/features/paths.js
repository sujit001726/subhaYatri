// Folder paths used by the features.
// Public uploads live in server/uploads (served at /uploads). Licence photos and the OCR cache
// live in server/private, outside the public folder, so no URL trick can reach them.

import path from 'node:path'
import { fileURLToPath } from 'node:url'

const featuresFolder = path.dirname(fileURLToPath(import.meta.url))

export const SERVER_ROOT = path.resolve(featuresFolder, '..', '..')
export const UPLOADS_ROOT = path.join(SERVER_ROOT, 'uploads')
export const PRIVATE_ROOT = path.join(SERVER_ROOT, 'private')
export const LICENCE_FOLDER = path.join(PRIVATE_ROOT, 'licences')
export const OCR_CACHE_FOLDER = path.join(PRIVATE_ROOT, 'ocr-cache')
