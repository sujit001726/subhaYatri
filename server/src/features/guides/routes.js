// Guide routes: licence upload with OCR, profile edits, own profile, and the protected licence image.
// Licence images are private: only the guide who uploaded it and admins can open it.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import express from 'express'
import multer from 'multer'
import sharp from 'sharp'
import { query, pool } from '../../db.js'
import { requireLogin, requireRole } from '../../middleware/auth.js'
import { parsePositiveInt, parseIsoDate, createNotification, listAdminUserIds } from '../shared.js'
import { LICENCE_FOLDER } from '../paths.js'
import { preprocessImage, readText, extractLicenceDetails } from './ocr.js'

const router = express.Router()

const MAX_FILE_BYTES = 5 * 1024 * 1024
const FILE_EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }
const REAL_IMAGE_FORMATS = ['jpeg', 'png', 'webp']
const MAX_LANGUAGES = 10
const MAX_BIO_LENGTH = 1000

fs.mkdirSync(LICENCE_FOLDER, { recursive: true })

const upload = multer({
  storage: multer.diskStorage({
    destination: LICENCE_FOLDER,
    filename(request, file, callback) {
      // Random name, so file names cannot be guessed or collide
      const name = request.user.id + '-' + crypto.randomBytes(12).toString('hex') + FILE_EXTENSIONS[file.mimetype]
      callback(null, name)
    },
  }),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter(request, file, callback) {
    if (!FILE_EXTENSIONS[file.mimetype]) {
      return callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'licence'))
    }
    callback(null, true)
  },
})

// Runs multer and turns its errors into friendly 400 messages
function receiveLicence(request, response, next) {
  upload.single('licence')(request, response, (error) => {
    if (!error) {
      return next()
    }
    let message = 'The upload failed. Please try again.'
    if (error.code === 'LIMIT_FILE_SIZE') {
      message = 'The image must be 5 MB or smaller.'
    } else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Upload one JPG, PNG or WebP image in the "licence" field.'
    }
    response.status(400).json({ error: message, fields: { licence: message } })
  })
}

function deleteFileQuietly(filePath) {
  fs.unlink(filePath, () => {})
}

function toGuideProfile(row) {
  return {
    id: row.id,
    licenceNo: row.licence_no,
    licenceExpiry: row.licence_expiry_text,
    hasLicenceImage: Boolean(row.licence_image_path),
    languages: row.languages,
    experienceYears: row.experience_years,
    bio: row.bio,
    verificationStatus: row.verification_status,
    rejectionReason: row.rejection_reason,
    companyName: row.company_name || null,
  }
}

async function loadGuideByUser(userId) {
  const result = await query(
    `SELECT g.*, g.licence_expiry::text AS licence_expiry_text, c.name AS company_name FROM guides g
       LEFT JOIN companies c ON c.id = g.company_id
      WHERE g.user_id = $1`,
    [userId]
  )
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0]
}

router.post('/guide/licence', requireRole('guide'), receiveLicence, async (request, response) => {
  if (!request.file) {
    return response.status(400).json({ error: 'Choose a licence photo to upload.', fields: { licence: 'Required.' } })
  }
  const filePath = request.file.path

  // Check the file really is an image, whatever its declared type
  try {
    const metadata = await sharp(filePath).metadata()
    if (!REAL_IMAGE_FORMATS.includes(metadata.format)) {
      throw new Error('Not an allowed image')
    }
  } catch {
    deleteFileQuietly(filePath)
    return response.status(400).json({ error: 'The file is not a valid JPG, PNG or WebP image.', fields: { licence: 'Invalid image.' } })
  }

  // OCR is only a helper: if it fails the licence is still saved for the admin to read
  let rawText = ''
  let ocrFailed = false
  try {
    const cleanImage = await preprocessImage(filePath)
    rawText = await readText(cleanImage)
  } catch (error) {
    ocrFailed = true
    console.error('Licence OCR failed:', error.message)
  }
  const details = extractLicenceDetails(rawText)

  // The guide may correct what the OCR read (sent as form fields)
  let licenceNo = details.licenceNo
  if (typeof request.body.licenceNo === 'string' && request.body.licenceNo.trim()) {
    licenceNo = request.body.licenceNo.trim().toUpperCase().slice(0, 30)
  }
  let expiry = details.expiry
  if (request.body.expiry) {
    const typedExpiry = parseIsoDate(request.body.expiry)
    if (!typedExpiry) {
      deleteFileQuietly(filePath)
      return response.status(400).json({ error: 'Enter the expiry date as YYYY-MM-DD.', fields: { expiry: 'Invalid date.' } })
    }
    expiry = typedExpiry
  }

  // Licence numbers are unique, so do not take one that belongs to another guide
  const warnings = []
  if (licenceNo) {
    const taken = await query('SELECT id FROM guides WHERE licence_no = $1 AND user_id <> $2', [licenceNo, request.user.id])
    if (taken.rows.length > 0) {
      warnings.push('This licence number is already registered to another guide. An admin will check it.')
      licenceNo = null
    }
  }

  const relativePath = path.join('licences', request.file.filename).replace(/\\/g, '/')
  const existing = await loadGuideByUser(request.user.id)

  await query(
    `INSERT INTO guides (user_id, licence_no, licence_expiry, licence_image_path, ocr_text, verification_status)
     VALUES ($1, $2, $3, $4, $5, 'pending')
     ON CONFLICT (user_id) DO UPDATE SET
       licence_no = COALESCE(EXCLUDED.licence_no, guides.licence_no),
       licence_expiry = COALESCE(EXCLUDED.licence_expiry, guides.licence_expiry),
       licence_image_path = EXCLUDED.licence_image_path,
       ocr_text = EXCLUDED.ocr_text,
       verification_status = 'pending',
       verified_by = NULL,
       verified_at = NULL,
       rejection_reason = NULL`,
    [request.user.id, licenceNo, expiry, relativePath, rawText]
  )

  // Remove the old photo now that a new one is stored
  if (existing && existing.licence_image_path && existing.licence_image_path !== relativePath) {
    deleteFileQuietly(path.join(LICENCE_FOLDER, path.basename(existing.licence_image_path)))
  }

  for (const adminId of await listAdminUserIds()) {
    await createNotification(pool, adminId, 'Licence Awaiting Review', 'A guide uploaded a licence that needs review.', '/dashboard')
  }

  if (ocrFailed) {
    warnings.push('The text could not be read automatically. An admin will check the photo.')
  }

  response.status(201).json({
    ocr: {
      licenceNo: details.licenceNo,
      expiry: details.expiry,
      name: details.name,
      rawText,
    },
    status: 'pending',
    warnings,
  })
})

