import { networkInterfaces } from 'node:os'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

/** The address other devices on your Wi-Fi can use. Virtual adapters are skipped. */
function lanIp() {
  const found = Object.entries(networkInterfaces())
    .filter(([name]) => !/vethernet|virtual|vmware|vbox|wsl|docker|tailscale|vpn|^(tun|utun|br-)/i.test(name))
    .flatMap(([, list]) => list ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => a.address)
  return found.find((a) => a.startsWith('192.168.')) ?? found[0] ?? ''
}

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss(), basicSsl()], // HTTPS for dev and preview, so phone cameras work
  server: { host: true },
  preview: { host: true },
  define: { __LAN_IP__: JSON.stringify(command === 'serve' ? lanIp() : '') },
}))
