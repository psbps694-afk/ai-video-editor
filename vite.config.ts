import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const iso = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
// MediaPipe's library sends usage logs to Google by default. This app promises no tracking, so that code is cut out here.
const noLogs = { name: 'no-usage-logs', enforce: 'pre' as const, transform(code: string, id: string) { if (!id.includes('tasks-vision')) return; const a = 'flush(t,e){if(this.error)'; if (!code.includes('odml.pa.googleapis.com')) return; if (!code.includes(a)) throw new Error('MediaPipe changed: check the usage-log removal'); return code.replace(a, 'flush(t,e){this.j=[];t?.();return;if(this.error)').replaceAll('https://odml.pa.googleapis.com/v1/log', 'about:blank') } }
export default defineConfig({ base: './', resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' } }, server: { headers: iso }, preview: { headers: iso }, plugins: [noLogs, react()], worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 6000, assetsInlineLimit: 2048 }, optimizeDeps: { exclude: ['@shiguredo/rnnoise-wasm', '@huggingface/transformers', 'onnxruntime-web'] } })
