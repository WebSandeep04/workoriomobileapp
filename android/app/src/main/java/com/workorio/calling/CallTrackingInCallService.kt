package com.workorio.calling

import android.content.Intent
import android.os.Build
import android.os.SystemClock
import android.telecom.Call
import android.telecom.InCallService
import androidx.annotation.RequiresApi
import org.json.JSONObject

@RequiresApi(Build.VERSION_CODES.M)
class CallTrackingInCallService : InCallService() {

    private var activeElapsedRealtimeMs: Long = 0L
    private var wasEverActive: Boolean = false

    private val callCallback = object : Call.Callback() {
        override fun onStateChanged(call: Call, state: Int) {
            super.onStateChanged(call, state)
            val activeAttempt = CallTrackingManager.getActiveAttempt(applicationContext) ?: return
            val uuid = activeAttempt.optString("attempt_uuid", "")
            val targetPhone = activeAttempt.optString("phone_number", "")
            val callNumber = call.details?.handle?.schemeSpecificPart ?: ""

            if (targetPhone.isNotEmpty() && callNumber.isNotEmpty() && !CallTrackingManager.numbersMatch(targetPhone, callNumber)) {
                return
            }

            when (state) {
                Call.STATE_CONNECTING, Call.STATE_DIALING -> {
                    activeAttempt.put("tracking_source", "native_incall")
                    activeAttempt.put("status", "dialing")
                    activeAttempt.put("dialing_at", CallTrackingManager.nowIsoUtc())
                    CallTrackingManager.setActiveAttempt(applicationContext, activeAttempt)
                    broadcastEvent("callDialing", uuid, activeAttempt)
                }
                Call.STATE_ACTIVE -> {
                    if (!wasEverActive) {
                        wasEverActive = true
                        activeElapsedRealtimeMs = SystemClock.elapsedRealtime()
                    }
                    activeAttempt.put("tracking_source", "native_incall")
                    activeAttempt.put("status", "active")
                    activeAttempt.put("verification_status", "verified")
                    activeAttempt.put("answered_at", CallTrackingManager.nowIsoUtc())
                    CallTrackingManager.setActiveAttempt(applicationContext, activeAttempt)
                    broadcastEvent("callActive", uuid, activeAttempt)
                }
            }
        }
    }

    override fun onCallAdded(call: Call) {
        super.onCallAdded(call)
        wasEverActive = false
        activeElapsedRealtimeMs = 0L
        call.registerCallback(callCallback)
        callCallback.onStateChanged(call, call.state)
    }

    override fun onCallRemoved(call: Call) {
        super.onCallRemoved(call)
        call.unregisterCallback(callCallback)

        val activeAttempt = CallTrackingManager.getActiveAttempt(applicationContext) ?: return
        val uuid = activeAttempt.optString("attempt_uuid", "")
        val callNumber = call.details?.handle?.schemeSpecificPart ?: ""
        val targetPhone = activeAttempt.optString("phone_number", "")

        if (targetPhone.isNotEmpty() && callNumber.isNotEmpty() && !CallTrackingManager.numbersMatch(targetPhone, callNumber)) {
            return
        }

        val connectTimeMs = call.details?.connectTimeMillis ?: 0L
        var durationSeconds = 0
        if (wasEverActive) {
            durationSeconds = if (connectTimeMs > 0L) {
                ((System.currentTimeMillis() - connectTimeMs) / 1000L).toInt().coerceAtLeast(0)
            } else if (activeElapsedRealtimeMs > 0L) {
                ((SystemClock.elapsedRealtime() - activeElapsedRealtimeMs) / 1000L).toInt().coerceAtLeast(0)
            } else {
                0
            }
        }

        val disconnectCause = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            call.details?.disconnectCause?.label?.toString()
                ?: call.details?.disconnectCause?.reason?.toString()
                ?: ""
        } else {
            ""
        }

        val status = if (durationSeconds > 0) "disconnected" else "unanswered"
        activeAttempt.put("tracking_source", "native_incall")
        activeAttempt.put("status", status)
        activeAttempt.put("verification_status", "verified")
        activeAttempt.put("duration_seconds", durationSeconds)
        activeAttempt.put("disconnected_at", CallTrackingManager.nowIsoUtc())
        if (durationSeconds == 0) {
            activeAttempt.remove("answered_at")
        }
        if (disconnectCause.isNotEmpty()) {
            activeAttempt.put("disconnect_cause", disconnectCause)
        }

        CallTrackingManager.enqueueOfflineAttempt(applicationContext, activeAttempt)
        CallTrackingManager.setActiveAttempt(applicationContext, null)
        broadcastEvent("callDisconnected", uuid, activeAttempt)
    }

    private fun broadcastEvent(eventName: String, uuid: String, payload: JSONObject) {
        val intent = Intent(CallTrackingManager.ACTION_CALL_EVENT).apply {
            setPackage(packageName)
            putExtra("eventName", eventName)
            putExtra("attemptUuid", uuid)
            putExtra("payload", payload.toString())
        }
        sendBroadcast(intent)
    }
}
