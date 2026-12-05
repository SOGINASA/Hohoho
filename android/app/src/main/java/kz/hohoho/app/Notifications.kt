package kz.hohoho.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Уведомления в приложении Android.
 *
 * Web Push внутри WebView не работает, поэтому приложение само раз в ~15 минут
 * спрашивает у сервера новые события (GET /api/notifications) и показывает их системными уведомлениями.
 * Refresh token приходит со страницы через мост HohohoAndroid.enablePush, когда человек включает уведомления.
 */
object PushSettings {
    private const val PREFS = "push"
    private const val ENABLED = "enabled"
    private const val TOKEN = "refresh"
    private const val LAST = "last_shown_id"
    private const val ASKED = "asked_permission"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun enabled(context: Context) = prefs(context).getBoolean(ENABLED, false)
    fun token(context: Context): String? = prefs(context).getString(TOKEN, null)
    fun lastShown(context: Context) = prefs(context).getInt(LAST, -1)
    fun askedPermission(context: Context) = prefs(context).getBoolean(ASKED, false)

    fun enable(context: Context, refreshToken: String) {
        val previous = token(context)
        prefs(context).edit().apply {
            putBoolean(ENABLED, true)
            putString(TOKEN, refreshToken)
            // Новый вход (возможно, другой аккаунт): чужие старые события не показываем, начинаем с текущих
            if (previous != refreshToken) putInt(LAST, -1)
        }.apply()
    }

    fun disable(context: Context) {
        prefs(context).edit().putBoolean(ENABLED, false).remove(TOKEN).putInt(LAST, -1).apply()
    }

    /** Выход из аккаунта: желание получать уведомления помним, токен забываем */
    fun signedOut(context: Context) {
        prefs(context).edit().remove(TOKEN).putInt(LAST, -1).apply()
    }

    fun markAsked(context: Context) = prefs(context).edit().putBoolean(ASKED, true).apply()
    fun setLastShown(context: Context, id: Int) = prefs(context).edit().putInt(LAST, id).apply()

    fun permissionGranted(context: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    /** Состояние для страницы: on / off / denied */
    fun state(context: Context): String = when {
        !enabled(context) -> "off"
        permissionGranted(context) -> "on"
        askedPermission(context) -> "denied"
        else -> "off"
    }
}

object NotificationPoller {
    private const val CHANNEL = "events"
    private const val JOB_ID = 1337
    private const val MAX_SHOWN = 3

    fun schedule(context: Context) {
        val scheduler = context.getSystemService(JobScheduler::class.java) ?: return
        if (scheduler.getPendingJob(JOB_ID) != null) return
        val job = JobInfo.Builder(JOB_ID, ComponentName(context, PollJob::class.java))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(15 * 60 * 1000L)
            .setPersisted(true)
            .build()
        scheduler.schedule(job)
    }

    fun cancel(context: Context) {
        context.getSystemService(JobScheduler::class.java)?.cancel(JOB_ID)
    }

    /** Один проход: обновить access token, забрать события, показать новые. Вызывать не из UI-потока. */
    fun poll(context: Context) {
        if (!PushSettings.enabled(context) || !PushSettings.permissionGranted(context)) return
        val refresh = PushSettings.token(context) ?: return
        val api = BuildConfig.SITE_URL.trimEnd('/') + "/api"

        val access = request("$api/auth/refresh", "POST", refresh)
            ?.optString("access_token")?.takeIf { it.isNotEmpty() } ?: return
        val body = request("$api/notifications", "GET", access) ?: return
        val items = body.optJSONArray("notifications") ?: return

        var maxId = 0
        val fresh = mutableListOf<JSONObject>()
        val last = PushSettings.lastShown(context)
        for (i in 0 until items.length()) {
            val item = items.getJSONObject(i)
            val id = item.optInt("id")
            if (id > maxId) maxId = id
            if (last >= 0 && id > last && item.optBoolean("unread")) fresh.add(item)
        }
        // Первый проход после включения — запоминаем, где мы, и не засыпаем человека старым
        if (last < 0) {
            PushSettings.setLastShown(context, maxId)
            return
        }
        if (fresh.isEmpty()) return
        ensureChannel(context)
        val manager = context.getSystemService(NotificationManager::class.java)
        fresh.sortBy { it.optInt("id") }
        if (fresh.size > MAX_SHOWN) {
            show(context, manager, 0, "Hohoho", "Новых событий: ${fresh.size}. Открой, чтобы посмотреть.", null)
        } else {
            fresh.forEach { item ->
                show(context, manager, item.optInt("id"), item.optString("group_name").ifEmpty { "Hohoho" },
                    item.optString("text"), target(item))
            }
        }
        PushSettings.setLastShown(context, maxOf(maxId, last))
    }

    fun showTest(context: Context): Boolean {
        if (!PushSettings.permissionGranted(context)) return false
        ensureChannel(context)
        show(context, context.getSystemService(NotificationManager::class.java), 1, "Hohoho",
            "Уведомления работают. Так придут жеребьёвка, сообщения и спасибо.", null)
        return true
    }

    private fun target(item: JSONObject): String? {
        if (item.isNull("group_id")) return null
        val group = item.opt("group_id").toString()
        return when (item.optString("kind")) {
            "message_from_santa" -> "/groups/$group/chat?with=santa"
            "message_from_recipient" -> "/groups/$group/chat?with=recipient"
            else -> "/groups/$group"
        }
    }

    private fun show(context: Context, manager: NotificationManager, id: Int, title: String, text: String, path: String?) {
        val url = BuildConfig.SITE_URL.trimEnd('/') + (path ?: "/groups")
        val open = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse(url)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pending = PendingIntent.getActivity(
            context, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            android.app.Notification.Builder(context, CHANNEL)
        } else {
            android.app.Notification.Builder(context).setPriority(android.app.Notification.PRIORITY_DEFAULT)
        }
        val notification = builder
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setColor(0xFFB4470F.toInt())
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(android.app.Notification.BigTextStyle().bigText(text))
            .setContentIntent(pending)
            .setAutoCancel(true)
            .build()
        manager.notify(id, notification)
    }

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL) != null) return
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, "События в группах", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Жеребьёвка, сообщения в чате, спасибо за подарок"
            },
        )
    }

    private fun request(url: String, method: String, token: String): JSONObject? {
        val connection = URL(url).openConnection() as HttpURLConnection
        return try {
            connection.requestMethod = method
            connection.connectTimeout = 15_000
            connection.readTimeout = 15_000
            connection.setRequestProperty("Authorization", "Bearer $token")
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("User-Agent", "HohohoAndroid/${BuildConfig.VERSION_NAME}")
            if (method == "POST") {
                connection.doOutput = true
                connection.setFixedLengthStreamingMode(0)
                connection.outputStream.close()
            }
            if (connection.responseCode !in 200..299) return null
            JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        } catch (_: Exception) {
            null
        } finally {
            connection.disconnect()
        }
    }
}

/** Фоновая проверка по расписанию системы. Без библиотек — обычный JobScheduler. */
class PollJob : JobService() {
    private val executor = Executors.newSingleThreadExecutor()

    override fun onStartJob(params: JobParameters): Boolean {
        executor.execute {
            try {
                NotificationPoller.poll(applicationContext)
            } finally {
                jobFinished(params, false)
            }
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = true

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }
}
