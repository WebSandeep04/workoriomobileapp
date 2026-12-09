import api, { setApiToken, setTenantId, setupInterceptors } from '../src/api/client';
import { store } from '../src/store/store';
import Toast from 'react-native-toast-message';

import { loginUser, logoutUser, clearError } from '../src/store/slices/authSlice';
import { fetchAttendanceStatus, clearMessages as clearAttendanceMsgs } from '../src/store/slices/attendanceSlice';
import { fetchBusinessCards, saveBusinessCard, deleteBusinessCard } from '../src/store/slices/businessCardSlice';
import { fetchLeadGenLeads, fetchLeadGenStats, addLeadGen, reassignLeadGen } from '../src/store/slices/leadGenSlice';
import { fetchMyLeads } from '../src/store/slices/leadSlice';
import { fetchLeaveHistory, fetchLeaveApprovals } from '../src/store/slices/leaveSlice';
import { fetchPettyCashEntries, fetchPettyCashStats } from '../src/store/slices/pettyCashSlice';
import { fetchProjects } from '../src/store/slices/projectsSlice';
import { fetchProspects, createProspect } from '../src/store/slices/prospectSlice';
import {
  fetchSubscriptions,
  fetchSubscriptionStats,
  createSubscription,
  updateSubscriptionStatus,
  fetchSubscriptionHistory,
  clearSubscriptionMessages,
} from '../src/store/slices/subscriptionSlice';
import {
  fetchCreatedTasks,
  fetchAssignedTasks,
  fetchFormData as fetchTaskFormData,
  clearTaskMessages,
} from '../src/store/slices/taskSlice';
import {
  fetchFormData as fetchWorklogFormData,
  validateDate,
  submitWorklog,
  fetchHistory,
  fetchMissingSummary,
  deleteEntry,
} from '../src/store/slices/worklogSlice';

describe('API Client & Global Interceptors', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('setApiToken sets and clears Authorization header', () => {
    setApiToken('abc-123');
    expect(api.defaults.headers.common.Authorization).toBe('Bearer abc-123');

    setApiToken(null);
    expect(api.defaults.headers.common.Authorization).toBeUndefined();
  });

  test('setTenantId sets and clears X-Tenant-ID header', () => {
    setTenantId('tenant-99');
    expect(api.defaults.headers.common['X-Tenant-ID']).toBe('tenant-99');

    setTenantId(null);
    expect(api.defaults.headers.common['X-Tenant-ID']).toBeUndefined();
  });

  test('setupInterceptors dispatches logoutUser on 401 response', async () => {
    const mockStore = { dispatch: jest.fn() };
    setupInterceptors(mockStore);
    const handlers = api.interceptors.response.handlers;
    const lastHandler = handlers[handlers.length - 1];

    const err401 = { response: { status: 401 } };
    await expect(lastHandler.rejected(err401)).rejects.toEqual(err401);
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text1: 'Session Expired' })
    );
    expect(mockStore.dispatch).toHaveBeenCalled();
  });

  test('setupInterceptors passes through non-401 errors without logout', async () => {
    const mockStore = { dispatch: jest.fn() };
    setupInterceptors(mockStore);
    const handlers = api.interceptors.response.handlers;
    const lastHandler = handlers[handlers.length - 1];

    const err500 = { response: { status: 500 } };
    await expect(lastHandler.rejected(err500)).rejects.toEqual(err500);
    expect(mockStore.dispatch).not.toHaveBeenCalled();
  });
});

