package app.starscale.widgets

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.util.Log
import org.json.JSONObject
import java.util.concurrent.Executors

/** The three sizes in the phone's own list. A new one shows what was chosen in the gallery, or a first widget that suits its size. */
abstract class StarWidget(private val first: String) : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) {
      if (Shelf.look(context, id) == null) { val chosen = Shelf.awaited(context); Shelf.place(context, id, chosen ?: Look(first, Shelf.shop(context))); Shelf.await(context, null); if (chosen != null) Scene.first(context, id) }
      if (!Scene.rest(context, id)) Scene.waiting(context, id)
    }
    WidgetJobs.keepFresh(context); WidgetJobs.now(context)
  }
  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) = WidgetJobs.now(context)
  override fun onDeleted(context: Context, ids: IntArray) { ids.forEach { Shelf.remove(context, it) }; if (Shelf.ids(context).isEmpty()) WidgetJobs.stop(context) }
}
class SmallWidget : StarWidget("ventes")
typealias WideWidget = app.starscale.mobile.widget.StarScaleToday
class LargeWidget : StarWidget("jour")

/** What reaches the widgets from inside the app: a touch, a sale that was just announced. */
class WidgetSignals : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)
    when (intent.action) {
      SOLD -> if (Shelf.ids(context).isNotEmpty()) WidgetJobs.now(context, 4_000, true)
      PINNED -> Shelf.awaited(context)?.let { look -> if (id != 0) { Shelf.place(context, id, look); Shelf.await(context, null); Scene.first(context, id); WidgetJobs.now(context) } }
      TOUCH -> {
        val pending = goAsync()
        hand.execute {
          try {
            val states = Scene.states(context, id)
            if (states == 0) { WidgetJobs.now(context); return@execute }
            // Touched again while it plays: the newest touch decides what follows.
            val turn = System.nanoTime(); turns[id] = turn
            val next = (Shelf.state(context, id) + 1) % states
            val length = Scene.play(context, id, next)
            Thread.sleep(length); if (turns[id] != turn) return@execute
            Scene.rest(context, id)
            Shelf.look(context, id)?.let { if (Shelf.age(context, it.shop) > 10 * 60_000) WidgetJobs.now(context, quiet = true) }
            // An amount that was hidden does not stay in sight.
            val look = Shelf.look(context, id)
            if (next != 0 && look != null && (look.hide || look.kind in SECRET)) { WidgetJobs.hide(context, id); Thread.sleep(6_000); if (turns[id] == turn && Shelf.state(context, id) == next) { Shelf.state(context, id, 0); Scene.rest(context, id) } }
          } catch (error: Exception) { Log.w("StarScaleWidgets", "touch: ${error.message}") } finally { pending.finish() }
        }
      }
    }
  }
  companion object {
    const val TOUCH = "app.starscale.widgets.TOUCH"; const val PINNED = "app.starscale.widgets.PINNED"; const val SOLD = "app.starscale.widgets.SOLD"
    val SECRET = setOf("coffre", "regard", "page")
    private val turns = java.util.concurrent.ConcurrentHashMap<Int, Long>()
    private val hand = Executors.newCachedThreadPool()
  }
}

/** The work behind: reading the figures and filming what changed, every half hour and after each sale. */
class WidgetJobs : JobService() {
  override fun onStartJob(params: JobParameters): Boolean {
    hands.execute {
      try {
        val id = params.extras.getInt("hide", 0)
        if (id != 0) { if (Shelf.state(this, id) != 0) { Shelf.state(this, id, 0); Scene.rest(this, id) } } else refresh(this, params.extras.getInt("fresh") == 1)
      } catch (error: Throwable) { Log.w("StarScaleWidgets", "refresh: ${error.message}") } finally { jobFinished(params, false) }
    }
    return true
  }
  override fun onStopJob(params: JobParameters) = false

