package app.starscale.widgets

import android.content.Intent
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the app tells its widgets: who is signed in, and when to look again. */
class HomeWidgetsModule : Module() {
  private val context get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("HomeWidgets")
    AsyncFunction("connect") { token: String, api: String, language: String, shop: String -> Shelf.connect(context, token, api, language, shop); WidgetJobs.now(context) }
    AsyncFunction("disconnect") { -> Shelf.forget(context); WidgetJobs.now(context) }
    AsyncFunction("refresh") { -> WidgetJobs.now(context, quiet = true) }
    AsyncFunction("openGallery") { -> val intent = Intent(context, GalleryActivity::class.java); (appContext.currentActivity ?: throw Exceptions.MissingActivity()).startActivity(intent) }
  }
}
