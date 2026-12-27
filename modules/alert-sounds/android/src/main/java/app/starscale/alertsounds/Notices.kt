package app.starscale.alertsounds

import android.app.Notification
import android.app.Person
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.content.FileProvider
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.notifications.model.RemoteNotificationContent
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoHandlingDelegate
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import org.json.JSONObject
import java.io.File
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import javax.net.ssl.HttpsURLConnection
import kotlin.math.min

/** The pictures come first: once Expo has the message, it has a few seconds only to show it. */
class NoticeMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    runCatching { remoteMessage.data["body"]?.let { JSONObject(it).optJSONObject("notice") }?.let { Pictures.fetch(this, it) } }
    super.onMessageReceived(remoteMessage)
    // The home-screen widgets read their figures again (modules/home-widgets).
    runCatching { sendBroadcast(Intent("app.starscale.widgets.SOLD").setClassName(this, "app.starscale.widgets.WidgetSignals")) }
  }
}

/** Everything stays Expo's (taps, history, the open app) except how a designed notification is drawn. */
class NoticeService : NotificationsService() {
  override fun getPresentationDelegate(context: Context) = NoticePresenter(context)

  /** With the app open on the screen, Expo tells the app about such a message and shows nothing: it is shown here. */
  override fun onReceiveNotification(context: Context, intent: Intent) {
    val notification = intent.getParcelableExtra<expo.modules.notifications.notifications.model.Notification>(NOTIFICATION_KEY)
    val content = notification?.notificationRequest?.content as? RemoteNotificationContent
    if (notification == null || content == null || !content.isDataOnly || content.body?.has("notice") != true) return super.onReceiveNotification(context, intent)
    if ((getHandlingDelegate(context) as? ExpoHandlingDelegate)?.isAppInForeground() == true) super.onReceiveNotification(context, intent)
    present(context, notification)
  }
}

class NoticeFiles : FileProvider()

class NoticePresenter(context: Context) : ExpoPresentationDelegate(context) {
  override suspend fun createNotification(notification: expo.modules.notifications.notifications.model.Notification, notificationBehavior: NotificationBehaviorRecord?): Notification {
    val plain = super.createNotification(notification, notificationBehavior)
    val request = notification.notificationRequest
    val design = request.content.body?.optJSONObject("notice") ?: return plain
    // A sale is announced whatever happens to its looks.
    return try { dress(plain, design, request.identifier) } catch (error: Exception) { Log.w("StarScaleNotice", "Drawn plainly", error); plain }
  }

  private fun dress(plain: Notification, design: JSONObject, identifier: String): Notification {
    val title = plain.extras.getCharSequence(Notification.EXTRA_TITLE) ?: ""
    val text = plain.extras.getCharSequence(Notification.EXTRA_TEXT) ?: ""
    val builder = Notification.Builder.recoverBuilder(context, plain)
    design.optString("icon").takeIf { it in ICONS }?.let { context.resources.getIdentifier(it, "drawable", context.packageName) }?.takeIf { it != 0 }?.let { builder.setSmallIcon(it) }
    val logo = Pictures.bitmap(context, design.optJSONObject("logo"))
    val right = Pictures.bitmap(context, design.optJSONObject("right"))
    val big = Pictures.bitmap(context, design.optJSONObject("big"))
    if (right != null) builder.setLargeIcon(right)
    if (logo != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) asConversation(builder, title, text, logo, if (big != null) design.optJSONObject("big") else if (right != null) design.optJSONObject("right") else null, identifier)
    else if (big != null) builder.setStyle(Notification.BigPictureStyle().bigPicture(big).setSummaryText(text))
    return builder.build()
  }

