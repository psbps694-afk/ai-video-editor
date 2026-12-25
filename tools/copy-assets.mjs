// Copies the free fonts and AI runtime files from npm packages into the project, so the site never needs an outside CDN.
import fs from 'node:fs'; import path from 'node:path'
const nm = p => path.join('node_modules', p), cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b) }
const F = [['Poppins', 'poppins', [500, 700, 800], 1], ['Anton', 'anton', [400], 0], ['Bebas Neue', 'bebas-neue', [400], 0], ['Playfair Display', 'playfair-display', [600, 800], 0], ['Baloo 2', 'baloo-2', [600, 800], 1], ['Mukta', 'mukta', [500, 800], 1], ['Teko', 'teko', [600], 1], ['Rozha One', 'rozha-one', [400], 1], ['Kalam', 'kalam', [700], 1], ['Noto Sans Devanagari', 'noto-sans-devanagari', [500, 800], 1]]
const DEVA = 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+20F0,U+25CC,U+A830-A839,U+A8E0-A8FF', LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-200B,U+2010-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
let css = '/* made by tools/copy-assets.mjs */\n'
const face = (fam, wt, file, range) => { cp(nm(file), 'public/fonts/' + path.basename(file)); css += `@font-face{font-family:'${fam}';font-weight:${wt};font-display:swap;src:url('/fonts/${path.basename(file)}') format('woff2');unicode-range:${range}}\n` }
for (const [fam, id, ws, deva] of F) for (const w of ws) { face(fam, w, `@fontsource/${id}/files/${id}-latin-${w}-normal.woff2`, LATIN); if (deva) face(fam, w, `@fontsource/${id}/files/${id}-devanagari-${w}-normal.woff2`, DEVA) }
const A = '@fontsource-variable/anek-devanagari/files/anek-devanagari-'
face('Anek', '100 800', A + 'latin-wght-normal.woff2', LATIN); face('Anek', '100 800', A + 'devanagari-wght-normal.woff2', DEVA)
fs.writeFileSync('src/fonts.css', css)
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) cp(nm('@mediapipe/tasks-vision/wasm/' + f), 'public/vision/' + f)
for (const f of (fs.existsSync('tools/ort-files.json') ? JSON.parse(fs.readFileSync('tools/ort-files.json', 'utf8')) : ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])) cp(nm('onnxruntime-web/dist/' + f), 'public/ort/' + f)
console.log('assets copied')
