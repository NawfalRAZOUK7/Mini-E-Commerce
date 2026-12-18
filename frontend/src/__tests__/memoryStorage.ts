/**
 * In-memory localStorage for the tests. Node 26 defines its own global localStorage,
 * which is undefined without --localstorage-file and hides the jsdom one.
 * Usage: vi.stubGlobal('localStorage', memoryStorage())
 */
export function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key)
    },
    setItem: (key, value) => {
      data.set(key, String(value))
    },
  }
}
