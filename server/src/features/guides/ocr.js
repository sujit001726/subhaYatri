// Reads a guide licence photo: sharp cleans the image, tesseract.js reads the text,
// and regular expressions pull out the licence number, expiry date and name.
// The OCR only helps the admin; an admin still approves or rejects every licence.

import fs from 'node:fs'
import sharp from 'sharp'
import { createWorker } from 'tesseract.js'
import { OCR_CACHE_FOLDER } from '../paths.js'

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

// One worker is created on first use and then reused for every upload
let workerPromise = null

function getWorker() {
  if (!workerPromise) {
    fs.mkdirSync(OCR_CACHE_FOLDER, { recursive: true })
    workerPromise = createWorker('eng', 1, { cachePath: OCR_CACHE_FOLDER })
    workerPromise.catch(() => {
      // Let the next upload try again (for example after the network comes back)
      workerPromise = null
    })
  }
  return workerPromise
}

// Greyscale, stretch the contrast and make the image 1800 px wide, which suits tesseract
export async function preprocessImage(filePath) {
  return sharp(filePath)
    .rotate()
    .greyscale()
    .normalise()
    .resize({ width: 1800 })
    .png()
    .toBuffer()
}

export async function readText(imageBuffer) {
  const worker = await getWorker()
  const result = await worker.recognize(imageBuffer)
  return result.data.text || ''
}

function pad(number) {
  return String(number).padStart(2, '0')
}

// Makes 'YYYY-MM-DD' from parts, or null when the date is not real or not in a sensible range
function buildDate(year, month, day) {
  if (year < 2000 || year > 2060 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }
  const iso = year + '-' + pad(month) + '-' + pad(day)
  const date = new Date(iso + 'T00:00:00Z')
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    return null
  }
  return iso
}

// Finds every date in a piece of text, in the formats licences usually use
function findDates(text) {
  const dates = []

  // 2027-08-31 or 2027/08/31
  for (const match of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const date = buildDate(Number(match[1]), Number(match[2]), Number(match[3]))
    if (date) {
      dates.push(date)
    }
  }
  // 31-08-2027 or 31/08/2027 (day first)
  for (const match of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/g)) {
    const date = buildDate(Number(match[3]), Number(match[2]), Number(match[1]))
    if (date) {
      dates.push(date)
    }
  }
  // 31 Aug 2027 or 31 August 2027
  for (const match of text.matchAll(/\b(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})\b/g)) {
    const month = MONTHS[match[2].toLowerCase()]
    if (month) {
      const date = buildDate(Number(match[3]), month, Number(match[1]))
      if (date) {
        dates.push(date)
      }
    }
  }
  return dates
}

export function extractLicenceDetails(rawText) {
  const text = rawText.replace(/\r/g, '')
  const details = { licenceNo: null, expiry: null, name: null }

  // Licence number: "TG-12345" style first, then a number after the word licence, then any long number
  const prefixed = text.match(/\b(TG|TL|TGL|NTB)\s*[-/.:]?\s*(\d{3,6})\b/i)
  if (prefixed) {
    details.licenceNo = prefixed[1].toUpperCase() + '-' + prefixed[2]
  } else {
    const labelled = text.match(/licen[cs]e\s*(?:no|number|#)?\.?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-/]{3,15})/i)
    if (labelled && /\d/.test(labelled[1])) {
      details.licenceNo = labelled[1].toUpperCase()
    } else {
      for (const match of text.matchAll(/\b\d{4,7}\b/g)) {
        const number = Number(match[0])
        // Skip values that look like years
        if (number < 1900 || number > 2100) {
          details.licenceNo = match[0]
          break
        }
      }
    }
  }

  // Expiry: a date on a line that mentions expiry or validity, otherwise the latest date found
  const lines = text.split('\n')
  for (const line of lines) {
    if (/expir|exp\.|valid\s*(till|until|upto|up to|to)|validity/i.test(line)) {
      const lineDates = findDates(line)
      if (lineDates.length > 0) {
        details.expiry = lineDates[lineDates.length - 1]
        break
      }
    }
  }
  if (!details.expiry) {
    const allDates = findDates(text)
    if (allDates.length > 0) {
      allDates.sort()
      details.expiry = allDates[allDates.length - 1]
    }
  }

  // Name: the text after "Name:" on the same line
  const nameMatch = text.match(/name\s*[:\-.]?\s*([A-Za-z][A-Za-z .']{2,60})/i)
  if (nameMatch) {
    details.name = nameMatch[1].replace(/\s+/g, ' ').trim()
  }

  return details
}
