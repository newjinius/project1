// Client-side image downscale + WebP encode before upload.
// Keeps Storage usage low: long edge capped at MAX_DIM, WebP q80 → ~150-250KB/photo.

export const MAX_DIM = 1600
export const WEBP_QUALITY = 0.8
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024 // reject absurdly large source files

export interface ResizedImage {
  blob: Blob
  width: number
  height: number
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 불러오지 못했어요')) }
    img.src = url
  })
}

/** Downscale (if needed) to MAX_DIM long edge and re-encode as WebP. */
export async function resizeImage(
  file: File,
  maxDim = MAX_DIM,
  quality = WEBP_QUALITY,
): Promise<ResizedImage> {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 첨부할 수 있어요')
  if (file.size > MAX_SOURCE_BYTES) throw new Error('이미지가 너무 커요 (25MB 이하)')

  const img = await loadImage(file)
  let { naturalWidth: width, naturalHeight: height } = img

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height)
    width = Math.round(width * ratio)
    height = Math.round(height * ratio)
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('이미지 처리를 지원하지 않는 환경이에요')
  ctx.drawImage(img, 0, 0, width, height)

  const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/webp', quality))
  if (!blob) throw new Error('이미지 변환에 실패했어요')

  return { blob, width, height }
}
