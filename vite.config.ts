import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 6000, assetsInlineLimit: 2048 }, optimizeDeps: { exclude: ['@shiguredo/rnnoise-wasm'] } })
