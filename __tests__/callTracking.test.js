import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NativeModules, PermissionsAndroid, Platform, TouchableOpacity } from 'react-native';
import apiClient from '../src/api/client';
import CallTrackingService from '../src/services/CallTrackingService';
import MyCallingScreen from '../src/screens/Calling/MyCallingScreen';
import CallingRemarkScreen from '../src/screens/Calling/CallingRemarkScreen';

jest.mock('../src/api/client', () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
}));

jest.mock('../src/components/Header', () => {
  const { Text } = require('react-native');
  return ({ title }) => <Text>{title}</Text>;
});

const mockNavigate = jest.fn();
let mockRouteParams = { callingId: 101, campaignId: 5 };

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: jest.fn(),
  }),
  useIsFocused: () => true,
  useRoute: () => ({
    params: mockRouteParams,
  }),
}));

const collectText = node => {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  return collectText(node.children);
};

const flushPromises = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('CallTrackingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    CallTrackingService.completedUuids.clear();
    CallTrackingService.inFlightCompletes.clear();
    jest
      .spyOn(PermissionsAndroid, 'requestMultiple')
      .mockResolvedValue({
        'android.permission.CALL_PHONE': 'granted',
        'android.permission.READ_PHONE_STATE': 'granted',
        'android.permission.READ_CALL_LOG': 'granted',
      });
  });

  test('startCall initiates native tracked call and posts /calling/attempts/start', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { success: true } });

    const session = await CallTrackingService.startCall({
      phoneNumber: '9876543210',
      callingId: 101,
      campaignId: 5,
    });

    expect(session.success).toBe(true);
    expect(session.attemptUuid).toBeTruthy();
    expect(NativeModules.CallTrackingModule.initiateTrackedCall).toHaveBeenCalledWith(
      expect.objectContaining({
        phoneNumber: '9876543210',
        callingId: 101,
        campaignId: 5,
        attemptUuid: session.attemptUuid,
      }),
    );
    expect(apiClient.post).toHaveBeenCalledWith(
      '/calling/attempts/start',
      expect.objectContaining({
        attempt_uuid: session.attemptUuid,
        calling_id: 101,
        calling_campaign_id: 5,
        phone_number: '9876543210',
      }),
    );
  });

  test('completeAttemptOnServer deduplicates repeated completion for same attemptUuid', async () => {
    apiClient.post.mockResolvedValue({ data: { success: true } });

    const first = await CallTrackingService.completeAttemptOnServer('uuid-1', {
      status: 'disconnected',
      duration_seconds: 42,
    });
    const second = await CallTrackingService.completeAttemptOnServer('uuid-1', {
      status: 'disconnected',
      duration_seconds: 42,
    });

    expect(first.success).toBe(true);
    expect(second.deduplicated).toBe(true);
    expect(apiClient.post).toHaveBeenCalledTimes(1);
    expect(NativeModules.CallTrackingModule.removeFromOfflineQueue).toHaveBeenCalledWith('uuid-1');
  });

  test('finalizeAttemptFromCallLog marks disconnected+verified when CallLog has duration > 0', async () => {
    NativeModules.CallTrackingModule.checkLatestCallLog.mockResolvedValueOnce({
      found: true,
      duration_seconds: 65,
      date_ms: Date.now(),
      number: '9876543210',
    });
    apiClient.post.mockResolvedValueOnce({ data: { success: true } });

    const res = await CallTrackingService.finalizeAttemptFromCallLog({
      attemptUuid: 'uuid-log-1',
      phoneNumber: '9876543210',
      initiatedAtMs: Date.now() - 10000,
      callingId: 101,
      campaignId: 5,
    });

    expect(res.success).toBe(true);
    expect(apiClient.post).toHaveBeenCalledWith(
      '/calling/attempts/uuid-log-1/complete',
      expect.objectContaining({
        status: 'disconnected',
        duration_seconds: 65,
        verification_status: 'verified',
        tracking_source: 'telephony_fallback',
      }),
    );
  });

  test('finalizeAttemptFromCallLog marks unanswered when CallLog duration is 0', async () => {
    NativeModules.CallTrackingModule.checkLatestCallLog.mockResolvedValueOnce({
      found: false,
      duration_seconds: 0,
      date_ms: 0,
      number: '9876543210',
    });
    apiClient.post.mockResolvedValueOnce({ data: { success: true } });

    const res = await CallTrackingService.finalizeAttemptFromCallLog({
      attemptUuid: 'uuid-log-2',
      phoneNumber: '9876543210',
      initiatedAtMs: Date.now() - 10000,
      callingId: 101,
      campaignId: 5,
    });

    expect(res.success).toBe(true);
    expect(apiClient.post).toHaveBeenCalledWith(
      '/calling/attempts/uuid-log-2/complete',
      expect.objectContaining({
        status: 'unanswered',
        duration_seconds: 0,
        verification_status: 'unverified',
      }),
    );
  });

  test('syncOfflineQueue posts queued attempts and clears native queue', async () => {
    NativeModules.CallTrackingModule.getOfflineQueue.mockResolvedValueOnce([
      { attempt_uuid: 'offline-1', status: 'disconnected', duration_seconds: 12 },
    ]);
    apiClient.post.mockResolvedValueOnce({ data: { success: true } });

    const res = await CallTrackingService.syncOfflineQueue();
    expect(res.synced).toBe(1);
    expect(apiClient.post).toHaveBeenCalledWith('/calling/attempts/sync', {
      attempts: [{ attempt_uuid: 'offline-1', status: 'disconnected', duration_seconds: 12 }],
    });
    expect(NativeModules.CallTrackingModule.clearOfflineQueue).toHaveBeenCalled();
  });
});

