import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * build 時產生 service worker：安裝時存下全部檔案，之後不用網路也能開。
 * 快取名稱是檔案內容的 hash，重新部署後會下載新版本，等舊頁面全部關掉再換上。
 * 不搶先換（skipWaiting），否則開著的舊頁面會讀不到舊檔案。
 */
export function offline(): Plugin {
  let publicDir = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const hash = createHash('sha256')
        for (const file of Object.values(bundle)) {
          hash.update(file.fileName).update(file.type === 'chunk' ? file.code : file.source)
        }
        const publicFiles = readdirSync(publicDir).filter((name) => !name.startsWith('.'))
        for (const name of publicFiles) hash.update(name).update(readFileSync(join(publicDir, name)))

        const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles]
        const version = hash.digest('hex').slice(0, 12)
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(version, files) })
      },
    },
  }
}

const serviceWorker = (version: string, files: string[]) => `
const PREFIX = 'interview-drill-'
const CACHE = PREFIX + '${version}'
const FILES = ${JSON.stringify(files)}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))),
      ),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(request.mode === 'navigate' ? './' : request, { ignoreVary: true }))
      .then((hit) => hit ?? fetch(request)),
  )
})
`
