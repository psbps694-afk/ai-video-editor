# Study of CapCut and VN (public store pages and guides only)
No code, names, logos, templates, assets or screens were copied. Tap counts for other apps are estimates from public guides, not measured on a phone.

| Job | Usual way in such apps | Taps there (about) | Taps in Taiyar |
|---|---|---|---|
| Full edit: cuts, colour, captions, music, titles | do each by hand, or pick a template | 40+ | 4 (choose video, pick it, style, Edit) |
| Auto captions | Text > Auto captions > language > Start | 5 | 0 (part of the edit) |
| Remove silence | select clip, open tool, confirm | 4 to 5 | 0, or 1 later |
| Change caption colour | select, Edit, Style, colour, tick | 5 | type "captions yellow", or 2 taps |
| Lower the music | select music, Volume, drag, tick | 4 | type "music kam karo", or 2 taps |
| Blur background | select, Cutout, background, blur | 5 | 2 |
| Fit another size | Ratio, choose, fix each clip | 3+ | 2 (clips refit by themselves) |

| Feature | What it does | How it is built here, free |
|---|---|---|
| Multi-track timeline | clips, overlays, text, sound | own React timeline |
| Preview and export | same picture in both | one WebGL2 renderer, WebCodecs, Mediabunny |
| Speed curve, reverse, freeze | time effects | own time maths, own pitch-safe stretch (WSOLA) |
| LUT and .cube import | colour looks | own 25 looks as 3D textures |
| Auto captions | words with times | Whisper base with Hindi-trained weights, Transformers.js |
| Background removal, text behind person | cut out a person | MediaPipe selfie model |
| Face follow | keeps the face in frame | MediaPipe face model, own smoothing |
| Green screen, masks, blend | compositing | own shaders |
| Clean voice, ducking, loudness | sound engineering | RNNoise, Web Audio, own loudness meter and limiter |
| Beat cut | cuts on the music beat | own beat finder |

## Tools that were changed, and why
- WebGPU speech: not used. The normal WebAssembly version is half the size and works on more phones.
- Plain small Whisper models: replaced for Hindi, because they translated Hindi into English in tests.
- MediaPipe usage logging to Google: removed from the build, because the app promises no tracking.
- The browser's own AAC encoder: missing in some browsers, so a free built-in encoder takes over.
