import {
  Linking,
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import apiClient from '../api/client';

const { CallTrackingModule } = NativeModules;

const generateAttemptUuid = () => {
  const s4 = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  return `${s4()}${s4()}-${s4()}-4${s4().substring(1)}-${s4()}-${s4()}${s4()}${s4()}`;
};

class CallTrackingService {
  constructor() {
    this.eventEmitter =
      Platform.OS === 'android' && CallTrackingModule
        ? new NativeEventEmitter(CallTrackingModule)
        : null;
    this.subscriptions = [];
    this.completedUuids = new Set();
    this.inFlightCompletes = new Set();
  }

  isNativeAvailable() {
    return Platform.OS === 'android' && !!CallTrackingModule;
  }

  async isCallInProgress() {
    if (!this.isNativeAvailable()) return false;
    try {
      return await CallTrackingModule.isCallInProgress();
    } catch (e) {
      return false;
    }
  }

  async isDefaultDialer() {
    if (!this.isNativeAvailable()) return false;
    try {
      return await CallTrackingModule.isDefaultDialer();
    } catch (e) {
      return false;
    }
  }

  async requestDefaultDialerRole() {
    if (!this.isNativeAvailable()) return false;
    try {
      return await CallTrackingModule.requestDefaultDialerRole();
    } catch (e) {
      return false;
    }
  }

  async requestPermissions() {
    if (Platform.OS !== 'android') return true;
    try {
      const permissions = [
        PermissionsAndroid.PERMISSIONS.CALL_PHONE,
        PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
        PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
      ].filter(Boolean);

      const results = await PermissionsAndroid.requestMultiple(permissions);
      return Object.values(results).every(
        status => status === PermissionsAndroid.RESULTS.GRANTED,
      );
    } catch (e) {
      return false;
    }
  }

  async getActiveAttempt() {
    if (!this.isNativeAvailable()) return null;
    try {
      return await CallTrackingModule.getActiveAttempt();
    } catch (e) {
      return null;
    }
  }

  async checkLatestCallLog(phoneNumber, minDateMs) {
    if (!this.isNativeAvailable()) {
      return { found: false, duration_seconds: 0, date_ms: 0, number: phoneNumber };
    }
    try {
      return await CallTrackingModule.checkLatestCallLog(
        String(phoneNumber || ''),
        Number(minDateMs || 0),
      );
    } catch (e) {
      return { found: false, duration_seconds: 0, date_ms: 0, number: phoneNumber };
    }
  }

  async completeAttemptOnServer(attemptUuid, payload = {}) {
    if (!attemptUuid) return { success: false, skipped: true };
    if (
      this.completedUuids.has(attemptUuid) ||
      this.inFlightCompletes.has(attemptUuid)
    ) {
      return { success: true, deduplicated: true };
    }

    this.inFlightCompletes.add(attemptUuid);
    try {
      const response = await apiClient.post(
        `/calling/attempts/${attemptUuid}/complete`,
        payload,
      );
      this.completedUuids.add(attemptUuid);

      if (this.isNativeAvailable() && CallTrackingModule.removeFromOfflineQueue) {
        try {
          await CallTrackingModule.removeFromOfflineQueue(attemptUuid);
        } catch (err) {
          // Ignore queue cleanup errors
        }
      }

      return { success: true, data: response?.data };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data?.message || error?.message || 'Failed to complete attempt',
      };
    } finally {
      this.inFlightCompletes.delete(attemptUuid);
    }
  }

  async finalizeAttemptFromCallLog({
    attemptUuid,
    phoneNumber,
    initiatedAtMs,
    callingId,
    campaignId,
  }) {
    if (!attemptUuid) return { success: false };
    if (
      this.completedUuids.has(attemptUuid) ||
      this.inFlightCompletes.has(attemptUuid)
    ) {
      return { success: true, deduplicated: true };
    }

    const searchFromMs = Math.max(0, Number(initiatedAtMs || Date.now()) - 5000);
    const logResult = await this.checkLatestCallLog(phoneNumber, searchFromMs);
    const durationSeconds = Number(logResult?.duration_seconds || 0);
    const found = Boolean(logResult?.found);

    const payload = {
      calling_id: callingId ?? null,
      calling_campaign_id: campaignId ?? null,
      phone_number: phoneNumber,
      status: durationSeconds > 0 ? 'disconnected' : 'unanswered',
      duration_seconds: durationSeconds,
      tracking_source: 'telephony_fallback',
      verification_status: found ? 'verified' : 'unverified',
      disconnected_at: new Date().toISOString(),
      metadata: {
        call_log_found: found,
        call_log_date_ms: logResult?.date_ms || 0,
      },
    };

    const res = await this.completeAttemptOnServer(attemptUuid, payload);
    return { ...res, payload };
  }

  async postLifecycleEvent(attemptUuid, event, extra = {}) {
    if (!attemptUuid) return;
    try {
      await apiClient.post(`/calling/attempts/${attemptUuid}/event`, {
        event,
        ...extra,
      });
    } catch (e) {
      // Non-fatal; completion or offline sync will reconcile final state
    }
  }

  initListeners(callbacks = {}) {
    this.removeListeners();
    if (!this.eventEmitter) return;

    const add = (eventName, handler) => {
      const sub = this.eventEmitter.addListener(eventName, handler);
      this.subscriptions.push(sub);
    };

    add('callInitiated', data => {
      callbacks.onCallInitiated?.(data);
    });

    add('callDialing', data => {
      const attemptUuid = data?.attempt_uuid || data?.attemptUuid;
      const timestamp = data?.dialing_at || new Date().toISOString();
      this.postLifecycleEvent(attemptUuid, 'dialing', {
        timestamp,
        dialing_at: timestamp,
        calling_id: data?.calling_id ?? null,
        calling_campaign_id: data?.calling_campaign_id ?? null,
        phone_number: data?.phone_number || '',
        tracking_source: data?.tracking_source || 'native_incall',
      });
      callbacks.onCallDialing?.(data);
    });

    add('callActive', data => {
      const attemptUuid = data?.attempt_uuid || data?.attemptUuid;
      const timestamp = data?.answered_at || new Date().toISOString();
      this.postLifecycleEvent(attemptUuid, 'active', {
        timestamp,
        answered_at: timestamp,
        calling_id: data?.calling_id ?? null,
        calling_campaign_id: data?.calling_campaign_id ?? null,
        phone_number: data?.phone_number || '',
        tracking_source: data?.tracking_source || 'native_incall',
      });
      callbacks.onCallActive?.(data);
    });

    add('callVerifying', data => {
      callbacks.onCallVerifying?.(data);
    });

    add('callDisconnected', async data => {
      const attemptUuid = data?.attempt_uuid || data?.attemptUuid;
      const payload = {
        calling_id: data?.calling_id ?? null,
        calling_campaign_id: data?.calling_campaign_id ?? null,
        phone_number: data?.phone_number || '',
        status: data?.status || (Number(data?.duration_seconds || 0) > 0 ? 'disconnected' : 'unanswered'),
        duration_seconds: Number(data?.duration_seconds || 0),
        tracking_source: data?.tracking_source || 'native_incall',
        verification_status: data?.verification_status || 'verified',
        dialing_at: data?.dialing_at || null,
        answered_at: data?.answered_at || null,
        disconnected_at: data?.disconnected_at || new Date().toISOString(),
        disconnect_cause: data?.disconnect_cause || null,
      };
      const result = await this.completeAttemptOnServer(attemptUuid, payload);
      callbacks.onCallDisconnected?.({ ...data, ...payload, serverSynced: result.success });
    });
  }

  removeListeners() {
    this.subscriptions.forEach(sub => {
      try {
        sub?.remove?.();
      } catch (e) {
        // Ignore cleanup errors
      }
    });
    this.subscriptions = [];
  }

  async getLocalAttemptsForLead(callingId, phoneNumber) {
    if (!this.isNativeAvailable() || !CallTrackingModule.getOfflineQueue) {
      return [];
    }
    try {
      const queue = await CallTrackingModule.getOfflineQueue();
      if (!Array.isArray(queue)) return [];
      const cleanDigits = String(phoneNumber || '').replace(/[^0-9]/g, '').slice(-10);
      return queue
        .filter(item => {
          if (!item) return false;
          if (callingId && Number(item.calling_id) === Number(callingId)) {
            return true;
          }
          if (cleanDigits.length >= 7) {
            const itemDigits = String(item.phone_number || '').replace(/[^0-9]/g, '').slice(-10);
            return itemDigits === cleanDigits;
          }
          return false;
        })
        .sort((a, b) => Number(b.initiated_at_ms || 0) - Number(a.initiated_at_ms || 0));
    } catch (e) {
      return [];
    }
  }

  async syncOfflineQueue() {
    if (!this.isNativeAvailable()) return { synced: 0 };
    try {
      const queue = await CallTrackingModule.getOfflineQueue();
      if (!Array.isArray(queue) || queue.length === 0) {
        return { synced: 0 };
      }

      const pending = queue.filter(
        item => item?.attempt_uuid && !this.completedUuids.has(item.attempt_uuid),
      );
      if (pending.length === 0) {
        await CallTrackingModule.clearOfflineQueue();
        return { synced: 0 };
      }

      await apiClient.post('/calling/attempts/sync', { attempts: pending });
      pending.forEach(item => {
        if (item?.attempt_uuid) {
          this.completedUuids.add(item.attempt_uuid);
        }
      });
      await CallTrackingModule.clearOfflineQueue();
      return { synced: pending.length };
    } catch (e) {
      return { synced: 0, error: e?.message };
    }
  }

  async startCall({ phoneNumber, callingId, campaignId }) {
    const cleanPhone = String(phoneNumber || '').trim();
    if (!cleanPhone) {
      throw new Error('Phone number is required to start a call');
    }

    const permissionsGranted = await this.requestPermissions();
    if (Platform.OS === 'android' && !permissionsGranted) {
      throw new Error('Phone and Call Log permissions are required to place and monitor direct calls.');
    }

    const attemptUuid = generateAttemptUuid();
    const initiatedAt = new Date().toISOString();

    let nativeAttempt = null;
    if (this.isNativeAvailable()) {
      nativeAttempt = await CallTrackingModule.initiateTrackedCall({
        phoneNumber: cleanPhone,
        callingId: callingId ? Number(callingId) : 0,
        campaignId: campaignId ? Number(campaignId) : 0,
        attemptUuid,
      });
    } else if (Platform.OS === 'android') {
      throw new Error('CallTrackingModule is not available. Please rebuild the Android app.');
    } else {
      await Linking.openURL(`tel:${cleanPhone}`);
    }

    try {
      await apiClient.post('/calling/attempts/start', {
        attempt_uuid: attemptUuid,
        calling_id: callingId ?? null,
        calling_campaign_id: campaignId ?? null,
        phone_number: cleanPhone,
        initiated_at: nativeAttempt?.initiated_at || initiatedAt,
        tracking_source: nativeAttempt?.tracking_source || 'telephony_fallback',
      });
    } catch (e) {
      // Non-fatal: attempt is persisted natively and can be completed/synced after call ends
    }

    return {
      success: true,
      attemptUuid,
      phoneNumber: cleanPhone,
      callingId,
      campaignId,
      initiatedAtMs: Date.now(),
      attempt: nativeAttempt,
    };
  }
}

export default new CallTrackingService();
