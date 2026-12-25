import { BUCKET, SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from '../lib/supabase'

const URL_TTL = 60 * 60
const cache = new Map<string, { url: string; expires: number }>()

/** Temporary links for private files, cached so images don't reload on every render. */
export async function getSignedUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now()
  const missing = paths.filter((p) => (cache.get(p)?.expires ?? 0) < now)
  if (missing.length) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(missing, URL_TTL)
    if (error) throw error
    for (const item of data) {
      if (item.path && item.signedUrl)
        cache.set(item.path, { url: item.signedUrl, expires: now + (URL_TTL - 600) * 1000 })
    }
  }
  return Object.fromEntries(paths.flatMap((p) => (cache.has(p) ? [[p, cache.get(p)!.url]] : [])))
}

export const clearUrlCache = () => cache.clear()

/** XHR upload, because fetch cannot report upload progress. */
export async function uploadWithProgress(path: string, body: Blob, onProgress: (fraction: number) => void) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Your session has expired. Please log in again.')
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY)
    xhr.setRequestHeader('Content-Type', body.type)
    xhr.setRequestHeader('cache-control', 'max-age=3600')
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve()
      let message = `Upload failed (${xhr.status})`
      try { message = JSON.parse(xhr.responseText).message ?? message } catch { /* not JSON */ }
      reject(new Error(message))
    }
    xhr.onerror = () => reject(new Error('Network error. Check your connection and retry.'))
    xhr.ontimeout = () => reject(new Error('The upload timed out.'))
    xhr.timeout = 120_000
    xhr.send(body)
  })
}

let running: Promise<void> | null = null

/** Removes files whose database rows were deleted. Safe to call at any time. */
export function flushStorageCleanup(): Promise<void> {
  const run = async () => {
    for (;;) {
      const { data, error } = await supabase.from('storage_cleanup').select('id, storage_path').limit(100)
      if (error || !data?.length) return
      const paths = data.map((r) => r.storage_path as string)
      const removed = await supabase.storage.from(BUCKET).remove(paths)
      if (removed.error) return // stays queued; retried on the next app start
      paths.forEach((p) => cache.delete(p))
      const cleared = await supabase.from('storage_cleanup').delete().in('id', data.map((r) => r.id))
      if (cleared.error) return
    }
  }
  running = (running ?? Promise.resolve()).then(run).catch(() => {})
  return running
}
