export interface DetectedFileType {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'
  format: 'jpg' | 'png' | 'webp' | 'pdf'
  resourceType: 'image' | 'raw'
}

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const PDF_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d] // %PDF-

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false
  return bytes.every((byte, index) => buffer[index] === byte)
}

/**
 * Detects a file's true type from its leading magic bytes rather than trusting
 * the filename extension or client-supplied Content-Type.
 */
export function detectFileSignature(buffer: Buffer): DetectedFileType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', format: 'jpg', resourceType: 'image' }
  }
  if (startsWith(buffer, PNG_HEADER)) {
    return { mimeType: 'image/png', format: 'png', resourceType: 'image' }
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', format: 'webp', resourceType: 'image' }
  }
  if (startsWith(buffer, PDF_HEADER)) {
    return { mimeType: 'application/pdf', format: 'pdf', resourceType: 'raw' }
  }
  return null
}

/** Sanitizes an original filename for metadata storage. */
export function sanitizeFileName(name: string): string {
  const base = name.replace(/[/\\]/g, '_').replace(/[^\w.\- ]+/g, '').trim()
  return (base || 'file').slice(0, 120)
}
