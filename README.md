# Taiyar (तैयार): free AI video editor for phones

Choose a video (up to 2 minutes), pick a style, and get a finished edit. Then change anything by hand or by typing.
Everything runs on the phone. No account, no server, no watermark, no tracking.

**Live app:** https://psbps694-afk.github.io/ai-video-editor/

## Publish it free, using only a phone
1. Open the repository on GitHub, then **Settings > Pages**.
2. Under **Source**, choose **GitHub Actions**.
3. Open the **Actions** tab, tap **Publish to GitHub Pages**, then **Run workflow**. After about 2 minutes the link above works.
Every later change to `main` is published by itself.

## For developers
`npm ci`, `npm run dev`, `npm run build`. Tests need a built `dist`, `node tests/serve.mjs`, Playwright and the sample videos (see `tests/`).
`tools/make_audio.py` makes all music and effects. `tools/make_speech_models.py` makes the two Hindi speech models.

- [PROGRESS.md](PROGRESS.md): done, not done, mistakes, next step
- [docs/RESEARCH.md](docs/RESEARCH.md): study of CapCut and VN, taps, how each part is built
- [docs/LICENCES.md](docs/LICENCES.md): every licence
