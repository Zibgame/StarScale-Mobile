package app.starscale.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** From the figures to the home screen: which pictures a widget needs, and how it plays them. */
object Scene {
  private const val REST = 24; private const val ENTRANCE = 18
  const val ENTRANCE_PACE = 80L

  private fun small(id: Int, context: Context) = AppWidgetManager.getInstance(context).getAppWidgetInfo(id)?.provider?.className
  /** The box of a widget in the units of the drawings, from the room it really has. */
  private fun box(context: Context, id: Int): Triple<Int, Int, Double> {
    val options = AppWidgetManager.getInstance(context).getAppWidgetOptions(id); val upright = context.resources.configuration.orientation != Configuration.ORIENTATION_LANDSCAPE
    val name = small(id, context)
    val w = options.getInt(if (upright) AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH else AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0).takeIf { it > 0 } ?: if (name == SmallWidget::class.java.name) 168 else 352
    val h = options.getInt(if (upright) AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0).takeIf { it > 0 } ?: if (name == LargeWidget::class.java.name) 352 else 168
    val ratio = h.toDouble() / w
    // Three drawings for every room: wide, square, and between the two a square one with more width.
    val base = when { ratio < 0.62 -> 352; ratio < 0.86 -> 199; w > 230 -> 352; else -> 168 }
    val tall = when { ratio < 0.62 -> (352 * ratio).coerceIn(132.0, 199.0); base == 352 -> (352 * ratio).coerceIn(300.0, 440.0); else -> (base * ratio).coerceIn(138.0, 199.0) }.roundToInt()
    // Sharp on the phone it is on, never more than two pixels per unit: more is not seen and weighs.
    val scale = min(if (base == 199) 2.6 else 2.0, w * context.resources.displayMetrics.density.toDouble() / base).coerceAtLeast(1.4)
    return Triple(base, tall, if (base == 352 && ratio >= 0.62) min(scale, 1.7) else scale)
  }

  private fun budget(context: Context): Long { val metrics = context.resources.displayMetrics; return (metrics.widthPixels.toLong() * metrics.heightPixels * 4 * 1.5 * 0.82).toLong() }
  private fun still(context: Context) = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

  /** The films to make again: only the widgets whose figures, look or size changed. */
  fun orders(context: Context, ids: IntArray, figures: (String) -> JSONObject?, force: Boolean): List<Pair<Int, Studio.Job>> = ids.toList().mapNotNull { id ->
    val look = Shelf.look(context, id) ?: return@mapNotNull null
    val data = if (Shelf.signedIn(context)) figures(look.shop) ?: return@mapNotNull null else JSONObject().put("connected", false).put("out", true)
    val (w, h, scale) = box(context, id); val glass = look.theme == "verre"
    val picture = (w * scale).roundToInt().toLong() * (h * scale).roundToInt() * if (glass || Build.VERSION.SDK_INT < 31) 4 else 2
    val room = max(1, (budget(context) / picture).toInt()) - 1
    val order = JSONObject().put("kind", look.kind).put("box", org.json.JSONArray(listOf(w, h))).put("k", scale).put("theme", look.theme).put("pal", look.pal ?: JSONObject.NULL).put("hide", look.hide)
      .put("rest", if (still(context)) 1 else REST.coerceAtMost(room / 3 * 3).coerceAtLeast(1)).put("enter", if (still(context)) 0 else min(ENTRANCE, room - 1)).put("language", Shelf.language(context))
    if (Build.VERSION.SDK_INT < 31) order.put("round", 22)
    if (look.theme == "tel") Shelf.paint(context)?.let { order.put("tel", it) }
    // The moment of the reading is not a change by itself, except for the weather, which looks at the time of day.
    val known = JSONObject(data.toString()).apply { val at = optString("at"); remove("at"); if (look.kind == "meteo") put("at", at.take(13)) }
    val mark = MessageDigest.getInstance("SHA-256").digest("$VERSION|$order|$known".toByteArray()).joinToString("") { "%02x".format(it) }
    if (!force && runCatching { File(Shelf.film(context, id), "mark").readText() }.getOrNull() == mark) return@mapNotNull null
    val folder = File(Shelf.root(context), "films/$id.new")
    id to Studio.Job("$id-${System.nanoTime()}", order.put("id", "").put("data", data), folder).also { job -> order.put("id", job.id).put("mark", mark) }
  }
  private const val VERSION = 3

