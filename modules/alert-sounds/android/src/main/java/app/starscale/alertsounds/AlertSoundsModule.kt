package app.starscale.alertsounds

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ContentValues
import android.media.AudioAttributes
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.provider.MediaStore
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

class AlertSoundsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StarScaleAlertSounds")

    // Notices.kt is in this app: the server may leave the drawing of notifications to it.
    Function("noticeVersion") { 1 }

    // Moving pictures stop while the battery saver is on.
    Function("isPowerSaveMode") {
      appContext.reactContext?.getSystemService(PowerManager::class.java)?.isPowerSaveMode ?: false
    }

    AsyncFunction("installSoundAsync") { source: String, extension: String ->
      check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
      val context = requireNotNull(appContext.reactContext)
      val resolver = context.contentResolver
      val sourceUri = Uri.parse(source)
      val mime = requireNotNull(audioTypes[extension])
      require(sourceUri.scheme == "file" || sourceUri.scheme == "content")

      val metadata = MediaMetadataRetriever()
      try {
        metadata.setDataSource(context, sourceUri)
        val duration = metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        require(duration in 1..30_000L && metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == "yes")
      } finally {
        metadata.release()
      }

      val soundId = UUID.randomUUID().toString().replace("-", "")
      val collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
      val uri = requireNotNull(resolver.insert(collection, ContentValues().apply {
        put(MediaStore.Audio.Media.DISPLAY_NAME, "StarScale-$soundId.$extension")
        put(MediaStore.Audio.Media.MIME_TYPE, mime)
        put(MediaStore.Audio.Media.RELATIVE_PATH, "${Environment.DIRECTORY_NOTIFICATIONS}/StarScale")
        put(MediaStore.Audio.Media.IS_NOTIFICATION, 1)
        put(MediaStore.Audio.Media.IS_PENDING, 1)
      }))
      try {
        requireNotNull(resolver.openInputStream(sourceUri)).use { input ->
          requireNotNull(resolver.openOutputStream(uri)).use { output ->
            val buffer = ByteArray(8192)
            var total = 0
            while (true) {
              val bytes = input.read(buffer)
              if (bytes < 0) break
              total += bytes
              require(total <= 10 * 1024 * 1024)
              output.write(buffer, 0, bytes)
            }
          }
        }
        resolver.update(uri, ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }, null, null)
        val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build()
        val notifications = context.getSystemService(NotificationManager::class.java)
        val channels = listOf("sale", "tracking").flatMap { kind ->
          listOf(true, false).map { vibrate ->
            val id = "$kind-custom-$soundId-${if (vibrate) "v" else "q"}"
            val name = if (kind == "sale") "StarScale · Sales" else "StarScale · Tracking"
            NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH).apply {
              setSound(uri, attributes)
              if (vibrate) vibrationPattern = longArrayOf(0, 250, 120, 250)
              enableVibration(vibrate)
            }
          }
        }
        notifications.createNotificationChannels(channels)
        mapOf("id" to soundId, "uri" to uri.toString())
      } catch (error: Exception) {
        resolver.delete(uri, null, null)
        throw error
      }
    }
  }

  private val audioTypes = mapOf(
    "mp3" to "audio/mpeg",
    "m4a" to "audio/mp4",
    "aac" to "audio/aac",
    "wav" to "audio/wav",
    "ogg" to "audio/ogg",
    "flac" to "audio/flac"
  )
}
