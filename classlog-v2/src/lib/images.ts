export const ACCEPT = 'image/jpeg,image/png,image/webp'
const TYPES = ACCEPT.split(',')
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_SOURCE_BYTES = 30 * 1024 * 1024
const MAX_EDGE = 2600 // still sharp for handwriting when zoomed

export function validateImage(file: File): string | null {
  if (!TYPES.includes(file.type)) return `${file.name}: only JPG, PNG and WEBP photos are supported.`
  if (file.size === 0) return `${file.name}: the file is empty.`
  if (file.size > MAX_SOURCE_BYTES) return `${file.name}: the file is larger than 30 MB.`
  return null
}

/** Shrinks large camera photos so uploads are quick and stay under the storage limit. */
export async function prepareImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image could not be read. It may be damaged.')
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= 2 * 1024 * 1024) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // transparent PNGs would otherwise turn black as JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88))
  const result = blob && (scale < 1 || blob.size < file.size) ? blob : file
  if (result.size > MAX_UPLOAD_BYTES) throw new Error('This photo is larger than 10 MB.')
  return result
}
