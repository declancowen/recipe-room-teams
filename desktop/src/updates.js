import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFileSync } from 'node:fs'
const metadata = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const source = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/.exec(metadata.repository?.url ?? '')
if (!source) throw Error('Set desktop/package.json repository to the public GitHub repository.')
if (!/^[A-Z0-9]{10}$/.test(metadata.releaseTeamId || '')) throw Error('Set the public release team in desktop/package.json.')
export const releaseRepository = `${source[1]}/${source[2]}`
const RELEASES = `https://api.github.com/repos/${releaseRepository}/releases`
const DOWNLOAD = `https://github.com/${releaseRepository}/releases/download/`
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const parts = (v) => (typeof v === 'string' && stable.test(v) ? v.split('.').map(Number) : null)
function newer(a, b) {
  const x = parts(a),
    y = parts(b)
  if (!x || !y || [...x, ...y].some((n) => !Number.isSafeInteger(n))) return false
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}
function desktopRelease(rows, current) {
  return (
    rows
      .filter(
        (r) =>
          !r.draft &&
          !r.prerelease &&
          typeof r.tag_name === 'string' &&
          r.tag_name.startsWith('desktop-v') &&
          newer(r.tag_name.slice(9), current) &&
          Array.isArray(r.assets) &&
          r.assets.some((a) => a.name === 'latest-mac.yml'),
      )
      .sort((a, b) => (newer(a.tag_name.slice(9), b.tag_name.slice(9)) ? -1 : 1))[0] ?? null
  )
}
export function validUpdate(info, version, current) {
  return (
    info?.version === version &&
    newer(version, current) &&
    Array.isArray(info.files) &&
    info.files.length > 0 &&
    info.files.every(
      (f) =>
        f &&
        typeof f.url === 'string' &&
        /^[A-Za-z0-9_.-]+\.(zip|dmg)$/.test(f.url) &&
        typeof f.sha512 === 'string' &&
        /^[A-Za-z0-9+/]{86}==$/.test(f.sha512),
    )
  )
}
export async function signedMac(appPath, run = promisify(execFile)) {
  try {
    await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', appPath])
    const { stderr } = await run('/usr/bin/codesign', ['--display', '--verbose=4', appPath])
    return (
      /^Authority=Developer ID Application:/m.test(stderr) &&
      stderr.split(/\r?\n/).includes(`TeamIdentifier=${metadata.releaseTeamId}`) &&
      /^Identifier=co\.cowen\.reciperoom$/m.test(stderr)
    )
  } catch {
    return false
  }
}