router.get('/guide/me', requireRole('guide'), async (request, response) => {
  const guide = await loadGuideByUser(request.user.id)
  if (!guide) {
    return response.json({
      guide: {
        id: null,
        licenceNo: null,
        licenceExpiry: null,
        hasLicenceImage: false,
        languages: [],
        experienceYears: 0,
        bio: null,
        verificationStatus: 'not_submitted',
        rejectionReason: null,
        companyName: null,
      },
    })
  }
  response.json({ guide: toGuideProfile(guide) })
})

router.patch('/guide/profile', requireRole('guide'), async (request, response) => {
  const body = request.body || {}
  const fields = {}

  const languages = []
  if (!Array.isArray(body.languages) || body.languages.length > MAX_LANGUAGES) {
    fields.languages = 'Send a list of up to ' + MAX_LANGUAGES + ' languages.'
  } else {
    for (const language of body.languages) {
      if (typeof language !== 'string' || !language.trim() || language.trim().length > 40) {
        fields.languages = 'Each language must be a short name.'
        break
      }
      languages.push(language.trim())
    }
  }
  const experienceYears = Number(body.experienceYears)
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 60) {
    fields.experienceYears = 'Experience must be a whole number of years from 0 to 60.'
  }
  let bio = ''
  if (body.bio !== undefined && body.bio !== null) {
    if (typeof body.bio !== 'string' || body.bio.length > MAX_BIO_LENGTH) {
      fields.bio = 'The bio can be at most ' + MAX_BIO_LENGTH + ' characters.'
    } else {
      bio = body.bio.trim()
    }
  }
  if (Object.keys(fields).length > 0) {
    return response.status(400).json({ error: 'Please check the highlighted fields.', fields })
  }

  await query(
    `INSERT INTO guides (user_id, languages, experience_years, bio)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       languages = EXCLUDED.languages,
       experience_years = EXCLUDED.experience_years,
       bio = EXCLUDED.bio`,
    [request.user.id, languages, experienceYears, bio || null]
  )
  const guide = await loadGuideByUser(request.user.id)
  response.json({ guide: toGuideProfile(guide) })
})

// The licence photo, for its owner or an admin only
router.get('/guide/licence/:guideId/image', requireLogin, async (request, response) => {
  const guideId = parsePositiveInt(request.params.guideId)
  if (!guideId) {
    return response.status(400).json({ error: 'Invalid guide id.' })
  }
  const result = await query('SELECT user_id, licence_image_path FROM guides WHERE id = $1', [guideId])
  if (result.rows.length === 0 || !result.rows[0].licence_image_path) {
    return response.status(404).json({ error: 'No licence image found.' })
  }
  const guide = result.rows[0]
  if (request.user.role !== 'admin' && request.user.id !== guide.user_id) {
    return response.status(403).json({ error: 'You do not have access to this.' })
  }

  // Only ever serve files from the licence folder
  const filePath = path.join(LICENCE_FOLDER, path.basename(guide.licence_image_path))
  if (!fs.existsSync(filePath)) {
    return response.status(404).json({ error: 'No licence image found.' })
  }
  response.set('Cache-Control', 'private, no-store')
  response.sendFile(filePath)
})

export default router
