import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Keep the LAN-facing assets separate from the desktop renderer and its preload API.
export default defineConfig({
  root: resolve('src/renderer'),
  plugins: [react()],
  publicDir: false,
  build: {
    outDir: resolve('out/companion'),
    emptyOutDir: true,
    rollupOptions: { input: resolve('src/renderer/companion.html') }
  }
})
