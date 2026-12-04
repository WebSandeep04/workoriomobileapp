import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    Modal,
    TextInput,
    ScrollView,
    Alert,
    Platform,
    KeyboardAvoidingView,
    Switch,
    RefreshControl,
    StatusBar,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import Header from '../components/Header';
import { GlassBackground } from '../components/ui';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
    fetchSubscriptions,
    fetchSubscriptionStats,
    createSubscription,
    updateSubscriptionStatus,
    fetchSubscriptionHistory,
    fetchSubscriptionFormOptions,
    clearSubscriptionMessages,
    resetHistory,
} from '../store/slices/subscriptionSlice';

const getInitialFormData = () => ({
    customer_id: null,
    subscription_name: '',
    product_id: null,
    amount: '',
    billing_type: 'Prepaid',
    start_date: new Date().toISOString().split('T')[0],
    status: 'pending',
    is_recurring: true,
    recurrence_type: 'monthly',
    recurrence_interval: '1',
    alert_before_days: '5',
    notes: '',
});

const getStatusVisuals = (status) => {
    const lowerStatus = (status || '').toLowerCase();
    if (lowerStatus === 'paid' || lowerStatus === 'payment received' || lowerStatus === 'active') {
        return {
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            text: 'text-emerald-700',
            dot: 'bg-emerald-500',
        };
    }
    if (lowerStatus === 'overdue' || lowerStatus === 'cancelled' || lowerStatus === 'failed') {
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

const getInitials = (name) => {
    if (!name) return 'C';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
};

const Subscription = () => {
    const dispatch = useDispatch();
    const isFocused = useIsFocused();

    const {
        subscriptions,
        history,
        formOptions,
        stats,
        loading,
        statsLoading,
        actionLoading,
        historyLoading,
        error,
        successMessage,
    } = useSelector((state) => state.subscription);

    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('all'); // 'all' | 'active' | 'recurring' | 'non-recurring'
    const [viewMode, setViewMode] = useState('card'); // 'card' | 'table'

    // Filters State
    const [filterModalVisible, setFilterModalVisible] = useState(false);
    const [activeFilterDropdown, setActiveFilterDropdown] = useState(null);
    const [filterCustomer, setFilterCustomer] = useState(null);
    const [filterProduct, setFilterProduct] = useState(null);
    const [filterRecurrence, setFilterRecurrence] = useState(null);
    const [filterStatus, setFilterStatus] = useState(null);
    const [filterActive, setFilterActive] = useState(null);
    const [viewGroup, setViewGroup] = useState(false);

    // Add Modal States
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [activeFormDropdown, setActiveFormDropdown] = useState(null);
    const [formData, setFormData] = useState(getInitialFormData);

    // Other Modals
    const [historyModalVisible, setHistoryModalVisible] = useState(false);
    const [selectedSub, setSelectedSub] = useState(null);
    const [renewModalVisible, setRenewModalVisible] = useState(false);
    const [renewalStatus, setRenewalStatus] = useState('Payment Received');

    const [customerSearchText, setCustomerSearchText] = useState('');
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

    const getAppliedFilterCount = () => {
        let count = 0;
        if (filterCustomer) count++;
        if (filterProduct) count++;
        if (filterRecurrence) count++;
        if (filterStatus) count++;
        if (filterActive !== null) count++;
        if (viewGroup) count++;
        return count;
    };

    const loadData = useCallback(
        (page = 1, shouldRefresh = false) => {
            const params = {
                page,
                search: searchQuery,
                view_group: viewGroup ? 1 : 0,
            };

            if (filterCustomer) params.customer_id = filterCustomer;
            if (filterProduct) params.product_id = filterProduct;
            if (filterRecurrence) params.recurrence_type = filterRecurrence;
            if (filterStatus) params.status = filterStatus;
            if (filterActive !== null) params.is_active = filterActive ? 1 : 0;

            if (filterActive === null && activeTab === 'active') params.is_active = 1;
            if (filterRecurrence === null) {
                if (activeTab === 'recurring') params.is_recurring = 1;
                if (activeTab === 'non-recurring') params.is_recurring = 0;
            }

            if (shouldRefresh) setRefreshing(true);
            dispatch(fetchSubscriptions(params)).finally(() => setRefreshing(false));
        },
        [dispatch, searchQuery, filterCustomer, filterProduct, filterRecurrence, filterStatus, filterActive, viewGroup, activeTab]
    );

    const fetchAllDashboardData = useCallback(() => {
        loadData(1, false);
        dispatch(fetchSubscriptionStats());
        dispatch(fetchSubscriptionFormOptions());
    }, [loadData, dispatch]);

    useEffect(() => {
        if (isFocused) {
            fetchAllDashboardData();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFocused, searchQuery, filterCustomer, filterProduct, filterRecurrence, filterStatus, filterActive, viewGroup, activeTab]);

    const resetForm = () => {
        setFormData(getInitialFormData());
        setCustomerSearchText('');
        setActiveFormDropdown(null);
        setShowCustomerDropdown(false);
    };

    useEffect(() => {
        if (successMessage) {
            Alert.alert('Success', successMessage);
            setAddModalVisible(false);
            setRenewModalVisible(false);
            dispatch(clearSubscriptionMessages());
            resetForm();
            fetchAllDashboardData();
        }
        if (error) {
            Alert.alert('Error', typeof error === 'string' ? error : JSON.stringify(error));
            dispatch(clearSubscriptionMessages());
        }
    }, [successMessage, error, dispatch, fetchAllDashboardData]);

    const handleClearFilters = () => {
        setFilterCustomer(null);
        setFilterProduct(null);
        setFilterRecurrence(null);
        setFilterStatus(null);
        setFilterActive(null);
        setViewGroup(false);
        setFilterModalVisible(false);
    };

    const handleAddSubmit = () => {
        if (!formData.customer_id && !formData.subscription_name) {
            Alert.alert('Error', 'Please link Customer or enter Subscription Name.');
            return;
        }
        if (!formData.amount || !formData.start_date || !formData.status) {
            Alert.alert('Error', 'Required fields missing (Amount, Start Date, Status).');
            return;
        }
        dispatch(createSubscription(formData));
    };

    const handleStatusRenewal = () => {
        if (!selectedSub) return;
        dispatch(
            updateSubscriptionStatus({
                id: selectedSub.id,
                data: { status: renewalStatus },
            })
        );
    };

    const viewHistoryDetails = (sub) => {
        setSelectedSub(sub);
        dispatch(resetHistory());
        dispatch(fetchSubscriptionHistory({ id: sub.id }));
        setHistoryModalVisible(true);
    };

    const openRenewalView = (sub) => {
        setSelectedSub(sub);
        setRenewalStatus('Payment Received');
        setRenewModalVisible(true);
    };

    const handleFormChange = (name, val) => {
        setFormData((prev) => ({ ...prev, [name]: val }));
    };

    const filteredCustomers = (formOptions.customers || []).filter(
        (c) =>
            (c.name || '').toLowerCase().includes(customerSearchText.toLowerCase()) ||
            (c.company_name || '').toLowerCase().includes(customerSearchText.toLowerCase())
    );

    const selectCustomer = (cust) => {
        handleFormChange('customer_id', cust.id);
        setCustomerSearchText(cust.name || cust.company_name);
        setShowCustomerDropdown(false);
    };

    // ===========================================================
    // DROPDOWN HELPER METHODS
    // ===========================================================
    const renderInlineFormDropdown = (label, valueKey, options, labelField = 'name', placeholder = 'Select') => {
        const currentVal = formData[valueKey];
        const selected = options.find((o) => String(o.id || o.status_name || o.val) === String(currentVal));
        const displayText = selected
            ? selected[labelField] || selected.name || selected.status_name || selected.label
            : placeholder;
        const isOpen = activeFormDropdown === valueKey;

        return (
            <View className="mb-3" style={{ zIndex: isOpen ? 1000 : 1 }}>
                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">{label}</Text>
                <TouchableOpacity
                    className={`h-11 rounded-xl border px-3 flex-row justify-between items-center ${
                        isOpen ? 'border-[#434AFA] bg-indigo-50/30' : 'border-slate-200 bg-slate-50/90'
                    }`}
                    onPress={() => setActiveFormDropdown(isOpen ? null : valueKey)}
                >
                    <Text
                        className={`text-[13px] flex-1 mr-2 ${
                            currentVal ? 'text-zinc-950 font-medium' : 'text-zinc-400'
                        }`}
                        numberOfLines={1}
                    >
                        {displayText}
                    </Text>
                    <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={isOpen ? '#434AFA' : '#64748B'}
                    />
                </TouchableOpacity>

                {isOpen && (
                    <ScrollView
                        className="mt-1.5 rounded-xl border border-slate-200 bg-white max-h-44 shadow-md"
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="handled"
                    >
                        {options.map((opt, idx) => {
                            const optVal = opt.id || opt.status_name || opt.val;
                            const optLabel = opt[labelField] || opt.name || opt.status_name || opt.label;
                            const isSelected = String(optVal) === String(currentVal);
                            return (
                                <TouchableOpacity
                                    key={optVal || idx}
                                    className={`px-3.5 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${
                                        isSelected ? 'bg-indigo-50/70' : ''
                                    }`}
                                    onPress={() => {
                                        handleFormChange(valueKey, optVal);
                                        setActiveFormDropdown(null);
                                    }}
                                >
                                    <Text
                                        className={`text-[13px] ${
                                            isSelected ? 'text-[#434AFA] font-bold' : 'text-zinc-800'
                                        }`}
                                    >
                                        {optLabel}
                                    </Text>
                                    {isSelected && <Ionicons name="checkmark" size={16} color="#434AFA" />}
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                )}
            </View>
        );
    };

    const renderFilterDropdown = (
        label,
        currentValue,
        options,
        onSelect,
        valueKey,
        labelField = 'name',
        defaultLabel = 'All'
    ) => {
        const selected = options.find(
            (o) => String(o.id || o.status_name || o.val || o.value) === String(currentValue)
        );
        const displayText = selected
            ? selected[labelField] || selected.name || selected.status_name || selected.label
            : defaultLabel;
        const isOpen = activeFilterDropdown === valueKey;

        return (
            <View className="mb-3.5" style={{ zIndex: isOpen ? 5000 : 1 }}>
                <Text className="text-[12px] font-bold text-slate-600 mb-1.5">{label}</Text>
                <TouchableOpacity
                    className={`h-11 rounded-xl border px-3 flex-row items-center justify-between ${
                        isOpen ? 'border-[#434AFA] bg-indigo-50/30' : 'border-slate-200 bg-slate-50/90'
                    }`}
                    onPress={() => setActiveFilterDropdown(isOpen ? null : valueKey)}
                >
                    <Text className="text-[13px] text-zinc-900 font-medium flex-1 mr-2" numberOfLines={1}>
                        {displayText}
                    </Text>
                    <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={15}
                        color={isOpen ? '#434AFA' : '#64748B'}
                    />
                </TouchableOpacity>

                {isOpen && (
                    <View
                        className="mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg"
                        style={{ zIndex: 9999 }}
                    >
                        <ScrollView className="max-h-40" nestedScrollEnabled keyboardShouldPersistTaps="handled">
                            <TouchableOpacity
                                className="px-3.5 py-2.5 border-b border-slate-100"
                                onPress={() => {
                                    onSelect(null);
                                    setActiveFilterDropdown(null);
                                }}
                            >
                                <Text className="text-[12.5px] font-semibold text-zinc-500">{defaultLabel}</Text>
                            </TouchableOpacity>
                            {options.map((opt, idx) => {
                                const optVal = opt.id !== undefined ? opt.id : opt.status_name || opt.val || opt.value;
                                const optLabel = opt[labelField] || opt.name || opt.status_name || opt.label;
                                const isSel = String(optVal) === String(currentValue);
                                return (
                                    <TouchableOpacity
                                        key={optVal || idx}
                                        className={`px-3.5 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${
                                            isSel ? 'bg-indigo-50/70' : ''
                                        }`}
                                        onPress={() => {
                                            onSelect(optVal);
                                            setActiveFilterDropdown(null);
                                        }}
                                    >
                                        <Text
                                            className={`text-[12.5px] ${
                                                isSel ? 'text-[#434AFA] font-bold' : 'text-zinc-800'
                                            }`}
                                        >
                                            {optLabel}
                                        </Text>
                                        {isSel && <Ionicons name="checkmark" size={15} color="#434AFA" />}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                )}
            </View>
        );
    };

    // ===========================================================
    // BENTO PORTFOLIO & RENEWAL URGENCY HEADER
    // ===========================================================
    const renderRenewalBento = () => (
        <View className="px-4 pt-3.5">
            {/* Top Portfolio Summary Card */}
            <View className="bg-white/90 rounded-3xl p-4 border border-white mb-3">
                {statsLoading ? (
                    <View className="h-20 justify-center items-center">
                        <ActivityIndicator size="small" color="#434AFA" />
                    </View>
                ) : (
                    <>
                        <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center gap-3 flex-1 mr-2">
                                <View className="w-11 h-11 rounded-2xl bg-[#434AFA] items-center justify-center">
                                    <Ionicons name="repeat" size={20} color="#FFFFFF" />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                        Active Portfolio
                                    </Text>
                                    <View className="flex-row items-baseline gap-2 mt-0.5">
                                        <Text className="text-[24px] font-bold text-zinc-950 tracking-tight">
                                            {stats?.total_subscriptions || 0}
                                        </Text>
                                        <Text className="text-[12px] font-medium text-zinc-500">Contracts</Text>
                                    </View>
                                </View>
                            </View>

                            <TouchableOpacity
                                className="flex-row items-center gap-1.5 bg-indigo-50 border border-indigo-200/80 px-3.5 py-2 rounded-2xl"
                                activeOpacity={0.8}
                                onPress={() => {
                                    resetForm();
                                    setAddModalVisible(true);
                                }}
                            >
                                <Ionicons name="add-circle" size={16} color="#434AFA" />
                                <Text className="text-[12px] font-bold text-[#434AFA]">Contract</Text>
                            </TouchableOpacity>
                        </View>

                        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-100">
                            <View className="flex-row items-center gap-1.5 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
                                <Ionicons name="people" size={12} color="#1D74F9" />
                                <Text className="text-[11px] font-bold text-[#1D74F9]">
                                    {stats?.total_customers || 0} Customers
                                </Text>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setViewGroup((prev) => !prev)}
                                className={`flex-row items-center gap-1.5 px-3 py-1 rounded-full border ${
                                    viewGroup
                                        ? 'bg-[#434AFA] border-[#434AFA]'
                                        : 'bg-slate-50 border-slate-200'
                                }`}
                            >
                                <Ionicons
                                    name="layers-outline"
                                    size={12}
                                    color={viewGroup ? '#FFFFFF' : '#52525B'}
                                />
                                <Text
                                    className={`text-[11px] font-bold ${
                                        viewGroup ? 'text-white' : 'text-zinc-600'
                                    }`}
                                >
                                    {viewGroup ? 'Client Groups' : 'Group by Client'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </>
                )}
            </View>

            {/* 2-Column Renewal Urgency Split */}
            <View className="flex-row gap-3">
                <View className="flex-1 bg-white/90 rounded-2xl p-3.5 border border-amber-200/80 flex-row items-center gap-3">
                    <View className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 items-center justify-center">
                        <Ionicons name="hourglass-outline" size={18} color="#D97706" />
                    </View>
                    <View className="flex-1">
                        <Text className="text-[20px] font-bold text-zinc-950 leading-6">
                            {stats?.coming_due || 0}
                        </Text>
                        <Text className="text-[11px] font-semibold text-amber-700 mt-0.5" numberOfLines={1}>
                            Due Soon (15d)
                        </Text>
                    </View>
                </View>

                <View className="flex-1 bg-white/90 rounded-2xl p-3.5 border border-rose-200/80 flex-row items-center gap-3">
                    <View className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 items-center justify-center">
                        <Ionicons name="alert-circle-outline" size={19} color="#EF4444" />
                    </View>
                    <View className="flex-1">
                        <Text className="text-[20px] font-bold text-zinc-950 leading-6">
                            {stats?.overdue || 0}
                        </Text>
                        <Text className="text-[11px] font-semibold text-rose-600 mt-0.5" numberOfLines={1}>
                            Overdue
                        </Text>
                    </View>
                </View>
            </View>
        </View>
    );

    const LIFECYCLE_TABS = [
        { key: 'all', label: 'All', icon: 'apps-outline' },
        { key: 'active', label: 'Active', icon: 'checkmark-circle-outline' },
        { key: 'recurring', label: 'Recurring', icon: 'repeat-outline' },
        { key: 'non-recurring', label: 'One-Time', icon: 'flash-outline' },
    ];

    const renderCommandBar = () => (
        <View className="px-4 mt-3 mb-2">
            {/* Glass Search + Filter + View Mode */}
            <View className="flex-row items-center gap-2 bg-white/90 rounded-2xl p-1.5 border border-white">
                <View className="flex-1 flex-row items-center bg-slate-50/90 rounded-xl px-3 h-10 border border-slate-100">
                    <Ionicons name="search-outline" size={16} color="#94A3B8" />
                    <TextInput
                        className="flex-1 ml-2 text-[13px] text-zinc-950 py-0"
                        placeholder={viewGroup ? 'Search customer groups...' : 'Search contracts, clients...'}
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Ionicons name="close-circle" size={16} color="#94A3B8" />
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity
                    className={`h-10 px-3 rounded-xl flex-row items-center justify-center gap-1 border ${
                        getAppliedFilterCount() > 0
                            ? 'bg-[#434AFA] border-[#434AFA]'
                            : 'bg-indigo-50/80 border-indigo-100'
                    }`}
                    activeOpacity={0.8}
                    onPress={() => setFilterModalVisible(true)}
                >
                    <Ionicons
                        name="options-outline"
                        size={16}
                        color={getAppliedFilterCount() > 0 ? '#FFFFFF' : '#434AFA'}
                    />
                    {getAppliedFilterCount() > 0 && (
                        <Text className="text-[11px] font-bold text-white">{getAppliedFilterCount()}</Text>
                    )}
                </TouchableOpacity>

                <View className="flex-row bg-slate-100/90 rounded-xl p-1 border border-slate-200/60">
                    <TouchableOpacity
                        className={`w-8 h-8 rounded-lg items-center justify-center ${
                            viewMode === 'card' ? 'bg-white' : ''
                        }`}
                        onPress={() => setViewMode('card')}
                    >
                        <Ionicons
                            name="grid-outline"
                            size={15}
                            color={viewMode === 'card' ? '#434AFA' : '#64748B'}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        className={`w-8 h-8 rounded-lg items-center justify-center ${
                            viewMode === 'table' ? 'bg-white' : ''
                        }`}
                        onPress={() => setViewMode('table')}
                    >
                        <Ionicons
                            name="list-outline"
                            size={16}
                            color={viewMode === 'table' ? '#434AFA' : '#64748B'}
                        />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Lifecycle Filter Pills */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-2.5"
                contentContainerStyle={{ gap: 8, paddingRight: 8 }}
            >
                {LIFECYCLE_TABS.map((tab) => {
                    const isActive = activeTab === tab.key;
                    return (
                        <TouchableOpacity
                            key={tab.key}
                            activeOpacity={0.8}
                            onPress={() => setActiveTab(tab.key)}
                            className={`flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full border ${
                                isActive
                                    ? 'bg-[#434AFA] border-[#434AFA]'
                                    : 'bg-white/85 border-white'
                            }`}
                        >
                            <Ionicons
                                name={tab.icon}
                                size={13}
                                color={isActive ? '#FFFFFF' : '#52525B'}
                            />
                            <Text
                                className={`text-[12px] font-semibold ${
                                    isActive ? 'text-white' : 'text-zinc-700'
                                }`}
                            >
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );

    // ===========================================================
    // RENDER CARD ITEMS
    // ===========================================================
    const renderCardItem = ({ item }) => {
        const custName = item.customer ? item.customer.name || item.customer.company_name : 'Custom Subscription';
        const statusVisual = getStatusVisuals(item.status);
        const rawDue = item.latest_history?.due_date || item.start_date;
        const nextDue = rawDue ? String(rawDue).split('T')[0] : 'N/A';

        return (
            <View className="mx-4 bg-white rounded-3xl p-4 mb-3.5 border border-slate-200/80">
                {/* Header */}
                <View className="flex-row items-start justify-between gap-2.5">
                    <View className="flex-row items-center gap-3 flex-1">
                        <View
                            className={`w-11 h-11 rounded-2xl border items-center justify-center ${
                                item.is_recurring
                                    ? 'bg-indigo-50 border-indigo-100'
                                    : 'bg-sky-50 border-sky-100'
                            }`}
                        >
                            <Ionicons
                                name={item.is_recurring ? 'repeat' : 'document-text-outline'}
                                size={20}
                                color={item.is_recurring ? '#434AFA' : '#0284C7'}
                            />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[15.5px] font-bold text-zinc-950" numberOfLines={1}>
                                {item.subscription_name || custName}
                            </Text>
                            <View className="flex-row items-center gap-1 mt-0.5">
                                <Ionicons name="business-outline" size={12} color="#71717A" />
                                <Text className="text-[12px] font-medium text-zinc-500 flex-1" numberOfLines={1}>
                                    {item.customer ? item.customer.company_name || item.customer.name : 'Direct Client'}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View
                        className={`flex-row items-center gap-1.5 px-2.5 py-1 rounded-full border ${statusVisual.bg} ${statusVisual.border}`}
                    >
                        <View className={`w-1.5 h-1.5 rounded-full ${statusVisual.dot}`} />
                        <Text className={`text-[10px] font-bold uppercase ${statusVisual.text}`}>
                            {item.status || 'pending'}
                        </Text>
                    </View>
                </View>

                {/* Financial Highlight Strip */}
                <View className="flex-row items-center justify-between gap-3 bg-slate-50 rounded-2xl p-3 mt-3 border border-slate-100">
                    <View className="flex-1 min-w-0">
                        <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Contract Value
                        </Text>
                        <View className="flex-row items-center flex-wrap gap-1.5 mt-0.5">
                            <Text className="text-[18px] font-bold text-zinc-950" numberOfLines={1}>
                                ₹{item.amount || 0}
                            </Text>
                            <View className="px-2 py-0.5 rounded-md bg-white border border-slate-200/80">
                                <Text className="text-[10px] font-semibold text-zinc-600">
                                    {item.billing_type || 'Prepaid'}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View className="items-end shrink-0 max-w-[46%]">
                        <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Next Due
                        </Text>
                        <View className="flex-row items-center gap-1 mt-1 bg-white px-2.5 py-1 rounded-xl border border-slate-200/70">
                            <Ionicons name="calendar-outline" size={12} color="#434AFA" />
                            <Text className="text-[11.5px] font-bold text-zinc-800" numberOfLines={1}>
                                {nextDue}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* Product & Recurrence Row */}
                <View className="flex-row items-center justify-between gap-2 mt-3">
                    <View className="flex-row items-center gap-2 flex-1">
                        <View className="w-7 h-7 rounded-lg bg-slate-100 items-center justify-center">
                            <Ionicons name="cube-outline" size={13} color="#52525B" />
                        </View>
                        <Text className="text-[12.5px] font-medium text-zinc-700 flex-1" numberOfLines={1}>
                            {item.product?.product_name || 'Default Service'}
                        </Text>
                    </View>

                    <View className="flex-row items-center gap-1.5 bg-indigo-50/70 border border-indigo-100 px-2.5 py-1 rounded-xl">
                        <Ionicons name="sync-outline" size={12} color="#434AFA" />
                        <Text className="text-[11px] font-semibold text-[#434AFA]">
                            {item.is_recurring ? `Recurring (${item.recurrence_type})` : 'One-time'}
                        </Text>
                    </View>
                </View>

                {/* Notes Preview */}
                {item.notes ? (
                    <View className="mt-3 bg-indigo-50/40 rounded-2xl px-3 py-2.5 border border-indigo-100/70 flex-row items-start gap-2">
                        <Ionicons name="document-text-outline" size={14} color="#6366F1" style={{ marginTop: 1 }} />
                        <Text className="text-[12px] text-zinc-600 italic flex-1 leading-4" numberOfLines={2}>
                            {item.notes}
                        </Text>
                    </View>
                ) : null}

                {/* Dual-Action Footer */}
                <View className="flex-row items-center gap-2.5 mt-3.5 pt-3 border-t border-slate-100">
                    <TouchableOpacity
                        className="flex-1 flex-row items-center justify-center gap-1.5 h-10 rounded-2xl bg-slate-100 border border-slate-200/70"
                        activeOpacity={0.75}
                        onPress={() => viewHistoryDetails(item)}
                    >
                        <Ionicons name="time-outline" size={15} color="#3F3F46" />
                        <Text className="text-[12.5px] font-bold text-zinc-700">History</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        className="flex-1 flex-row items-center justify-center gap-1.5 h-10 rounded-2xl bg-[#434AFA]"
                        activeOpacity={0.8}
                        onPress={() => openRenewalView(item)}
                    >
                        <Ionicons name="checkmark-done-circle-outline" size={16} color="#FFFFFF" />
                        <Text className="text-[12.5px] font-bold text-white">Renew</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    const renderGroupedCardItem = ({ item }) => (
        <View className="mx-4 bg-white/95 rounded-3xl p-4 mb-3.5 border border-white">
            <View className="flex-row items-center gap-3">
                <View className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center">
                    <Text className="text-[15px] font-bold text-[#434AFA]">{getInitials(item.name)}</Text>
                </View>
                <View className="flex-1">
                    <Text className="text-[15px] font-bold text-zinc-950" numberOfLines={1}>
                        {item.name || 'Unnamed Customer'}
                    </Text>
                    <Text className="text-[12px] text-zinc-500 mt-0.5" numberOfLines={1}>
                        {item.company_name || 'Individual'}
                    </Text>
                </View>
                <View className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100">
                    <Text className="text-[11px] font-bold text-[#434AFA]">
                        {item.subscriptions_count || 0} Subs
                    </Text>
                </View>
            </View>

            {(item.email || item.phone) && (
                <View className="mt-3 pt-3 border-t border-slate-100 gap-1.5">
                    {item.email && (
                        <View className="flex-row items-center gap-2">
                            <Ionicons name="mail-outline" size={14} color="#71717A" />
                            <Text className="text-[12.5px] text-zinc-600">{item.email}</Text>
                        </View>
                    )}
                    {item.phone && (
                        <View className="flex-row items-center gap-2">
                            <Ionicons name="call-outline" size={14} color="#71717A" />
                            <Text className="text-[12.5px] text-zinc-600">{item.phone}</Text>
                        </View>
                    )}
                </View>
            )}

            <TouchableOpacity
                className="mt-3.5 h-10 rounded-2xl bg-indigo-50 border border-indigo-200/80 flex-row items-center justify-center gap-2"
                activeOpacity={0.8}
                onPress={() => {
                    setFilterCustomer(item.id);
                    setViewGroup(false);
                }}
            >
                <Text className="text-[12.5px] font-bold text-[#434AFA]">View Subscriptions</Text>
                <Ionicons name="arrow-forward" size={14} color="#434AFA" />
            </TouchableOpacity>
        </View>
    );

    // ===========================================================
    // RENDER TABLE MODE UTILS
    // ===========================================================
    const renderSubTableHeader = () => (
        <View className="flex-row bg-indigo-50/95 py-3 px-4 border-b border-indigo-100">
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Status</Text></View>
            <View className="w-[150px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Subscription</Text></View>
            <View className="w-[150px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Customer</Text></View>
            <View className="w-[140px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Product</Text></View>
            <View className="w-[100px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Amount</Text></View>
            <View className="w-[130px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Type</Text></View>
            <View className="w-[120px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Next Due</Text></View>
            <View className="w-[100px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Billing</Text></View>
            <View className="w-[120px] items-center"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Actions</Text></View>
        </View>
    );

    const renderSubTableRow = ({ item, index }) => {
        const custName = item.customer ? item.customer.name || item.customer.company_name : '-';
        const statusVisual = getStatusVisuals(item.status);

        return (
            <View
                className={`flex-row items-center py-3 px-4 border-b border-slate-100 ${
                    index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'
                }`}
            >
                <View className="w-[110px] pr-2">
                    <View
                        className={`self-start px-2 py-0.5 rounded-full border ${statusVisual.bg} ${statusVisual.border}`}
                    >
                        <Text className={`text-[9px] font-bold uppercase ${statusVisual.text}`}>
                            {item.status || 'pending'}
                        </Text>
                    </View>
                </View>
                <Text className="w-[150px] pr-2 text-[12.5px] font-bold text-zinc-900" numberOfLines={1}>
                    {item.subscription_name || 'Subscription'}
                </Text>
                <Text className="w-[150px] pr-2 text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {custName}
                </Text>
                <Text className="w-[140px] pr-2 text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.product?.product_name || 'Service'}
                </Text>
                <Text className="w-[100px] pr-2 text-[12.5px] font-bold text-zinc-950">
                    ₹{item.amount || 0}
                </Text>
                <Text className="w-[130px] pr-2 text-[12px] text-zinc-600" numberOfLines={1}>
                    {item.is_recurring ? `Recurring (${item.recurrence_type})` : 'One-Time'}
                </Text>
                <Text className="w-[120px] pr-2 text-[12px] text-zinc-700" numberOfLines={1}>
                    {(item.latest_history?.due_date || item.start_date)
                        ? String(item.latest_history?.due_date || item.start_date).split('T')[0]
                        : 'N/A'}
                </Text>
                <Text className="w-[100px] pr-2 text-[12px] text-zinc-600">
                    {item.billing_type || 'Prepaid'}
                </Text>
                <View className="w-[120px] flex-row gap-3 justify-center">
                    <TouchableOpacity
                        className="w-8 h-8 rounded-lg bg-slate-100 items-center justify-center"
                        onPress={() => viewHistoryDetails(item)}
                    >
                        <Ionicons name="time-outline" size={16} color="#475569" />
                    </TouchableOpacity>
                    <TouchableOpacity
                        className="w-8 h-8 rounded-lg bg-indigo-50 items-center justify-center"
                        onPress={() => openRenewalView(item)}
                    >
                        <Ionicons name="checkmark-done-circle-outline" size={16} color="#434AFA" />
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    const renderGroupTableHeader = () => (
        <View className="flex-row bg-indigo-50/95 py-3 px-4 border-b border-indigo-100">
            <View className="w-[150px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Customer</Text></View>
            <View className="w-[150px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Company</Text></View>
            <View className="w-[180px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Email</Text></View>
            <View className="w-[120px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Phone</Text></View>
            <View className="w-[100px] items-center"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Subs</Text></View>
            <View className="w-[120px] items-center"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Action</Text></View>
        </View>
    );

    const renderGroupTableRow = ({ item, index }) => (
        <View
            className={`flex-row items-center py-3 px-4 border-b border-slate-100 ${
                index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'
            }`}
        >
            <Text className="w-[150px] pr-2 text-[12.5px] font-bold text-zinc-900" numberOfLines={1}>
                {item.name || 'Unnamed'}
            </Text>
            <Text className="w-[150px] pr-2 text-[12.5px] text-zinc-600" numberOfLines={1}>
                {item.company_name || 'Individual'}
            </Text>
            <Text className="w-[180px] pr-2 text-[12px] text-zinc-600" numberOfLines={1}>
                {item.email || '-'}
            </Text>
            <Text className="w-[120px] pr-2 text-[12px] text-zinc-700">{item.phone || '-'}</Text>
            <View className="w-[100px] items-center">
                <View className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-100">
                    <Text className="text-[11px] font-bold text-[#434AFA]">
                        {item.subscriptions_count || 0}
                    </Text>
                </View>
            </View>
            <View className="w-[120px] items-center">
                <TouchableOpacity
                    className="flex-row items-center gap-1 px-3 py-1 rounded-xl bg-indigo-50 border border-indigo-200"
                    onPress={() => {
                        setFilterCustomer(item.id);
                        setViewGroup(false);
                    }}
                >
                    <Text className="text-[11px] font-bold text-[#434AFA]">View</Text>
                    <Ionicons name="arrow-forward" size={11} color="#434AFA" />
                </TouchableOpacity>
            </View>
        </View>
    );

    const listHeader = (
        <View>
            {renderRenewalBento()}
            {renderCommandBar()}
        </View>
    );

    const renderListContent = () => {
        if (loading && subscriptions.length === 0) {
            return (
                <View className="flex-1">
                    {listHeader}
                    <View className="flex-1 justify-center items-center pb-16">
                        <View className="w-14 h-14 rounded-2xl bg-white/90 border border-white items-center justify-center">
                            <ActivityIndicator size="large" color="#434AFA" />
                        </View>
                        <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                            Loading subscription records...
                        </Text>
                    </View>
                </View>
            );
        }

        const emptyView = (
            <View className="mx-4 mt-4 bg-white/90 rounded-3xl p-8 items-center border border-white">
                <View className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-4">
                    <Ionicons name={viewGroup ? 'people-outline' : 'card-outline'} size={30} color="#434AFA" />
                </View>
                <Text className="text-[16px] font-bold text-zinc-950">No Records Found</Text>
                <Text className="text-[12.5px] text-zinc-500 text-center mt-1.5 leading-5">
                    Adjust your filters or create a new recurring subscription contract.
                </Text>
            </View>
        );

        if (viewMode === 'card') {
            return (
                <FlatList
                    data={subscriptions}
                    renderItem={viewGroup ? renderGroupedCardItem : renderCardItem}
                    keyExtractor={(item) => item.id.toString()}
                    ListHeaderComponent={listHeader}
                    contentContainerStyle={{ paddingBottom: 100 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => loadData(1, true)}
                            colors={['#434AFA']}
                        />
                    }
                    ListEmptyComponent={emptyView}
                />
            );
        }

        return (
            <View className="flex-1">
                {listHeader}
                <View className="flex-1 mx-4 mb-4 bg-white/95 rounded-2xl border border-white overflow-hidden">
                    <ScrollView horizontal showsHorizontalScrollIndicator={true} bounces={false}>
                        <View>
                            {viewGroup ? renderGroupTableHeader() : renderSubTableHeader()}
                            <FlatList
                                data={subscriptions}
                                renderItem={viewGroup ? renderGroupTableRow : renderSubTableRow}
                                keyExtractor={(item) => item.id.toString()}
                                contentContainerStyle={{ paddingBottom: 80 }}
                                refreshControl={
                                    <RefreshControl
                                        refreshing={refreshing}
                                        onRefresh={() => loadData(1, true)}
                                        colors={['#434AFA']}
                                    />
                                }
                                ListEmptyComponent={!loading && emptyView}
                            />
                        </View>
                    </ScrollView>
                </View>
            </View>
        );
    };

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Subs & Renewal" subtitle="Recurring Contracts & Billing" />

            <View className="flex-1">{renderListContent()}</View>

            {/* Floating Action Button */}
            <TouchableOpacity
                className="absolute right-5 bottom-6 w-14 h-14 rounded-2xl bg-[#434AFA] items-center justify-center shadow-lg border-2 border-indigo-300/50"
                style={{ elevation: 8 }}
                activeOpacity={0.85}
                onPress={() => {
                    resetForm();
                    setAddModalVisible(true);
                }}
            >
                <Ionicons name="add" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            {/* ========================================================== */}
            {/* MODAL: ADVANCED SUBSCRIPTION FILTERS */}
            {/* ========================================================== */}
            <Modal
                visible={filterModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setFilterModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-end">
                    <View className="bg-white rounded-t-3xl h-[78%] max-h-[78%] overflow-hidden">
                        <View className="w-11 h-1 rounded-full bg-slate-200 self-center mt-3" />
                        <View className="flex-row justify-between items-center px-5 py-3.5 border-b border-slate-100">
                            <View>
                                <Text className="text-[16px] font-bold text-zinc-950">
                                    Advanced Subscription Filters
                                </Text>
                                <Text className="text-[11.5px] text-zinc-500">
                                    Filter by customer, product, cycle, or status
                                </Text>
                            </View>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                onPress={() => setFilterModalVisible(false)}
                            >
                                <Ionicons name="close" size={18} color="#3F3F46" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView className="flex-1 px-5 pt-4" keyboardShouldPersistTaps="handled">
                            {renderFilterDropdown(
                                'Customer Linkage',
                                filterCustomer,
                                formOptions.customers || [],
                                setFilterCustomer,
                                'customer_filter',
                                'name',
                                'All Customers'
                            )}

                            {renderFilterDropdown(
                                'Product / Service Offered',
                                filterProduct,
                                formOptions.products || [],
                                setFilterProduct,
                                'product_filter',
                                'product_name',
                                'All Products'
                            )}

                            {renderFilterDropdown(
                                'Recurrence Cycle Type',
                                filterRecurrence,
                                [
                                    { val: 'daily', label: 'Daily' },
                                    { val: 'weekly', label: 'Weekly' },
                                    { val: 'monthly', label: 'Monthly' },
                                    { val: 'quarterly', label: 'Quarterly' },
                                    { val: 'half_yearly', label: 'Half Yearly' },
                                    { val: 'yearly', label: 'Yearly' },
                                ],
                                setFilterRecurrence,
                                'recurrence_filter',
                                'label',
                                'All Cycles'
                            )}

                            {renderFilterDropdown(
                                'Specific Subscription Status',
                                filterStatus,
                                formOptions.statuses || [],
                                setFilterStatus,
                                'status_filter',
                                'status_name',
                                'All Statuses'
                            )}

                            {renderFilterDropdown(
                                'Operational Status',
                                filterActive,
                                [
                                    { value: true, label: 'Active Subscriptions' },
                                    { value: false, label: 'Inactive / Suspended' },
                                ],
                                setFilterActive,
                                'active_filter',
                                'label',
                                'Active + Inactive'
                            )}

                            <View className="flex-row items-center my-4 p-4 bg-indigo-50/80 border border-indigo-100 rounded-2xl">
                                <View className="flex-1 mr-3">
                                    <Text className="text-[13.5px] font-bold text-indigo-950">Group By Customer</Text>
                                    <Text className="text-[11px] text-[#434AFA] mt-0.5 leading-4">
                                        Aggregate the dashboard to display client portfolios instead of single contracts.
                                    </Text>
                                </View>
                                <Switch
                                    value={viewGroup}
                                    onValueChange={setViewGroup}
                                    trackColor={{ false: '#E2E8F0', true: '#C7D2FE' }}
                                    thumbColor={viewGroup ? '#434AFA' : '#94A3B8'}
                                />
                            </View>
                        </ScrollView>

                        <View className="flex-row gap-3 p-4 border-t border-slate-100 bg-white">
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-slate-100 items-center justify-center"
                                onPress={handleClearFilters}
                            >
                                <Text className="text-[13px] font-bold text-zinc-700">Clear All</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-[#434AFA] items-center justify-center"
                                onPress={() => setFilterModalVisible(false)}
                            >
                                <Text className="text-[13px] font-bold text-white">Apply Filters</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* ========================================================== */}
            {/* MODAL: ADD NEW SUBSCRIPTION */}
            {/* ========================================================== */}
            <Modal
                visible={addModalVisible}
                animationType="slide"
                transparent
                onRequestClose={() => setAddModalVisible(false)}
            >
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                    <View className="flex-1 bg-slate-900/50 justify-end">
                        <View className="bg-white rounded-t-3xl h-[90%] max-h-[90%] overflow-hidden">
                            <View className="bg-[#434AFA] px-5 py-4 flex-row items-center justify-between">
                                <View className="flex-row items-center gap-2.5">
                                    <View className="w-9 h-9 rounded-xl bg-white/20 items-center justify-center">
                                        <Ionicons name="repeat" size={18} color="#FFFFFF" />
                                    </View>
                                    <View>
                                        <Text className="text-[15.5px] font-bold text-white">New Renewal Contract</Text>
                                        <Text className="text-[11px] text-indigo-100">
                                            Configure billing &amp; recurrence schedule
                                        </Text>
                                    </View>
                                </View>
                                <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                                    <Ionicons name="close-circle" size={26} color="#FFFFFF" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView
                                className="flex-1 px-4 pt-4"
                                keyboardShouldPersistTaps="handled"
                                contentContainerStyle={{ paddingBottom: 40 }}
                            >
                                <View className="mb-3" style={{ zIndex: 3000 }}>
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Link Customer <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                        placeholder="Search customer name..."
                                        placeholderTextColor="#A1A1AA"
                                        value={customerSearchText}
                                        onChangeText={(txt) => {
                                            setCustomerSearchText(txt);
                                            setShowCustomerDropdown(txt.length > 0);
                                            if (!txt) handleFormChange('customer_id', null);
                                        }}
                                    />
                                    {showCustomerDropdown && (
                                        <View
                                            className="mt-1.5 rounded-xl border border-slate-200 bg-white max-h-44 shadow-lg"
                                            style={{ zIndex: 5000 }}
                                        >
                                            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                                                {filteredCustomers.map((c) => (
                                                    <TouchableOpacity
                                                        key={c.id}
                                                        className="px-3.5 py-2.5 border-b border-slate-100"
                                                        onPress={() => selectCustomer(c)}
                                                    >
                                                        <Text className="text-[13px] text-zinc-800 font-medium">
                                                            {c.name} ({c.company_name || 'N/A'})
                                                        </Text>
                                                    </TouchableOpacity>
                                                ))}
                                                {filteredCustomers.length === 0 && (
                                                    <Text className="p-3 text-[12.5px] text-zinc-400">
                                                        No match found
                                                    </Text>
                                                )}
                                            </ScrollView>
                                        </View>
                                    )}
                                </View>

                                <View className="mb-3">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Custom Contract Name
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                        placeholder="e.g., Monthly Maintenance"
                                        placeholderTextColor="#A1A1AA"
                                        value={formData.subscription_name}
                                        onChangeText={(t) => handleFormChange('subscription_name', t)}
                                    />
                                </View>

                                <View className="flex-row gap-2.5">
                                    <View className="flex-1" style={{ zIndex: 2000 }}>
                                        {renderInlineFormDropdown(
                                            'Product Service',
                                            'product_id',
                                            formOptions.products || [],
                                            'product_name',
                                            'Select Product'
                                        )}
                                    </View>
                                    <View className="flex-1 mb-3">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Amount (₹) <Text className="text-rose-500">*</Text>
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="Amount"
                                            placeholderTextColor="#A1A1AA"
                                            keyboardType="numeric"
                                            value={formData.amount}
                                            onChangeText={(t) => handleFormChange('amount', t)}
                                        />
                                    </View>
                                </View>

                                <View className="flex-row gap-2.5">
                                    <View className="flex-1" style={{ zIndex: 1500 }}>
                                        {renderInlineFormDropdown(
                                            'Billing Mode',
                                            'billing_type',
                                            [
                                                { id: 'Prepaid', label: 'Prepaid (Advance)' },
                                                { id: 'Postpaid', label: 'Postpaid (Arrears)' },
                                            ],
                                            'label',
                                            'Select'
                                        )}
                                    </View>
                                    <View className="flex-1 mb-3">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Start Date <Text className="text-rose-500">*</Text>
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="YYYY-MM-DD"
                                            placeholderTextColor="#A1A1AA"
                                            value={formData.start_date}
                                            onChangeText={(t) => handleFormChange('start_date', t)}
                                        />
                                    </View>
                                </View>

                                <View style={{ zIndex: 1400 }}>
                                    {renderInlineFormDropdown(
                                        'Initial Contract Status *',
                                        'status',
                                        formOptions.statuses || [],
                                        'status_name',
                                        'Select Status'
                                    )}
                                </View>

                                <View className="flex-row items-center my-3 p-3.5 bg-indigo-50/80 border border-indigo-100 rounded-2xl">
                                    <View className="flex-1 mr-3">
                                        <Text className="text-[13px] font-bold text-indigo-950">
                                            Auto-Recurring Lifecycle
                                        </Text>
                                        <Text className="text-[11px] text-[#434AFA] mt-0.5">
                                            Enable automatic billing creation after payments.
                                        </Text>
                                    </View>
                                    <Switch
                                        value={formData.is_recurring}
                                        onValueChange={(val) => handleFormChange('is_recurring', val)}
                                        trackColor={{ false: '#E2E8F0', true: '#A5B4FC' }}
                                        thumbColor={formData.is_recurring ? '#434AFA' : '#64748B'}
                                    />
                                </View>

                                {formData.is_recurring && (
                                    <View className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 border-l-4 border-l-[#434AFA] mb-3">
                                        <View className="flex-row gap-2.5">
                                            <View className="flex-1" style={{ zIndex: 1300 }}>
                                                {renderInlineFormDropdown(
                                                    'Recurrence Type',
                                                    'recurrence_type',
                                                    [
                                                        { id: 'daily', name: 'Daily' },
                                                        { id: 'weekly', name: 'Weekly' },
                                                        { id: 'monthly', name: 'Monthly' },
                                                        { id: 'quarterly', name: 'Quarterly' },
                                                        { id: 'half_yearly', name: 'Half Yearly' },
                                                        { id: 'yearly', name: 'Yearly' },
                                                    ],
                                                    'name'
                                                )}
                                            </View>
                                            <View className="flex-1 mb-3">
                                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                                    Cycle Interval
                                                </Text>
                                                <TextInput
                                                    className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-zinc-950"
                                                    placeholder="e.g. 1"
                                                    placeholderTextColor="#A1A1AA"
                                                    keyboardType="numeric"
                                                    value={formData.recurrence_interval}
                                                    onChangeText={(t) => handleFormChange('recurrence_interval', t)}
                                                />
                                            </View>
                                        </View>
                                        <View>
                                            <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                                Alert Buffer (Days Before Due)
                                            </Text>
                                            <TextInput
                                                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-zinc-950"
                                                placeholder="e.g. 5"
                                                placeholderTextColor="#A1A1AA"
                                                keyboardType="numeric"
                                                value={formData.alert_before_days}
                                                onChangeText={(t) => handleFormChange('alert_before_days', t)}
                                            />
                                        </View>
                                    </View>
                                )}

                                <View className="mt-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Special Notes / Contract Terms
                                    </Text>
                                    <TextInput
                                        className="h-20 rounded-xl border border-slate-200 bg-slate-50/90 p-3 text-[13px] text-zinc-950"
                                        style={{ textAlignVertical: 'top' }}
                                        placeholder="Add notes..."
                                        placeholderTextColor="#A1A1AA"
                                        multiline
                                        value={formData.notes}
                                        onChangeText={(t) => handleFormChange('notes', t)}
                                    />
                                </View>
                            </ScrollView>

                            <View className="p-4 border-t border-slate-100 bg-white">
                                <TouchableOpacity
                                    className={`h-12 rounded-2xl bg-[#434AFA] items-center justify-center ${
                                        actionLoading ? 'opacity-60' : ''
                                    }`}
                                    onPress={handleAddSubmit}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <Text className="text-[14px] font-bold text-white">Commit Subscription</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* ========================================================== */}
            {/* MODAL: HISTORY TIMELINE */}
            {/* ========================================================== */}
            <Modal
                visible={historyModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setHistoryModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-end">
                    <View className="bg-white rounded-t-3xl h-[80%] max-h-[80%] overflow-hidden">
                        <View className="w-11 h-1 rounded-full bg-slate-200 self-center mt-3" />
                        <View className="flex-row justify-between items-center px-5 py-3.5 border-b border-slate-100">
                            <View>
                                <Text className="text-[16px] font-bold text-zinc-950">Billing Schedule History</Text>
                                <Text className="text-[11.5px] text-zinc-500">
                                    Cycle payments &amp; due dates
                                </Text>
                            </View>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                onPress={() => setHistoryModalVisible(false)}
                            >
                                <Ionicons name="close" size={18} color="#3F3F46" />
                            </TouchableOpacity>
                        </View>

                        {historyLoading && history.length === 0 ? (
                            <View className="flex-1 justify-center items-center">
                                <ActivityIndicator size="small" color="#434AFA" />
                            </View>
                        ) : (
                            <FlatList
                                data={history}
                                keyExtractor={(item, index) => index.toString()}
                                contentContainerStyle={{ padding: 16 }}
                                renderItem={({ item }) => {
                                    const subPaid =
                                        item.status?.toLowerCase() === 'payment received' ||
                                        item.status?.toLowerCase() === 'paid';
                                    return (
                                        <View className="flex-row mb-4">
                                            <View className="items-center mr-3">
                                                <View
                                                    className={`w-3 h-3 rounded-full mt-1.5 ${
                                                        subPaid ? 'bg-emerald-500' : 'bg-amber-500'
                                                    }`}
                                                />
                                                <View className="flex-1 w-0.5 bg-slate-200 my-1" />
                                            </View>
                                            <View className="flex-1 bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/80">
                                                <View className="flex-row justify-between items-center">
                                                    <Text className="text-[12.5px] font-bold text-zinc-900 flex-1 mr-2">
                                                        Period: {item.period_start} - {item.period_end || 'N/A'}
                                                    </Text>
                                                    <View
                                                        className={`px-2 py-0.5 rounded-full ${
                                                            subPaid ? 'bg-emerald-50' : 'bg-amber-50'
                                                        }`}
                                                    >
                                                        <Text
                                                            className={`text-[10px] font-bold uppercase ${
                                                                subPaid ? 'text-emerald-700' : 'text-amber-700'
                                                            }`}
                                                        >
                                                            {item.status || 'pending'}
                                                        </Text>
                                                    </View>
                                                </View>
                                                <View className="flex-row justify-between items-center mt-2">
                                                    <Text className="text-[11.5px] text-zinc-500">
                                                        Due: {item.due_date || 'N/A'}
                                                    </Text>
                                                    <Text className="text-[13.5px] font-bold text-zinc-950">
                                                        ₹{item.amount || 0}
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>
                                    );
                                }}
                                ListEmptyComponent={
                                    <Text className="text-center text-zinc-400 mt-10 text-[13px]">
                                        No schedules generated.
                                    </Text>
                                }
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* ========================================================== */}
            {/* MODAL: RENEWAL COLLECT */}
            {/* ========================================================== */}
            <Modal
                visible={renewModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setRenewModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/55 justify-center px-5">
                    <View className="bg-white rounded-3xl p-5 shadow-lg">
                        <View className="flex-row items-center gap-2.5 mb-1">
                            <View className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 items-center justify-center">
                                <Ionicons name="checkmark-done-circle-outline" size={20} color="#10B981" />
                            </View>
                            <View className="flex-1">
                                <Text className="text-[16px] font-bold text-zinc-950">
                                    Confirm Payment &amp; Renew
                                </Text>
                                <Text className="text-[11.5px] text-zinc-500">
                                    Advances the billing cycle automatically
                                </Text>
                            </View>
                        </View>

                        <View className="my-5">
                            <Text className="text-[12px] font-bold text-zinc-700 mb-2">Resolution Status</Text>
                            <View className="flex-row gap-2.5">
                                {['Payment Received', 'Paid'].map((s) => {
                                    const active = renewalStatus === s;
                                    return (
                                        <TouchableOpacity
                                            key={s}
                                            className={`flex-1 py-2.5 px-3 rounded-2xl border items-center ${
                                                active
                                                    ? 'bg-emerald-50 border-emerald-500'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                            onPress={() => setRenewalStatus(s)}
                                        >
                                            <Text
                                                className={`text-[12.5px] font-bold ${
                                                    active ? 'text-emerald-700' : 'text-zinc-600'
                                                }`}
                                            >
                                                {s}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        <View className="flex-row gap-2.5">
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-slate-100 items-center justify-center"
                                onPress={() => setRenewModalVisible(false)}
                            >
                                <Text className="text-[13px] font-bold text-zinc-700">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                className={`flex-1 h-11 rounded-2xl bg-emerald-500 items-center justify-center ${
                                    actionLoading ? 'opacity-60' : ''
                                }`}
                                onPress={handleStatusRenewal}
                                disabled={actionLoading}
                            >
                                {actionLoading ? (
                                    <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                    <Text className="text-[13px] font-bold text-white">Confirm</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </GlassBackground>
    );
};

export default Subscription;
