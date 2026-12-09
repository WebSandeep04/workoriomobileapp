import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/client';
import Toast from 'react-native-toast-message';

// Thunks
export const fetchFormData = createAsyncThunk(
    'worklog/fetchFormData',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/worklog/form-data');
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchProjects = createAsyncThunk(
    'worklog/fetchProjects',
    async (customerId, { rejectWithValue }) => {
        try {
            const response = await api.get(`/worklog/projects/${customerId}`);
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchServices = createAsyncThunk(
    'worklog/fetchServices',
    async ({ customerId, projectName }, { rejectWithValue }) => {
        try {
            const url = `/worklog/services/${customerId}${projectName ? `?project_name=${projectName}` : ''}`;
            const response = await api.get(url);
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchModules = createAsyncThunk(
    'worklog/fetchModules',
    async (serviceId, { rejectWithValue }) => {
        try {
            const response = await api.get(`/worklog/modules/${serviceId}`);
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const validateDate = createAsyncThunk(
    'worklog/validateDate',
    async (date, { rejectWithValue }) => {
        try {
            const response = await api.post('/worklog/validate-date', { date });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const submitWorklog = createAsyncThunk(
    'worklog/submitWorklog',
    async (data, { rejectWithValue }) => {
        try {
            const response = await api.post('/worklog/submit', data);
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Worklog submitted successfully',
            });
            return response.data;
        } catch (error) {
            const msg = error.response?.data?.message || 'Failed to submit worklog';
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: msg,
            });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchHistory = createAsyncThunk(
    'worklog/fetchHistory',
    async (params = { page: 1 }, { rejectWithValue }) => {
        try {
            const response = await api.get('/worklog/history', { params });
            return { payload: response.data, page: params?.page || 1 };
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchMissingSummary = createAsyncThunk(
    'worklog/fetchMissingSummary',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/worklog/missing-summary');
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || error.message || 'Failed to load missing summary');
        }
    }
);

export const deleteEntry = createAsyncThunk(
    'worklog/deleteEntry',
    async (id, { rejectWithValue }) => {
        try {
            const response = await api.delete(`/worklog/${id}`);
            Toast.show({
                type: 'success',
                text1: 'Deleted',
                text2: 'Entry deleted successfully',
            });
            return id; // Return id to remove from state
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchPendingApprovals = createAsyncThunk(
    'worklog/fetchPendingApprovals',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/worklog/pending-approvals');
            return response.data?.data || response.data || [];
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const approveWorklog = createAsyncThunk(
    'worklog/approveWorklog',
    async ({ id, rating, remark }, { rejectWithValue }) => {
        try {
            const response = await api.post(`/worklog/${id}/approve`, { rating, remark });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Worklog approved successfully',
            });
            return { id, data: response.data };
        } catch (error) {
            const msg = error.response?.data?.message || 'Approval failed';
            Toast.show({ type: 'error', text1: 'Error', text2: msg });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const rejectWorklog = createAsyncThunk(
    'worklog/rejectWorklog',
    async ({ id, remark }, { rejectWithValue }) => {
        try {
            const response = await api.post(`/worklog/${id}/reject`, { remark });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Worklog rejected successfully',
            });
            return { id, data: response.data };
        } catch (error) {
            const msg = error.response?.data?.message || 'Rejection failed';
            Toast.show({ type: 'error', text1: 'Error', text2: msg });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const approveWorklogGroup = createAsyncThunk(
    'worklog/approveGroup',
    async ({ user_name, work_date, rating, remark }, { rejectWithValue }) => {
        try {
            const response = await api.post('/worklog/approve-group', { user_name, work_date, rating, remark });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Group approved successfully',
            });
            return { user_name, work_date, data: response.data };
        } catch (error) {
            const msg = error.response?.data?.message || 'Group approval failed';
            Toast.show({ type: 'error', text1: 'Error', text2: msg });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const rejectWorklogGroup = createAsyncThunk(
    'worklog/rejectGroup',
    async ({ user_name, work_date, remark }, { rejectWithValue }) => {
        try {
            const response = await api.post('/worklog/reject-group', { user_name, work_date, remark });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Group rejected successfully',
            });
            return { user_name, work_date, data: response.data };
        } catch (error) {
            const msg = error.response?.data?.message || 'Group rejection failed';
            Toast.show({ type: 'error', text1: 'Error', text2: msg });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const approveWorklogBulk = createAsyncThunk(
    'worklog/approveBulk',
    async ({ ids, rating, remark }, { rejectWithValue }) => {
        try {
            const response = await api.post('/worklog/approve-bulk', { ids, rating, remark });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Selected entries approved successfully',
            });
            return response.data;
        } catch (error) {
            const msg = error.response?.data?.message || 'Bulk approval failed';
            Toast.show({ type: 'error', text1: 'Error', text2: msg });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const rejectWorklogBulk = createAsyncThunk(
    'worklog/rejectBulk',
    async ({ ids, remark }, { rejectWithValue }) => {
        try {
            const response = await api.post('/worklog/reject-bulk', { ids, remark });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: response.data.message || 'Selected entries rejected successfully',
            });
            return response.data;
        } catch (error) {
            const msg = error.response?.data?.message || 'Bulk rejection failed';
            Toast.show({ type: 'error', text1: 'Error', text2: msg });
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

const initialState = {
    loading: false,
    entryTypes: [],
    customers: [],
    projects: [],
    services: [],
    modules: [],
    history: {
        data: [],
        current_page: 1,
        total: 0
    },
    dateValidation: {
        isValid: true,
        message: ''
    },
    pendingApprovals: [],
    missingSummary: {
        summary: [],
        total_missing_dates: 0,
    },
    missingSummaryLoading: false,
    missingSummaryError: null,
    actionLoading: false,
    error: null,
};

const worklogSlice = createSlice({
    name: 'worklog',
    initialState,
    reducers: {
        clearProjects: (state) => {
            state.projects = [];
        },
        clearServices: (state) => {
            state.services = [];
        },
        clearModules: (state) => {
            state.modules = [];
        },
        resetDateValidation: (state) => {
            state.dateValidation = { isValid: true, message: '' };
        }
    },
    extraReducers: (builder) => {
        builder
            // Fetch Form Data
            .addCase(fetchFormData.pending, (state) => { state.loading = true; })
            .addCase(fetchFormData.fulfilled, (state, action) => {
                state.loading = false;
                state.entryTypes = action.payload.entry_types || [];
                state.customers = action.payload.customers || [];
            })
            .addCase(fetchFormData.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Fetch Projects
            .addCase(fetchProjects.fulfilled, (state, action) => {
                state.projects = action.payload.projects || [];
            })
            // Fetch Services
            .addCase(fetchServices.fulfilled, (state, action) => {
                state.services = action.payload.services || [];
            })
            // Fetch Modules
            .addCase(fetchModules.fulfilled, (state, action) => {
                state.modules = action.payload.modules || [];
            })
            // Validate Date
            .addCase(validateDate.fulfilled, (state, action) => {
                state.dateValidation = {
                    isValid: action.payload.success,
                    message: action.payload.message
                };
            })
            .addCase(validateDate.rejected, (state, action) => {
                state.dateValidation = {
                    isValid: false,
                    message: action.payload?.message || 'Date validation failed'
                };
            })
            // Submit Worklog
            .addCase(submitWorklog.pending, (state) => { state.loading = true; })
            .addCase(submitWorklog.fulfilled, (state) => {
                state.loading = false;
                // Maybe clear form or history refresh needed?
            })
            .addCase(submitWorklog.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Fetch History
            .addCase(fetchHistory.pending, (state) => { state.loading = true; })
            .addCase(fetchHistory.fulfilled, (state, action) => {
                state.loading = false;
                const raw = action.payload?.payload ?? action.payload ?? {};
                const page = action.payload?.page || 1;
                const incomingData = Array.isArray(raw)
                    ? raw
                    : Array.isArray(raw?.data)
                    ? raw.data
                    : Array.isArray(raw?.data?.data)
                    ? raw.data.data
                    : [];
                const meta = raw?.data && !Array.isArray(raw.data) ? raw.data : raw;

                if (page > 1 && Array.isArray(state.history?.data)) {
                    const existingIds = new Set(state.history.data.map((i) => i.id));
                    const merged = [
                        ...state.history.data,
                        ...incomingData.filter((i) => !existingIds.has(i.id)),
                    ];
                    state.history = {
                        ...meta,
                        data: merged,
                        current_page: meta?.current_page || page,
                        total: meta?.total ?? merged.length,
                    };
                } else {
                    state.history = {
                        ...meta,
                        data: incomingData,
                        current_page: meta?.current_page || page,
                        total: meta?.total ?? incomingData.length,
                    };
                }
            })
            .addCase(fetchHistory.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Fetch Missing Summary
            .addCase(fetchMissingSummary.pending, (state) => {
                state.missingSummaryLoading = true;
                state.missingSummaryError = null;
            })
            .addCase(fetchMissingSummary.fulfilled, (state, action) => {
                state.missingSummaryLoading = false;
                const raw = action.payload || {};
                state.missingSummary = {
                    summary: Array.isArray(raw.summary)
                        ? raw.summary
                        : Array.isArray(raw.data)
                        ? raw.data
                        : [],
                    total_missing_dates: raw.total_missing_dates ?? (Array.isArray(raw.summary) ? raw.summary.length : 0),
                };
            })
            .addCase(fetchMissingSummary.rejected, (state, action) => {
                state.missingSummaryLoading = false;
                state.missingSummaryError = action.payload;
            })
            // Delete Entry
            .addCase(deleteEntry.fulfilled, (state, action) => {
                state.history.data = state.history.data.filter(item => item.id !== action.payload);
            })
            // Fetch Pending Approvals
            .addCase(fetchPendingApprovals.pending, (state) => { state.loading = true; })
            .addCase(fetchPendingApprovals.fulfilled, (state, action) => {
                state.loading = false;
                state.pendingApprovals = action.payload;
            })
            .addCase(fetchPendingApprovals.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Actions pending states to avoid concurrent issues
            .addMatcher(
                (action) => [
                    approveWorklog.pending.type,
                    rejectWorklog.pending.type,
                    approveWorklogGroup.pending.type,
                    rejectWorklogGroup.pending.type,
                    approveWorklogBulk.pending.type,
                    rejectWorklogBulk.pending.type
                ].includes(action.type),
                (state) => {
                    state.actionLoading = true;
                }
            )
            .addMatcher(
                (action) => [
                    approveWorklog.fulfilled.type, approveWorklog.rejected.type,
                    rejectWorklog.fulfilled.type, rejectWorklog.rejected.type,
                    approveWorklogGroup.fulfilled.type, approveWorklogGroup.rejected.type,
                    rejectWorklogGroup.fulfilled.type, rejectWorklogGroup.rejected.type,
                    approveWorklogBulk.fulfilled.type, approveWorklogBulk.rejected.type,
                    rejectWorklogBulk.fulfilled.type, rejectWorklogBulk.rejected.type
                ].includes(action.type),
                (state) => {
                    state.actionLoading = false;
                }
            );
    }
});

export const { clearProjects, clearServices, clearModules, resetDateValidation } = worklogSlice.actions;

export default worklogSlice.reducer;