// Owns discovery and user consent. electron-updater owns metadata parsing,
// architecture selection and SHA-512 checks; Squirrel.Mac owns signature
// validation against the installed app after explicit restart consent, before
// the final text save and quit. Preparing Squirrel earlier could arm an update
// for an ordinary quit even if the person chose Later.
export class Updates {
  constructor({ updater, nativeUpdater, version, enabled, request = fetch, changed = () => {}, restart }) {
    Object.assign(this, { updater, nativeUpdater, version, enabled, request, changed, restart })
    this.state = enabled ? 'idle' : 'unsigned'
    this.selected = null
    this.nativeReady = null
    this.percent = 0
    this.failedAt = null
    updater.autoDownload = false
    updater.autoInstallOnAppQuit = false
    updater.allowDowngrade = false
    updater.allowPrerelease = false
    updater.logger = { info() {}, warn() {}, error() {} }
    updater.on('error', () => {
      this.nativeReady = null
      this.set('failed')
    })
    updater.on('update-not-available', () => this.set('current'))
    updater.on('update-available', (info) => {
      if (!this.selected || !validUpdate(info, this.selected, this.version)) return this.set('failed')
      this.percent = 0
      this.set('available')
      void updater.downloadUpdate().catch(() => this.set('failed'))
    })
    updater.on('download-progress', (progress) => {
      if (!['available', 'downloading'].includes(this.state) || !Number.isFinite(progress?.percent)) return
      const percent = Math.min(100, Math.max(0, Math.floor(progress.percent)))
      // Whole steps, and only forward: at most a hundred and one messages for a
      // download, also when a partial one starts again from nothing.
      if (this.state === 'downloading' && percent <= this.percent) return
      this.percent = percent
      this.set('downloading')
    })
    updater.on('update-downloaded', (info) => {
      if (!['available', 'downloading'].includes(this.state) || !validUpdate(info, this.selected, this.version)) return this.set('failed')
      this.set('ready')
    })
  }
  set(state) {
    // Where it went wrong, for the words: looking, fetching or installing.
    if (state === 'failed' && this.state !== 'failed')
      this.failedAt = ['ready', 'verifying', 'restarting'].includes(this.state)
        ? 'install'
        : ['available', 'downloading'].includes(this.state)
          ? 'download'
          : 'check'
    this.state = state
    this.changed(state)
  }
  // All a page is told: never an address, a file's path or an error's text.
  get status() {
    return {
      state: this.state,
      version: ['available', 'downloading', 'ready', 'verifying', 'restarting'].includes(this.state) ? this.selected : null,
      percent: this.state === 'downloading' ? this.percent : null,
      failedAt: this.state === 'failed' ? this.failedAt : null,
    }
  }
  async check() {
    if (!this.enabled || !['idle', 'current', 'failed'].includes(this.state)) return this.state
    this.set('checking')
    try {
      // Server releases use vX.Y.Z in this same repo. The stock GitHub
      // provider's /latest would select those. Discover desktop-v tags,
      // then let electron-updater read that release's normal metadata.
      const rows = []
      for (let page = 1; page <= 3; page++) {
        const r = await this.request(`${RELEASES}?per_page=100&page=${page}`, {
          headers: { accept: 'application/vnd.github+json' },
          signal: AbortSignal.timeout(15_000),
          redirect: 'error',
        })
        if (!r.ok) throw Error('release feed unavailable')
        const items = await r.json()
        if (!Array.isArray(items)) throw Error('invalid release feed')
        rows.push(...items)
        if (items.length < 100) break
      }
      const release = desktopRelease(rows, this.version)
      if (!release) {
        this.set('current')
        return this.state
      }
      this.selected = release.tag_name.slice(9)
      this.updater.setFeedURL({ provider: 'generic', url: `${DOWNLOAD}${release.tag_name}/`, useMultipleRangeRequest: false })
      await this.updater.checkForUpdates()
    } catch {
      this.set('failed')
    }
    return this.state
  }
  async install() {
    if (this.state !== 'ready') return false
    this.set('verifying')
    try {
      // autoInstallOnAppQuit=false keeps Squirrel unarmed until this explicit
      // install request. Save words after verification, including any typed
      // while the native signature check was in progress.
      await this.prepareNative()
      if (this.state !== 'verifying') return false
      this.set('restarting')
      const left = await this.restart(() => {
        if (this.state !== 'restarting') throw Error('Update validation was lost while saving text.')
        this.updater.quitAndInstall()
      })
      // The text could not be kept, so the app stayed: still ready to try.
      if (!left && this.state === 'restarting') this.set('ready')
      return left
    } catch {
      this.set('failed')
      return false
    }
  }
  prepareNative() {
    if (this.nativeReady === this.selected && this.selected) return Promise.resolve()
    return new Promise((resolve, reject) => {
      if (!this.nativeUpdater) return reject(Error('Native update validation is unavailable.'))
      const finish = (error) => {
        clearTimeout(timer)
        this.nativeUpdater.removeListener('update-downloaded', ready)
        this.nativeUpdater.removeListener('error', failed)
        if (error) reject(error)
        else {
          this.nativeReady = this.selected
          resolve()
        }
      }
      const ready = () => finish()
      const failed = () => finish(Error('Native update validation failed.'))
      const timer = setTimeout(failed, 15 * 60_000)
      timer.unref?.()
      this.nativeUpdater.once('update-downloaded', ready)
      this.nativeUpdater.once('error', failed)
      try {
        this.nativeUpdater.checkForUpdates()
      } catch {
        failed()
      }
    })
  }
}

// What a page may ask of the updater: three questions that take nothing, each
// answered to the app's own page alone. `seen` hears that a page shows updates.
export function updateRequests(updates, trusted, seen = () => {}) {
  return {
    'recipe-room:update-state': (event) => {
      if (!trusted(event)) return null
      seen()
      return updates.status
    },
    'recipe-room:update-check': (event) => {
      if (!trusted(event)) return false
      void updates.check()
      return true
    },
    'recipe-room:update-install': (event) => (trusted(event) ? updates.install() : false),
  }
}
