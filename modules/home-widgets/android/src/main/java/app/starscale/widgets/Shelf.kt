package app.starscale.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.io.File
import java.net.URL
import java.net.URLEncoder
import java.security.KeyStore
import java.util.Locale
import java.util.TimeZone
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection

/** What one placed widget shows. Each belongs to ONE shop. */
data class Look(val kind: String, val shop: String, val theme: String = "star", val pal: String? = null, val hide: Boolean = false) {
  fun json() = JSONObject().put("kind", kind).put("shop", shop).put("theme", theme).put("pal", pal ?: JSONObject.NULL).put("hide", hide)
  companion object {
    fun of(raw: JSONObject) = Look(raw.getString("kind"), raw.optString("shop"), raw.optString("theme", "star"), if (raw.isNull("pal")) null else raw.optString("pal"), raw.optBoolean("hide"))
  }
}

/** What the widgets remember on this phone. Never in a backup: the figures and the pictures live in noBackupFilesDir, the key of the account in the phone's keystore. */
object Shelf {
  private fun prefs(context: Context) = context.getSharedPreferences("starscale.widgets", Context.MODE_PRIVATE)
  fun root(context: Context) = File(context.noBackupFilesDir, "widgets").apply { mkdirs() }

  fun language(context: Context) = prefs(context).getString("language", null) ?: Locale.getDefault().language
  fun shop(context: Context) = prefs(context).getString("shop", "") ?: ""
  private fun api(context: Context) = prefs(context).getString("api", "") ?: ""

