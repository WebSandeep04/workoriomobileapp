package com.workorio.calling

import android.Manifest
import android.app.Activity
import android.app.role.RoleManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.telecom.TelecomManager
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject
import java.util.UUID

class CallTrackingModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    companion object {
        @Volatile
        var instance: CallTrackingModule? = null
        private const val REQUEST_CODE_DEFAULT_DIALER = 4421
    }

    private var defaultDialerPromise: Promise? = null
    private var telephonyManager: TelephonyManager? = null
    private var telephonyCallback: Any? = null
    @Suppress("DEPRECATION")
    private var phoneStateListener: PhoneStateListener? = null
    private var isOffhookObserved = false
    private val mainHandler = Handler(Looper.getMainLooper())

    private val callEventReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action != CallTrackingManager.ACTION_CALL_EVENT) return
            val eventName = intent.getStringExtra("eventName") ?: return
            val payloadStr = intent.getStringExtra("payload") ?: "{}"
            try {
                val json = JSONObject(payloadStr)
                emitEvent(eventName, jsonToWritableMap(json))
            } catch (_: Exception) {
            }
        }
    }

    init {
        instance = this
        reactContext.addActivityEventListener(this)
        registerInternalReceiver()
        registerTelephonyObserver()
    }

    override fun getName(): String = "CallTrackingModule"

    override fun invalidate() {
        super.invalidate()
        if (instance === this) instance = null
        try {
            reactContext.unregisterReceiver(callEventReceiver)
        } catch (_: Exception) {
        }
        unregisterTelephonyObserver()
    }

    private fun registerInternalReceiver() {
        val filter = IntentFilter(CallTrackingManager.ACTION_CALL_EVENT)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            reactContext.registerReceiver(callEventReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            reactContext.registerReceiver(callEventReceiver, filter)
        }
    }

    private fun registerTelephonyObserver() {
        try {
            unregisterTelephonyObserver()
            val tm = reactContext.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
            telephonyManager = tm

            if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) {
                return
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
                    override fun onCallStateChanged(state: Int) {
                        handleTelephonyState(state)
                    }
                }
                telephonyCallback = cb
                tm.registerTelephonyCallback(reactContext.mainExecutor, cb)
            } else {
                @Suppress("DEPRECATION")
                val listener = object : PhoneStateListener() {
                    @Deprecated("Deprecated in Java")
                    override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                        handleTelephonyState(state)
                    }
                }
                phoneStateListener = listener
                @Suppress("DEPRECATION")
                tm.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
            }
        } catch (_: Exception) {
        }
    }

    private fun unregisterTelephonyObserver() {
        val tm = telephonyManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val cb = telephonyCallback as? TelephonyCallback
                if (cb != null) tm.unregisterTelephonyCallback(cb)
            } else {
                @Suppress("DEPRECATION")
                val listener = phoneStateListener
                @Suppress("DEPRECATION")
                if (listener != null) tm.listen(listener, PhoneStateListener.LISTEN_NONE)
            }
        } catch (_: Exception) {
        }
    }

    private fun handleTelephonyState(state: Int) {
        val active = CallTrackingManager.getActiveAttempt(reactContext) ?: return
        if (active.optString("tracking_source", "") == "native_incall") return
        val uuid = active.optString("attempt_uuid", "")

        when (state) {
            TelephonyManager.CALL_STATE_OFFHOOK -> {
                isOffhookObserved = true
                // Never treat OFFHOOK as answered
                active.put("status", "dialing")
                active.put("tracking_source", "telephony_fallback")
                active.put("dialing_at", CallTrackingManager.nowIsoUtc())
                CallTrackingManager.setActiveAttempt(reactContext, active)
                emitEvent("callDialing", jsonToWritableMap(active))
            }
            TelephonyManager.CALL_STATE_IDLE -> {
                if (!isOffhookObserved) return
                isOffhookObserved = false

                active.put("status", "verifying")
                emitEvent("callVerifying", jsonToWritableMap(active))

                val phone = active.optString("phone_number", "")
                val initMs = active.optLong("initiated_at_ms", System.currentTimeMillis() - 60000L)

                mainHandler.postDelayed({
                    val currentActive = CallTrackingManager.getActiveAttempt(reactContext)
                    if (currentActive == null || currentActive.optString("attempt_uuid", "") != uuid) {
                        return@postDelayed
                    }
                    if (currentActive.optString("tracking_source", "") == "native_incall") {
                        return@postDelayed
                    }

                    val match = CallTrackingManager.queryMatchingCallLog(reactContext, phone, initMs)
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

                    currentActive.put("status", finalStatus)
                    currentActive.put("verification_status", verificationStatus)
                    currentActive.put("duration_seconds", durationSeconds)
                    currentActive.put("tracking_source", "telephony_fallback")
                    currentActive.put("disconnected_at", CallTrackingManager.nowIsoUtc())
                    if (durationSeconds == 0) {
                        currentActive.remove("answered_at")
                    }

                    CallTrackingManager.enqueueOfflineAttempt(reactContext, currentActive)
                    CallTrackingManager.setActiveAttempt(reactContext, null)
                    emitEvent("callDisconnected", jsonToWritableMap(currentActive))
                }, 1500L)
            }
        }
    }

    @ReactMethod
    fun isDefaultDialer(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                val isDefault = tm?.defaultDialerPackage == reactContext.packageName
                promise.resolve(isDefault)
            } else {
                promise.resolve(false)
            }
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestDefaultDialerRole(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }
        try {
            defaultDialerPromise = promise
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val rm = reactContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
                if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_DIALER) && !rm.isRoleHeld(RoleManager.ROLE_DIALER)) {
                    val intent = rm.createRequestRoleIntent(RoleManager.ROLE_DIALER)
                    activity.startActivityForResult(intent, REQUEST_CODE_DEFAULT_DIALER)
                    return
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val intent = Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER).apply {
                    putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, reactContext.packageName)
                }
                activity.startActivityForResult(intent, REQUEST_CODE_DEFAULT_DIALER)
                return
            }
            defaultDialerPromise = null
            promise.resolve(false)
        } catch (e: Exception) {
            defaultDialerPromise = null
            promise.resolve(false)
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQUEST_CODE_DEFAULT_DIALER) {
            val tm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            } else null
            val isDefault = tm?.defaultDialerPackage == reactContext.packageName
            defaultDialerPromise?.resolve(isDefault)
            defaultDialerPromise = null
        }
    }

    override fun onNewIntent(intent: Intent) {}

    @ReactMethod
    fun initiateTrackedCall(params: ReadableMap, promise: Promise) {
        try {
            val phoneNumber = params.getString("phoneNumber") ?: ""
            if (phoneNumber.isBlank()) {
                promise.reject("INVALID_PHONE", "Phone number is required")
                return
            }

            val callingId = if (params.hasKey("callingId")) params.getInt("callingId") else 0
            val campaignId = if (params.hasKey("campaignId") && !params.isNull("campaignId")) params.getInt("campaignId") else -1
            val uuid = if (params.hasKey("attemptUuid") && !params.getString("attemptUuid").isNullOrBlank()) {
                params.getString("attemptUuid")!!
            } else {
                UUID.randomUUID().toString()
            }

            val deviceId = Settings.Secure.getString(reactContext.contentResolver, Settings.Secure.ANDROID_ID) ?: ""
            val nowMs = System.currentTimeMillis()
            val nowIso = CallTrackingManager.nowIsoUtc()

            isOffhookObserved = false
            registerTelephonyObserver()

            val attempt = JSONObject().apply {
                put("attempt_uuid", uuid)
                put("calling_id", callingId)
                if (campaignId > 0) put("calling_campaign_id", campaignId)
                put("phone_number", phoneNumber)
                put("device_id", deviceId)
                put("status", "initiated")
                put("tracking_source", "telephony_fallback")
                put("verification_status", "unverified")
                put("duration_seconds", 0)
                put("initiated_at", nowIso)
                put("initiated_at_ms", nowMs)
            }

            CallTrackingManager.setActiveAttempt(reactContext, attempt)
            emitEvent("callInitiated", jsonToWritableMap(attempt))

            val hasCallPerm = ContextCompat.checkSelfPermission(reactContext, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
            if (!hasCallPerm) {
                promise.reject("PERMISSION_DENIED", "CALL_PHONE permission is required to place direct calls")
                return
            }

            val callIntent = Intent(Intent.ACTION_CALL).apply {
                data = Uri.parse("tel:${Uri.encode(phoneNumber)}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(callIntent)

            promise.resolve(jsonToWritableMap(attempt))
        } catch (e: Exception) {
            promise.reject("CALL_INIT_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getActiveAttempt(promise: Promise) {
        val active = CallTrackingManager.getActiveAttempt(reactContext)
        promise.resolve(if (active != null) jsonToWritableMap(active) else null)
    }

    @ReactMethod
    fun getOfflineQueue(promise: Promise) {
        val arr = CallTrackingManager.getOfflineQueueArray(reactContext)
        val list = Arguments.createArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            list.pushMap(jsonToWritableMap(obj))
        }
        promise.resolve(list)
    }

    @ReactMethod
    fun clearOfflineQueue(promise: Promise) {
        CallTrackingManager.clearOfflineQueue(reactContext)
        promise.resolve(true)
    }

    @ReactMethod
    fun removeFromOfflineQueue(attemptUuid: String, promise: Promise) {
        CallTrackingManager.removeFromOfflineQueue(reactContext, attemptUuid)
        promise.resolve(true)
    }

    @ReactMethod
    fun isCallInProgress(promise: Promise) {
        try {
            val tm = reactContext.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
            if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
                @Suppress("DEPRECATION")
                val state = tm?.callState ?: TelephonyManager.CALL_STATE_IDLE
                promise.resolve(state != TelephonyManager.CALL_STATE_IDLE)
            } else {
                promise.resolve(false)
            }
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun checkLatestCallLog(phoneNumber: String, minDateMs: Double, promise: Promise) {
        val match = CallTrackingManager.queryMatchingCallLog(reactContext, phoneNumber, minDateMs.toLong())
        val map = Arguments.createMap().apply {
            putBoolean("found", match.found)
            putInt("duration_seconds", match.durationSeconds)
            putDouble("date_ms", match.dateMs.toDouble())
            putString("number", match.number)
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}

    private fun emitEvent(eventName: String, params: WritableMap) {
        if (!reactContext.hasActiveReactInstance()) return
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    private fun jsonToWritableMap(json: JSONObject): WritableMap {
        val map = Arguments.createMap()
        val keys = json.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            when (val value = json.opt(key)) {
                is Boolean -> map.putBoolean(key, value)
                is Int -> map.putInt(key, value)
                is Long -> map.putDouble(key, value.toDouble())
                is Double -> map.putDouble(key, value)
                is String -> map.putString(key, value)
                else -> if (value != null && value != JSONObject.NULL) {
                    map.putString(key, value.toString())
                }
            }
        }
        return map
    }
}
