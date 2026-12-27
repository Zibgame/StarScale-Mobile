# Home-screen widgets

32 widgets for ONE shop each, in three sizes, six styles and five colours. Chosen by the owner in Claude Design ("Widgets StarScale").

- `web/engine.js`: every drawing, in canvas and WebGL. `gallery.html` shows them alive (GalleryActivity); `film.html` films them for the home screen (Studio.kt), where nothing can run: 24 pictures at rest, 18 for a touch, in a loop without a seam (`BAKE`, `LP`).
- `web/words.js`: all the texts, in the six languages of the app. A new text goes there, never in the engine.
- `Shelf.kt`: what each widget shows, the encrypted key of the account, the figures (one file per shop, never in a backup). `Scene.kt`: which film a widget needs and how it is played. `Widgets.kt`: the providers, the touches, the half-hourly reading.
- The figures come from `/api/mobile/v1/widget?shop=&tz=` (StarScale repo, `widget-data.ts`). Nothing is invented: what is not known is null and the widget says so.
- A film is made again only when its figures, look or size changed (`mark`). Raise `VERSION` in `Scene.kt` when the drawings change.
- `StarScaleToday` is the name of the first widget (1.0): it is now the wide one, so that a widget already placed is not lost. Never rename it.
- A touch plays the widget; a second one while it plays opens the app. Amounts that were hidden cover themselves again after a few seconds.
- `demo/demo.json` (made-up figures) is packed only when `STARSCALE_PREVIEW=1`.