describe('Redux Store & All 13 Slices', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('store registers all expected slice keys', () => {
    const state = store.getState();
    expect(state).toHaveProperty('auth');
    expect(state).toHaveProperty('attendance');
    expect(state).toHaveProperty('worklog');
    expect(state).toHaveProperty('task');
    expect(state).toHaveProperty('leave');
    expect(state).toHaveProperty('lead');
    expect(state).toHaveProperty('subscription');
    expect(state).toHaveProperty('businessCard');
    expect(state).toHaveProperty('pettyCash');
    expect(state).toHaveProperty('leadGen');
    expect(state).toHaveProperty('prospect');
    expect(state).toHaveProperty('location');
    expect(state).toHaveProperty('projects');
  });

  test('authSlice loginUser fulfilled & rejected + logoutUser', async () => {
    jest.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: { token: 'tok-1', id: 1, name: 'Admin', role_name: 'admin' },
      },
    });

    await store.dispatch(loginUser({ email: 'a@b.com', password: '123' }));
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.user.name).toBe('Admin');

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true } });
    await store.dispatch(logoutUser());
    expect(store.getState().auth.isAuthenticated).toBe(false);

    store.dispatch(clearError());
    expect(store.getState().auth.error).toBeNull();
  });

  test('attendanceSlice fetchAttendanceStatus & clearMessages', async () => {
    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        status: {
          office: { can_start: false, can_end: true, last_action_time: '09:30 AM' },
          field: {},
          break: {},
        },
      },
    });
    await store.dispatch(fetchAttendanceStatus());
    expect(store.getState().attendance.status.office.can_end).toBe(true);
    store.dispatch(clearAttendanceMsgs());
    expect(store.getState().attendance.error).toBeNull();
  });

  test('businessCardSlice fetch, save, delete', async () => {
    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: [{ id: 10, name: 'Jane Doe', company_name: 'Acme' }] },
    });
    await store.dispatch(fetchBusinessCards());
    expect(store.getState().businessCard.cards).toHaveLength(1);

    jest.spyOn(api, 'post').mockResolvedValueOnce({
      data: { data: { id: 11, name: 'Bob', company_name: 'Beta' } },
    });
    await store.dispatch(saveBusinessCard({ name: 'Bob' }));
    expect(store.getState().businessCard.cards).toHaveLength(2);

    jest.spyOn(api, 'delete').mockResolvedValueOnce({ data: { success: true } });
    await store.dispatch(deleteBusinessCard(11));
    expect(store.getState().businessCard.cards).toHaveLength(1);
  });

  test('leadGenSlice fetchLeads, fetchStats, addLeadGen, reassignLeadGen', async () => {
    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: [{ id: 5, leads_name: 'Lead A' }], current_page: 1, last_page: 1, total: 1 },
    });
    await store.dispatch(fetchLeadGenLeads({ page: 1 }));
    expect(store.getState().leadGen.leads).toHaveLength(1);

    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: { summary: { today_new: 3 }, status_counts: [] } },
    });
    await store.dispatch(fetchLeadGenStats());
    expect(store.getState().leadGen.stats.summary.today_new).toBe(3);

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true, message: 'Created' } });
    await store.dispatch(addLeadGen({ leads_name: 'Lead B' }));
    expect(store.getState().leadGen.successMessage).toBe('Created');

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true, message: 'Transferred' } });
    await store.dispatch(reassignLeadGen({ lead_id: 5, new_user_id: 2 }));
    expect(store.getState().leadGen.successMessage).toBe('Transferred');
  });

  test('subscriptionSlice fetch, stats, create, updateStatus, history', async () => {
    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: [{ id: 1, subscription_name: 'AMC', amount: 5000 }], current_page: 1, last_page: 1, total: 1 },
    });
    await store.dispatch(fetchSubscriptions({ page: 1 }));
    expect(store.getState().subscription.subscriptions).toHaveLength(1);

    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { stats: { total_customers: 4, total_subscriptions: 10, coming_due: 2, overdue: 1 } },
    });
    await store.dispatch(fetchSubscriptionStats());
    expect(store.getState().subscription.stats.overdue).toBe(1);

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true, message: 'Sub created' } });
    await store.dispatch(createSubscription({ amount: 5000 }));
    expect(store.getState().subscription.successMessage).toBe('Sub created');

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true, message: 'Renewed' } });
    await store.dispatch(updateSubscriptionStatus({ id: 1, data: { status: 'Paid' } }));
    expect(store.getState().subscription.successMessage).toBe('Renewed');

    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: [{ period_start: '2026-01-01', status: 'Paid', amount: 5000 }], current_page: 1, last_page: 1, total: 1 },
    });
    await store.dispatch(fetchSubscriptionHistory({ id: 1 }));
    expect(store.getState().subscription.history).toHaveLength(1);

    store.dispatch(clearSubscriptionMessages());
    expect(store.getState().subscription.successMessage).toBeNull();
  });

  test('worklogSlice history pagination appends page 2 & missingSummary works', async () => {
    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: [{ id: 1, hours: 2, minutes: 0, status: 'pending' }], current_page: 1, total: 2 },
    });
    await store.dispatch(fetchHistory({ page: 1 }));
    expect(store.getState().worklog.history.data).toHaveLength(1);

    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { data: [{ id: 2, hours: 3, minutes: 30, status: 'approved' }], current_page: 2, total: 2 },
    });
    await store.dispatch(fetchHistory({ page: 2 }));
    expect(store.getState().worklog.history.data).toHaveLength(2);

    jest.spyOn(api, 'delete').mockResolvedValueOnce({ data: { success: true } });
    await store.dispatch(deleteEntry(1));
    expect(store.getState().worklog.history.data).toHaveLength(1);

    jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { summary: [{ date: '2026-12-01', count: 2, missing_users: [{ id: 1, name: 'Test' }] }], total_missing_dates: 1 },
    });
    await store.dispatch(fetchMissingSummary());
    expect(store.getState().worklog.missingSummary.total_missing_dates).toBe(1);

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true, message: 'Valid' } });
    await store.dispatch(validateDate('2026-12-02'));
    expect(store.getState().worklog.dateValidation.isValid).toBe(true);

    jest.spyOn(api, 'get').mockResolvedValueOnce({ data: { entry_types: [], customers: [] } });
    await store.dispatch(fetchWorklogFormData());

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: true, message: 'Submitted' } });
    await store.dispatch(submitWorklog({ work_date: '2026-12-02', entries: [] }));
  });

  test('taskSlice, leadSlice, leaveSlice, pettyCashSlice, projectsSlice, prospectSlice thunks', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: { tasks: [], data: [], projects: [], stats: {} } });
    await store.dispatch(fetchCreatedTasks());
    await store.dispatch(fetchAssignedTasks());
    await store.dispatch(fetchTaskFormData());
    store.dispatch(clearTaskMessages());

    await store.dispatch(fetchMyLeads({ page: 1 }));
    await store.dispatch(fetchLeaveHistory());
    await store.dispatch(fetchLeaveApprovals());
    await store.dispatch(fetchPettyCashEntries({ page: 1 }));
    await store.dispatch(fetchPettyCashStats({}));
    await store.dispatch(fetchProjects({ page: 1 }));
    await store.dispatch(fetchProspects({ search: '' }));

    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { data: { id: 9, prospectus_name: 'Corp' } } });
    await store.dispatch(createProspect({ prospectus_name: 'Corp' }));
  });
});
