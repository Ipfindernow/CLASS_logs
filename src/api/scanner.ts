import { supabase } from '../lib/supabase'

export async function scan<T = object>(action: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke('scan', { body: { action, ...body } })
  if (error) {
    const detail = await error.context?.json?.().catch(() => null)
    const status: number | undefined = error.context?.status
    const reason = detail?.error
      ?? (status === 404 ? 'The scan function is not deployed to your Supabase project. Run: npm run deploy:scan -- --project-ref YOUR_REF'
        : status ? `The scanner service returned error ${status}: ${detail?.message ?? 'check the function logs.'}`
        : 'Cannot reach the scanner service. Check your internet connection, VITE_SUPABASE_URL, and that the scan function is deployed.')
    throw new Error(reason)
  }
  return data as T
}

export function putWithProgress(url: string, blob: Blob, onProgress: (f: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('PUT', url)
    x.setRequestHeader('Content-Type', blob.type)
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error('Upload failed.')))
    x.onerror = x.ontimeout = () => reject(new Error('Network error.'))
    x.timeout = 120_000
    x.send(blob)
  })
}
