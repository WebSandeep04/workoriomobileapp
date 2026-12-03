import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Modal,
    FlatList,
    ActivityIndicator,
    RefreshControl,
    StatusBar,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';

import Header from '../components/Header';
import { GlassBackground } from '../components/ui';
import {
    fetchFormData,
    fetchProjects,
    fetchServices,
    fetchModules,
    validateDate,
    submitWorklog,
    fetchHistory,
    fetchMissingSummary,
    deleteEntry,
    clearProjects,
    clearServices,
    clearModules,
} from '../store/slices/worklogSlice';

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getStatusBadgeStyle = (status = '') => {
    const s = String(status || '').toLowerCase();
    if (s === 'approved') {
        return {
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            text: 'text-emerald-700',
            dot: 'bg-emerald-500',
        };
    }
    if (s === 'rejected') {
        return {
            bg: 'bg-rose-50',
            border: 'border-rose-200',
            text: 'text-rose-700',
            dot: 'bg-rose-500',
        };
    }
    return {
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        text: 'text-amber-700',
        dot: 'bg-amber-500',
    };
};

const CustomPicker = ({
    label,
    icon = 'chevron-down-circle-outline',
    value,
    options = [],
    onSelect,
    placeholder = 'Select...',
    disabled = false,
}) => {
    const [modalVisible, setModalVisible] = useState(false);
    const [search, setSearch] = useState('');

    const selectedOption = options.find((opt) => opt.id === value || opt.name === value);
    const displayText = selectedOption ? selectedOption.name : value || placeholder;

    const filteredOptions = useMemo(() => {
        if (!search.trim()) return options;
        const q = search.trim().toLowerCase();
        return options.filter((opt) => (opt.name || '').toLowerCase().includes(q));
    }, [options, search]);

    return (
        <View className="mb-3.5">
            <View className="flex-row items-center gap-1.5 mb-1.5">
                <Ionicons name={icon} size={13} color={disabled ? '#A1A1AA' : '#434AFA'} />
                <Text className={`text-[11.5px] font-semibold ${disabled ? 'text-zinc-400' : 'text-slate-600'}`}>
                    {label}
                </Text>
            </View>

            <TouchableOpacity
                className={`h-11 rounded-xl border px-3 flex-row items-center justify-between ${
                    disabled
                        ? 'bg-slate-100/80 border-slate-200/70'
                        : selectedOption
                        ? 'bg-indigo-50/30 border-indigo-200'
                        : 'bg-slate-50/90 border-slate-200'
                }`}
                activeOpacity={0.75}
                onPress={() => {
                    if (!disabled) {
                        setSearch('');
                        setModalVisible(true);
                    }
                }}
                disabled={disabled}
            >
                <Text
                    className={`text-[13px] flex-1 mr-2 ${
                        disabled
                            ? 'text-zinc-400'
                            : selectedOption
                            ? 'text-zinc-950 font-semibold'
                            : 'text-zinc-400'
                    }`}
                    numberOfLines={1}
                >
                    {displayText}
                </Text>
                <Ionicons name="chevron-down" size={16} color={disabled ? '#A1A1AA' : '#71717A'} />
            </TouchableOpacity>

            <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisible}
                onRequestClose={() => setModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-end">
                    <View className="bg-white rounded-t-3xl max-h-[75%] overflow-hidden">
                        <View className="w-11 h-1 rounded-full bg-slate-200 self-center mt-3" />
                        <View className="flex-row justify-between items-center px-5 py-3.5 border-b border-slate-100">
                            <Text className="text-[16px] font-bold text-zinc-950">Select {label}</Text>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                onPress={() => setModalVisible(false)}
                            >
                                <Ionicons name="close" size={18} color="#3F3F46" />
                            </TouchableOpacity>
                        </View>

                        {options.length > 6 && (
                            <View className="px-4 pt-3 pb-1">
                                <View className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 flex-row items-center">
                                    <Ionicons name="search-outline" size={15} color="#94A3B8" />
                                    <TextInput
                                        className="flex-1 ml-2 text-[13px] text-zinc-950 py-0"
                                        placeholder={`Search ${label.toLowerCase()}...`}
                                        placeholderTextColor="#94A3B8"
                                        value={search}
                                        onChangeText={setSearch}
                                    />
                                </View>
                            </View>
                        )}

                        <FlatList
                            data={filteredOptions}
                            keyExtractor={(item, idx) => item.id?.toString() || `${item.name}-${idx}`}
                            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, paddingTop: 6 }}
                            renderItem={({ item }) => {
                                const isSelected = value === item.id || value === item.name;
                                return (
                                    <TouchableOpacity
                                        className={`flex-row items-center justify-between py-3.5 px-3 rounded-xl border-b border-slate-100 ${
                                            isSelected ? 'bg-indigo-50/70' : ''
                                        }`}
                                        onPress={() => {
                                            onSelect(item);
                                            setModalVisible(false);
                                        }}
                                    >
                                        <Text
                                            className={`text-[13.5px] flex-1 mr-2 ${
                                                isSelected ? 'text-[#434AFA] font-bold' : 'text-zinc-800 font-medium'
                                            }`}
                                        >
                                            {item.name}
                                        </Text>
                                        {isSelected && <Ionicons name="checkmark-circle" size={19} color="#434AFA" />}
                                    </TouchableOpacity>
                                );
                            }}
                            ListEmptyComponent={
                                <View className="py-10 items-center">
                                    <Text className="text-[13px] text-zinc-400">No options available</Text>
                                </View>
                            }
                        />
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const TimeSheet = ({ route, navigation }) => {
    const dispatch = useDispatch();
    const {
        entryTypes = [],
        customers = [],
        projects = [],
        services = [],
        modules = [],
        dateValidation = { isValid: true, message: '' },
        history = { data: [], current_page: 1, total: 0 },
        missingSummary = { summary: [], total_missing_dates: 0 },
        missingSummaryLoading = false,
        missingSummaryError = null,
        loading = false,
    } = useSelector((state) => state.worklog || {});

    const [activeTab, setActiveTab] = useState(route?.params?.activeTab || 'entry'); // 'entry' | 'history' | 'missing'

    useEffect(() => {
        if (route?.params?.activeTab) {
            setActiveTab(route.params.activeTab);
        }
    }, [route?.params?.activeTab]);

    // Form State
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [pendingEntries, setPendingEntries] = useState([]);
    const [refreshing, setRefreshing] = useState(false);

    // Missing Summary State
    const [missingSearch, setMissingSearch] = useState('');
    const [selectedMissingDay, setSelectedMissingDay] = useState(null);

    // Current Entry State
    const [entryType, setEntryType] = useState(null);
    const [customer, setCustomer] = useState(null);
    const [project, setProject] = useState(null);
    const [service, setService] = useState(null);
    const [module, setModule] = useState(null);
    const [hours, setHours] = useState('');
    const [minutes, setMinutes] = useState('');
    const [description, setDescription] = useState('');

    // Calendar State
    const [calendarVisible, setCalendarVisible] = useState(false);
    const [pickerDate, setPickerDate] = useState(new Date());

    useEffect(() => {
        dispatch(fetchFormData());
    }, [dispatch]);

    useEffect(() => {
        if (date) {
            dispatch(validateDate(date));
        }
    }, [dispatch, date]);

    useEffect(() => {
        if (activeTab === 'history') {
            dispatch(fetchHistory({ page: 1 }));
        } else if (activeTab === 'missing') {
            dispatch(fetchMissingSummary());
        }
    }, [dispatch, activeTab]);

    useEffect(() => {
        if (!navigation?.addListener) return;
        const unsubscribe = navigation.addListener('focus', () => {
            if (activeTab === 'history') {
                dispatch(fetchHistory({ page: 1 }));
            } else if (activeTab === 'missing') {
                dispatch(fetchMissingSummary());
            } else {
                dispatch(fetchFormData());
            }
        });
        return unsubscribe;
    }, [navigation, dispatch, activeTab]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        if (activeTab === 'entry') {
            dispatch(fetchFormData()).finally(() => setRefreshing(false));
            if (date) {
                dispatch(validateDate(date));
            }
        } else if (activeTab === 'history') {
            dispatch(fetchHistory({ page: 1 })).finally(() => setRefreshing(false));
        } else {
            dispatch(fetchMissingSummary()).finally(() => setRefreshing(false));
        }
    }, [dispatch, activeTab, date]);

    const totalQueuedMinutes = useMemo(
        () => pendingEntries.reduce((acc, curr) => acc + (curr.hours || 0) * 60 + (curr.minutes || 0), 0),
        [pendingEntries]
    );
    const queuedHrs = Math.floor(totalQueuedMinutes / 60);
    const queuedMins = totalQueuedMinutes % 60;
    const targetMinutes = entryType?.working_hours ? Number(entryType.working_hours) * 60 : 0;
    const progressPct = targetMinutes > 0 ? Math.min(100, Math.round((totalQueuedMinutes / targetMinutes) * 100)) : 0;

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
        setDate(`${year}-${month}-${day}`);
        setCalendarVisible(false);
    };

    const changeMonth = (increment) => {
        const newDate = new Date(pickerDate);
        newDate.setMonth(newDate.getMonth() + increment);
        setPickerDate(newDate);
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
                            if (!dayDate) {
                                return <View key={index} style={{ width: '14.28%', aspectRatio: 1 }} />;
                            }

                            const dateStr = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(
                                2,
                                '0'
                            )}-${String(dayDate.getDate()).padStart(2, '0')}`;
                            const isSelected = date === dateStr;
                            const isToday = new Date().toDateString() === dayDate.toDateString();

                            return (
                                <TouchableOpacity
                                    key={index}
                                    style={{ width: '14.28%', aspectRatio: 1 }}
                                    className={`justify-center items-center rounded-2xl my-0.5 ${
                                        isSelected ? 'bg-[#434AFA]' : isToday ? 'bg-indigo-50 border border-indigo-200' : ''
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
                        className="py-3.5 items-center border-t border-slate-100 bg-slate-50/70"
                        onPress={() => setCalendarVisible(false)}
                    >
                        <Text className="text-[13px] font-bold text-zinc-600">Close</Text>
                    </TouchableOpacity>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );

    const handleCustomerSelect = (item) => {
        setCustomer(item);
        setProject(null);
        setService(null);
        setModule(null);
        dispatch(clearProjects());
        dispatch(clearServices());
        dispatch(clearModules());

        dispatch(fetchProjects(item.id));
        dispatch(fetchServices({ customerId: item.id }));
    };

    const handleProjectSelect = (item) => {
        setProject(item);
        setService(null);
        setModule(null);
        if (customer) {
            dispatch(fetchServices({ customerId: customer.id, projectName: item.name }));
        }
    };

    const handleServiceSelect = (item) => {
        setService(item);
        setModule(null);
        dispatch(fetchModules(item.id));
    };

    const handleAddEntry = () => {
        if (!dateValidation.isValid) {
            Toast.show({
                type: 'error',
                text1: 'Invalid Date',
                text2: dateValidation.message,
            });
            return;
        }
        if (!entryType || !customer || !service || !module || !hours || !description) {
            Toast.show({
                type: 'error',
                text1: 'Missing Fields',
                text2: 'Please fill in all required fields.',
            });
            return;
        }

        const newEntry = {
            id: Date.now(),
            entry_type_id: entryType.id,
            entryTypeName: entryType.name,
            customer_id: customer.id,
            customerName: customer.name,
            project_name: project ? project.name : null,
            service_id: service.id,
            serviceName: service.name,
            module_id: module.id,
            moduleName: module.name,
            hours: parseInt(hours, 10) || 0,
            minutes: parseInt(minutes, 10) || 0,
            description,
        };

        setPendingEntries([...pendingEntries, newEntry]);
        setService(null);
        setModule(null);
        setHours('');
        setMinutes('');
        setDescription('');
    };

    const handleRemoveEntry = (id) => {
        setPendingEntries(pendingEntries.filter((e) => e.id !== id));
    };

    const handleSubmitAll = () => {
        if (pendingEntries.length === 0) {
            Toast.show({
                type: 'error',
                text1: 'No Entries',
                text2: 'Please add at least one worklog entry.',
            });
            return;
        }

        const payload = {
            work_date: date,
            entries: pendingEntries.map(
                ({ id, entryTypeName, customerName, serviceName, moduleName, ...rest }) => rest
            ),
        };

        dispatch(submitWorklog(payload))
            .unwrap()
            .then(() => {
                Toast.show({
                    type: 'success',
                    text1: 'Success',
                    text2: 'Worklog submitted successfully!',
                });
                setPendingEntries([]);
                setHours('');
                setMinutes('');
                setDescription('');
                setActiveTab('history');
            });
    };

    const loadMoreHistory = () => {
        const currentPage = history?.current_page || 1;
        const total = history?.total || 0;
        if (!loading && currentPage * 20 < total) {
            dispatch(fetchHistory({ page: currentPage + 1 }));
        }
    };

    const renderEntryForm = () => (
        <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#434AFA']} />
            }
        >
            {/* 1. Shift & Date Hero Card */}
            <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3.5">
                <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center gap-2.5">
                        <View className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 items-center justify-center">
                            <Ionicons name="calendar-outline" size={18} color="#434AFA" />
                        </View>
                        <View>
                            <Text className="text-[14px] font-bold text-zinc-950">Shift &amp; Schedule</Text>
                            <Text className="text-[11px] text-zinc-500">Select work date &amp; entry type</Text>
                        </View>
                    </View>

                    <View
                        className={`flex-row items-center gap-1 px-2.5 py-1 rounded-full border ${
                            dateValidation.isValid
                                ? 'bg-emerald-50 border-emerald-200'
                                : 'bg-rose-50 border-rose-200'
                        }`}
                    >
                        <View
                            className={`w-1.5 h-1.5 rounded-full ${
                                dateValidation.isValid ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                        />
                        <Text
                            className={`text-[10.5px] font-bold ${
                                dateValidation.isValid ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                        >
                            {dateValidation.isValid ? 'Valid Date' : 'Restricted'}
                        </Text>
                    </View>
                </View>

                {/* Date Input + Calendar Trigger */}
                <View className="mb-3">
                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                        Work Date (YYYY-MM-DD)
                    </Text>
                    <View
                        className={`h-11 rounded-xl border px-3 flex-row items-center ${
                            dateValidation.isValid
                                ? 'bg-slate-50/90 border-slate-200'
                                : 'bg-rose-50/60 border-rose-300'
                        }`}
                    >
                        <TextInput
                            className="flex-1 text-[13.5px] font-semibold text-zinc-950 py-0"
                            value={date}
                            onChangeText={setDate}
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
                    {!dateValidation.isValid && (
                        <View className="flex-row items-center gap-1.5 mt-1.5">
                            <Ionicons name="alert-circle" size={14} color="#EF4444" />
                            <Text className="text-[11.5px] font-medium text-rose-600 flex-1">
                                {dateValidation.message}
                            </Text>
                        </View>
                    )}
                </View>

                <CustomPicker
                    label="Entry Type"
                    icon="briefcase-outline"
                    value={entryType?.id}
                    options={entryTypes}
                    onSelect={setEntryType}
                    placeholder="Select Shift / Entry Type"
                />

                {/* Daily Progress Strip */}
                {(pendingEntries.length > 0 || targetMinutes > 0) && (
                    <View className="bg-slate-50/90 rounded-2xl p-3 border border-slate-100 mt-1">
                        <View className="flex-row items-center justify-between mb-1.5">
                            <View className="flex-row items-center gap-1.5">
                                <Ionicons name="stopwatch-outline" size={14} color="#434AFA" />
                                <Text className="text-[11.5px] font-bold text-zinc-700">
                                    Queued: {queuedHrs}h {queuedMins}m
                                </Text>
                            </View>
                            {targetMinutes > 0 && (
                                <Text className="text-[11px] font-semibold text-zinc-500">
                                    Target: {entryType.working_hours}h ({progressPct}%)
                                </Text>
                            )}
                        </View>
                        {targetMinutes > 0 && (
                            <View className="h-2 rounded-full bg-indigo-100 overflow-hidden">
                                <View
                                    className="h-2 rounded-full bg-[#434AFA]"
                                    style={{ width: `${progressPct}%` }}
                                />
                            </View>
                        )}
                    </View>
                )}
            </View>

            {/* 2. Work Allocation & Duration Card */}
            <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3.5">
                <View className="flex-row items-center justify-between mb-3.5">
                    <View className="flex-row items-center gap-2.5">
                        <View className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 items-center justify-center">
                            <Ionicons name="layers-outline" size={18} color="#0284C7" />
                        </View>
                        <View>
                            <Text className="text-[14px] font-bold text-zinc-950">Task Allocation</Text>
                            <Text className="text-[11px] text-zinc-500">Client, project, service &amp; duration</Text>
                        </View>
                    </View>
                </View>

                <CustomPicker
                    label="Customer"
                    icon="business-outline"
                    value={customer?.id}
                    options={customers}
                    onSelect={handleCustomerSelect}
                    placeholder="Select Customer"
                />

                <CustomPicker
                    label="Project (Optional)"
                    icon="folder-open-outline"
                    value={project?.name}
                    options={projects}
                    onSelect={handleProjectSelect}
                    placeholder="Select Project"
                    disabled={!customer}
                />

                <CustomPicker
                    label="Service"
                    icon="cube-outline"
                    value={service?.id}
                    options={services}
                    onSelect={handleServiceSelect}
                    placeholder="Select Service"
                    disabled={!customer}
                />

                <CustomPicker
                    label="Module"
                    icon="git-branch-outline"
                    value={module?.id}
                    options={modules}
                    onSelect={setModule}
                    placeholder="Select Module"
                    disabled={!service}
                />

                {/* Duration Studio */}
                <View className="flex-row gap-3 mb-3.5">
                    <View className="flex-1">
                        <View className="flex-row items-center gap-1.5 mb-1.5">
                            <Ionicons name="time-outline" size={13} color="#434AFA" />
                            <Text className="text-[11.5px] font-semibold text-slate-600">Hours</Text>
                        </View>
                        <View className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 flex-row items-center">
                            <TextInput
                                className="flex-1 text-[14px] font-bold text-zinc-950 py-0"
                                value={hours}
                                onChangeText={setHours}
                                keyboardType="numeric"
                                placeholder="0"
                                placeholderTextColor="#A1A1AA"
                            />
                            <Text className="text-[11px] font-semibold text-zinc-400">hrs</Text>
                        </View>
                    </View>

                    <View className="flex-1">
                        <View className="flex-row items-center gap-1.5 mb-1.5">
                            <Ionicons name="stopwatch-outline" size={13} color="#434AFA" />
                            <Text className="text-[11.5px] font-semibold text-slate-600">Minutes</Text>
                        </View>
                        <View className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 flex-row items-center">
                            <TextInput
                                className="flex-1 text-[14px] font-bold text-zinc-950 py-0"
                                value={minutes}
                                onChangeText={setMinutes}
                                keyboardType="numeric"
                                placeholder="0"
                                placeholderTextColor="#A1A1AA"
                            />
                            <Text className="text-[11px] font-semibold text-zinc-400">min</Text>
                        </View>
                    </View>
                </View>

                {/* Description */}
                <View className="mb-4">
                    <View className="flex-row items-center gap-1.5 mb-1.5">
                        <Ionicons name="document-text-outline" size={13} color="#434AFA" />
                        <Text className="text-[11.5px] font-semibold text-slate-600">Work Description</Text>
                    </View>
                    <TextInput
                        className="h-24 rounded-2xl border border-slate-200 bg-slate-50/90 p-3 text-[13px] text-zinc-950"
                        style={{ textAlignVertical: 'top' }}
                        value={description}
                        onChangeText={setDescription}
                        multiline
                        numberOfLines={3}
                        placeholder="Describe what you worked on..."
                        placeholderTextColor="#A1A1AA"
                    />
                </View>

                <TouchableOpacity
                    className={`h-12 rounded-2xl flex-row items-center justify-center gap-2 ${
                        !dateValidation.isValid ? 'bg-slate-300' : 'bg-[#434AFA]'
                    }`}
                    activeOpacity={0.8}
                    onPress={handleAddEntry}
                    disabled={!dateValidation.isValid}
                >
                    <Ionicons name="add-circle-outline" size={19} color="#FFFFFF" />
                    <Text className="text-[13.5px] font-bold text-white">Add Validated Entry</Text>
                </TouchableOpacity>
            </View>

            {/* 3. Pending Entries Queue */}
            {pendingEntries.length > 0 && (
                <View className="bg-white rounded-3xl p-4 border border-indigo-200/80">
                    <View className="flex-row items-center justify-between mb-3">
                        <View className="flex-row items-center gap-2">
                            <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center">
                                <Ionicons name="list-outline" size={16} color="#434AFA" />
                            </View>
                            <Text className="text-[14.5px] font-bold text-zinc-950">
                                Pending Entries ({pendingEntries.length})
                            </Text>
                        </View>
                        <View className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100">
                            <Text className="text-[11px] font-bold text-[#434AFA]">
                                {queuedHrs}h {queuedMins}m
                            </Text>
                        </View>
                    </View>

                    {pendingEntries.map((entry) => (
                        <View
                            key={entry.id}
                            className="flex-row items-center bg-slate-50/90 rounded-2xl p-3 mb-2.5 border border-slate-200/70 border-l-4 border-l-[#434AFA]"
                        >
                            <View className="flex-1 mr-2">
                                <Text className="text-[13.5px] font-bold text-zinc-900" numberOfLines={1}>
                                    {entry.moduleName || 'Module'} • {entry.serviceName}
                                </Text>
                                <Text className="text-[11.5px] text-zinc-500 mt-0.5" numberOfLines={1}>
                                    {entry.customerName}
                                    {entry.project_name ? ` (${entry.project_name})` : ''}
                                </Text>
                                <View className="flex-row items-center gap-2 mt-1.5">
                                    <View className="px-2 py-0.5 rounded-md bg-indigo-50">
                                        <Text className="text-[10.5px] font-bold text-[#434AFA]">
                                            {entry.hours}h {entry.minutes}m
                                        </Text>
                                    </View>
                                    <Text className="text-[11.5px] text-zinc-600 flex-1" numberOfLines={1}>
                                        {entry.description}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 items-center justify-center"
                                onPress={() => handleRemoveEntry(entry.id)}
                            >
                                <Ionicons name="trash-outline" size={16} color="#EF4444" />
                            </TouchableOpacity>
                        </View>
                    ))}

                    <TouchableOpacity
                        className="mt-2 h-12 rounded-2xl bg-emerald-500 flex-row items-center justify-center gap-2"
                        activeOpacity={0.8}
                        onPress={handleSubmitAll}
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <>
                                <Ionicons name="checkmark-done-circle-outline" size={19} color="#FFFFFF" />
                                <Text className="text-[14px] font-bold text-white">Submit Timesheet</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            )}
        </ScrollView>
    );

    const historyData = Array.isArray(history?.data) ? history.data : [];

    const renderHistory = () => {
        if (loading && historyData.length === 0) {
            return (
                <View className="flex-1 justify-center items-center pb-16">
                    <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                        <ActivityIndicator size="large" color="#434AFA" />
                    </View>
                    <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                        Loading timesheet history...
                    </Text>
                </View>
            );
        }

        return (
            <FlatList
                data={historyData}
                keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                    <View className="bg-white rounded-2xl px-4 py-3 mb-3 border border-slate-200/80 flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2.5">
                            <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center">
                                <Ionicons name="albums-outline" size={16} color="#434AFA" />
                            </View>
                            <Text className="text-[13px] font-bold text-zinc-900">Submitted Logs</Text>
                        </View>
                        <View className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100">
                            <Text className="text-[11px] font-bold text-[#434AFA]">
                                {history?.total || historyData.length || 0} Entries
                            </Text>
                        </View>
                    </View>
                }
                renderItem={({ item }) => {
                    const statusVal = String(item?.status || 'pending');
                    const statusStyle = getStatusBadgeStyle(statusVal);
                    const workDateStr =
                        typeof item?.work_date === 'string'
                            ? item.work_date.split('T')[0]
                            : String(item?.work_date || 'N/A');
                    return (
                        <View className="bg-white rounded-3xl p-4 mb-3.5 border border-slate-200/80">
                            {/* Header: Date + Duration + Status */}
                            <View className="flex-row items-center justify-between mb-3">
                                <View className="flex-row items-center gap-2">
                                    <View className="w-8 h-8 rounded-xl bg-slate-100 items-center justify-center">
                                        <Ionicons name="calendar-clear-outline" size={15} color="#3F3F46" />
                                    </View>
                                    <Text className="text-[14px] font-bold text-zinc-950">
                                        {workDateStr}
                                    </Text>
                                </View>

                                <View className="flex-row items-center gap-2">
                                    <View className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100">
                                        <Ionicons name="time-outline" size={12} color="#434AFA" />
                                        <Text className="text-[11px] font-bold text-[#434AFA]">
                                            {item?.hours || 0}h {item?.minutes || 0}m
                                        </Text>
                                    </View>

                                    <View
                                        className={`flex-row items-center gap-1 px-2.5 py-1 rounded-full border ${statusStyle.bg} ${statusStyle.border}`}
                                    >
                                        <View className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                                        <Text className={`text-[10px] font-bold uppercase ${statusStyle.text}`}>
                                            {statusVal}
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            {/* Customer & Entry Type */}
                            <View className="flex-row items-center gap-2 mb-2.5">
                                <Ionicons name="briefcase-outline" size={14} color="#71717A" />
                                <Text className="text-[12.5px] font-semibold text-zinc-700 flex-1" numberOfLines={1}>
                                    {item?.customer?.name || 'Customer'} • {item?.entry_type?.name || 'Entry'}
                                </Text>
                            </View>

                            {/* Description */}
                            <View className="bg-slate-50/90 rounded-2xl p-3 border border-slate-100">
                                <Text className="text-[12.5px] text-zinc-600 leading-5">
                                    {item?.description || 'No description provided.'}
                                </Text>
                            </View>

                            {/* Delete Action for Pending */}
                            {statusVal.toLowerCase() === 'pending' && item?.id != null && (
                                <TouchableOpacity
                                    className="mt-3 flex-row items-center justify-center gap-1.5 py-2 rounded-xl bg-rose-50/80 border border-rose-100"
                                    activeOpacity={0.75}
                                    onPress={() => dispatch(deleteEntry(item.id))}
                                >
                                    <Ionicons name="trash-outline" size={15} color="#EF4444" />
                                    <Text className="text-[12px] font-bold text-rose-600">Delete Entry</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    );
                }}
                onEndReached={loadMoreHistory}
                onEndReachedThreshold={0.5}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#434AFA']} />
                }
                ListEmptyComponent={
                    <View className="mt-6 bg-white rounded-3xl p-8 items-center border border-slate-200/80">
                        <View className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-3">
                            <Ionicons name="time-outline" size={28} color="#434AFA" />
                        </View>
                        <Text className="text-[15px] font-bold text-zinc-950">No History Found</Text>
                        <Text className="text-[12px] text-zinc-500 text-center mt-1">
                            Your submitted timesheet entries will appear here.
                        </Text>
                    </View>
                }
            />
        );
    };

    const filteredMissingSummary = useMemo(() => {
        const list = Array.isArray(missingSummary?.summary) ? missingSummary.summary : [];
        if (!missingSearch.trim()) return list;
        const q = missingSearch.trim().toLowerCase();
        return list.filter((item) => {
            const dateMatch = (item.date || '').toLowerCase().includes(q);
            const userMatch = (item.missing_users || []).some((u) =>
                (u.name || '').toLowerCase().includes(q)
            );
            return dateMatch || userMatch;
        });
    }, [missingSummary, missingSearch]);

    const renderMissingSummary = () => {
        if (missingSummaryLoading && filteredMissingSummary.length === 0) {
            return (
                <View className="flex-1 justify-center items-center pb-16">
                    <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                        <ActivityIndicator size="large" color="#434AFA" />
                    </View>
                    <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                        Loading missing entries summary...
                    </Text>
                </View>
            );
        }

        return (
            <FlatList
                data={filteredMissingSummary}
                keyExtractor={(item, idx) => item?.date || String(idx)}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#434AFA']} />
                }
                ListHeaderComponent={
                    <View className="mb-3">
                        <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3 flex-row items-center justify-between">
                            <View className="flex-row items-center gap-3">
                                <View className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 items-center justify-center">
                                    <Ionicons name="warning-outline" size={20} color="#D97706" />
                                </View>
                                <View>
                                    <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                        Missing Summary
                                    </Text>
                                    <Text className="text-[20px] font-bold text-zinc-950">
                                        {missingSummary?.total_missing_dates || 0} Dates
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100"
                                onPress={() => dispatch(fetchMissingSummary())}
                            >
                                <Text className="text-[11.5px] font-bold text-[#434AFA]">Refresh</Text>
                            </TouchableOpacity>
                        </View>

                        <View className="bg-white rounded-2xl px-3 h-11 border border-slate-200/80 flex-row items-center">
                            <Ionicons name="search-outline" size={16} color="#94A3B8" />
                            <TextInput
                                className="flex-1 ml-2 text-[13px] text-zinc-950 py-0"
                                placeholder="Search by date or user..."
                                placeholderTextColor="#94A3B8"
                                value={missingSearch}
                                onChangeText={setMissingSearch}
                            />
                            {missingSearch.length > 0 && (
                                <TouchableOpacity onPress={() => setMissingSearch('')}>
                                    <Ionicons name="close-circle" size={16} color="#94A3B8" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                }
                renderItem={({ item }) => {
                    const users = Array.isArray(item.missing_users) ? item.missing_users : [];
                    const previewNames = users.slice(0, 3).map((u) => u.name).join(', ');
                    const extraCount = users.length > 3 ? ` +${users.length - 3} more` : '';
                    return (
                        <View className="bg-white rounded-3xl p-4 mb-3 border border-slate-200/80">
                            <View className="flex-row items-center justify-between mb-2.5">
                                <View className="flex-row items-center gap-2">
                                    <View className="w-8 h-8 rounded-xl bg-amber-50 items-center justify-center">
                                        <Ionicons name="calendar-outline" size={15} color="#D97706" />
                                    </View>
                                    <Text className="text-[14px] font-bold text-zinc-950">{item.date || 'N/A'}</Text>
                                </View>
                                <View className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200">
                                    <Text className="text-[11px] font-bold text-rose-700">
                                        {item.count ?? users.length} Missing
                                    </Text>
                                </View>
                            </View>

                            <Text className="text-[12px] text-zinc-600 leading-5 mb-3" numberOfLines={2}>
                                {previewNames || 'No user details'}
                                {extraCount}
                            </Text>

                            <TouchableOpacity
                                className="h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 flex-row items-center justify-center gap-1.5"
                                onPress={() => setSelectedMissingDay(item)}
                            >
                                <Ionicons name="eye-outline" size={15} color="#434AFA" />
                                <Text className="text-[12px] font-bold text-[#434AFA]">View Missing Users</Text>
                            </TouchableOpacity>
                        </View>
                    );
                }}
                ListEmptyComponent={
                    <View className="mt-4 bg-white rounded-3xl p-8 items-center border border-slate-200/80">
                        <View className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 items-center justify-center mb-3">
                            <Ionicons
                                name={missingSummaryError ? 'cloud-offline-outline' : 'checkmark-done-circle-outline'}
                                size={28}
                                color={missingSummaryError ? '#EF4444' : '#10B981'}
                            />
                        </View>
                        <Text className="text-[15px] font-bold text-zinc-950">
                            {missingSummaryError ? 'Unable to Load Summary' : 'No Missing Entries'}
                        </Text>
                        <Text className="text-[12px] text-zinc-500 text-center mt-1">
                            {missingSummaryError
                                ? String(missingSummaryError)
                                : 'All team members have logged their timesheets.'}
                        </Text>
                    </View>
                }
            />
        );
    };

    const renderMissingUsersModal = () => (
        <Modal
            visible={!!selectedMissingDay}
            transparent
            animationType="fade"
            onRequestClose={() => setSelectedMissingDay(null)}
        >
            <View className="flex-1 bg-slate-900/50 justify-center px-5">
                <View className="bg-white rounded-3xl max-h-[75%] overflow-hidden border border-slate-200">
                    <View className="flex-row justify-between items-center p-4 border-b border-slate-100">
                        <View>
                            <Text className="text-[15.5px] font-bold text-zinc-950">Missing Users</Text>
                            <Text className="text-[11.5px] text-zinc-500">{selectedMissingDay?.date}</Text>
                        </View>
                        <TouchableOpacity
                            className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                            onPress={() => setSelectedMissingDay(null)}
                        >
                            <Ionicons name="close" size={18} color="#3F3F46" />
                        </TouchableOpacity>
                    </View>

                    <FlatList
                        data={selectedMissingDay?.missing_users || []}
                        keyExtractor={(u, idx) => (u?.id != null ? String(u.id) : String(idx))}
                        contentContainerStyle={{ padding: 16 }}
                        renderItem={({ item: u }) => (
                            <View className="flex-row items-center justify-between py-2.5 border-b border-slate-100">
                                <View className="flex-row items-center gap-2.5 flex-1 mr-2">
                                    <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center">
                                        <Text className="text-[12px] font-bold text-[#434AFA]">
                                            {(u?.name || 'U').charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                    <Text className="text-[13px] font-semibold text-zinc-800" numberOfLines={1}>
                                        {u?.name || 'Unknown'}
                                    </Text>
                                </View>
                                <View className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200">
                                    <Text className="text-[10px] font-bold text-rose-700">Missing</Text>
                                </View>
                            </View>
                        )}
                    />
                </View>
            </View>
        </Modal>
    );

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Timesheet" subtitle="Log & Track Daily Work" />

            {/* Glass Segmented Tab Switcher */}
            <View className="px-4 pt-3.5 pb-3">
                <View className="flex-row bg-white p-1 rounded-2xl border border-slate-200/80">
                    <TouchableOpacity
                        className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                            activeTab === 'entry' ? 'bg-[#434AFA]' : 'bg-transparent'
                        }`}
                        activeOpacity={0.8}
                        onPress={() => setActiveTab('entry')}
                    >
                        <Ionicons
                            name="create-outline"
                            size={15}
                            color={activeTab === 'entry' ? '#FFFFFF' : '#52525B'}
                        />
                        <Text
                            className={`text-[12.5px] font-bold ${
                                activeTab === 'entry' ? 'text-white' : 'text-zinc-600'
                            }`}
                        >
                            New Entry
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                            activeTab === 'history' ? 'bg-[#434AFA]' : 'bg-transparent'
                        }`}
                        activeOpacity={0.8}
                        onPress={() => setActiveTab('history')}
                    >
                        <Ionicons
                            name="time-outline"
                            size={15}
                            color={activeTab === 'history' ? '#FFFFFF' : '#52525B'}
                        />
                        <Text
                            className={`text-[12.5px] font-bold ${
                                activeTab === 'history' ? 'text-white' : 'text-zinc-600'
                            }`}
                        >
                            History
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 ${
                            activeTab === 'missing' ? 'bg-[#434AFA]' : 'bg-transparent'
                        }`}
                        activeOpacity={0.8}
                        onPress={() => setActiveTab('missing')}
                    >
                        <Ionicons
                            name="warning-outline"
                            size={15}
                            color={activeTab === 'missing' ? '#FFFFFF' : '#52525B'}
                        />
                        <Text
                            className={`text-[12.5px] font-bold ${
                                activeTab === 'missing' ? 'text-white' : 'text-zinc-600'
                            }`}
                        >
                            Missing
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            {activeTab === 'entry'
                ? renderEntryForm()
                : activeTab === 'history'
                ? renderHistory()
                : renderMissingSummary()}
            {renderCustomCalendar()}
            {renderMissingUsersModal()}
        </GlassBackground>
    );
};

export default TimeSheet;
