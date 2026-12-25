declare const __LAN_IP__: string

const isLocal = (host: string) => ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(host)

/** Base address for QR codes. Never a loopback address. */
export function publicUrl(): string {
  const configured = import.meta.env.VITE_PUBLIC_URL
  const url = new URL(configured || location.origin)
  if (isLocal(url.hostname) && __LAN_IP__) url.hostname = __LAN_IP__
  if (isLocal(url.hostname)) throw new Error('No network address found. Connect to Wi-Fi and restart, or set VITE_PUBLIC_URL.')
  if (url.protocol !== 'https:') throw new Error('Phone scanning needs HTTPS. Restart with npm run dev and open the https:// address.')
  return url.origin
}
