import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    Modal,
    TextInput,
    ScrollView,
    Alert,
    RefreshControl,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import {
    fetchCreatedTasks,
    fetchAssignedTasks,
    fetchFormData,
    createTask,
    fetchTaskDetails,
    updateTaskStatus,
    toggleTaskDone,
    updateTask,
    deleteTask,
    addTaskRemark,
    clearTaskMessages,
    clearCurrentTask,
} from '../store/slices/taskSlice';
import Header from '../components/Header';
import { GlassBackground } from '../components/ui';

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const INITIAL_TASK_STATE = {
    customer_id: '',
    user_ids: [],
    task_name: '',
    task: '',
    task_type: 'task',
    task_priority_id: '',
    task_status_id: 1,
    estimated_efforts: '',
    due_date: '',
    is_recurring: false,
    recurrence_type: 'daily',
    recurrence_interval: '1',
    recurrence_end_date: '',
};

const CANONICAL_TASK_STATUSES = [
    { fallbackId: 'pending', label: 'Pending', aliases: ['pending'] },
    { fallbackId: 'in_progress', label: 'In Progress', aliases: ['in progress', 'in_progress', 'progress'] },
    { fallbackId: 'complete', label: 'Complete', aliases: ['complete', 'completed', 'done'] },
    { fallbackId: 'on_hold', label: 'On Hold', aliases: ['on hold', 'on_hold', 'hold'] },
    { fallbackId: 'cancelled', label: 'Cancelled', aliases: ['cancelled', 'canceled'] },
];

const formatFileSize = (bytes) => {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const isTaskCompleted = (item) => {
    if (item?.is_done) return true;
    const statusName = String(item?.status?.name || '').toLowerCase();
    return statusName === 'completed' || statusName === 'done';
};

const normalizeToYmd = (value) => {
    if (!value) return '';
    const raw = String(value).trim();
    if (!raw) return '';

    const ymdMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (ymdMatch) {
        return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, '0')}-${ymdMatch[3].padStart(2, '0')}`;
    }

    const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
        return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
    }

    if (raw.length >= 8) {
        const parsed = new Date(raw);
        if (!Number.isNaN(parsed.getTime())) {
            return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(
                parsed.getDate()
            ).padStart(2, '0')}`;
        }
    }
    return '';
};

const extractAssigneeRefs = (task) => {
    const ids = new Set();
    const names = new Set();
    let hasExplicit = false;

    const pushEntry = (entry) => {
        if (entry == null || entry === '') return;
        if (typeof entry === 'object') {
            const uid = entry?.user_id ?? entry?.user?.id ?? entry?.pivot?.user_id ?? entry?.id;
            const uname = entry?.user?.name ?? entry?.name;
            if (uid != null && uid !== '') ids.add(String(uid));
            if (uname) names.add(String(uname).trim().toLowerCase());
        } else {
            ids.add(String(entry));
        }
    };

    const arraySources = [
        task?.assignedUsers,
        task?.assigned_users,
        task?.users,
        task?.assignees,
        task?.assigned,
        task?.task_users,
        task?.taskUsers,
        task?.user_ids,
        task?.assigned_user_ids,
    ];

    arraySources.forEach((arr) => {
        if (Array.isArray(arr) && arr.length > 0) {
            hasExplicit = true;
            arr.forEach(pushEntry);
        }
    });

    if (task?.assigned_to != null && task.assigned_to !== '') {
        hasExplicit = true;
        if (Array.isArray(task.assigned_to)) {
            task.assigned_to.forEach(pushEntry);
        } else {
            pushEntry(task.assigned_to);
        }
    }

    if (task?.assignee != null && task.assignee !== '') {
        hasExplicit = true;
        pushEntry(task.assignee);
    }

    if (!hasExplicit && (task?.user_id != null || task?.user != null)) {
        if (task?.user_id != null && task.user_id !== '') ids.add(String(task.user_id));
        if (task?.user) pushEntry(task.user);
    }

    return { ids, names, hasExplicit };
};

const findOptionName = (options, selectedId) => {
    if (!selectedId || !Array.isArray(options)) return '';
    const found = options.find((opt) => String(opt?.id) === String(selectedId));
    return found?.name ? String(found.name).trim().toLowerCase() : '';
};

const INITIAL_TASK_FILTERS = {
    assigned_to: '',
    customer_id: '',
    status_id: '',
    priority_id: '',
    task_type: '', // '' | 'task' | 'qc' | 'critical_path'
    created_from: '',
    created_to: '',
};

