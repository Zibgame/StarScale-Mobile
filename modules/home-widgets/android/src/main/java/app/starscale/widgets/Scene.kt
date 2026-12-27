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
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** From the figures to the home screen: which pictures a widget needs, and how it plays them. */
object Scene {
  /** Pictures for one turn at rest and for one entrance; between two of them the home screen fades, so that it moves as smoothly as the phone can draw. */
  private const val PICTURES = 30
  private const val TURN = 3360
  /** What moves slowly looks the same with fewer pictures, since the fades fill in (measured: under 5 % of light on the worst pixels). Lighter for the home screen, and faster to make. */
  private const val FEW = 12
  private val SLOW = setOf("coffre", "calendrier", "ventes", "jour", "sommet", "meteo", "record", "rythme", "duel", "star", "fil", "dessus", "sisyphe", "mont", "jourj")
  /** Widgets that lead somewhere: a touch opens that page of the app. The others play. */
  private val OPENS = mapOf("jour" to "", "fil" to "orders", "star" to "library")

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
    // As sharp as the phone shows it, as far as thirty pictures fit in what Android lets a widget carry.
    val bytes = if (clear(context, id)) 4 else 2
    val sharp = w * context.resources.displayMetrics.density.toDouble() / base
    val room = kotlin.math.sqrt(budget(context) / (if (base == 352 && ratio >= 0.62) 22.0 else PICTURES + 2.0) / bytes / (base * tall))
    return Triple(base, tall, min(sharp, room).coerceIn(1.0, 2.8))
  }
  private fun clear(context: Context, id: Int) = Shelf.look(context, id)?.theme == "verre" || Build.VERSION.SDK_INT < 31

  private fun budget(context: Context): Long { val metrics = context.resources.displayMetrics; return (metrics.widthPixels.toLong() * metrics.heightPixels * 4 * 1.5 * 0.95).toLong() }
  private fun still(context: Context) = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

  /** The films to make again: only the widgets whose figures, look or size changed. */
  fun orders(context: Context, ids: IntArray, figures: (String) -> JSONObject?, force: Boolean): List<Pair<Int, Studio.Job>> = ids.toList().mapNotNull { id ->
    val look = Shelf.look(context, id) ?: return@mapNotNull null
    val data = if (Shelf.signedIn(context)) figures(look.shop) ?: return@mapNotNull null else JSONObject().put("connected", false).put("out", true)
    val (w, h, scale) = box(context, id)
    val picture = (w * scale).roundToInt().toLong() * (h * scale).roundToInt() * if (clear(context, id)) 4 else 2
    val room = max(1, (budget(context) / picture).toInt()) - 2
    val order = JSONObject().put("kind", look.kind).put("box", org.json.JSONArray(listOf(w, h))).put("k", scale).put("theme", look.theme).put("pal", look.pal ?: JSONObject.NULL).put("hide", look.hide)
      .put("rest", if (still(context)) 1 else (if (look.kind in SLOW) FEW else PICTURES).coerceAtMost(room).coerceAtLeast(1)).put("enter", if (still(context)) 0 else PICTURES.coerceAtMost(room).coerceAtLeast(1)).put("language", Shelf.language(context)).put("one", look.kind in OPENS)
    if (Build.VERSION.SDK_INT < 31) order.put("round", 22)
    if (look.theme == "tel") Shelf.paint(context)?.let { order.put("tel", it) }
    // The moment of the reading is not a change by itself, except for the weather, which looks at the time of day.
    val known = concerns(look.kind, data)
    val mark = MessageDigest.getInstance("SHA-256").digest("$VERSION|$order|$known".toByteArray()).joinToString("") { "%02x".format(it) }
    if (!force && runCatching { File(Shelf.film(context, id), "mark").readText() }.getOrNull() == mark) return@mapNotNull null
    val folder = File(Shelf.root(context), "films/$id.new")
    id to Studio.Job("$id-${System.nanoTime()}", order.put("id", "").put("data", data), folder) { arrive(context, id, folder) }.also { job -> order.put("id", job.id).put("mark", mark) }
  }
  private const val VERSION = 6
  /** What only some widgets draw: when it changes, the others keep their film. */
  private val SPECIAL = mapOf("total" to setOf("sommet", "definition"), "biggest" to setOf("piece", "gravite"), "reviews" to setOf("avis"), "last" to setOf("fil"))
  private val INSIGHT = mapOf("forecast" to setOf("prevision", "sisyphe"), "hours" to setOf("rythme", "meteo"), "weekday" to setOf("rythme"), "places" to setOf("monde"), "countries" to setOf("monde"), "star" to setOf("star"), "months" to setOf("dessus"), "record" to setOf("record", "boutons"), "usual" to setOf("jour", "meteo", "boutons"))
  private fun concerns(kind: String, data: JSONObject) = JSONObject(data.toString()).apply {
    val at = optString("at"); remove("at"); if (kind == "meteo") put("at", at.take(13))
    SPECIAL.forEach { (key, kinds) -> if (kind !in kinds) remove(key) }
    optJSONObject("insights")?.let { insights ->
      INSIGHT.forEach { (key, kinds) -> if (kind !in kinds) insights.remove(key) }
      // An estimate moves by cents all day long: a change of less than a hundredth is not one.
      insights.optJSONObject("forecast")?.let { forecast -> listOf("low", "mid", "high").forEach { key -> val value = forecast.optDouble(key, 0.0); val step = max(1.0, Math.pow(10.0, Math.floor(Math.log10(max(1.0, Math.abs(value)))) - 1)); forecast.put(key, Math.round(value / step)) } }
    }
  }
  /** Not filmed yet: the picture of the gallery stands in for it. */
  fun isNew(context: Context, id: Int) = !File(Shelf.film(context, id), "mark").exists()

  /** A finished film takes the place of the one before. */
  fun keep(context: Context, id: Int, job: Studio.Job) {
    val place = Shelf.film(context, id)
    File(job.folder, "states").writeText(job.states.toString()); File(job.folder, "length").writeText(job.length.toString()); File(job.folder, "mark").writeText(job.order.getString("mark"))
    place.deleteRecursively()
    if (!job.folder.renameTo(place)) Log.w("StarScaleWidgets", "film $id was not kept")
    Shelf.state(context, id, 0)
  }

  fun states(context: Context, id: Int) = runCatching { File(Shelf.film(context, id), "states").readText().toInt() }.getOrDefault(0)
  private val readers = Executors.newFixedThreadPool(4)
  private fun frames(context: Context, id: Int, state: Int, part: Int, folder: File = Shelf.film(context, id)): List<Bitmap> {
    val options = { BitmapFactory.Options().apply { inPreferredConfig = if (clear(context, id)) Bitmap.Config.ARGB_8888 else Bitmap.Config.RGB_565 } }
    val files = folder.listFiles { file -> file.name.startsWith("$state-$part-") }?.sortedBy { it.name } ?: return emptyList()
    return files.map { readers.submit<Bitmap?> { BitmapFactory.decodeFile(it.path, options()) } }.mapNotNull { it.get() }
  }
  private fun length(context: Context, id: Int) = runCatching { File(Shelf.film(context, id), "length").readText().toInt() }.getOrDefault(1500)

  private fun touch(context: Context, id: Int) = PendingIntent.getBroadcast(context, id, Intent(context, WidgetSignals::class.java).setAction(WidgetSignals.TOUCH).setData(Uri.parse("starscale-widget://$id")).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  private fun open(context: Context, id: Int): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    val page = OPENS[Shelf.look(context, id)?.kind]
    val intent = if (page.isNullOrEmpty()) launch else Intent(Intent.ACTION_VIEW, Uri.parse("starscale://$page")).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(context, 1_000_000 + id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  /** Puts pictures on the home screen, `pace` milliseconds apart. A touch plays the widget, or opens the app when it leads there or has nothing to play. */
  private fun show(context: Context, id: Int, pictures: List<Bitmap>, entrance: Boolean, pace: Int): Boolean {
    if (pictures.isEmpty()) return false
    val views = RemoteViews(context.packageName, if (entrance) R.layout.widget_entrance else if (pace > 200) R.layout.widget_slow else R.layout.widget_scene)
    if (clear(context, id)) views.setInt(android.R.id.background, "setBackgroundResource", R.drawable.widget_glass)
    views.setImageViewBitmap(R.id.still, pictures.first())
    views.removeAllViews(R.id.film)
    if (pictures.size > 1) {
      // Glass lets the wallpaper through: the picture underneath would show twice.
      if (Shelf.look(context, id)?.theme == "verre") views.setImageViewBitmap(R.id.still, null)
      pictures.forEach { picture -> views.addView(R.id.film, RemoteViews(context.packageName, R.layout.widget_frame).apply { setImageViewBitmap(R.id.frame, picture) }) }
      views.setInt(R.id.film, "setFlipInterval", pace)
      views.setDisplayedChild(R.id.film, 0)
    }
    val plays = Shelf.signedIn(context) && Shelf.look(context, id)?.kind !in OPENS && Shelf.film(context, id).list()?.any { it.startsWith("0-0-") } == true
    views.setOnClickPendingIntent(android.R.id.background, if (plays) touch(context, id) else open(context, id))
    return runCatching { AppWidgetManager.getInstance(context).updateAppWidget(id, views); true }.getOrElse { Log.w("StarScaleWidgets", "not shown: ${it.message}"); false }
  }
  /** The first picture closes the turn: a fade goes from the last to it, and the cut that follows is between two of the same. */
  private fun turn(pictures: List<Bitmap>) = if (pictures.size > 1) pictures + pictures.first() else pictures
  private fun loop(context: Context, id: Int, pictures: List<Bitmap>) = show(context, id, turn(pictures), false, TURN / max(1, pictures.size))
  fun rest(context: Context, id: Int): Boolean = loop(context, id, frames(context, id, Shelf.state(context, id).coerceAtMost(max(0, states(context, id) - 1)), 1))
  /** The new figures at rest, before their entrances are made. */
  private fun arrive(context: Context, id: Int, folder: File) { if (Shelf.look(context, id) != null) loop(context, id, frames(context, id, 0, 1, folder)) }

  /** Plays the entrance of a state; how long it lasts, or 0 when there is none. */
  fun play(context: Context, id: Int, state: Int): Long {
    val began = System.currentTimeMillis()
    Shelf.state(context, id, state)
    val entrance = frames(context, id, state, 0)
    if (entrance.isEmpty()) { rest(context, id); return 0 }
    // It holds its last picture until the rest takes over, so that it never starts twice.
    val end = frames(context, id, state, 1).firstOrNull() ?: entrance.last(); val pace = length(context, id) / entrance.size
    val shown = show(context, id, entrance + List(14) { end }, true, pace)
    Log.i("StarScaleWidgets", "played in ${System.currentTimeMillis() - began} ms, $pace ms a picture")
    return if (shown) length(context, id) + 250L else 0
  }

  /** The picture of the gallery, on the home screen at once while the film is made. */
  fun first(context: Context, id: Int) {
    val picture = File(Shelf.root(context), "first.pic")
    if (!picture.exists()) return
    val folder = Shelf.film(context, id); folder.deleteRecursively(); folder.mkdirs()
    picture.copyTo(File(folder, "0-1-00.pic"), true); picture.delete()
    Shelf.state(context, id, 0); rest(context, id)
  }

  /** What Android shows when it asks whether to add the widget: the very one that was chosen. */
  fun preview(context: Context, picture: Bitmap) = RemoteViews(context.packageName, R.layout.widget_scene).apply { setImageViewBitmap(R.id.still, picture) }

  /** Before the first film: the card alone, which opens the app. */
  fun waiting(context: Context, id: Int) { val views = RemoteViews(context.packageName, R.layout.widget_scene); open(context, id)?.let { views.setOnClickPendingIntent(android.R.id.background, it) }; runCatching { AppWidgetManager.getInstance(context).updateAppWidget(id, views) } }
}
