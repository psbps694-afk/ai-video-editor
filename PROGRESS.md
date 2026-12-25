# Progress
## Done
Import, AI analysis, auto edit, five styles, captions (Hindi, Hinglish, English), all manual tools, typed commands, optional AI keys, export (720p, 1080p, 4K where supported), title/tags/thumbnails, offline use, autosave, Hindi and English screens.
Tests passing on 25 Dec 2026 in Chrome at phone size: 66 manual-tool tests (each with undo and redo), 15 hard cases, 52 typed commands, preview against export.
Also: 37 built-in fonts, 36 ready letter styles for captions and text, own TTF/OTF font import (70 manual tests pass).
## Not done / not tested
- Real iPhone Safari and a real low-memory Android phone
- Real AI company replies (only faked replies were tested; no key was available)
- 4K export was offered by the test browser but not run
## Mistakes found and fixed
1. Hindi was translated to English by the small Whisper model: built two Hindi models
2. Google usage logging inside MediaPipe: removed
3. Titles covered slides: slide videos get an intro card and bottom captions
4. Name strip and captions covered the face: they now avoid it
5. Small faces were missed: the picture is searched in overlapping squares
6. A rewritten caption could lose a word at a cut
7. Panels hid the picture: the picture now shrinks above them
8. Single leftover caption words: words are shared evenly
9. A tiny silent piece stayed before a removed "um"
10. Cancelled imports left hidden projects and used storage
11. Vertical captions sat under the Reels buttons: raised
12. Phones that never close the tab would keep an old version: updates now apply on the home screen
13. Restyling had no quick undo: added
14. WhatsApp/Instagram inside-browsers fail quietly: a clear message is shown
15. Rows of buttons were squashed in the Captions and Export screens: fixed
16. Design was too busy: new simple look, six main buttons, style picture grid, green accent
17. Style screen ran off the edge on 320 px phones: fixed
## Next step
1. Test on a real iPhone and a cheap Android phone  2. Video stabiliser  3. Hold to see before/after  4. Save your own style
