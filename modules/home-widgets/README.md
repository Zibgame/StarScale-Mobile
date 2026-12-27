# Home-screen widgets

32 widgets for ONE shop each, in three sizes, six styles and five colours. Chosen by the owner in Claude Design ("Widgets StarScale").

- `web/engine.js`: every drawing, in canvas and WebGL. `gallery.html` shows them alive (GalleryActivity); `film.html` films them for the home screen (Studio.kt), where nothing can run: 12, 20 or 30 pictures at rest and 20 or 30 for a touch, in a loop without a seam (`BAKE`, `LP`); the home screen fades from one to the next. Every step of a drawing counts time (`DT`), never drawings.
- `web/words.js`: all the texts, in the six languages of the app. A new text goes there, never in the engine.
- `Shelf.kt`: what each widget shows, the encrypted key of the account, the figures (one file per shop, never in a backup). `Scene.kt`: which film a widget needs and how it is played. `Widgets.kt`: the providers, the touches, the half-hourly reading.
- The figures come from `/api/mobile/v1/widget?shop=&tz=` (StarScale repo, `widget-data.ts`). Nothing is invented: what is not known is null and the widget says so.
- **How it moves** (`strips.py` writes the layouts): all the pictures are on one sheet that slides behind the card, with a second sheet fading over it. Never a ViewFlipper: each picture made the whole home screen lay itself out again, 58 % of a core on a Galaxy A15 with four widgets, even out of sight; now 20 % out of sight and no picture drawn, 0 in another app.
- A film is made again only when its figures, look or size changed (`mark`). Raise `VERSION` in `Scene.kt` when the drawings change.
- `StarScaleToday` is the name of the first widget (1.0): it is now the wide one, so that a widget already placed is not lost. Never rename it.
- A touch plays the widget and never opens the app, except for the few in `OPENS` (Scene.kt) and those with nothing to play. Amounts that were hidden cover themselves again after a few seconds.
- A widget just added shows the picture of the gallery at once (`first.pic`), and is filmed before the others.
- `demo/demo.json` (made-up figures) is packed only when `STARSCALE_PREVIEW=1`.
