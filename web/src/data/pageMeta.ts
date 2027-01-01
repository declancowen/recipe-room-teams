/** Read old cached HTML during rollout; only the new names are emitted by this build. */
export function pageMeta(name: string): Element | null {
  if (typeof document === 'undefined') return null
  return document.querySelector(`meta[name="${name}"]`) ?? document.querySelector(`meta[name="${name.replace(/^recipe-room-/, 'tuff-')}"]`)
}