  /** A finished film takes the place of the one before. */
  fun keep(context: Context, id: Int, job: Studio.Job) {
    val place = Shelf.film(context, id)
    File(job.folder, "states").writeText(job.states.toString()); File(job.folder, "mark").writeText(job.order.getString("mark"))
    place.deleteRecursively()
    if (!job.folder.renameTo(place)) Log.w("StarScaleWidgets", "film $id was not kept")
    Shelf.state(context, id, 0)
  }

  fun states(context: Context, id: Int) = runCatching { File(Shelf.film(context, id), "states").readText().toInt() }.getOrDefault(0)
  private fun frames(context: Context, id: Int, state: Int, part: Int): List<Bitmap> {
    val look = Shelf.look(context, id); val clear = look?.theme == "verre" || Build.VERSION.SDK_INT < 31
    val options = BitmapFactory.Options().apply { inPreferredConfig = if (clear) Bitmap.Config.ARGB_8888 else Bitmap.Config.RGB_565 }
    return Shelf.film(context, id).listFiles { file -> file.name.startsWith("$state-$part-") }?.sortedBy { it.name }?.mapNotNull { BitmapFactory.decodeFile(it.path, options) } ?: emptyList()
  }

  private fun touch(context: Context, id: Int) = PendingIntent.getBroadcast(context, id, Intent(context, WidgetSignals::class.java).setAction(WidgetSignals.TOUCH).setData(Uri.parse("starscale-widget://$id")).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  private fun open(context: Context, id: Int) = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { PendingIntent.getActivity(context, 1_000_000 + id, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) }

  /** Puts pictures on the home screen. While the entrance plays, a second touch opens the app. */
  private fun show(context: Context, id: Int, pictures: List<Bitmap>, entrance: Boolean): Boolean {
    if (pictures.isEmpty()) return false
    val views = RemoteViews(context.packageName, if (entrance) R.layout.widget_entrance else R.layout.widget_scene)
    if (Shelf.look(context, id)?.theme == "verre" || Build.VERSION.SDK_INT < 31) views.setInt(android.R.id.background, "setBackgroundResource", R.drawable.widget_glass)
    views.setImageViewBitmap(R.id.still, pictures.first())
    views.removeAllViews(R.id.film)
    if (pictures.size > 1) {
      // Glass lets the wallpaper through: the picture underneath would show twice.
      if (Shelf.look(context, id)?.theme == "verre") views.setImageViewBitmap(R.id.still, null)
      pictures.forEach { picture -> views.addView(R.id.film, RemoteViews(context.packageName, R.layout.widget_frame).apply { setImageViewBitmap(R.id.frame, picture) }) }
      views.setDisplayedChild(R.id.film, 0)
    }
    val app = open(context, id)
    views.setOnClickPendingIntent(android.R.id.background, if (entrance && app != null || !Shelf.signedIn(context)) app else touch(context, id))
    return runCatching { AppWidgetManager.getInstance(context).updateAppWidget(id, views); true }.getOrElse { Log.w("StarScaleWidgets", "not shown: ${it.message}"); false }
  }
  fun rest(context: Context, id: Int): Boolean = show(context, id, frames(context, id, Shelf.state(context, id).coerceAtMost(max(0, states(context, id) - 1)), 1), false)

  /** Plays the entrance of a state; how long it lasts, or 0 when there is none. */
  fun play(context: Context, id: Int, state: Int): Long {
    Shelf.state(context, id, state)
    val entrance = frames(context, id, state, 0)
    if (entrance.isEmpty()) { rest(context, id); return 0 }
    // It holds its last picture until the rest takes over, so that it never starts twice.
    val end = frames(context, id, state, 1).firstOrNull() ?: entrance.last()
    return if (show(context, id, entrance + List(6) { end }, true)) entrance.size * ENTRANCE_PACE + 160 else 0
  }
  /** What Android shows when it asks whether to add the widget: the very one that was chosen. */
  fun preview(context: Context, picture: Bitmap) = RemoteViews(context.packageName, R.layout.widget_scene).apply { setImageViewBitmap(R.id.still, picture) }

  /** Before the first film: the card alone, which opens the app. */
  fun waiting(context: Context, id: Int) { val views = RemoteViews(context.packageName, R.layout.widget_scene); open(context, id)?.let { views.setOnClickPendingIntent(android.R.id.background, it) }; runCatching { AppWidgetManager.getInstance(context).updateAppWidget(id, views) } }
}