  // The account's token: encrypted with a key that never leaves this phone.
  private fun key(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (store.getKey("starscale.widgets", null) as? SecretKey)?.let { return it }
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
      init(KeyGenParameterSpec.Builder("starscale.widgets", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    }.generateKey()
  }
  private fun token(context: Context): String? = runCatching {
    val kept = Base64.decode(prefs(context).getString("token", null) ?: return null, Base64.NO_WRAP)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, kept, 0, 12)) }
    String(cipher.doFinal(kept, 12, kept.size - 12))
  }.getOrNull()
  fun signedIn(context: Context) = prefs(context).contains("token") || demo(context) != null
  /** Only in the local test build (see build.gradle): made-up figures, no account, no network. */
  private fun demo(context: Context): JSONObject? = runCatching { JSONObject(context.assets.open("widgets/demo.json").use { it.readBytes().decodeToString() }) }.getOrNull()

  fun connect(context: Context, token: String, api: String, language: String, shop: String): Boolean {
    require(api.startsWith("https://"))
    val now = "$api|$language|$shop"
    val same = prefs(context).getString("known", null) == now && token(context) == token
    if (same) return false
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
    val sealed = Base64.encodeToString(cipher.iv + cipher.doFinal(token.toByteArray()), Base64.NO_WRAP)
    prefs(context).edit().putString("token", sealed).putString("api", api).putString("language", language).putString("shop", shop).putString("known", now).apply()
    return true
  }
  /** Signed out: the key, the figures and the pictures of the account leave the phone. */
  fun forget(context: Context) {
    prefs(context).edit().remove("token").remove("known").remove("shop").apply()
    File(root(context), "figures").deleteRecursively(); File(root(context), "films").deleteRecursively()
  }

  fun look(context: Context, id: Int): Look? = prefs(context).getString("widget.$id", null)?.let { runCatching { Look.of(JSONObject(it)) }.getOrNull() }
  fun place(context: Context, id: Int, look: Look) { prefs(context).edit().putString("widget.$id", look.json().toString()).apply() }
  fun remove(context: Context, id: Int) { prefs(context).edit().remove("widget.$id").remove("state.$id").apply(); film(context, id).deleteRecursively() }
  /** The one chosen in the gallery, until Android says which number the new widget got. */
  fun await(context: Context, look: Look?) { prefs(context).edit().apply { if (look == null) remove("awaited") else putString("awaited", look.json().put("at", System.currentTimeMillis()).toString()) }.apply() }
  fun awaited(context: Context): Look? = prefs(context).getString("awaited", null)?.let { raw -> runCatching { JSONObject(raw).takeIf { System.currentTimeMillis() - it.getLong("at") < 120_000 }?.let(Look::of) }.getOrNull() }
  fun state(context: Context, id: Int) = prefs(context).getInt("state.$id", 0)
  fun state(context: Context, id: Int, state: Int) { prefs(context).edit().putInt("state.$id", state).apply() }

  fun film(context: Context, id: Int) = File(root(context), "films/$id")
  fun ids(context: Context): IntArray = AppWidgetManager.getInstance(context).let { all -> listOf(SmallWidget::class.java, WideWidget::class.java, LargeWidget::class.java).flatMap { all.getAppWidgetIds(ComponentName(context, it)).toList() }.toIntArray() }

  // ---- the figures, one file per shop ----
  private fun file(context: Context, shop: String) = File(root(context), "figures/${shop.filter { it.isLetterOrDigit() || it == '-' }}.json")
  fun kept(context: Context, shop: String): JSONObject? = runCatching { JSONObject(file(context, shop).readText()) }.getOrNull()

  class Refused(val status: Int) : Exception("status $status")
  fun ask(context: Context, path: String): JSONObject {
    demo(context)?.let { return if (path.contains("/shops")) JSONObject("""{"shops":[{"id":"demo","name":"Demo","connected":true}]}""") else it }
    val token = token(context) ?: throw Refused(401)
    val connection = URL(api(context) + path).openConnection() as HttpsURLConnection
    try {
      connection.connectTimeout = 15_000; connection.readTimeout = 60_000; connection.instanceFollowRedirects = false
      connection.setRequestProperty("accept", "application/json"); connection.setRequestProperty("accept-language", language(context)); connection.setRequestProperty("authorization", "Bearer $token")
      if (connection.responseCode != 200) throw Refused(connection.responseCode)
      return JSONObject(connection.inputStream.use { it.readBytes().decodeToString() })
    } finally { connection.disconnect() }
  }
  /** Reads the figures of one shop again. What was known stays when the network does not answer; a refused key signs the widgets out. */
  fun read(context: Context, shop: String, age: Long = 0): JSONObject? = if (age > 0 && System.currentTimeMillis() - file(context, shop).lastModified() < age) kept(context, shop) else try {
    ask(context, "/api/mobile/v1/widget?shop=${URLEncoder.encode(shop, "UTF-8")}&tz=${URLEncoder.encode(TimeZone.getDefault().id, "UTF-8")}").also { fresh -> file(context, shop).apply { parentFile?.mkdirs() }.writeText(fresh.toString()) }
  } catch (error: Refused) {
    when (error.status) { 401 -> { forget(context); null } else -> { missed = true; kept(context, shop) } }
  } catch (error: Exception) { missed = true; kept(context, shop) }
  /** A reading failed since this was last put down: WidgetJobs tries again. */
  @Volatile var missed = false
  fun tries(context: Context) = prefs(context).getInt("tries", 0)
  fun tries(context: Context, count: Int) { prefs(context).edit().putInt("tries", count).apply() }
  /** How old the figures of a shop are, in milliseconds. */
  fun age(context: Context, shop: String) = System.currentTimeMillis() - file(context, shop).lastModified()

  fun dark(context: Context) = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
  /** The phone's own colours (Android 12 and later), as the "phone colours" style wears them. */
  fun paint(context: Context): JSONObject? {
    if (Build.VERSION.SDK_INT < 31) return null
    val hex = { id: Int -> "#%06X".format(0xFFFFFF and context.getColor(id)) }
    return if (dark(context)) JSONObject().put("bg", hex(android.R.color.system_accent1_900)).put("ink", hex(android.R.color.system_neutral1_50)).put("mut", hex(android.R.color.system_neutral2_200)).put("off", hex(android.R.color.system_accent2_700)).put("dark", 1)
    else JSONObject().put("bg", hex(android.R.color.system_accent1_100)).put("ink", hex(android.R.color.system_neutral1_900)).put("mut", hex(android.R.color.system_neutral2_700)).put("off", hex(android.R.color.system_accent2_200))
  }
}
