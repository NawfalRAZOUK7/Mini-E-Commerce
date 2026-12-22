import { describe, expect, it, vi } from 'vitest'

import { invoiceFilename, saveFile } from '../download'

describe('download', () => {
  it('names the invoice like the backend', () => {
    expect(invoiceFilename({ id: 42, createdAt: '2026-12-18T10:00:00.000Z' })).toBe(
      'FAC-2026-000042.pdf',
    )
  })

  it('saves a blob through a temporary link', () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:invoice')
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn<(url: string) => void>() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    saveFile(new Blob(['x']), 'FAC-2026-000042.pdf')

    expect(createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
    expect(document.querySelector('a[download]')).toBeNull()
    vi.unstubAllGlobals()
  })
})
