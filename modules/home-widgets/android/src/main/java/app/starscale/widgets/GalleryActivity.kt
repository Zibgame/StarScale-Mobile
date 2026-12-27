package app.starscale.widgets

import android.annotation.SuppressLint
import android.app.Activity
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/** Every widget, alive, with the seller's own figures: opened from the app to add one, or by the phone to change one already placed. */
class GalleryActivity : Activity() {
  private var web: WebView? = null
  private var id = AppWidgetManager.INVALID_APPWIDGET_ID
  private val hands = Executors.newSingleThreadExecutor()

  @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
  override fun onCreate(saved: Bundle?) {
    super.onCreate(saved)
    id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
    // Another app may start this screen: only a widget of ours can be changed.
    if (id !in Shelf.ids(this)) id = AppWidgetManager.INVALID_APPWIDGET_ID
    setResult(RESULT_CANCELED, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
    if (!Shelf.signedIn(this)) { packageManager.getLaunchIntentForPackage(packageName)?.let(::startActivity); return finish() }
    val dark = Shelf.dark(this); val ground = Color.parseColor(if (dark) "#0B0D14" else "#F3F1EB")
    @Suppress("DEPRECATION") if (Build.VERSION.SDK_INT >= 30) {
      window.setDecorFitsSystemWindows(false); window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT
      if (!dark) (WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS).let { window.decorView.windowInsetsController?.setSystemBarsAppearance(it, it) }
    }
    val view = WebView(this)
    web = view
    view.setBackgroundColor(ground); view.overScrollMode = View.OVER_SCROLL_NEVER
    view.settings.javaScriptEnabled = true; view.settings.allowFileAccess = false; view.settings.allowContentAccess = false; view.settings.textZoom = 100
    view.webViewClient = LocalPages(applicationContext)
    view.addJavascriptInterface(Page(), "Android")
    setContentView(view); view.rootView.setBackgroundColor(ground)
    if (Build.VERSION.SDK_INT >= 30) view.setOnApplyWindowInsetsListener { one, insets -> val bars = insets.getInsets(WindowInsets.Type.systemBars()); val density = resources.displayMetrics.density; top = bars.top / density; bottom = bars.bottom / density; one.post { web?.evaluateJavascript("document.body&&(document.body.style.setProperty('--top','${top}px'),document.body.style.setProperty('--bottom','${bottom}px'))", null) }; insets }
    view.loadUrl(LocalPages.page("gallery.html"))
  }
  @Volatile private var top = 0f; @Volatile private var bottom = 0f

  private fun tell(answer: JSONObject) = runOnUiThread { web?.evaluateJavascript("figures($answer)", null) }

  private inner class Page {
    @JavascriptInterface fun start(): String {
      val look = Shelf.look(this@GalleryActivity, id); val kind = AppWidgetManager.getInstance(this@GalleryActivity).getAppWidgetInfo(id)?.provider?.className
      return JSONObject().put("language", Shelf.language(this@GalleryActivity)).put("shop", Shelf.shop(this@GalleryActivity)).put("dark", Shelf.dark(this@GalleryActivity)).put("top", top.toDouble()).put("bottom", bottom.toDouble())
        .put("config", look?.json() ?: JSONObject.NULL).put("fixed", kind != null).put("size", when (kind) { SmallWidget::class.java.name -> "s"; LargeWidget::class.java.name -> "l"; else -> "m" })
        .apply { Shelf.paint(this@GalleryActivity)?.let { put("tel", it) } }.toString()
    }
    @JavascriptInterface fun figures(wanted: String) = hands.execute {
      val context = this@GalleryActivity; val answer = JSONObject()
      runCatching {
        val shops = Shelf.ask(context, "/api/mobile/v1/shops").getJSONArray("shops"); val list = (0 until shops.length()).map { shops.getJSONObject(it) }.filter { it.optBoolean("connected") }
        val shop = (list.firstOrNull { it.getString("id") == wanted } ?: list.firstOrNull())?.getString("id") ?: ""
        answer.put("shops", JSONArray(list)).put("shop", shop)
        // The last figures at once, then the fresh ones when they differ.
        val before = Shelf.kept(context, shop)
        before?.let { tell(JSONObject(answer.toString()).put("data", it)) }
        val fresh = if (shop.isEmpty()) JSONObject().put("connected", false) else Shelf.read(context, shop)
        val same = before != null && fresh != null && JSONObject(before.toString()).apply { remove("at") }.toString() == JSONObject(fresh.toString()).apply { remove("at") }.toString()
        if (same) return@execute
        answer.put("data", fresh ?: JSONObject.NULL)
      }.onFailure { val shop = wanted.ifEmpty { Shelf.shop(context) }; answer.put("shop", shop).put("data", Shelf.kept(context, shop) ?: JSONObject.NULL) }
      tell(answer)
    }
    @JavascriptInterface fun add(chosen: String, picture: String) = runOnUiThread {
      val context = this@GalleryActivity; val raw = JSONObject(chosen); val look = Look.of(raw)
      val bytes = runCatching { Base64.decode(picture.substringAfter(","), Base64.DEFAULT) }.getOrNull()
      bytes?.let { File(Shelf.root(context), "first.pic").writeBytes(it) }
      if (id != AppWidgetManager.INVALID_APPWIDGET_ID) {
        Shelf.place(context, id, look); Shelf.state(context, id, 0); Scene.first(context, id); WidgetJobs.now(context)
        setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)); finish(); return@runOnUiThread
      }
      val manager = AppWidgetManager.getInstance(context); val size = when (raw.optString("size")) { "s" -> SmallWidget::class.java; "l" -> LargeWidget::class.java; else -> WideWidget::class.java }
      if (Build.VERSION.SDK_INT < 26 || !manager.isRequestPinAppWidgetSupported) { web?.evaluateJavascript("byHand()", null); return@runOnUiThread }
      Shelf.await(context, look)
      // Android adds the number of the new widget to this answer, so it has to be mutable; it can only reach our own receiver.
      val answer = PendingIntent.getBroadcast(context, 1, Intent(context, WidgetSignals::class.java).setAction(WidgetSignals.PINNED), PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
      val shown = bytes?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }
      val extras = shown?.let { Bundle().apply { putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, Scene.preview(context, it)) } }
      manager.requestPinAppWidget(ComponentName(context, size), extras, answer)
    }
    @JavascriptInterface fun close() = runOnUiThread { finish() }
  }

  override fun onPause() { super.onPause(); web?.onPause() }
  override fun onResume() { super.onResume(); web?.onResume() }
  override fun onDestroy() { web?.apply { removeJavascriptInterface("Android"); destroy() }; web = null; hands.shutdown(); super.onDestroy() }
}
