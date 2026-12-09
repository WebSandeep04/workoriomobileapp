package com.workorio.calling

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.telephony.TelephonyManager

class CallStateReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return

        // If active React Native module is alive, let CallTrackingModule handle telephony events
        if (CallTrackingModule.instance != null) return

        val stateStr = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
        val activeAttempt = CallTrackingManager.getActiveAttempt(context) ?: return
        if (activeAttempt.optString("tracking_source", "") == "native_incall") return

        if (stateStr == TelephonyManager.EXTRA_STATE_OFFHOOK) {
            // Never treat OFFHOOK as answered — only dialing
            activeAttempt.put("status", "dialing")
            activeAttempt.put("tracking_source", "telephony_fallback")
            activeAttempt.put("dialing_at", CallTrackingManager.nowIsoUtc())
            CallTrackingManager.setActiveAttempt(context, activeAttempt)
        } else if (stateStr == TelephonyManager.EXTRA_STATE_IDLE) {
            val status = activeAttempt.optString("status", "")
            if (status != "dialing" && status != "initiated") return

            val pendingResult = goAsync()
            val appCtx = context.applicationContext
            Handler(Looper.getMainLooper()).postDelayed({
                try {
                    val phone = activeAttempt.optString("phone_number", "")
                    val initMs = activeAttempt.optLong("initiated_at_ms", System.currentTimeMillis() - 60000L)
                    val match = CallTrackingManager.queryMatchingCallLog(appCtx, phone, initMs)

                    val finalStatus: String
                    val verificationStatus: String
                    val durationSeconds: Int

                    if (match.found) {
                        durationSeconds = match.durationSeconds
                        verificationStatus = "verified"
                        finalStatus = if (durationSeconds > 0) "disconnected" else "unanswered"
                    } else {
                        durationSeconds = 0
                        verificationStatus = "unverified"
                        finalStatus = "unknown"
                    }

                    activeAttempt.put("status", finalStatus)
                    activeAttempt.put("verification_status", verificationStatus)
                    activeAttempt.put("duration_seconds", durationSeconds)
                    activeAttempt.put("tracking_source", "telephony_fallback")
                    activeAttempt.put("disconnected_at", CallTrackingManager.nowIsoUtc())
                    if (durationSeconds == 0) {
                        activeAttempt.remove("answered_at")
                    }

                    CallTrackingManager.enqueueOfflineAttempt(appCtx, activeAttempt)
                    CallTrackingManager.setActiveAttempt(appCtx, null)
                } finally {
                    pendingResult.finish()
                }
            }, 1500L)
        }
    }
}
