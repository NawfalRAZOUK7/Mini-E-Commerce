/** Saves a Blob as a file, through a temporary link (works in every browser). */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  // Give the browser time to start the download before freeing the memory
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Same number as the backend: FAC-2026-000042. */
export function invoiceFilename(order: { id: number; createdAt: string }): string {
  const year = new Date(order.createdAt).getFullYear()
  return `FAC-${year}-${String(order.id).padStart(6, '0')}.pdf`
}