  companion object {
    private val hands = Executors.newSingleThreadExecutor()
    private const val HALF_HOUR = 71_001; private const val NOW = 71_002; private const val RETRY = 71_003; private const val HIDE = 72_000
    private fun jobs(context: Context) = context.getSystemService(JobScheduler::class.java)
    private fun info(context: Context, id: Int) = JobInfo.Builder(id, ComponentName(context, WidgetJobs::class.java))

    fun keepFresh(context: Context) { if (jobs(context).getPendingJob(HALF_HOUR) == null) jobs(context).schedule(info(context, HALF_HOUR).setPeriodic(30 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build()) }
    /** `quiet`: nobody is waiting for it. */
    fun now(context: Context, after: Long = 0, fresh: Boolean = false, quiet: Boolean = false) {
      if (Shelf.ids(context).isEmpty()) return
      val job = info(context, NOW).setExtras(android.os.PersistableBundle().apply { putInt("fresh", if (fresh) 1 else 0) })
      if (after > 0 || quiet || Build.VERSION.SDK_INT < 31) job.setMinimumLatency(after).setOverrideDeadline(after + 5_000) else job.setExpedited(true)
      jobs(context).schedule(job.build())
    }
    fun hide(context: Context, id: Int) { jobs(context).schedule(info(context, HIDE + id % 1000).setMinimumLatency(9_000).setOverrideDeadline(12_000).setExtras(android.os.PersistableBundle().apply { putInt("hide", id) }).build()) }
    fun stop(context: Context) { jobs(context).cancel(HALF_HOUR); jobs(context).cancel(RETRY) }

    /** The server or the network did not answer: tried again when there is a network, after 1, 2, 5, 10, 20, then every 30 minutes, until it does. */
    private fun again(context: Context) {
      val tries = Shelf.tries(context); val wait = listOf(1, 2, 5, 10, 20).getOrElse(tries) { 30 } * 60_000L
      Shelf.tries(context, tries + 1)
      jobs(context).schedule(info(context, RETRY).setMinimumLatency(wait).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setExtras(android.os.PersistableBundle().apply { putInt("fresh", 1) }).build())
      Log.i("StarScaleWidgets", "no answer: again in ${wait / 60_000} min")
    }

    @Synchronized fun refresh(context: Context, fresh: Boolean) {
      if (Shelf.ids(context).isEmpty()) return
      keepFresh(context)
      Shelf.missed = false
      film(context, fresh)
      if (Shelf.missed) again(context) else if (Shelf.tries(context) != 0) { Shelf.tries(context, 0); jobs(context).cancel(RETRY) }
    }

    private fun film(context: Context, fresh: Boolean) {
      val ids = Shelf.ids(context)
      if (ids.isEmpty()) return
      // A widget placed before the account was known takes the shop of the app.
      val shop = Shelf.shop(context)
      if (shop.isNotEmpty()) for (id in ids) Shelf.look(context, id)?.let { if (it.shop.isEmpty()) Shelf.place(context, id, it.copy(shop = shop)) }
      val read = HashMap<String, JSONObject?>(); val tried = HashSet<Int>()
      // One film at a time, looking again each time: a widget that was just placed goes before the others.
      while (true) {
        val left = Shelf.ids(context).filter { it !in tried }.sortedByDescending { Scene.isNew(context, it) }
        val (id, job) = left.firstNotNullOfOrNull { one -> Scene.orders(context, intArrayOf(one), { shop -> read.getOrPut(shop) { if (shop.isEmpty()) null else Shelf.read(context, shop, if (fresh) 0 else 60_000) } }, false).firstOrNull().also { if (it == null) tried += one } } ?: break
        tried += id
        Studio.film(context, listOf(job)) { done -> if (Shelf.look(context, id) != null) { Scene.keep(context, id, done); val length = Scene.play(context, id, 0); if (length > 0) { Thread.sleep(length); Scene.rest(context, id) } } }
      }
    }
  }
}