  /** Android puts a picture in the place of the app's logo for conversations only (Android 11): the alert is one, from the sale itself.
   *  The app's icon stays as a badge on it: Android always says which app speaks. */
  private fun asConversation(builder: Notification.Builder, title: CharSequence, text: CharSequence, logo: Bitmap, big: JSONObject?, identifier: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    val face = Icon.createWithAdaptiveBitmap(adaptive(logo))
    // One for each alert: Android writes the name of the shortcut over the title.
    val id = "notice-${identifier.hashCode()}"
    val who = Person.Builder().setName(title.ifBlank { "StarScale" }).setKey(id).setIcon(face).build()
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    val shortcut = ShortcutInfo.Builder(context, id).setShortLabel(title.ifBlank { "StarScale" }).setLongLived(true).setIcon(face).setPerson(who).setIntent(open).build()
    // Android does not accept a conversation hidden from the launcher. Once shown, it keeps the shortcut by itself: ours leaves the
    // menu of the app's icon.
    val shortcuts = context.getSystemService(ShortcutManager::class.java)
    shortcuts.pushDynamicShortcut(shortcut)
    Handler(Looper.getMainLooper()).postDelayed({ runCatching { shortcuts.removeDynamicShortcuts(shortcuts.dynamicShortcuts.map { it.id }.filter { it.startsWith("notice-") }) } }, 4000)
    val now = System.currentTimeMillis()
    val style = Notification.MessagingStyle(Person.Builder().setName("StarScale").build())
    if (big != null) Pictures.file(context, big)?.let {
      style.addMessage(Notification.MessagingStyle.Message(" ", now - 1, who).setData("image/", FileProvider.getUriForFile(context, "${context.packageName}.notices", it)))
    }
    style.addMessage(Notification.MessagingStyle.Message(text.ifBlank { " " }, now, who))
    builder.setStyle(style).setShortcutId(id)
  }

  /** An adaptive icon shows its middle two thirds: the picture fills them, and a larger copy of itself goes on outside. */
  private fun adaptive(source: Bitmap): Bitmap {
    val side = min(source.width, source.height)
    val from = Rect((source.width - side) / 2, (source.height - side) / 2, (source.width + side) / 2, (source.height + side) / 2)
    val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    return Bitmap.createBitmap(324, 324, Bitmap.Config.ARGB_8888).also {
      Canvas(it).apply { drawColor(android.graphics.Color.WHITE); drawBitmap(source, from, Rect(0, 0, 324, 324), paint); drawBitmap(source, from, Rect(54, 54, 270, 270), paint) }
    }
  }

  private companion object { val ICONS = setOf("notification_icon", "notification_icon_outline") }
}

/** Pictures of notifications, fetched from StarScale only and kept under the name the server gives them. */
private object Pictures {
  private const val MOST_KEPT = 40
  private const val MOST_BYTES = 4 * 1024 * 1024
  private val name = Regex("[a-z0-9-]{3,60}")

  private fun place(context: Context, key: String) = File(File(context.cacheDir, "notices").apply { mkdirs() }, key)

  fun fetch(context: Context, design: JSONObject) {
    val wanted = listOf("logo", "right", "big").mapNotNull { design.optJSONObject(it) }
    if (wanted.isEmpty()) return
    val pool = Executors.newFixedThreadPool(wanted.size)
    wanted.forEach { pool.execute { file(context, it) } }
    pool.shutdown()
    pool.awaitTermination(7, TimeUnit.SECONDS)
  }

  fun file(context: Context, picture: JSONObject?): File? {
    val key = picture?.optString("key")?.takeIf { name.matches(it) } ?: return null
    val kept = place(context, key)
    if (kept.length() > 0) { kept.setLastModified(System.currentTimeMillis()); return kept }
    return try {
      val url = URL(picture.optString("url"))
      if (url.protocol != "https" || url.host != "starscale.app") return null
      val link = (url.openConnection() as HttpsURLConnection).apply { connectTimeout = 3000; readTimeout = 4000; instanceFollowRedirects = false }
      try {
        if (link.responseCode != 200 || link.contentLength > MOST_BYTES) return null
        val fresh = File(kept.parentFile, "$key.${System.nanoTime()}.part")
        fresh.outputStream().use { out -> link.inputStream.use { it.copyTo(out) } }
        fresh.renameTo(kept)
      } finally { link.disconnect() }
      kept.parentFile?.listFiles()?.sortedByDescending { it.lastModified() }?.drop(MOST_KEPT)?.forEach { it.delete() }
      kept.takeIf { it.length() > 0 }
    } catch (error: Exception) { Log.w("StarScaleNotice", "Picture not fetched", error); null }
  }

  fun bitmap(context: Context, picture: JSONObject?): Bitmap? = file(context, picture)?.let { BitmapFactory.decodeFile(it.path) }
}