describe('Calling screens integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    jest
      .spyOn(PermissionsAndroid, 'requestMultiple')
      .mockResolvedValue({
        'android.permission.CALL_PHONE': 'granted',
        'android.permission.READ_PHONE_STATE': 'granted',
        'android.permission.READ_CALL_LOG': 'granted',
      });
  });

  test('MyCallingScreen starts tracked call and shows live call banner', async () => {
    apiClient.get.mockImplementation(url => {
      if (url === '/calling/my-filters') {
        return Promise.resolve({
          data: { campaigns: [], states: [], cities: [], calling_types: [] },
        });
      }
      if (url === '/calling/my-calls') {
        return Promise.resolve({
          data: {
            data: [
              {
                id: 101,
                calling_campaign_id: 5,
                name: 'Acme Lead',
                company_name: 'Acme Corp',
                phone: '9876543210',
                campaign_name: 'Q4 Outreach',
                calling_type_name: 'New',
              },
            ],
            current_page: 1,
            last_page: 1,
            total: 1,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
    apiClient.post.mockResolvedValue({ data: { success: true } });

    let renderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<MyCallingScreen />);
    });
    await flushPromises();

    const treeText = collectText(renderer.toJSON());
    expect(treeText).toContain('Acme Lead');

    const callButton = renderer.root
      .findAllByType(TouchableOpacity)
      .find(btn => collectText(btn).trim() === 'Call');
    expect(callButton).toBeTruthy();

    await act(async () => {
      await callButton.props.onPress();
    });
    await flushPromises();

    expect(NativeModules.CallTrackingModule.initiateTrackedCall).toHaveBeenCalled();
    expect(collectText(renderer.toJSON())).toContain('Acme Lead (9876543210)');

    await act(async () => {
      renderer.unmount();
    });
  });

  test('CallingRemarkScreen renders Device-Verified Call Trails from /calling/attempts', async () => {
    mockRouteParams = { callingId: 101, campaignId: 5 };
    apiClient.get.mockImplementation(url => {
      if (url === '/calling/101/remarks') {
        return Promise.resolve({
          data: {
            lead: {
              id: 101,
              name: 'Acme Lead',
              company_name: 'Acme Corp',
              phone: '9876543210',
              status_name: 'Interested',
            },
            remarks: [],
          },
        });
      }
      if (url === '/calling/remarks/meta') {
        return Promise.resolve({
          data: { calling_types: [], whatsapp_templates: [], sales_users: [] },
        });
      }
      if (url === '/calling/attempts') {
        return Promise.resolve({
          data: {
            attempts: [
              {
                attempt_uuid: 'a-1',
                phone_number: '9876543210',
                status: 'disconnected',
                verification_status: 'verified',
                duration_seconds: 65,
                tracking_source: 'native_incall',
              },
              {
                attempt_uuid: 'a-2',
                phone_number: '9876543210',
                status: 'unanswered',
                verification_status: 'unverified',
                duration_seconds: 0,
                tracking_source: 'telephony_fallback',
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    let renderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<CallingRemarkScreen />);
    });
    await flushPromises();

    const treeText = collectText(renderer.toJSON());
    expect(treeText).toContain('Device-Verified Call Trails');
    expect(treeText).toContain('CONNECTED');
    expect(treeText).toContain('VERIFIED');
    expect(treeText).toContain('01:05 (65s)');
    expect(treeText).toContain('UNANSWERED');
    expect(treeText).toContain('UNVERIFIED');
    expect(treeText).toContain('00:00 (0s)');

    await act(async () => {
      renderer.unmount();
    });
  });
});
