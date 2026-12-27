import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import { sendError } from '../utils/response.js'

const imageExtensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

const defaultCropImageDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../uploads')
export const cropImageDirectory = process.env.CROP_IMAGE_DIRECTORY
  ? resolve(process.env.CROP_IMAGE_DIRECTORY)
  : defaultCropImageDirectory
export const maxCropImages = 5

const parseImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: maxCropImages },
  fileFilter(_request, file, callback) {
    if (!Object.hasOwn(imageExtensions, file.mimetype)) {
      const error = new Error('Upload JPEG, PNG, or WebP images only')
      error.statusCode = 415
      return callback(error)
    }
    return callback(null, true)
  },
}).array('images', maxCropImages)

export function receiveCropImages(request, response, next) {
  parseImages(request, response, (error) => {
    if (error) {
      if (!error.statusCode) error.statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      return next(error)
    }
    return next()
  })
}

function hasMatchingImageSignature(file) {
  const bytes = file.buffer
  if (file.mimetype === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (file.mimetype === 'image/png') {
    return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  }
  return (
    file.mimetype === 'image/webp' &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
}

export async function persistCropImages(request, response, next) {
  const files = request.files || []
  if (files.length === 0) return sendError(response, 400, 'Select at least one image to upload')
  if (files.some((file) => !hasMatchingImageSignature(file))) {
    return sendError(response, 415, 'One or more files are not valid JPEG, PNG, or WebP images')
  }

  const savedUrls = []
  try {
    await mkdir(cropImageDirectory, { recursive: true })
    for (const file of files) {
      const filename = `${randomUUID()}${imageExtensions[file.mimetype]}`
      await writeFile(join(cropImageDirectory, filename), file.buffer, { flag: 'wx' })
      savedUrls.push(`/uploads/${filename}`)
    }
    request.savedCropImageUrls = savedUrls
    return next()
  } catch (error) {
    await removeCropImageFiles(savedUrls)
    return next(error)
  }
}

export async function removeCropImageFiles(imageUrls) {
  for (const imageUrl of imageUrls) {
    const filename = imageUrl.split('/').pop()
    if (!filename || filename !== imageUrl.replace('/uploads/', '')) continue
    await unlink(join(cropImageDirectory, filename)).catch((error) => {
      if (error.code !== 'ENOENT') throw error
    })
  }
}

export function isOwnedCropImagePath(filename) {
  return (
    /^[\da-f-]{36}\.(jpg|png|webp)$/.test(filename) && extname(filename) === `.${filename.split('.').pop()}`
  )
}