const Task = ({ route }) => {
    const dispatch = useDispatch();
    const {
        createdTasks = [],
        assignedTasks = [],
        formData = { customers: [], users: [], statuses: [], priorities: [] },
        loading = false,
        currentTask = null,
        loadingDetails = false,
        actionLoading = false,
        error = null,
        successMessage = null,
    } = useSelector((state) => state.task || {});
    const { user } = useSelector((state) => state.auth || {});

    const [activeTab, setActiveTab] = useState(route?.params?.activeTab || 'assigned'); // 'assigned' | 'created'
    const [filters, setFilters] = useState(INITIAL_TASK_FILTERS);
    const [draftFilters, setDraftFilters] = useState(INITIAL_TASK_FILTERS);
    const [filterModalVisible, setFilterModalVisible] = useState(false);
    const [openFilterDropdown, setOpenFilterDropdown] = useState(null); // 'assigned_to' | 'customer_id' | null
    const [filterDatePickerField, setFilterDatePickerField] = useState(null); // 'created_from' | 'created_to' | null
    const [filterPickerDate, setFilterPickerDate] = useState(new Date());
    const [assignSearch, setAssignSearch] = useState('');
    const [filterCustomerSearch, setFilterCustomerSearch] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (route?.params?.activeTab) {
            setActiveTab(route.params.activeTab);
        }
    }, [route?.params?.activeTab]);

    const [createModalVisible, setCreateModalVisible] = useState(false);
    const [detailModalVisible, setDetailModalVisible] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editId, setEditId] = useState(null);
    const [newTask, setNewTask] = useState(INITIAL_TASK_STATE);
    const [remark, setRemark] = useState('');

    // Create/Edit Inline Pickers
    const [showCreateCustomerDropdown, setShowCreateCustomerDropdown] = useState(false);
    const [showCreateStatusDropdown, setShowCreateStatusDropdown] = useState(false);
    const [showCreateDueCalendar, setShowCreateDueCalendar] = useState(false);
    const [pickerDate, setPickerDate] = useState(new Date());
    const [customerSearch, setCustomerSearch] = useState('');
    const [taskFiles, setTaskFiles] = useState([]);

    const loadInitialData = useCallback(() => {
        dispatch(fetchAssignedTasks());
        dispatch(fetchCreatedTasks());
        dispatch(fetchFormData());
    }, [dispatch]);

    useFocusEffect(
        useCallback(() => {
            loadInitialData();
        }, [loadInitialData])
    );

    useEffect(() => {
        if (successMessage) {
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: successMessage,
            });
            dispatch(clearTaskMessages());
            if (createModalVisible) {
                setCreateModalVisible(false);
                setNewTask(INITIAL_TASK_STATE);
                setTaskFiles([]);
                setIsEditing(false);
                setEditId(null);
            }
        }
        if (error) {
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: typeof error === 'string' ? error : JSON.stringify(error),
            });
            dispatch(clearTaskMessages());
        }
    }, [successMessage, error, dispatch, createModalVisible]);

    const taskStatusOptions = useMemo(() => {
        const apiStatuses = Array.isArray(formData.statuses) ? formData.statuses : [];
        const usedIds = new Set();

        const mapped = CANONICAL_TASK_STATUSES.map((item) => {
            const match = apiStatuses.find((s) =>
                item.aliases.includes(String(s?.name || '').trim().toLowerCase())
            );
            if (match && match.id != null) {
                usedIds.add(String(match.id));
                return { id: match.id, name: item.label, apiName: match.name, isFromApi: true };
            }
            return { id: item.fallbackId, name: item.label, apiName: item.label, isFromApi: false };
        });

        apiStatuses.forEach((s) => {
            if (s?.id != null && !usedIds.has(String(s.id))) {
                mapped.push({ id: s.id, name: s.name || `Status ${s.id}`, apiName: s.name, isFromApi: true });
            }
        });

        return mapped;
    }, [formData.statuses]);

    const getDefaultStatusId = () => {
        const pending = taskStatusOptions.find(
            (s) => String(s?.name || '').toLowerCase() === 'pending'
        );
        return pending?.id ?? taskStatusOptions[0]?.id ?? 1;
    };

    const openCreateModal = () => {
        setIsEditing(false);
        setEditId(null);
        setShowCreateCustomerDropdown(false);
        setShowCreateStatusDropdown(false);
        setShowCreateDueCalendar(false);
        setCustomerSearch('');
        setTaskFiles([]);
        setNewTask({
            ...INITIAL_TASK_STATE,
            task_status_id: getDefaultStatusId(),
        });
        setCreateModalVisible(true);
    };

    const openEditModal = () => {
        if (!currentTask) return;

        setIsEditing(true);
        setEditId(currentTask.id);
        setShowCreateCustomerDropdown(false);
        setShowCreateStatusDropdown(false);
        setShowCreateDueCalendar(false);
        setCustomerSearch('');
        setTaskFiles([]);

        const { ids: assigneeIdSet } = extractAssigneeRefs(currentTask);
        const taskPriorityId =
            currentTask.task_priority_id || currentTask.priority?.id || currentTask.task_priority?.id || '';
        const taskStatusId = currentTask.task_status_id || currentTask.status?.id || getDefaultStatusId();

        setNewTask({
            customer_id: currentTask.customer_id || currentTask.customer?.id || '',
            user_ids: Array.from(assigneeIdSet),
            task_name: currentTask.task_name || '',
            task: typeof currentTask.task === 'string' ? currentTask.task : '',
            task_type: currentTask.task_type || 'task',
            task_priority_id: taskPriorityId,
            task_status_id: taskStatusId,
            estimated_efforts:
                currentTask.estimated_efforts != null ? String(currentTask.estimated_efforts) : '',
            due_date: currentTask.due_date ? String(currentTask.due_date).split('T')[0] : '',
            is_recurring: !!currentTask.is_recurring,
            recurrence_type: currentTask.recurrence_type || 'daily',
            recurrence_interval: currentTask.recurrence_interval ? String(currentTask.recurrence_interval) : '1',
            recurrence_end_date: currentTask.recurrence_end_date
                ? String(currentTask.recurrence_end_date).split('T')[0]
                : '',
        });

        setDetailModalVisible(false);
        setCreateModalVisible(true);
    };

    const handleBrowseTaskFiles = async () => {
        try {
            const results = await pick({
                type: [types.allFiles],
                allowMultiSelection: true,
            });
            if (!Array.isArray(results) || results.length === 0) return;

            setTaskFiles((prev) => {
                const seen = new Set(prev.map((f) => f.uri));
                const next = [...prev];
                results.forEach((file, idx) => {
                    if (file?.uri && !seen.has(file.uri)) {
                        seen.add(file.uri);
                        next.push({
                            uri: file.uri,
                            name: file.name || `file_${Date.now()}_${idx}`,
                            type: file.type || 'application/octet-stream',
                            size: file.size || 0,
                        });
                    }
                });
                return next;
            });
        } catch (err) {
            if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
                return;
            }
            Toast.show({
                type: 'error',
                text1: 'File Picker',
                text2: err?.message || 'Unable to select files.',
            });
        }
    };

    const handleDeleteTask = () => {
        Alert.alert('Delete Task', 'Are you sure you want to delete this task?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                    dispatch(deleteTask(currentTask.id)).then((result) => {
                        if (!result.error) {
                            setDetailModalVisible(false);
                        }
                    });
                },
            },
        ]);
    };

    const handleDataSubmit = () => {
        if (!String(newTask.task_name || '').trim()) {
            Toast.show({ type: 'error', text1: 'Validation', text2: 'Please enter a task title.' });
            return;
        }
        if (!newTask.customer_id) {
            Toast.show({ type: 'error', text1: 'Validation', text2: 'Please select a customer.' });
            return;
        }
        if (!Array.isArray(newTask.user_ids) || newTask.user_ids.length === 0) {
            Toast.show({ type: 'error', text1: 'Validation', text2: 'Please assign at least one user.' });
            return;
        }
        if (!String(newTask.task || '').trim()) {
            Toast.show({ type: 'error', text1: 'Validation', text2: 'Please enter a task description.' });
            return;
        }

        const data = new FormData();
        data.append('customer_id', String(newTask.customer_id));
        newTask.user_ids.forEach((id) => data.append('user_ids[]', String(id)));
        data.append('task_name', String(newTask.task_name).trim());
        data.append('task', String(newTask.task).trim());
        data.append('task_type', String(newTask.task_type || 'task'));
        if (newTask.task_priority_id) data.append('task_priority_id', String(newTask.task_priority_id));
        if (newTask.task_status_id) {
            const pickedStatus = taskStatusOptions.find(
                (s) => String(s.id) === String(newTask.task_status_id)
            );
            if (!pickedStatus || pickedStatus.isFromApi) {
                data.append('task_status_id', String(newTask.task_status_id));
            } else {
                data.append('status', String(pickedStatus.apiName || pickedStatus.name));
            }
        }
        if (String(newTask.estimated_efforts || '').trim()) {
            data.append('estimated_efforts', String(newTask.estimated_efforts).trim());
        }
        if (newTask.due_date) {
            const normalizedDue = normalizeToYmd(newTask.due_date) || String(newTask.due_date).trim();
            data.append('due_date', normalizedDue);
        }
        data.append('is_recurring', newTask.is_recurring ? '1' : '0');

        if (newTask.is_recurring) {
            data.append('recurrence_type', String(newTask.recurrence_type || 'daily'));
            data.append('recurrence_interval', String(newTask.recurrence_interval || '1'));
            if (newTask.recurrence_end_date) {
                data.append('recurrence_end_date', String(newTask.recurrence_end_date));
            }
        }

        taskFiles.forEach((file, idx) => {
            if (!file?.uri) return;
            data.append('images[]', {
                uri: Platform.OS === 'android' ? file.uri : file.uri.replace('file://', ''),
                type: file.type || 'application/octet-stream',
                name: file.name || `file_${Date.now()}_${idx}`,
            });
        });

        if (isEditing && editId) {
            dispatch(updateTask({ id: editId, data }));
        } else {
            dispatch(createTask(data));
        }
    };

    const handleTaskPress = (id) => {
        if (!id) return;
        dispatch(clearCurrentTask());
        setRemark('');
        setDetailModalVisible(true);
        dispatch(fetchTaskDetails(id));
    };

    const handleToggleDone = (id) => {
        if (!currentTask) return;
        const isMarkingDone = !currentTask.is_done;
        dispatch(toggleTaskDone(id)).then((result) => {
            if (!result.error && isMarkingDone) {
                const completedStatus = (formData.statuses || []).find(
                    (s) => s.name?.toLowerCase() === 'completed' || s.name?.toLowerCase() === 'done'
                );
                if (completedStatus) {
                    dispatch(updateTaskStatus({ id, statusId: completedStatus.id }));
                }
            }
        });
    };

    const handleAddRemark = () => {
        const trimmed = remark.trim();
        if (!trimmed || !currentTask?.id) return;
        dispatch(addTaskRemark({ id: currentTask.id, remark: trimmed })).then((res) => {
            if (!res.error) setRemark('');
        });
    };

    const toggleUserSelection = (userId) => {
        setNewTask((prev) => {
            const exists = prev.user_ids.some((id) => String(id) === String(userId));
            if (exists) {
                return { ...prev, user_ids: prev.user_ids.filter((id) => String(id) !== String(userId)) };
            }
            return { ...prev, user_ids: [...prev.user_ids, userId] };
        });
    };

    const buildCalendarDays = (dateObj) => {
        const year = dateObj.getFullYear();
        const month = dateObj.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const days = [];
        for (let i = 0; i < firstDay; i++) days.push(null);
        for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));
        return days;
    };

    const renderInlineCalendarGrid = ({ currentDate, selectedYmd, onChangeDateObj, onSelectYmd }) => (
        <View className="mt-2.5 rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <View className="flex-row justify-between items-center px-3.5 py-2.5 border-b border-slate-100 bg-indigo-50/40">
                <TouchableOpacity
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 items-center justify-center"
                    onPress={() => {
                        const next = new Date(currentDate);
                        next.setMonth(next.getMonth() - 1);
                        onChangeDateObj(next);
                    }}
                >
                    <Ionicons name="chevron-back" size={16} color="#3F3F46" />
                </TouchableOpacity>
                <Text className="text-[13.5px] font-bold text-zinc-950">
                    {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
                </Text>
                <TouchableOpacity
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 items-center justify-center"
                    onPress={() => {
                        const next = new Date(currentDate);
                        next.setMonth(next.getMonth() + 1);
                        onChangeDateObj(next);
                    }}
                >
                    <Ionicons name="chevron-forward" size={16} color="#3F3F46" />
                </TouchableOpacity>
            </View>
            <View className="flex-row py-1.5 border-b border-slate-100 px-2">
                {WEEK_DAYS.map((day) => (
                    <Text key={day} className="flex-1 text-center font-bold text-zinc-400 text-[10.5px]">
                        {day}
                    </Text>
                ))}
            </View>
            <View className="flex-row flex-wrap p-2">
                {buildCalendarDays(currentDate).map((dayDate, index) => {
                    if (!dayDate) {
                        return <View key={`empty-${index}`} className="w-[14.28%] aspect-square" />;
                    }
                    const dateStr = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(
                        2,
                        '0'
                    )}-${String(dayDate.getDate()).padStart(2, '0')}`;
                    const isSelected = selectedYmd === dateStr;
                    const isToday = new Date().toDateString() === dayDate.toDateString();
                    return (
                        <TouchableOpacity
                            key={dateStr}
                            className={`w-[14.28%] aspect-square justify-center items-center rounded-xl ${isSelected
                                ? 'bg-[#434AFA]'
                                : isToday
                                    ? 'bg-indigo-50 border border-indigo-200'
                                    : ''
                                }`}
                            onPress={() => onSelectYmd(dateStr)}
                        >
                            <Text
                                className={`text-[12px] ${isSelected
                                    ? 'text-white font-bold'
                                    : isToday
                                        ? 'text-[#434AFA] font-bold'
                                        : 'text-zinc-700 font-medium'
                                    }`}
                            >
                                {dayDate.getDate()}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );

    const allTasks = useMemo(() => {
        const map = new Map();
        [...(assignedTasks || []), ...(createdTasks || [])].forEach((t) => {
            if (t?.id != null) {
                if (!map.has(String(t.id))) map.set(String(t.id), t);
            } else {
                map.set(`__idx_${map.size}`, t);
            }
        });
        return Array.from(map.values());
    }, [assignedTasks, createdTasks]);

    const openAssignedTasks = useMemo(
        () => (assignedTasks || []).filter((t) => !isTaskCompleted(t)),
        [assignedTasks]
    );

    const openCreatedTasks = useMemo(
        () => (createdTasks || []).filter((t) => !isTaskCompleted(t)),
        [createdTasks]
    );

    const completedTasks = useMemo(
        () => allTasks.filter(isTaskCompleted),
        [allTasks]
    );

    const baseTasks = useMemo(() => {
        if (activeTab === 'created') return openCreatedTasks;
        if (activeTab === 'completed') return completedTasks;
        return openAssignedTasks;
    }, [activeTab, openAssignedTasks, openCreatedTasks, completedTasks]);

    const assignedTaskIds = useMemo(
        () => new Set((assignedTasks || []).map((t) => (t?.id != null ? String(t.id) : null)).filter(Boolean)),
        [assignedTasks]
    );

    const userFilterOptions = useMemo(() => {
        const map = new Map();
        (formData.users || []).forEach((u) => {
            if (u?.id != null) map.set(String(u.id), { id: u.id, name: u.name || `User ${u.id}` });
        });
        allTasks.forEach((t) => {
            const c = t?.creator || t?.createdBy || t?.created_by_user;
            const cid = t?.created_by ?? c?.id ?? t?.creator_id;
            if (cid != null && !map.has(String(cid))) {
                map.set(String(cid), { id: cid, name: c?.name || t?.created_by_name || `User ${cid}` });
            }
            const assigneeList = t?.assignedUsers || t?.assigned_users || t?.users || t?.assignees || [];
            if (Array.isArray(assigneeList)) {
                assigneeList.forEach((u) => {
                    if (u && typeof u === 'object') {
                        const uid = u?.user_id ?? u?.user?.id ?? u?.pivot?.user_id ?? u?.id;
                        const uname = u?.user?.name ?? u?.name;
                        if (uid != null && !map.has(String(uid))) {
                            map.set(String(uid), { id: uid, name: uname || `User ${uid}` });
                        }
                    }
                });
            }
        });
        return Array.from(map.values());
    }, [formData.users, allTasks]);

    const customerFilterOptions = useMemo(() => {
        const map = new Map();
        (formData.customers || []).forEach((c) => {
            if (c?.id != null) map.set(String(c.id), { id: c.id, name: c.name || `Customer ${c.id}` });
        });
        allTasks.forEach((t) => {
            const custId = t?.customer_id ?? t?.customer?.id;
            const custName = t?.customer?.name ?? t?.customer_name;
            if (custId != null && !map.has(String(custId))) {
                map.set(String(custId), { id: custId, name: custName || `Customer ${custId}` });
            }
        });
        return Array.from(map.values());
    }, [formData.customers, allTasks]);

    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (filters.assigned_to) count += 1;
        if (filters.customer_id) count += 1;
        if (filters.status_id) count += 1;
        if (filters.priority_id) count += 1;
        if (filters.task_type) count += 1;
        if (filters.created_from) count += 1;
        if (filters.created_to) count += 1;
        return count;
    }, [filters]);

    const filteredTasks = useMemo(() => {
        const currentUserId = user?.id != null ? String(user.id) : '';
        const needsCrossTabForAssign =
            Boolean(filters.assigned_to) &&
            activeTab === 'assigned' &&
            (!currentUserId || String(filters.assigned_to) !== currentUserId);

        let list = needsCrossTabForAssign ? allTasks.filter((t) => !isTaskCompleted(t)) : baseTasks;

        if (filters.status_id) {
            const targetStatusId = String(filters.status_id);
            const targetStatusName = findOptionName(formData.statuses, targetStatusId);
            list = list.filter((t) => {
                const tid = t?.task_status_id ?? t?.status_id ?? t?.status?.id;
                if (tid != null && String(tid) === targetStatusId) return true;
                const tname = String(
                    t?.status?.name ?? t?.status_name ?? (typeof t?.status === 'string' ? t.status : '')
                )
                    .trim()
                    .toLowerCase();
                return Boolean(targetStatusName && tname && tname === targetStatusName);
            });
        }

        if (filters.priority_id) {
            const targetPriorityId = String(filters.priority_id);
            const targetPriorityName = findOptionName(formData.priorities, targetPriorityId);
            list = list.filter((t) => {
                const pid = t?.task_priority_id ?? t?.priority_id ?? t?.priority?.id ?? t?.task_priority?.id;
                if (pid != null && String(pid) === targetPriorityId) return true;
                const pname = String(
                    t?.priority?.name ??
                    t?.task_priority?.name ??
                    t?.priority_name ??
                    (typeof t?.priority === 'string' ? t.priority : '')
                )
                    .trim()
                    .toLowerCase();
                return Boolean(targetPriorityName && pname && pname === targetPriorityName);
            });
        }

        if (filters.task_type) {
            const targetType = String(filters.task_type).toLowerCase();
            list = list.filter((t) => {
                const rawType = String(t?.task_type?.name || t?.task_type?.value || t?.task_type || '')
                    .trim()
                    .toLowerCase();
                const isCritical =
                    Boolean(t?.is_critical_path || t?.critical_path) ||
                    ['critical_path', 'critical-path', 'critical path', 'criticalpath', 'cp', 'critical'].includes(
                        rawType
                    ) ||
                    rawType.includes('critical');
                const isQc = Boolean(t?.is_qc) || ['qc', 'quality_control', 'quality control'].includes(rawType);

                if (targetType === 'critical_path') return isCritical;
                if (targetType === 'qc') return isQc;
                return (!rawType || rawType === 'task') && !isCritical && !isQc;
            });
        }

        if (filters.assigned_to) {
            const targetAssignId = String(filters.assigned_to);
            const targetAssignName = findOptionName(userFilterOptions, targetAssignId);
            list = list.filter((t) => {
                const { ids, names, hasExplicit } = extractAssigneeRefs(t);
                if (ids.has(targetAssignId)) return true;
                if (targetAssignName && names.has(targetAssignName)) return true;
                if (!hasExplicit && t?.id != null && assignedTaskIds.has(String(t.id)) && currentUserId) {
                    return currentUserId === targetAssignId;
                }
                return false;
            });
        }

        if (filters.customer_id) {
            const targetCustId = String(filters.customer_id);
            const targetCustName = findOptionName(customerFilterOptions, targetCustId);
            list = list.filter((t) => {
                const cid = t?.customer_id ?? t?.customer?.id;
                if (cid != null && String(cid) === targetCustId) return true;
                const cname = String(
                    t?.customer?.name ?? t?.customer_name ?? (typeof t?.customer === 'string' ? t.customer : '')
                )
                    .trim()
                    .toLowerCase();
                return Boolean(targetCustName && cname && cname === targetCustName);
            });
        }

        if (filters.created_from) {
            const fromStr = normalizeToYmd(filters.created_from);
            if (fromStr) {
                list = list.filter((t) => {
                    const cDate = normalizeToYmd(t?.created_at || t?.created_date);
                    return Boolean(cDate && cDate >= fromStr);
                });
            }
        }

        if (filters.created_to) {
            const toStr = normalizeToYmd(filters.created_to);
            if (toStr) {
                list = list.filter((t) => {
                    const cDate = normalizeToYmd(t?.created_at || t?.created_date);
                    return Boolean(cDate && cDate <= toStr);
                });
            }
        }

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            list = list.filter(
                (t) =>
                    (t.task_name || '').toLowerCase().includes(q) ||
                    (typeof t.task === 'string' ? t.task : '').toLowerCase().includes(q) ||
                    (t.status?.name || '').toLowerCase().includes(q) ||
                    (t.priority?.name || '').toLowerCase().includes(q) ||
                    (t.customer?.name || '').toLowerCase().includes(q)
            );
        }
        return list;
    }, [
        baseTasks,
        allTasks,
        activeTab,
        user?.id,
        filters,
        searchQuery,
        formData.statuses,
        formData.priorities,
        userFilterOptions,
        customerFilterOptions,
        assignedTaskIds,
    ]);

    const renderControlsBar = () => (
        <View className="px-4 pt-3 pb-2 bg-white border-b border-slate-100">
            {/* Responsive Scrollable Tabs */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-2.5"
            >
                <View className="flex-row items-center gap-2">
                    {[
                        {
                            key: 'assigned',
                            label: 'Assigned to Me',
                            count: openAssignedTasks.length,
                            activeBg: 'bg-[#434AFA] border-[#434AFA]',
                        },
                        {
                            key: 'created',
                            label: 'Assigned by Me',
                            count: openCreatedTasks.length,
                            activeBg: 'bg-[#434AFA] border-[#434AFA]',
                        },
                        {
                            key: 'completed',
                            label: 'Completed',
                            count: completedTasks.length,
                            activeBg: 'bg-emerald-600 border-emerald-600',
                        },
                    ].map((tab) => {
                        const isActive = activeTab === tab.key;
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                className={`px-3.5 py-2 rounded-xl border flex-row items-center gap-1.5 ${
                                    isActive ? tab.activeBg : 'bg-slate-50 border-slate-200'
                                }`}
                                activeOpacity={0.8}
                                onPress={() => setActiveTab(tab.key)}
                            >
                                <Text
                                    className={`text-[12px] font-bold ${
                                        isActive ? 'text-white' : 'text-zinc-700'
                                    }`}
                                >
                                    {tab.label}
                                </Text>
                                <View
                                    className={`px-1.5 py-0.5 rounded-full ${
                                        isActive ? 'bg-white/25' : 'bg-slate-200/80'
                                    }`}
                                >
                                    <Text
                                        className={`text-[10.5px] font-bold ${
                                            isActive ? 'text-white' : 'text-zinc-700'
                                        }`}
                                    >
                                        {tab.count}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>

            {/* Search & Filter Button */}
            <View className="flex-row items-center gap-2">
                <View className="flex-1 h-10 bg-slate-50 rounded-xl border border-slate-200/80 px-3 flex-row items-center">
                    <Ionicons name="search-outline" size={15} color="#94A3B8" />
                    <TextInput
                        className="flex-1 ml-2 text-[12.5px] text-zinc-950 py-0"
                        placeholder="Search tasks..."
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Ionicons name="close-circle" size={15} color="#94A3B8" />
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity
                    className={`h-10 px-3.5 rounded-xl flex-row items-center justify-center gap-1.5 border ${
                        activeFilterCount > 0
                            ? 'bg-[#434AFA] border-[#434AFA]'
                            : 'bg-white border-slate-200/80'
                    }`}
                    activeOpacity={0.8}
                    onPress={() => {
                        setDraftFilters(filters);
                        setOpenFilterDropdown(null);
                        setFilterDatePickerField(null);
                        setAssignSearch('');
                        setFilterCustomerSearch('');
                        setFilterModalVisible(true);
                    }}
                >
                    <Ionicons
                        name="options-outline"
                        size={16}
                        color={activeFilterCount > 0 ? '#FFFFFF' : '#434AFA'}
                    />
                    <Text
                        className={`text-[12px] font-bold ${
                            activeFilterCount > 0 ? 'text-white' : 'text-zinc-700'
                        }`}
                    >
                        Filter
                    </Text>
                    {activeFilterCount > 0 && (
                        <View className="px-1.5 py-0.5 rounded-full bg-white/25">
                            <Text className="text-[10px] font-bold text-white">{activeFilterCount}</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            {activeFilterCount > 0 && (
                <View className="flex-row items-center justify-between bg-indigo-50/70 border border-indigo-100 rounded-xl px-3 py-1.5 mt-2">
                    <Text className="text-[11.5px] font-semibold text-[#434AFA]">
                        Showing {filteredTasks.length} filtered {filteredTasks.length === 1 ? 'item' : 'items'}
                    </Text>
                    <TouchableOpacity
                        onPress={() => {
                            setFilters(INITIAL_TASK_FILTERS);
                            setDraftFilters(INITIAL_TASK_FILTERS);
                        }}
                    >
                        <Text className="text-[11.5px] font-bold text-rose-600">Clear All</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );

    const renderTaskItem = ({ item }) => {
        const done = isTaskCompleted(item);
        const priorityColor = item.priority?.color || '#6366F1';
        const statusColor = done ? '#10B981' : item.status?.color || '#71717A';
        const statusLabel = done ? 'Completed' : item.status?.name || 'Pending';
        const dueDate = item.due_date ? String(item.due_date).split('T')[0] : '';

        return (
            <TouchableOpacity
                className="bg-white px-4 py-3.5 border-b border-slate-100 flex-row items-start justify-between gap-3"
                activeOpacity={0.7}
                onPress={() => handleTaskPress(item.id)}
            >
                <View className="pt-0.5">
                    <Ionicons
                        name={done ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={done ? '#10B981' : '#94A3B8'}
                    />
                </View>

                <View className="flex-1">
                    <Text className="text-[14px] font-bold text-zinc-900" numberOfLines={1}>
                        {item.task_name}
                    </Text>

                    {typeof item.task === 'string' && item.task.trim().length > 0 && (
                        <Text className="text-[12px] text-zinc-500 mt-0.5" numberOfLines={1}>
                            {item.task}
                        </Text>
                    )}

                    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                        {item.customer?.name && (
                            <View className="flex-row items-center gap-1">
                                <Ionicons name="business-outline" size={11} color="#71717A" />
                                <Text className="text-[11px] text-zinc-500" numberOfLines={1}>
                                    {item.customer.name}
                                </Text>
                            </View>
                        )}
                        {dueDate ? (
                            <View className="flex-row items-center gap-1">
                                <Ionicons name="calendar-clear-outline" size={11} color="#71717A" />
                                <Text className="text-[11px] text-zinc-500">{dueDate}</Text>
                            </View>
                        ) : null}
                    </View>
                </View>

                <View className="items-end gap-1.5">
                    <View
                        className="px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: `${statusColor}18` }}
                    >
                        <Text className="text-[10.5px] font-bold" style={{ color: statusColor }}>
                            {statusLabel}
                        </Text>
                    </View>

                    {item.priority?.name && (
                        <Text className="text-[10px] font-bold uppercase" style={{ color: priorityColor }}>
                            {item.priority.name}
                        </Text>
                    )}
                </View>
            </TouchableOpacity>
        );
    };

    const renderFilterChipGroup = (title, selectedValue, options, onSelect, keyField = 'id', labelField = 'name') => {
        if (!Array.isArray(options) || options.length === 0) return null;
        return (
            <View className="mb-4">
                <Text className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                    {title}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                    <TouchableOpacity
                        className={`px-3 py-1.5 rounded-full border ${!selectedValue
                            ? 'bg-[#434AFA] border-[#434AFA]'
                            : 'bg-slate-50 border-slate-200'
                            }`}
                        onPress={() => onSelect('')}
                    >
                        <Text className={`text-[12px] font-semibold ${!selectedValue ? 'text-white' : 'text-zinc-700'}`}>
                            All
                        </Text>
                    </TouchableOpacity>
                    {options.map((opt) => {
                        const optKey = String(opt[keyField]);
                        const active = String(selectedValue) === optKey;
                        return (
                            <TouchableOpacity
                                key={optKey}
                                className={`px-3 py-1.5 rounded-full border ${active
                                    ? 'bg-[#434AFA] border-[#434AFA]'
                                    : 'bg-slate-50 border-slate-200'
                                    }`}
                                onPress={() => onSelect(active ? '' : opt[keyField])}
                            >
                                <Text className={`text-[12px] font-semibold ${active ? 'text-white' : 'text-zinc-700'}`}>
                                    {opt[labelField] || 'Option'}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>
        );
    };

    const renderSearchableDropdown = ({
        fieldKey,
        title,
        placeholder,
        allLabel,
        selectedValue,
        options,
        searchValue,
        onSearchChange,
        onSelect,
    }) => {
        const isOpen = openFilterDropdown === fieldKey;
        const selectedOpt = options.find((opt) => String(opt.id) === String(selectedValue));
        const q = searchValue.trim().toLowerCase();
        const filteredOptions = q
            ? options.filter((opt) => (opt.name || '').toLowerCase().includes(q))
            : options;

        return (
            <View className="mb-4">
                <Text className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                    {title}
                </Text>
                <TouchableOpacity
                    className={`h-11 rounded-xl border px-3.5 flex-row items-center justify-between ${isOpen
                        ? 'border-[#434AFA] bg-indigo-50/40'
                        : selectedOpt
                            ? 'border-[#434AFA]/50 bg-indigo-50/20'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                    activeOpacity={0.8}
                    onPress={() => setOpenFilterDropdown(isOpen ? null : fieldKey)}
                >
                    <Text
                        className={`text-[13px] flex-1 mr-2 ${selectedOpt ? 'font-semibold text-zinc-950' : 'font-medium text-zinc-500'
                            }`}
                        numberOfLines={1}
                    >
                        {selectedOpt ? selectedOpt.name : placeholder}
                    </Text>
                    <View className="flex-row items-center gap-1.5">
                        {!!selectedValue && (
                            <TouchableOpacity
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                onPress={() => onSelect('')}
                            >
                                <Ionicons name="close-circle" size={16} color="#94A3B8" />
                            </TouchableOpacity>
                        )}
                        <Ionicons
                            name={isOpen ? 'chevron-up' : 'chevron-down'}
                            size={16}
                            color={isOpen ? '#434AFA' : '#64748B'}
                        />
                    </View>
                </TouchableOpacity>

                {isOpen && (
                    <View className="mt-1.5 rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <View className="h-9 border-b border-slate-100 px-3 flex-row items-center bg-slate-50/70">
                            <Ionicons name="search-outline" size={14} color="#94A3B8" />
                            <TextInput
                                className="flex-1 ml-2 text-[12.5px] text-zinc-950 py-0"
                                placeholder={`Search ${title.toLowerCase()}...`}
                                placeholderTextColor="#94A3B8"
                                value={searchValue}
                                onChangeText={onSearchChange}
                            />
                            {searchValue.length > 0 && (
                                <TouchableOpacity onPress={() => onSearchChange('')}>
                                    <Ionicons name="close-circle" size={14} color="#94A3B8" />
                                </TouchableOpacity>
                            )}
                        </View>
                        <ScrollView
                            className="max-h-44"
                            nestedScrollEnabled
                            keyboardShouldPersistTaps="handled"
                        >
                            <TouchableOpacity
                                className={`px-3.5 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${!selectedValue ? 'bg-indigo-50/60' : 'bg-white'
                                    }`}
                                onPress={() => {
                                    onSelect('');
                                    setOpenFilterDropdown(null);
                                }}
                            >
                                <Text
                                    className={`text-[12.5px] ${!selectedValue ? 'font-bold text-[#434AFA]' : 'font-medium text-zinc-600'
                                        }`}
                                >
                                    {allLabel}
                                </Text>
                                {!selectedValue && <Ionicons name="checkmark" size={15} color="#434AFA" />}
                            </TouchableOpacity>
                            {filteredOptions.length === 0 ? (
                                <View className="px-3.5 py-3">
                                    <Text className="text-[12px] text-zinc-400 text-center">No matches found</Text>
                                </View>
                            ) : (
                                filteredOptions.map((opt) => {
                                    const active = String(selectedValue) === String(opt.id);
                                    return (
                                        <TouchableOpacity
                                            key={String(opt.id)}
                                            className={`px-3.5 py-2.5 border-b border-slate-50 flex-row items-center justify-between ${active ? 'bg-indigo-50/60' : 'bg-white'
                                                }`}
                                            onPress={() => {
                                                onSelect(opt.id);
                                                setOpenFilterDropdown(null);
                                            }}
                                        >
                                            <Text
                                                className={`text-[12.5px] flex-1 mr-2 ${active ? 'font-bold text-[#434AFA]' : 'font-medium text-zinc-800'
                                                    }`}
                                                numberOfLines={1}
                                            >
                                                {opt.name || 'Option'}
                                            </Text>
                                            {active && <Ionicons name="checkmark" size={15} color="#434AFA" />}
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </ScrollView>
                    </View>
                )}
            </View>
        );
    };

    const renderFilterModal = () => {
        const toggleFilterCalendar = (field) => {
            if (filterDatePickerField === field) {
                setFilterDatePickerField(null);
                return;
            }
            const existingYmd = normalizeToYmd(draftFilters[field]);
            if (existingYmd) {
                const [y, m, d] = existingYmd.split('-').map(Number);
                setFilterPickerDate(new Date(y, m - 1, d));
            } else {
                setFilterPickerDate(new Date());
            }
            setOpenFilterDropdown(null);
            setFilterDatePickerField(field);
        };

        return (
            <Modal
                visible={filterModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setFilterModalVisible(false)}
            >
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
                    <View className="flex-1 bg-slate-900/50 justify-end">
                        <View className="bg-white rounded-t-3xl h-[85%] max-h-[88%] overflow-hidden">
                            <View className="flex-row items-center justify-between px-5 py-4 border-b border-slate-100">
                                <View className="flex-row items-center gap-2">
                                    <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center">
                                        <Ionicons name="options-outline" size={17} color="#434AFA" />
                                    </View>
                                    <Text className="text-[16px] font-bold text-zinc-950">Filter Tasks &amp; Reminders</Text>
                                </View>
                                <TouchableOpacity
                                    className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                    onPress={() => setFilterModalVisible(false)}
                                >
                                    <Ionicons name="close" size={18} color="#3F3F46" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView
                                className="flex-1 px-5 pt-4"
                                nestedScrollEnabled
                                keyboardShouldPersistTaps="handled"
                                showsVerticalScrollIndicator={false}
                            >
                                {/* Assign To */}
                                {renderSearchableDropdown({
                                    fieldKey: 'assigned_to',
                                    title: 'Assign To',
                                    placeholder: 'Select assignee',
                                    allLabel: 'All Assignees',
                                    selectedValue: draftFilters.assigned_to,
                                    options: userFilterOptions,
                                    searchValue: assignSearch,
                                    onSearchChange: setAssignSearch,
                                    onSelect: (val) => setDraftFilters((prev) => ({ ...prev, assigned_to: val })),
                                })}

                                {/* Customer */}
                                {renderSearchableDropdown({
                                    fieldKey: 'customer_id',
                                    title: 'Customer',
                                    placeholder: 'Select customer',
                                    allLabel: 'All Customers',
                                    selectedValue: draftFilters.customer_id,
                                    options: customerFilterOptions,
                                    searchValue: filterCustomerSearch,
                                    onSearchChange: setFilterCustomerSearch,
                                    onSelect: (val) => setDraftFilters((prev) => ({ ...prev, customer_id: val })),
                                })}

                                {/* Status */}
                                {renderFilterChipGroup(
                                    'Status',
                                    draftFilters.status_id,
                                    formData.statuses || [],
                                    (val) => setDraftFilters((prev) => ({ ...prev, status_id: val }))
                                )}

                                {/* Priority */}
                                {renderFilterChipGroup(
                                    'Priority',
                                    draftFilters.priority_id,
                                    formData.priorities || [],
                                    (val) => setDraftFilters((prev) => ({ ...prev, priority_id: val }))
                                )}

                                {/* Type */}
                                {renderFilterChipGroup(
                                    'Type',
                                    draftFilters.task_type,
                                    [
                                        { id: 'task', name: 'Task' },
                                        { id: 'qc', name: 'QC' },
                                        { id: 'critical_path', name: 'Critical Path' },
                                    ],
                                    (val) => setDraftFilters((prev) => ({ ...prev, task_type: val }))
                                )}

                                {/* Created From & Created To */}
                                <View className="mb-6">
                                    <View className="flex-row gap-2.5">
                                        {[
                                            { key: 'created_from', label: 'Created From' },
                                            { key: 'created_to', label: 'Created To' },
                                        ].map(({ key, label }) => (
                                            <View key={key} className="flex-1">
                                                <Text className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                                                    {label}
                                                </Text>
                                                <View className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 flex-row items-center">
                                                    <TextInput
                                                        className="flex-1 text-[12px] text-zinc-950 py-0"
                                                        placeholder="YYYY-MM-DD"
                                                        placeholderTextColor="#94A3B8"
                                                        value={draftFilters[key]}
                                                        onChangeText={(txt) =>
                                                            setDraftFilters((prev) => ({ ...prev, [key]: txt }))
                                                        }
                                                        maxLength={10}
                                                    />
                                                    {!!draftFilters[key] && (
                                                        <TouchableOpacity
                                                            className="mr-1"
                                                            onPress={() =>
                                                                setDraftFilters((prev) => ({ ...prev, [key]: '' }))
                                                            }
                                                        >
                                                            <Ionicons name="close-circle" size={14} color="#94A3B8" />
                                                        </TouchableOpacity>
                                                    )}
                                                    <TouchableOpacity
                                                        className="w-7 h-7 rounded-lg bg-indigo-50 items-center justify-center"
                                                        onPress={() => toggleFilterCalendar(key)}
                                                    >
                                                        <Ionicons
                                                            name="calendar-outline"
                                                            size={14}
                                                            color={filterDatePickerField === key ? '#312E81' : '#434AFA'}
                                                        />
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        ))}
                                    </View>

                                    {filterDatePickerField &&
                                        renderInlineCalendarGrid({
                                            currentDate: filterPickerDate,
                                            selectedYmd: normalizeToYmd(draftFilters[filterDatePickerField]),
                                            onChangeDateObj: setFilterPickerDate,
                                            onSelectYmd: (dateStr) => {
                                                setDraftFilters((prev) => ({
                                                    ...prev,
                                                    [filterDatePickerField]: dateStr,
                                                }));
                                                setFilterDatePickerField(null);
                                            },
                                        })}
                                </View>
                            </ScrollView>

                            <View className="flex-row gap-3 px-5 py-4 border-t border-slate-100 bg-white">
                                <TouchableOpacity
                                    className="flex-1 h-11 rounded-2xl bg-slate-100 items-center justify-center"
                                    onPress={() => {
                                        setDraftFilters(INITIAL_TASK_FILTERS);
                                        setFilters(INITIAL_TASK_FILTERS);
                                        setOpenFilterDropdown(null);
                                        setFilterDatePickerField(null);
                                        setAssignSearch('');
                                        setFilterCustomerSearch('');
                                        setFilterModalVisible(false);
                                    }}
                                >
                                    <Text className="text-[13px] font-bold text-zinc-700">Reset All</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    className="flex-1 h-11 rounded-2xl bg-[#434AFA] items-center justify-center"
                                    onPress={() => {
                                        setFilters(draftFilters);
                                        setOpenFilterDropdown(null);
                                        setFilterDatePickerField(null);
                                        setFilterModalVisible(false);
                                    }}
                                >
                                    <Text className="text-[13px] font-bold text-white">Apply Filters</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        );
    };

    const usersList = formData.users || [];
    const assignedTaskUsers =
        currentTask?.assignedUsers || currentTask?.assigned_users || currentTask?.users || [];
    const isTaskOwner = String(currentTask?.created_by ?? '') === String(user?.id ?? '');
    const selectedCreateCustomer = (formData.customers || []).find(
        (c) => String(c.id) === String(newTask.customer_id)
    );
    const selectedCreateStatus = taskStatusOptions.find(
        (s) => String(s.id) === String(newTask.task_status_id)
    );
    const filteredCreateCustomers = customerSearch.trim()
        ? (formData.customers || []).filter((c) =>
            (c.name || '').toLowerCase().includes(customerSearch.trim().toLowerCase())
        )
        : formData.customers || [];

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Tasks & Reminders" subtitle="Execution & Team Delegation" />

            {renderControlsBar()}

            {loading && !baseTasks.length ? (
                <View className="flex-1 justify-center items-center pb-16">
                    <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                        <ActivityIndicator size="large" color="#434AFA" />
                    </View>
                    <Text className="mt-3 text-[13px] font-semibold text-zinc-500">Loading tasks...</Text>
                </View>
            ) : (
                <FlatList
                    data={filteredTasks}
                    renderItem={renderTaskItem}
                    keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                    contentContainerStyle={{ paddingBottom: 100 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    refreshControl={
                        <RefreshControl refreshing={loading} onRefresh={loadInitialData} colors={['#434AFA']} />
                    }
                    ListEmptyComponent={
                        <View className="mx-4 mt-2 bg-white rounded-3xl p-8 items-center border border-slate-200/80">
                            <View className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-4">
                                <Ionicons name="checkbox-outline" size={30} color="#434AFA" />
                            </View>
                            <Text className="text-[16px] font-bold text-zinc-950">No Tasks Found</Text>
                            <Text className="text-[12.5px] text-zinc-500 text-center mt-1.5 leading-5">
                                {activeFilterCount > 0 || searchQuery.trim()
                                    ? 'No tasks match your selected filter criteria.'
                                    : 'Create a new task or adjust your status filter.'}
                            </Text>
                            {activeFilterCount > 0 || searchQuery.trim() ? (
                                <TouchableOpacity
                                    className="mt-4 flex-row items-center gap-2 bg-slate-100 px-4 py-2.5 rounded-2xl"
                                    onPress={() => {
                                        setFilters(INITIAL_TASK_FILTERS);
                                        setDraftFilters(INITIAL_TASK_FILTERS);
                                        setSearchQuery('');
                                    }}
                                >
                                    <Ionicons name="refresh-outline" size={17} color="#434AFA" />
                                    <Text className="text-[13px] font-bold text-[#434AFA]">Clear Filters</Text>
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity
                                    className="mt-4 flex-row items-center gap-2 bg-[#434AFA] px-4 py-2.5 rounded-2xl"
                                    onPress={openCreateModal}
                                >
                                    <Ionicons name="add" size={18} color="#FFFFFF" />
                                    <Text className="text-[13px] font-bold text-white">Create Task</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    }
                />
            )}

            {/* Floating Action Button */}
            <TouchableOpacity
                className="absolute right-5 bottom-6 w-14 h-14 rounded-2xl bg-[#434AFA] items-center justify-center border-2 border-indigo-300/50"
                style={{ elevation: 8 }}
                activeOpacity={0.85}
                onPress={openCreateModal}
            >
                <Ionicons name="add" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            {/* =========================================================== */}
            {/* MODAL: CREATE / EDIT TASK */}
            {/* =========================================================== */}
            <Modal
                visible={createModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setCreateModalVisible(false)}
            >
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                    <View className="flex-1 bg-slate-900/50 justify-end">
                        <View className="bg-white rounded-t-3xl h-[88%] max-h-[88%] overflow-hidden">
                            <View className="bg-[#434AFA] px-5 py-4 flex-row items-center justify-between">
                                <View className="flex-row items-center gap-2.5">
                                    <View className="w-9 h-9 rounded-xl bg-white/20 items-center justify-center">
                                        <Ionicons
                                            name={isEditing ? 'create-outline' : 'checkbox-outline'}
                                            size={18}
                                            color="#FFFFFF"
                                        />
                                    </View>
                                    <View>
                                        <Text className="text-[15.5px] font-bold text-white">
                                            {isEditing ? 'Edit Task' : 'Create Task'}
                                        </Text>
                                        <Text className="text-[11px] text-indigo-100">
                                            Assign work, set priority &amp; due date
                                        </Text>
                                    </View>
                                </View>
                                <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                                    <Ionicons name="close-circle" size={26} color="#FFFFFF" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView
                                className="flex-1 px-4 pt-4"
                                showsVerticalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                                contentContainerStyle={{ paddingBottom: 32 }}
                            >
                                {/* Task Title */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Task Title <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={newTask.task_name}
                                        onChangeText={(text) => setNewTask({ ...newTask, task_name: text })}
                                        placeholder="Enter task title"
                                        placeholderTextColor="#A1A1AA"
                                    />
                                </View>

                                {/* Customer Picker (Inline Searchable Dropdown) */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Customer <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => {
                                            setShowCreateStatusDropdown(false);
                                            setShowCreateDueCalendar(false);
                                            setShowCreateCustomerDropdown((prev) => !prev);
                                        }}
                                        className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 flex-row justify-between items-center"
                                    >
                                        <Text
                                            className={`text-[13px] flex-1 mr-2 ${selectedCreateCustomer
                                                ? 'text-zinc-950 font-semibold'
                                                : 'text-zinc-400'
                                                }`}
                                            numberOfLines={1}
                                        >
                                            {selectedCreateCustomer ? selectedCreateCustomer.name : 'Select Customer'}
                                        </Text>
                                        <Ionicons
                                            name={showCreateCustomerDropdown ? 'chevron-up' : 'chevron-down'}
                                            size={17}
                                            color="#71717A"
                                        />
                                    </TouchableOpacity>
                                    {showCreateCustomerDropdown && (
                                        <View className="mt-1.5 rounded-xl border border-slate-200 bg-white overflow-hidden">
                                            <View className="h-9 border-b border-slate-100 px-3 flex-row items-center bg-slate-50/70">
                                                <Ionicons name="search-outline" size={14} color="#94A3B8" />
                                                <TextInput
                                                    className="flex-1 ml-2 text-[12.5px] text-zinc-950 py-0"
                                                    placeholder="Search customers..."
                                                    placeholderTextColor="#94A3B8"
                                                    value={customerSearch}
                                                    onChangeText={setCustomerSearch}
                                                />
                                                {customerSearch.length > 0 && (
                                                    <TouchableOpacity onPress={() => setCustomerSearch('')}>
                                                        <Ionicons name="close-circle" size={14} color="#94A3B8" />
                                                    </TouchableOpacity>
                                                )}
                                            </View>
                                            <ScrollView
                                                className="max-h-44"
                                                nestedScrollEnabled
                                                keyboardShouldPersistTaps="handled"
                                            >
                                                {filteredCreateCustomers.length === 0 ? (
                                                    <View className="px-3.5 py-3">
                                                        <Text className="text-[12px] text-zinc-400 text-center">
                                                            No customers found
                                                        </Text>
                                                    </View>
                                                ) : (
                                                    filteredCreateCustomers.map((c) => {
                                                        const active = String(c.id) === String(newTask.customer_id);
                                                        return (
                                                            <TouchableOpacity
                                                                key={String(c.id)}
                                                                className={`px-3.5 py-2.5 border-b border-slate-50 flex-row items-center justify-between ${active ? 'bg-indigo-50/60' : 'bg-white'
                                                                    }`}
                                                                onPress={() => {
                                                                    setNewTask((prev) => ({
                                                                        ...prev,
                                                                        customer_id: c.id,
                                                                    }));
                                                                    setShowCreateCustomerDropdown(false);
                                                                }}
                                                            >
                                                                <Text
                                                                    className={`text-[12.5px] flex-1 mr-2 ${active
                                                                        ? 'font-bold text-[#434AFA]'
                                                                        : 'font-medium text-zinc-800'
                                                                        }`}
                                                                    numberOfLines={1}
                                                                >
                                                                    {c.name}
                                                                </Text>
                                                                {active && (
                                                                    <Ionicons
                                                                        name="checkmark"
                                                                        size={15}
                                                                        color="#434AFA"
                                                                    />
                                                                )}
                                                            </TouchableOpacity>
                                                        );
                                                    })
                                                )}
                                            </ScrollView>
                                        </View>
                                    )}
                                </View>

                                {/* Assign Users (Multi Select) */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Assign Users <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <ScrollView
                                        horizontal
                                        showsHorizontalScrollIndicator={false}
                                        contentContainerStyle={{ gap: 8 }}
                                    >
                                        {usersList.map((u) => {
                                            const picked = newTask.user_ids.some(
                                                (id) => String(id) === String(u.id)
                                            );
                                            return (
                                                <TouchableOpacity
                                                    key={String(u.id)}
                                                    className={`flex-row items-center gap-1.5 px-3 py-2 rounded-xl border ${picked
                                                        ? 'bg-indigo-50 border-[#434AFA]'
                                                        : 'bg-slate-50 border-slate-200'
                                                        }`}
                                                    onPress={() => toggleUserSelection(u.id)}
                                                >
                                                    <Ionicons
                                                        name={picked ? 'checkmark-circle' : 'person-outline'}
                                                        size={14}
                                                        color={picked ? '#434AFA' : '#71717A'}
                                                    />
                                                    <Text
                                                        className={`text-[12.5px] font-semibold ${picked ? 'text-[#434AFA]' : 'text-zinc-700'
                                                            }`}
                                                    >
                                                        {u.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                </View>

                                {/* Task Type */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Type
                                    </Text>
                                    <View className="flex-row flex-wrap gap-2">
                                        {[
                                            { id: 'task', name: 'Task' },
                                            { id: 'qc', name: 'QC' },
                                            { id: 'critical_path', name: 'Critical Path' },
                                        ].map((tOpt) => {
                                            const active =
                                                String(newTask.task_type || 'task').toLowerCase() === tOpt.id;
                                            return (
                                                <TouchableOpacity
                                                    key={tOpt.id}
                                                    className={`px-3 py-1.5 rounded-xl border ${active
                                                        ? 'bg-[#434AFA] border-[#434AFA]'
                                                        : 'bg-slate-50 border-slate-200'
                                                        }`}
                                                    onPress={() =>
                                                        setNewTask((prev) => ({ ...prev, task_type: tOpt.id }))
                                                    }
                                                >
                                                    <Text
                                                        className={`text-[12px] font-bold ${active ? 'text-white' : 'text-zinc-700'
                                                            }`}
                                                    >
                                                        {tOpt.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                {/* Description */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Description <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <TextInput
                                        className="h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[13px] text-zinc-950"
                                        style={{ textAlignVertical: 'top' }}
                                        value={newTask.task}
                                        onChangeText={(text) => setNewTask({ ...newTask, task: text })}
                                        placeholder="Enter description"
                                        placeholderTextColor="#A1A1AA"
                                        multiline
                                    />
                                </View>

                                {/* Task Status Dropdown */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Task Status
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => {
                                            setShowCreateCustomerDropdown(false);
                                            setShowCreateDueCalendar(false);
                                            setShowCreateStatusDropdown((prev) => !prev);
                                        }}
                                        className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 flex-row justify-between items-center"
                                    >
                                        <Text
                                            className={`text-[13px] flex-1 mr-2 ${
                                                selectedCreateStatus
                                                    ? 'text-zinc-950 font-semibold'
                                                    : 'text-zinc-400'
                                            }`}
                                            numberOfLines={1}
                                        >
                                            {selectedCreateStatus ? selectedCreateStatus.name : 'Select Task Status'}
                                        </Text>
                                        <Ionicons
                                            name={showCreateStatusDropdown ? 'chevron-up' : 'chevron-down'}
                                            size={17}
                                            color="#71717A"
                                        />
                                    </TouchableOpacity>
                                    {showCreateStatusDropdown && (
                                        <View className="mt-1.5 rounded-xl border border-slate-200 bg-white overflow-hidden">
                                            {taskStatusOptions.map((st) => {
                                                const active = String(st.id) === String(newTask.task_status_id);
                                                return (
                                                    <TouchableOpacity
                                                        key={String(st.id)}
                                                        className={`px-3.5 py-2.5 border-b border-slate-50 flex-row items-center justify-between ${
                                                            active ? 'bg-indigo-50/60' : 'bg-white'
                                                        }`}
                                                        onPress={() => {
                                                            setNewTask((prev) => ({
                                                                ...prev,
                                                                task_status_id: st.id,
                                                            }));
                                                            setShowCreateStatusDropdown(false);
                                                        }}
                                                    >
                                                        <Text
                                                            className={`text-[12.5px] flex-1 mr-2 ${
                                                                active
                                                                    ? 'font-bold text-[#434AFA]'
                                                                    : 'font-medium text-zinc-800'
                                                            }`}
                                                        >
                                                            {st.name}
                                                        </Text>
                                                        {active && (
                                                            <Ionicons name="checkmark" size={15} color="#434AFA" />
                                                        )}
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    )}
                                </View>

                                {/* Estimated Effort */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Estimated Effort
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={newTask.estimated_efforts}
                                        onChangeText={(text) =>
                                            setNewTask((prev) => ({ ...prev, estimated_efforts: text }))
                                        }
                                        placeholder="e.g. 2h or 30m"
                                        placeholderTextColor="#A1A1AA"
                                    />
                                </View>

                                {/* Due Date */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Due Date (YYYY-MM-DD)
                                    </Text>
                                    <View className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 flex-row items-center">
                                        <TextInput
                                            className="flex-1 text-[13px] text-zinc-950 py-0"
                                            value={newTask.due_date}
                                            onChangeText={(text) => setNewTask({ ...newTask, due_date: text })}
                                            placeholder="YYYY-MM-DD"
                                            placeholderTextColor="#A1A1AA"
                                        />
                                        <TouchableOpacity
                                            className="w-8 h-8 rounded-lg bg-indigo-50 items-center justify-center"
                                            onPress={() => {
                                                setShowCreateCustomerDropdown(false);
                                                setShowCreateStatusDropdown(false);
                                                setShowCreateDueCalendar((prev) => !prev);
                                            }}
                                        >
                                            <Ionicons name="calendar" size={16} color="#434AFA" />
                                        </TouchableOpacity>
                                    </View>
                                    {showCreateDueCalendar &&
                                        renderInlineCalendarGrid({
                                            currentDate: pickerDate,
                                            selectedYmd: normalizeToYmd(newTask.due_date),
                                            onChangeDateObj: setPickerDate,
                                            onSelectYmd: (dateStr) => {
                                                setNewTask((prev) => ({ ...prev, due_date: dateStr }));
                                                setShowCreateDueCalendar(false);
                                            },
                                        })}
                                </View>

                                {/* Priority */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Priority
                                    </Text>
                                    <View className="flex-row flex-wrap gap-2">
                                        {(formData.priorities || []).map((p) => {
                                            const selected = String(newTask.task_priority_id) === String(p.id);
                                            return (
                                                <TouchableOpacity
                                                    key={String(p.id)}
                                                    className="px-3 py-2 rounded-xl border"
                                                    style={{
                                                        backgroundColor: selected ? `${p.color}20` : '#F8FAFC',
                                                        borderColor: selected ? p.color : '#E2E8F0',
                                                        borderWidth: selected ? 1.5 : 1,
                                                    }}
                                                    onPress={() =>
                                                        setNewTask({ ...newTask, task_priority_id: p.id })
                                                    }
                                                >
                                                    <Text
                                                        className="text-[12px] font-bold"
                                                        style={{ color: selected ? p.color : '#52525B' }}
                                                    >
                                                        {p.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                {/* Drop / Upload Files */}
                                <View className="mb-5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Upload Files
                                    </Text>
                                    <TouchableOpacity
                                        className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-5 items-center justify-center"
                                        activeOpacity={0.8}
                                        onPress={handleBrowseTaskFiles}
                                    >
                                        <View className="w-10 h-10 rounded-xl bg-white border border-indigo-100 items-center justify-center mb-2">
                                            <Ionicons name="cloud-upload-outline" size={20} color="#434AFA" />
                                        </View>
                                        <Text className="text-[13px] font-bold text-zinc-900">
                                            Drop files to upload
                                        </Text>
                                        <Text className="text-[11px] text-zinc-500 mt-0.5 mb-3">
                                            Attach documents, images, or PDFs
                                        </Text>
                                        <View className="flex-row items-center gap-1.5 bg-[#434AFA] px-4 py-2 rounded-xl">
                                            <Ionicons name="folder-open-outline" size={14} color="#FFFFFF" />
                                            <Text className="text-[12px] font-bold text-white">Browse File</Text>
                                        </View>
                                    </TouchableOpacity>

                                    {taskFiles.length > 0 && (
                                        <View className="mt-2.5 gap-2">
                                            {taskFiles.map((file, idx) => (
                                                <View
                                                    key={file.uri || String(idx)}
                                                    className="flex-row items-center justify-between bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2"
                                                >
                                                    <View className="flex-row items-center gap-2 flex-1 mr-2">
                                                        <Ionicons
                                                            name="document-attach-outline"
                                                            size={16}
                                                            color="#434AFA"
                                                        />
                                                        <View className="flex-1">
                                                            <Text
                                                                className="text-[12px] font-semibold text-zinc-800"
                                                                numberOfLines={1}
                                                            >
                                                                {file.name}
                                                            </Text>
                                                            {!!formatFileSize(file.size) && (
                                                                <Text className="text-[10.5px] text-zinc-400">
                                                                    {formatFileSize(file.size)}
                                                                </Text>
                                                            )}
                                                        </View>
                                                    </View>
                                                    <TouchableOpacity
                                                        onPress={() =>
                                                            setTaskFiles((prev) =>
                                                                prev.filter((f) => f.uri !== file.uri)
                                                            )
                                                        }
                                                    >
                                                        <Ionicons name="close-circle" size={18} color="#EF4444" />
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                </View>
                            </ScrollView>

                            <View className="p-4 border-t border-slate-100 bg-white">
                                <TouchableOpacity
                                    className={`h-12 rounded-2xl bg-[#434AFA] items-center justify-center ${actionLoading ? 'opacity-60' : ''
                                        }`}
                                    onPress={handleDataSubmit}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text className="text-[14px] font-bold text-white">
                                            {isEditing ? 'Update Task' : 'Create Task'}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* =========================================================== */}
            {/* MODAL: TASK DETAILS */}
            {/* =========================================================== */}
            <Modal
                visible={detailModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setDetailModalVisible(false)}
            >
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                    <View className="flex-1 bg-slate-900/50 justify-end">
                        <View className="bg-white rounded-t-3xl h-[88%] max-h-[88%] overflow-hidden">
                            <View className="w-11 h-1 rounded-full bg-slate-200 self-center mt-3" />
                            <View className="flex-row justify-between items-center px-5 py-3.5 border-b border-slate-100">
                                <Text className="text-[16px] font-bold text-zinc-950">Task Details</Text>
                                <View className="flex-row items-center gap-2">
                                    {currentTask && isTaskOwner && (
                                        <>
                                            <TouchableOpacity
                                                className="w-8 h-8 rounded-full bg-rose-50 items-center justify-center"
                                                onPress={handleDeleteTask}
                                            >
                                                <Ionicons name="trash-outline" size={17} color="#EF4444" />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                className="w-8 h-8 rounded-full bg-indigo-50 items-center justify-center"
                                                onPress={openEditModal}
                                            >
                                                <Ionicons name="create-outline" size={17} color="#434AFA" />
                                            </TouchableOpacity>
                                        </>
                                    )}
                                    <TouchableOpacity
                                        className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                        onPress={() => setDetailModalVisible(false)}
                                    >
                                        <Ionicons name="close" size={18} color="#3F3F46" />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {loadingDetails ? (
                                <View className="flex-1 justify-center items-center">
                                    <ActivityIndicator size="large" color="#434AFA" />
                                    <Text className="mt-2.5 text-[12.5px] font-medium text-zinc-500">
                                        Loading task details...
                                    </Text>
                                </View>
                            ) : !currentTask ? (
                                <View className="flex-1 justify-center items-center px-6">
                                    <Ionicons name="alert-circle-outline" size={34} color="#94A3B8" />
                                    <Text className="mt-2 text-[14px] font-bold text-zinc-800">
                                        Unable to load task details
                                    </Text>
                                    <TouchableOpacity
                                        className="mt-3 px-4 py-2 rounded-xl bg-slate-100"
                                        onPress={() => setDetailModalVisible(false)}
                                    >
                                        <Text className="text-[12.5px] font-bold text-zinc-700">Close</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <ScrollView
                                    className="flex-1 px-5 pt-4"
                                    showsVerticalScrollIndicator={false}
                                    keyboardShouldPersistTaps="handled"
                                >
                                    {/* Title & Status */}
                                    <View className="flex-row items-start justify-between gap-2.5 mb-3.5">
                                        <Text className="text-[18px] font-bold text-zinc-950 flex-1">
                                            {currentTask.task_name}
                                        </Text>
                                        <View
                                            className="px-3 py-1 rounded-full"
                                            style={{
                                                backgroundColor: `${currentTask.status?.color || '#71717A'}20`,
                                            }}
                                        >
                                            <Text
                                                className="text-[11px] font-bold"
                                                style={{ color: currentTask.status?.color || '#52525B' }}
                                            >
                                                {currentTask.status?.name || 'Status'}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Description */}
                                    <View className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70 mb-3.5">
                                        <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                                            Description
                                        </Text>
                                        <Text className="text-[13px] text-zinc-700 leading-5">
                                            {typeof currentTask.task === 'string' && currentTask.task
                                                ? currentTask.task
                                                : 'No description'}
                                        </Text>
                                    </View>

                                    {/* Priority & Due Date */}
                                    <View className="flex-row gap-2.5 mb-3.5">
                                        <View className="flex-1 bg-slate-50 rounded-2xl p-3 border border-slate-200/70">
                                            <Text className="text-[10.5px] font-bold uppercase text-zinc-400">
                                                Priority
                                            </Text>
                                            <Text
                                                className="text-[13.5px] font-bold mt-1"
                                                style={{
                                                    color:
                                                        currentTask.priority?.color ||
                                                        currentTask.task_priority?.color ||
                                                        '#09090B',
                                                }}
                                            >
                                                {currentTask.priority?.name ||
                                                    currentTask.task_priority?.name ||
                                                    'None'}
                                            </Text>
                                        </View>

                                        <View className="flex-1 bg-slate-50 rounded-2xl p-3 border border-slate-200/70">
                                            <Text className="text-[10.5px] font-bold uppercase text-zinc-400">
                                                Due Date
                                            </Text>
                                            <Text className="text-[13.5px] font-bold text-zinc-900 mt-1">
                                                {currentTask.due_date ? currentTask.due_date.split('T')[0] : 'N/A'}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Assigned To */}
                                    <View className="mb-4">
                                        <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                            Assigned To
                                        </Text>
                                        <View className="flex-row flex-wrap gap-2">
                                            {assignedTaskUsers.length > 0 ? (
                                                assignedTaskUsers.map((u, idx) => {
                                                    const uName = u?.user?.name || u?.name || 'User';
                                                    const uKey = String(u?.user_id ?? u?.user?.id ?? u?.id ?? idx);
                                                    return (
                                                        <View
                                                            key={uKey}
                                                            className="flex-row items-center gap-1.5 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-xl"
                                                        >
                                                            <Ionicons name="person-circle" size={14} color="#434AFA" />
                                                            <Text className="text-[12px] font-semibold text-[#434AFA]">
                                                                {uName}
                                                            </Text>
                                                        </View>
                                                    );
                                                })
                                            ) : (
                                                <Text className="text-[12.5px] text-zinc-400">No assignees</Text>
                                            )}
                                        </View>
                                    </View>

                                    {/* Quick Actions */}
                                    <View className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70 mb-5">
                                        <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-3">
                                            Quick Status
                                        </Text>
                                        <View className="flex-row justify-around items-center">
                                            {isTaskOwner && (
                                                <TouchableOpacity
                                                    className="items-center"
                                                    onPress={() => handleToggleDone(currentTask.id)}
                                                >
                                                    <Ionicons
                                                        name={
                                                            currentTask.is_done
                                                                ? 'checkmark-circle'
                                                                : 'ellipse-outline'
                                                        }
                                                        size={28}
                                                        color={currentTask.is_done ? '#10B981' : '#71717A'}
                                                    />
                                                    <Text className="text-[11px] font-semibold text-zinc-700 mt-1">
                                                        {currentTask.is_done ? 'Done' : 'Mark Done'}
                                                    </Text>
                                                </TouchableOpacity>
                                            )}

                                            {(formData.statuses || []).slice(0, 3).map((s) => (
                                                <TouchableOpacity
                                                    key={s.id}
                                                    className="items-center"
                                                    onPress={() =>
                                                        dispatch(
                                                            updateTaskStatus({
                                                                id: currentTask.id,
                                                                statusId: s.id,
                                                            })
                                                        )
                                                    }
                                                >
                                                    <View
                                                        className="w-6 h-6 rounded-full border border-white"
                                                        style={{ backgroundColor: s.color }}
                                                    />
                                                    <Text className="text-[10.5px] font-semibold text-zinc-600 mt-1.5">
                                                        {s.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    </View>

                                    {/* Remarks Section */}
                                    <View className="flex-row items-center gap-1.5 mb-2.5">
                                        <Ionicons name="chatbubble-ellipses-outline" size={15} color="#434AFA" />
                                        <Text className="text-[14px] font-bold text-zinc-950">Remarks</Text>
                                    </View>

                                    {(currentTask.remarks || []).map((r, index) => (
                                        <View
                                            key={r.id || index}
                                            className="bg-slate-50 rounded-2xl p-3 mb-2.5 border border-slate-200/70"
                                        >
                                            <Text className="text-[13px] text-zinc-800">{r.remark}</Text>
                                            <View className="flex-row justify-between items-center mt-1.5">
                                                <Text className="text-[11px] font-bold text-[#434AFA]">
                                                    {r.user?.name || 'User'}
                                                </Text>
                                                <Text className="text-[10.5px] text-zinc-400">{r.created_at}</Text>
                                            </View>
                                        </View>
                                    ))}

                                    {/* Add Remark */}
                                    <View className="mt-2 mb-10">
                                        <TextInput
                                            className="h-20 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[13px] text-zinc-950"
                                            style={{ textAlignVertical: 'top' }}
                                            value={remark}
                                            onChangeText={setRemark}
                                            placeholder="Add a comment..."
                                            placeholderTextColor="#A1A1AA"
                                            multiline
                                        />
                                        <TouchableOpacity
                                            className="mt-2.5 h-11 rounded-2xl bg-[#434AFA] items-center justify-center"
                                            onPress={handleAddRemark}
                                        >
                                            <Text className="text-[13px] font-bold text-white">Post Remark</Text>
                                        </TouchableOpacity>
                                    </View>
                                </ScrollView>
                            )}
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {renderFilterModal()}
        </GlassBackground>
    );
};

export default Task;
