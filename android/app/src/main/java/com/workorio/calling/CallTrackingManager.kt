package com.workorio.calling

import android.content.Context
import android.content.SharedPreferences
import android.provider.CallLog
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

object CallTrackingManager {
    private const val PREFS_NAME = "workorio_call_tracking_prefs"
    private const val KEY_ACTIVE_ATTEMPT = "active_attempt"
    private const val KEY_OFFLINE_QUEUE = "offline_queue"

    const val ACTION_CALL_EVENT = "com.workorio.calling.CALL_EVENT"

    private fun prefs(context: Context): SharedPreferences {
        return context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun nowIsoUtc(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    @Synchronized
    fun setActiveAttempt(context: Context, attempt: JSONObject?) {
        val editor = prefs(context).edit()
        if (attempt == null) {
            editor.remove(KEY_ACTIVE_ATTEMPT)
        } else {
            editor.putString(KEY_ACTIVE_ATTEMPT, attempt.toString())
        }
        editor.apply()
    }

    @Synchronized
    fun getActiveAttempt(context: Context): JSONObject? {
        val raw = prefs(context).getString(KEY_ACTIVE_ATTEMPT, null) ?: return null
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            null
        }
    }

    @Synchronized
    fun enqueueOfflineAttempt(context: Context, attempt: JSONObject) {
        val uuid = attempt.optString("attempt_uuid", "")
        if (uuid.isEmpty()) return

        val queue = getOfflineQueueArray(context)
        val updated = JSONArray()
        for (i in 0 until queue.length()) {
            val existing = queue.optJSONObject(i) ?: continue
            if (existing.optString("attempt_uuid", "") != uuid) {
                updated.put(existing)
            }
        }
        updated.put(attempt)
        prefs(context).edit().putString(KEY_OFFLINE_QUEUE, updated.toString()).apply()
    }

    @Synchronized
    fun getOfflineQueueArray(context: Context): JSONArray {
        val raw = prefs(context).getString(KEY_OFFLINE_QUEUE, null) ?: return JSONArray()
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    @Synchronized
    fun removeFromOfflineQueue(context: Context, attemptUuid: String) {
        val queue = getOfflineQueueArray(context)
        val updated = JSONArray()
        for (i in 0 until queue.length()) {
            val item = queue.optJSONObject(i) ?: continue
            if (item.optString("attempt_uuid", "") != attemptUuid) {
                updated.put(item)
            }
        }
        prefs(context).edit().putString(KEY_OFFLINE_QUEUE, updated.toString()).apply()
    }

    @Synchronized
    fun clearOfflineQueue(context: Context) {
        prefs(context).edit().remove(KEY_OFFLINE_QUEUE).apply()
    }

    fun normalizeDigits(phone: String?): String {
        if (phone.isNullOrBlank()) return ""
        return phone.replace(Regex("[^0-9]"), "")
    }

    fun numbersMatch(a: String?, b: String?): Boolean {
        val da = normalizeDigits(a)
        val db = normalizeDigits(b)
        if (da.isEmpty() || db.isEmpty()) return false
        if (da == db) return true
        val len = minOf(10, da.length, db.length)
        if (len < 7) return false
        return da.takeLast(len) == db.takeLast(len)
    }

    data class CallLogMatch(
        val found: Boolean,
        val durationSeconds: Int,
        val dateMs: Long,
        val number: String
    )

    fun queryMatchingCallLog(context: Context, targetPhone: String, minDateMs: Long): CallLogMatch {
        return try {
            val projection = arrayOf(
                CallLog.Calls.NUMBER,
                CallLog.Calls.TYPE,
                CallLog.Calls.DATE,
                CallLog.Calls.DURATION
            )
            val selection = "${CallLog.Calls.TYPE} = ? AND ${CallLog.Calls.DATE} >= ?"
            val selectionArgs = arrayOf(
                CallLog.Calls.OUTGOING_TYPE.toString(),
                (minDateMs - 5000L).toString()
            )
            val sortOrder = "${CallLog.Calls.DATE} DESC"

            context.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                projection,
                selection,
                selectionArgs,
                sortOrder
            )?.use { cursor ->
                val numIdx = cursor.getColumnIndex(CallLog.Calls.NUMBER)
                val dateIdx = cursor.getColumnIndex(CallLog.Calls.DATE)
                val durIdx = cursor.getColumnIndex(CallLog.Calls.DURATION)

                while (cursor.moveToNext()) {
                    val loggedNum = if (numIdx >= 0) cursor.getString(numIdx) ?: "" else ""
                    if (numbersMatch(loggedNum, targetPhone)) {
                        val dur = if (durIdx >= 0) cursor.getInt(durIdx).coerceAtLeast(0) else 0
                        val dt = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L
                        return CallLogMatch(found = true, durationSeconds = dur, dateMs = dt, number = loggedNum)
                    }
                }
            }
            CallLogMatch(found = false, durationSeconds = 0, dateMs = 0L, number = "")
        } catch (_: SecurityException) {
            CallLogMatch(found = false, durationSeconds = 0, dateMs = 0L, number = "")
        } catch (_: Exception) {
            CallLogMatch(found = false, durationSeconds = 0, dateMs = 0L, number = "")
        }
    }
}
