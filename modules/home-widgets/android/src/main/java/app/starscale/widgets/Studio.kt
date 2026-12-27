package app.starscale.widgets

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** The pages of the widgets come from the app itself: every other address is refused, so nothing on them can reach the network. */
open class LocalPages(private val context: Context) : WebViewClient() {
  override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
    val path = request.url.path?.trimStart('/') ?: ""
    if (request.url.host != HOST || path.contains("..")) return refused()
    val type = when (path.substringAfterLast('.')) { "html" -> "text/html"; "js" -> "text/javascript"; "css" -> "text/css"; "png" -> "image/png"; "webp" -> "image/webp"; "ttf" -> "font/ttf"; else -> return refused() }
    return runCatching { WebResourceResponse(type, if (type.startsWith("text")) "utf-8" else null, context.assets.open("widgets/$path")) }.getOrElse { refused() }
  }
  private fun refused() = WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
  override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
  companion object {
    const val HOST = "widgets.starscale.local"
    fun page(name: String): String = Uri.Builder().scheme("https").authority(HOST).path(name).build().toString()
  }
}

/** Films widgets with the same drawings as the gallery, in a page nobody sees. One at a time, away from the main thread. */
object Studio {
  private const val PATIENCE = 90L
  /** The page waits for this answer: a short rest after each picture, so that whatever the person is doing on the phone comes first. */
  private const val REST = 6L
  class Job(val id: String, val order: JSONObject, val folder: File, val atRest: () -> Unit = {}) { val done = CountDownLatch(1); @Volatile var length = 1500; @Volatile var states = 0; @Volatile var problem: String? = null }

  @Volatile private var job: Job? = null
  @Volatile private var web: WebView? = null
  /** Opening the page costs seconds: it waits a moment for the next order. */
  private val close = Runnable { web?.apply { stopLoading(); removeJavascriptInterface("Android"); destroy() }; web = null }
  private val main = Handler(Looper.getMainLooper())

  private class Bridge(private val ready: CountDownLatch) {
    @JavascriptInterface fun ready() = ready.countDown()
    @JavascriptInterface fun frame(id: String, state: Int, part: Int, index: Int, picture: String) { job?.takeIf { it.id == id }?.let { File(it.folder, "$state-$part-${"%02d".format(index)}.pic").writeBytes(Base64.decode(picture, Base64.DEFAULT)) }; Thread.sleep(REST) }
    @JavascriptInterface fun resting(id: String, states: Int, length: Int) { job?.takeIf { it.id == id }?.let { it.states = states; it.length = length; it.atRest() } }
    @JavascriptInterface fun done(id: String, states: Int) { job?.takeIf { it.id == id }?.let { it.states = states; it.done.countDown() } }
    @JavascriptInterface fun failed(id: String, why: String) { job?.takeIf { it.id == id }?.let { it.problem = why; it.done.countDown() } }
  }

  /** Makes the films of these widgets, then closes the page. Returns the ones that came out. */
  @SuppressLint("SetJavaScriptEnabled")
  @Synchronized fun film(context: Context, jobs: List<Job>, each: (Job) -> Unit) {
    if (jobs.isEmpty()) return
    main.removeCallbacks(close)
    val ready = CountDownLatch(1)
    main.post {
      if (web != null) { ready.countDown(); return@post }
      runCatching {
        web = WebView(context.applicationContext).apply {
          settings.javaScriptEnabled = true; settings.blockNetworkLoads = false
          settings.allowFileAccess = false; settings.allowContentAccess = false
          webViewClient = object : LocalPages(context.applicationContext) {
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { web = null; job?.let { it.problem = "renderer gone"; it.done.countDown() }; view.destroy(); return true }
          }
          addJavascriptInterface(Bridge(ready), "Android")
          setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_BOUND, false)
          layout(0, 0, 720, 720); onResume(); resumeTimers()
          loadUrl(LocalPages.page("film.html"))
        }
      }.onFailure { Log.w("StarScaleWidgets", "no page: ${it.message}"); ready.countDown() }
    }
    try {
      if (!ready.await(30, TimeUnit.SECONDS)) { main.post(close); return }
      for (one in jobs) {
        one.folder.deleteRecursively(); one.folder.mkdirs(); job = one
        val began = System.currentTimeMillis()
        main.post { web?.evaluateJavascript("shoot(${one.order})", null) ?: run { one.problem = "no page"; one.done.countDown() } }
        if (!one.done.await(PATIENCE, TimeUnit.SECONDS)) { one.problem = "too slow" }
        job = null
        Log.i("StarScaleWidgets", "${one.order.optString("kind")}: ${one.states} states, ${System.currentTimeMillis() - began} ms ${one.problem ?: ""}")
        if (one.problem == null) each(one) else one.folder.deleteRecursively()
        if (one.problem == "too slow") { main.post(close); break }
        if (web == null) break
      }
    } finally { job = null; main.postDelayed(close, 90_000) }
  }
}
