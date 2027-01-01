/**
 * Only these product-named browser keys changed. Sessions, drafts, IndexedDB,
 * push registrations and all other keys keep their existing identities.
 * Keep legacy values during the rollback window; successful writes go to the
 * new key. Removing a value clears both so an old value cannot reappear.
 */
const legacyKey = (key: string): string | null =>
  key.startsWith('recipe-room:')
    ? `tuff:${key.slice('recipe-room:'.length)}`
    : key === 'recipe-room.setup-token'
      ? 'tuff.setup-token'
      : null

export function readStored(store: Storage, key: string): string | null {
  const current = store.getItem(key)
  if (current !== null) return current
  const before = legacyKey(key)
  const value = before ? store.getItem(before) : null
  if (value !== null) {
    try {
      store.setItem(key, value)
    } catch {
      /* A full store must still return the existing setting. */
    }
  }
  return value
}

export function removeStored(store: Storage, key: string): void {
  store.removeItem(key)
  const before = legacyKey(key)
  if (before) store.removeItem(before)
}
