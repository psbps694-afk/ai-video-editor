import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const iso = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
export default defineConfig({ base: './', resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' } }, server: { headers: iso }, preview: { headers: iso }, plugins: [react()], worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 6000, assetsInlineLimit: 2048 }, optimizeDeps: { exclude: ['@shiguredo/rnnoise-wasm', '@huggingface/transformers', 'onnxruntime-web'] } })
