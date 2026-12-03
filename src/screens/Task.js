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
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import FormPickerModal from '../components/FormPickerModal';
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
    due_date: '',
    is_recurring: false,
    recurrence_type: 'daily',
    recurrence_interval: '1',
    recurrence_end_date: '',
};

const isTaskCompleted = (item) => {
    if (item?.is_done) return true;
    const statusName = String(item?.status?.name || '').toLowerCase();
    return statusName === 'completed' || statusName === 'done';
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
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'open' | 'done'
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

    // Calendar State
    const [calendarVisible, setCalendarVisible] = useState(false);
    const [pickerDate, setPickerDate] = useState(new Date());
    const [customerSearch, setCustomerSearch] = useState('');

    const loadInitialData = useCallback(() => {
        dispatch(fetchAssignedTasks());
        dispatch(fetchCreatedTasks());
        dispatch(fetchFormData());
    }, [dispatch]);

    useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);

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

    const openCreateModal = () => {
        setIsEditing(false);
        setEditId(null);
        setNewTask(INITIAL_TASK_STATE);
        setCreateModalVisible(true);
    };

    const openEditModal = () => {
        if (!currentTask) return;

        setIsEditing(true);
        setEditId(currentTask.id);

        const assignedUsers = currentTask.assignedUsers || currentTask.assigned_users || currentTask.users || [];
        const taskPriorityId =
            currentTask.task_priority_id || currentTask.priority?.id || currentTask.task_priority?.id || '';
        const taskStatusId = currentTask.task_status_id || currentTask.status?.id || 1;

        setNewTask({
            customer_id: currentTask.customer_id || currentTask.customer?.id || '',
            user_ids: assignedUsers.map((u) => u.id),
            task_name: currentTask.task_name || '',
            task: currentTask.task || '',
            task_type: currentTask.task_type || 'task',
            task_priority_id: taskPriorityId,
            task_status_id: taskStatusId,
            due_date: currentTask.due_date || '',
            is_recurring: !!currentTask.is_recurring,
            recurrence_type: currentTask.recurrence_type || 'daily',
            recurrence_interval: currentTask.recurrence_interval ? String(currentTask.recurrence_interval) : '1',
            recurrence_end_date: currentTask.recurrence_end_date || '',
        });

        setDetailModalVisible(false);
        setCreateModalVisible(true);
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
        const data = new FormData();
        data.append('customer_id', newTask.customer_id);
        newTask.user_ids.forEach((id) => data.append('user_ids[]', id));
        data.append('task_name', newTask.task_name);
        data.append('task', newTask.task);
        data.append('task_type', newTask.task_type);
        if (newTask.task_priority_id) data.append('task_priority_id', newTask.task_priority_id);
        if (newTask.task_status_id) data.append('task_status_id', newTask.task_status_id);
        if (newTask.due_date) data.append('due_date', newTask.due_date);
        data.append('is_recurring', newTask.is_recurring ? '1' : '0');

        if (newTask.is_recurring) {
            data.append('recurrence_type', newTask.recurrence_type);
            data.append('recurrence_interval', newTask.recurrence_interval);
            if (newTask.recurrence_end_date) data.append('recurrence_end_date', newTask.recurrence_end_date);
        }

        if (isEditing && editId) {
            dispatch(updateTask({ id: editId, data }));
        } else {
            dispatch(createTask(data));
        }
    };

    const handleTaskPress = (id) => {
        dispatch(fetchTaskDetails(id));
        setDetailModalVisible(true);
    };

    const handleToggleDone = (id) => {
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
        if (!remark.trim()) return;
        dispatch(addTaskRemark({ id: currentTask.id, remark }));
        setRemark('');
    };

    const toggleUserSelection = (userId) => {
        setNewTask((prev) => {
            const exists = prev.user_ids.includes(userId);
            if (exists) {
                return { ...prev, user_ids: prev.user_ids.filter((id) => id !== userId) };
            }
            return { ...prev, user_ids: [...prev.user_ids, userId] };
        });
    };

    // Calendar Helpers
    const generateDays = () => {
        const year = pickerDate.getFullYear();
        const month = pickerDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const days = [];
        for (let i = 0; i < firstDay; i++) {
            days.push(null);
        }
        for (let i = 1; i <= daysInMonth; i++) {
            days.push(new Date(year, month, i));
        }
        return days;
    };

    const handleDateSelect = (selectedDate) => {
        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        setNewTask((prev) => ({ ...prev, due_date: `${year}-${month}-${day}` }));
        setCalendarVisible(false);
    };

    const changeMonth = (increment) => {
        const newDate = new Date(pickerDate);
        newDate.setMonth(newDate.getMonth() + increment);
        setPickerDate(newDate);
    };

    const baseTasks = activeTab === 'assigned' ? assignedTasks : createdTasks;

    const taskStats = useMemo(() => {
        const total = baseTasks.length;
        const done = baseTasks.filter(isTaskCompleted).length;
        const open = total - done;
        const scheduled = baseTasks.filter((t) => !!t.due_date).length;
        return { total, done, open, scheduled };
    }, [baseTasks]);

    const filteredTasks = useMemo(() => {
        let list = baseTasks;
        if (statusFilter === 'open') {
            list = list.filter((t) => !isTaskCompleted(t));
        } else if (statusFilter === 'done') {
            list = list.filter(isTaskCompleted);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            list = list.filter(
                (t) =>
                    (t.task_name || '').toLowerCase().includes(q) ||
                    (typeof t.task === 'string' ? t.task : '').toLowerCase().includes(q) ||
                    (t.status?.name || '').toLowerCase().includes(q) ||
                    (t.customer?.name || '').toLowerCase().includes(q)
            );
        }
        return list;
    }, [baseTasks, statusFilter, searchQuery]);

    const renderFocusBento = () => (
        <View className="px-4 pt-3.5">
            {/* Hero Summary Card */}
            <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3">
                <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-3 flex-1 mr-2">
                        <View className="w-11 h-11 rounded-2xl bg-[#434AFA] items-center justify-center">
                            <Ionicons name="checkbox-outline" size={21} color="#FFFFFF" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                {activeTab === 'assigned' ? 'Assigned To Me' : 'Delegated By Me'}
                            </Text>
                            <View className="flex-row items-baseline gap-2 mt-0.5">
                                <Text className="text-[24px] font-bold text-zinc-950 tracking-tight">
                                    {taskStats.total}
                                </Text>
                                <Text className="text-[12px] font-medium text-zinc-500">Tasks</Text>
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity
                        className="flex-row items-center gap-1.5 bg-indigo-50 border border-indigo-200 px-3.5 py-2 rounded-2xl"
                        activeOpacity={0.8}
                        onPress={openCreateModal}
                    >
                        <Ionicons name="add-circle" size={16} color="#434AFA" />
                        <Text className="text-[12px] font-bold text-[#434AFA]">New Task</Text>
                    </TouchableOpacity>
                </View>

                {/* 3-Column Mini Metrics */}
                <View className="flex-row gap-2 mt-3.5 pt-3 border-t border-slate-100">
                    <View className="flex-1 bg-amber-50/90 border border-amber-100 rounded-2xl p-2.5 flex-row items-center gap-2">
                        <Ionicons name="hourglass-outline" size={16} color="#D97706" />
                        <View>
                            <Text className="text-[14px] font-bold text-zinc-950">{taskStats.open}</Text>
                            <Text className="text-[10px] font-semibold text-amber-700">Open</Text>
                        </View>
                    </View>

                    <View className="flex-1 bg-emerald-50/90 border border-emerald-100 rounded-2xl p-2.5 flex-row items-center gap-2">
                        <Ionicons name="checkmark-done-circle-outline" size={16} color="#10B981" />
                        <View>
                            <Text className="text-[14px] font-bold text-zinc-950">{taskStats.done}</Text>
                            <Text className="text-[10px] font-semibold text-emerald-700">Done</Text>
                        </View>
                    </View>

                    <View className="flex-1 bg-sky-50/90 border border-sky-100 rounded-2xl p-2.5 flex-row items-center gap-2">
                        <Ionicons name="calendar-outline" size={16} color="#0284C7" />
                        <View>
                            <Text className="text-[14px] font-bold text-zinc-950">{taskStats.scheduled}</Text>
                            <Text className="text-[10px] font-semibold text-sky-700">Dated</Text>
                        </View>
                    </View>
                </View>
            </View>

            {/* Segmented Tab Switcher */}
            <View className="flex-row bg-white p-1 rounded-2xl border border-slate-200/80 mb-2.5">
                <TouchableOpacity
                    className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                        activeTab === 'assigned' ? 'bg-[#434AFA]' : 'bg-transparent'
                    }`}
                    activeOpacity={0.8}
                    onPress={() => setActiveTab('assigned')}
                >
                    <Ionicons
                        name="person-outline"
                        size={15}
                        color={activeTab === 'assigned' ? '#FFFFFF' : '#52525B'}
                    />
                    <Text
                        className={`text-[12.5px] font-bold ${
                            activeTab === 'assigned' ? 'text-white' : 'text-zinc-600'
                        }`}
                    >
                        My Tasks ({assignedTasks.length})
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                        activeTab === 'created' ? 'bg-[#434AFA]' : 'bg-transparent'
                    }`}
                    activeOpacity={0.8}
                    onPress={() => setActiveTab('created')}
                >
                    <Ionicons
                        name="paper-plane-outline"
                        size={15}
                        color={activeTab === 'created' ? '#FFFFFF' : '#52525B'}
                    />
                    <Text
                        className={`text-[12.5px] font-bold ${
                            activeTab === 'created' ? 'text-white' : 'text-zinc-600'
                        }`}
                    >
                        Created by Me ({createdTasks.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Search & Quick Filter Bar */}
            <View className="flex-row items-center gap-2 mb-3">
                <View className="flex-1 h-10 bg-white rounded-xl border border-slate-200/80 px-3 flex-row items-center">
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

                <View className="flex-row bg-white p-1 rounded-xl border border-slate-200/80 gap-1">
                    {[
                        { key: 'all', label: 'All' },
                        { key: 'open', label: 'Open' },
                        { key: 'done', label: 'Done' },
                    ].map((f) => {
                        const active = statusFilter === f.key;
                        return (
                            <TouchableOpacity
                                key={f.key}
                                className={`px-2.5 py-1.5 rounded-lg ${active ? 'bg-[#434AFA]' : 'bg-transparent'}`}
                                onPress={() => setStatusFilter(f.key)}
                            >
                                <Text
                                    className={`text-[11px] font-bold ${
                                        active ? 'text-white' : 'text-zinc-600'
                                    }`}
                                >
                                    {f.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>
        </View>
    );

    const renderTaskItem = ({ item }) => {
        const done = isTaskCompleted(item);
        const priorityColor = item.priority?.color || '#6366F1';
        const statusColor = item.status?.color || '#71717A';
        const dueDate = item.due_date ? String(item.due_date).split('T')[0] : 'No Date';

        return (
            <TouchableOpacity
                className="mx-4 bg-white rounded-3xl p-4 mb-3 border border-slate-200/80"
                activeOpacity={0.8}
                onPress={() => handleTaskPress(item.id)}
            >
                {/* Header Row */}
                <View className="flex-row items-start justify-between gap-2.5">
                    <View className="flex-row items-center gap-2.5 flex-1">
                        <View
                            className={`w-10 h-10 rounded-2xl border items-center justify-center ${
                                done
                                    ? 'bg-emerald-50 border-emerald-200'
                                    : item.task_type === 'reminder'
                                    ? 'bg-amber-50 border-amber-200'
                                    : 'bg-indigo-50 border-indigo-100'
                            }`}
                        >
                            <Ionicons
                                name={
                                    done
                                        ? 'checkmark-circle'
                                        : item.task_type === 'reminder'
                                        ? 'notifications-outline'
                                        : 'clipboard-outline'
                                }
                                size={18}
                                color={done ? '#10B981' : item.task_type === 'reminder' ? '#D97706' : '#434AFA'}
                            />
                        </View>
                        <View className="flex-1">
                            <Text
                                className={`text-[15px] font-bold ${
                                    done ? 'text-zinc-400 line-through' : 'text-zinc-950'
                                }`}
                                numberOfLines={1}
                            >
                                {item.task_name}
                            </Text>
                            {item.customer?.name && (
                                <View className="flex-row items-center gap-1 mt-0.5">
                                    <Ionicons name="business-outline" size={11} color="#71717A" />
                                    <Text className="text-[11.5px] text-zinc-500" numberOfLines={1}>
                                        {item.customer.name}
                                    </Text>
                                </View>
                            )}
                        </View>
                    </View>

                    {item.priority && (
                        <View
                            className="px-2.5 py-1 rounded-full border"
                            style={{
                                backgroundColor: `${priorityColor}15`,
                                borderColor: `${priorityColor}40`,
                            }}
                        >
                            <Text className="text-[10px] font-bold uppercase" style={{ color: priorityColor }}>
                                {item.priority.name}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Description */}
                {typeof item.task === 'string' && item.task.trim().length > 0 && (
                    <Text className="text-[12.5px] text-zinc-600 leading-5 mt-2.5" numberOfLines={2}>
                        {item.task}
                    </Text>
                )}

                {/* Footer Metadata */}
                <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-100">
                    <View
                        className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full"
                        style={{ backgroundColor: `${statusColor}18` }}
                    >
                        <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor }} />
                        <Text className="text-[10.5px] font-bold" style={{ color: statusColor }}>
                            {item.status?.name || 'Unknown'}
                        </Text>
                    </View>

                    <View className="flex-row items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200/70">
                        <Ionicons name="calendar-clear-outline" size={12} color="#71717A" />
                        <Text className="text-[11px] font-semibold text-zinc-700">{dueDate}</Text>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    const renderCustomCalendar = () => (
        <Modal
            transparent={true}
            visible={calendarVisible}
            animationType="fade"
            onRequestClose={() => setCalendarVisible(false)}
        >
            <TouchableOpacity
                className="flex-1 bg-slate-900/50 justify-center px-5"
                activeOpacity={1}
                onPress={() => setCalendarVisible(false)}
            >
                <TouchableOpacity
                    activeOpacity={1}
                    className="bg-white rounded-3xl overflow-hidden border border-slate-200"
                >
                    <View className="flex-row justify-between items-center px-5 py-4 border-b border-slate-100 bg-indigo-50/40">
                        <TouchableOpacity
                            className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 items-center justify-center"
                            onPress={() => changeMonth(-1)}
                        >
                            <Ionicons name="chevron-back" size={18} color="#3F3F46" />
                        </TouchableOpacity>
                        <Text className="text-[15.5px] font-bold text-zinc-950">
                            {MONTHS[pickerDate.getMonth()]} {pickerDate.getFullYear()}
                        </Text>
                        <TouchableOpacity
                            className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 items-center justify-center"
                            onPress={() => changeMonth(1)}
                        >
                            <Ionicons name="chevron-forward" size={18} color="#3F3F46" />
                        </TouchableOpacity>
                    </View>

                    <View className="flex-row py-2.5 border-b border-slate-100 px-2">
                        {WEEK_DAYS.map((day, index) => (
                            <Text key={index} className="flex-1 text-center font-bold text-zinc-400 text-[11.5px]">
                                {day}
                            </Text>
                        ))}
                    </View>

                    <View className="flex-row flex-wrap p-2.5">
                        {generateDays().map((dayDate, index) => {
                            if (!dayDate) return <View key={index} style={{ width: '14.28%', aspectRatio: 1 }} />;

                            const dateStr = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(
                                2,
                                '0'
                            )}-${String(dayDate.getDate()).padStart(2, '0')}`;
                            const isSelected = newTask.due_date === dateStr;
                            const isToday = new Date().toDateString() === dayDate.toDateString();

                            return (
                                <TouchableOpacity
                                    key={index}
                                    style={{ width: '14.28%', aspectRatio: 1 }}
                                    className={`justify-center items-center rounded-2xl my-0.5 ${
                                        isSelected
                                            ? 'bg-[#434AFA]'
                                            : isToday
                                            ? 'bg-indigo-50 border border-indigo-200'
                                            : ''
                                    }`}
                                    onPress={() => handleDateSelect(dayDate)}
                                >
                                    <Text
                                        className={`text-[13px] ${
                                            isSelected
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

                    <TouchableOpacity
                        className="py-3.5 items-center border-t border-slate-100 bg-slate-50"
                        onPress={() => setCalendarVisible(false)}
                    >
                        <Text className="text-[13px] font-bold text-zinc-600">Close</Text>
                    </TouchableOpacity>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );

    const usersList = formData.users || [];
    const assignedTaskUsers =
        currentTask?.assignedUsers || currentTask?.assigned_users || currentTask?.users || [];

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Tasks & Reminders" subtitle="Execution & Team Delegation" />

            {loading && !baseTasks.length ? (
                <View className="flex-1">
                    {renderFocusBento()}
                    <View className="flex-1 justify-center items-center pb-16">
                        <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                            <ActivityIndicator size="large" color="#434AFA" />
                        </View>
                        <Text className="mt-3 text-[13px] font-semibold text-zinc-500">Loading tasks...</Text>
                    </View>
                </View>
            ) : (
                <FlatList
                    data={filteredTasks}
                    renderItem={renderTaskItem}
                    keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                    ListHeaderComponent={renderFocusBento()}
                    contentContainerStyle={{ paddingBottom: 100 }}
                    showsVerticalScrollIndicator={false}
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
                                Create a new task or adjust your status filter.
                            </Text>
                            <TouchableOpacity
                                className="mt-4 flex-row items-center gap-2 bg-[#434AFA] px-4 py-2.5 rounded-2xl"
                                onPress={openCreateModal}
                            >
                                <Ionicons name="add" size={18} color="#FFFFFF" />
                                <Text className="text-[13px] font-bold text-white">Create Task</Text>
                            </TouchableOpacity>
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

                                {/* Customer Picker */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Customer <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <View className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                                        <TouchableOpacity
                                            onPress={() => {
                                                setCustomerSearch('');
                                                setNewTask((prev) => ({
                                                    ...prev,
                                                    showCustomerPicker: true,
                                                }));
                                            }}
                                            className="h-11 px-3 flex-row justify-between items-center"
                                        >
                                            <Text
                                                className={`text-[13px] ${
                                                    newTask.customer_id
                                                        ? 'text-zinc-950 font-semibold'
                                                        : 'text-zinc-400'
                                                }`}
                                            >
                                                {newTask.customer_id
                                                    ? (formData.customers || []).find(
                                                          (c) => c.id === newTask.customer_id
                                                      )?.name
                                                    : 'Select Customer'}
                                            </Text>
                                            <Ionicons
                                                name="chevron-down"
                                                size={17}
                                                color="#71717A"
                                            />
                                        </TouchableOpacity>
                                    </View>
                                    <FormPickerModal
                                        visible={Boolean(newTask.showCustomerPicker)}
                                        title="Select Customer"
                                        data={formData.customers || []}
                                        searchQuery={customerSearch}
                                        onSearchChange={setCustomerSearch}
                                        onClose={() =>
                                            setNewTask((prev) => ({
                                                ...prev,
                                                showCustomerPicker: false,
                                            }))
                                        }
                                        onSelect={(c) =>
                                            setNewTask((prev) => ({
                                                ...prev,
                                                customer_id: c.id,
                                                showCustomerPicker: false,
                                            }))
                                        }
                                        keyExtractor={(c) => String(c.id)}
                                        labelExtractor={(c) => c.name}
                                    />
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
                                            const picked = newTask.user_ids.includes(u.id);
                                            return (
                                                <TouchableOpacity
                                                    key={u.id}
                                                    className={`flex-row items-center gap-1.5 px-3 py-2 rounded-xl border ${
                                                        picked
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
                                                        className={`text-[12.5px] font-semibold ${
                                                            picked ? 'text-[#434AFA]' : 'text-zinc-700'
                                                        }`}
                                                    >
                                                        {u.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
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
                                            onPress={() => setCalendarVisible(true)}
                                        >
                                            <Ionicons name="calendar" size={16} color="#434AFA" />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* Priority */}
                                <View className="mb-5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Priority
                                    </Text>
                                    <View className="flex-row flex-wrap gap-2">
                                        {(formData.priorities || []).map((p) => {
                                            const selected = newTask.task_priority_id === p.id;
                                            return (
                                                <TouchableOpacity
                                                    key={p.id}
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
                            </ScrollView>

                            <View className="p-4 border-t border-slate-100 bg-white">
                                <TouchableOpacity
                                    className={`h-12 rounded-2xl bg-[#434AFA] items-center justify-center ${
                                        actionLoading ? 'opacity-60' : ''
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
                visible={detailModalVisible && !!currentTask}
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
                                    {currentTask?.created_by === user?.id && (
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

                            {loadingDetails || !currentTask ? (
                                <View className="flex-1 justify-center items-center">
                                    <ActivityIndicator size="large" color="#434AFA" />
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
                                                assignedTaskUsers.map((u) => (
                                                    <View
                                                        key={u.id}
                                                        className="flex-row items-center gap-1.5 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-xl"
                                                    >
                                                        <Ionicons name="person-circle" size={14} color="#434AFA" />
                                                        <Text className="text-[12px] font-semibold text-[#434AFA]">
                                                            {u.name}
                                                        </Text>
                                                    </View>
                                                ))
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
                                            {currentTask?.created_by === user?.id && (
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

            {renderCustomCalendar()}
        </GlassBackground>
    );
};

export default Task;
