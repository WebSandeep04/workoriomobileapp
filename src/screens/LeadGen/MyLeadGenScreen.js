import React, { useEffect, useState, useMemo } from 'react';
import {
    View,
    Text,
    FlatList,
    ActivityIndicator,
    RefreshControl,
    TouchableOpacity,
    Modal,
    TextInput,
    ScrollView,
    Alert,
    Linking,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
} from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import api from '../../api/client';
import Header from '../../components/Header';
import { GlassBackground } from '../../components/ui';
import {
    fetchLeadGenLeads,
    fetchLeadGenStats,
    fetchLeadGenFilters,
    addLeadGen,
    reassignLeadGen,
    updateLeadGenCities,
} from '../../store/slices/leadGenSlice';
import { fetchProspects, createProspect } from '../../store/slices/prospectSlice';

const INITIAL_FILTERS = {
    status_id: '',
    state_id: '',
    city_id: '',
    business_type_id: '',
    lead_source_id: '',
    products_id: '',
};

const INITIAL_LEAD_FORM = () => ({
    prospectus_id: '',
    prospectus_name: '',
    leads_name: '',
    contact_person: '',
    contact_number: '',
    status_id: '',
    address: '',
    state_id: '',
    city_id: '',
    email: '',
    website_link: '',
    next_follow_up_date: new Date().toISOString().split('T')[0],
    business_type_id: '',
    lead_source_id: '',
    products_id: '',
    remark: '',
    user_id: '',
});

const INITIAL_PROSPECT_FORM = {
    prospectus_name: '',
    contact_person: '',
    contact_number: '',
    address: '',
    state_id: '',
    city_id: '',
    email: '',
    website_link: '',
    business_type_id: '',
};

const getInitials = (name) => {
    if (!name) return 'LG';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
};

const getStatusTheme = (statusName = '') => {
    const lower = statusName.toLowerCase();
    if (['converted', 'completed', 'won', 'closed'].some((k) => lower.includes(k))) {
        return {
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            text: 'text-emerald-700',
            dot: 'bg-emerald-500',
        };
    }
    if (['pending', 'follow', 'warm', 'hold'].some((k) => lower.includes(k))) {
        return {
            bg: 'bg-amber-50',
            border: 'border-amber-200',
            text: 'text-amber-700',
            dot: 'bg-amber-500',
        };
    }
    if (['lost', 'junk', 'cancel', 'reject'].some((k) => lower.includes(k))) {
        return {
            bg: 'bg-rose-50',
            border: 'border-rose-200',
            text: 'text-rose-700',
            dot: 'bg-rose-500',
        };
    }
    return {
        bg: 'bg-indigo-50',
        border: 'border-indigo-200',
        text: 'text-[#434AFA]',
        dot: 'bg-[#434AFA]',
    };
};

const MyLeadGenScreen = () => {
    const navigation = useNavigation();
    const isFocused = useIsFocused();
    const dispatch = useDispatch();

    const { leads, pagination, stats, filterOptions, loading } = useSelector((state) => state.leadGen);
    const {
        prospects: prospectList,
        loading: prospectLoading,
        actionLoading: submittingProspect,
    } = useSelector((state) => state.prospect);

    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState('card'); // 'card' | 'table'

    // Filters
    const [filterModalVisible, setFilterModalVisible] = useState(false);
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [activeFiltersCount, setActiveFiltersCount] = useState(0);

    // Reassignment
    const [reassignModalVisible, setReassignModalVisible] = useState(false);
    const [selectedLeadForTransfer, setSelectedLeadForTransfer] = useState(null);
    const [targetUserId, setTargetUserId] = useState('');
    const [savingTransfer, setSavingTransfer] = useState(false);

    // Add Lead
    const [addLeadModalVisible, setAddLeadModalVisible] = useState(false);
    const [leadForm, setLeadForm] = useState(INITIAL_LEAD_FORM);
    const [submittingLead, setSubmittingLead] = useState(false);

    // Prospect Picker & Inline Prospect Add
    const [prospectPickerVisible, setProspectPickerVisible] = useState(false);
    const [prospectSearch, setProspectSearch] = useState('');
    const [activeDropdown, setActiveDropdown] = useState(null);
    const [addProspectVisible, setAddProspectVisible] = useState(false);
    const [prospectForm, setProspectForm] = useState(INITIAL_PROSPECT_FORM);

    useEffect(() => {
        if (isFocused) {
            dispatch(fetchLeadGenFilters());
            dispatch(fetchLeadGenStats());
            loadLeads(1, false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFocused, dispatch]);

    const fetchCitiesForState = async (stateId) => {
        if (!stateId) {
            dispatch(updateLeadGenCities([]));
            return;
        }
        try {
            const res = await api.get(`/leads/cities/${stateId}`);
            let data = res.data?.data || res.data?.cities || res.data;
            if (!Array.isArray(data)) data = [];
            dispatch(updateLeadGenCities(data));
        } catch (err) {
            console.log('City lazy-load error:', err);
            dispatch(updateLeadGenCities([]));
        }
    };

    const loadLeads = (pageNumber = 1, refresh = false, activeFilters = filters, term = searchQuery) => {
        if (refresh) setRefreshing(true);

        const params = {
            page: pageNumber,
            per_page: 10,
            search: term.trim(),
            ...activeFilters,
        };

        dispatch(fetchLeadGenLeads(params)).finally(() => {
            if (refresh) setRefreshing(false);
        });

        let count = 0;
        if (term.trim()) count++;
        Object.values(activeFilters).forEach((val) => {
            if (val !== '' && val !== null && val !== undefined) count++;
        });
        setActiveFiltersCount(count);
    };

    const handleRefresh = () => {
        dispatch(fetchLeadGenStats());
        loadLeads(1, true);
    };

    const triggerHistoryLogs = (leadId) => {
        navigation.navigate('LeadRemark', { leadId, isLeadGen: true });
    };

    const openReassignPanel = (lead) => {
        setSelectedLeadForTransfer(lead);
        setTargetUserId(lead.user_id ? String(lead.user_id) : '');
        setReassignModalVisible(true);
    };

    const handleReassignSubmit = () => {
        if (!targetUserId) {
            Alert.alert('Validation', 'Please select a destination executive for the lead assignment.');
            return;
        }

        setSavingTransfer(true);
        dispatch(reassignLeadGen({ lead_id: selectedLeadForTransfer.id, new_user_id: targetUserId }))
            .unwrap()
            .then((msg) => {
                Alert.alert('Transfer Executed', msg || 'Owner redistribution recorded.');
                setReassignModalVisible(false);
                setSelectedLeadForTransfer(null);
                loadLeads(pagination.current_page, false);
            })
            .catch((err) => {
                Alert.alert('Operation Denied', err || 'Failed mapping ownership reassignment.');
            })
            .finally(() => {
                setSavingTransfer(false);
            });
    };

    const applyIsolatedFilters = (compiled) => {
        setFilters(compiled);
        setFilterModalVisible(false);
        loadLeads(1, false, compiled);
    };

    const clearIsolatedFilters = () => {
        setFilters(INITIAL_FILTERS);
        setFilterModalVisible(false);
        loadLeads(1, false, INITIAL_FILTERS);
    };

    const handleStatusPillPress = (sc) => {
        const matchedStatus = filterOptions.statuses?.find(
            (s) =>
                (sc.status_id && String(s.id) === String(sc.status_id)) ||
                (sc.id && String(s.id) === String(sc.id)) ||
                (s.status_name && sc.status_name && s.status_name.toLowerCase() === sc.status_name.toLowerCase())
        );
        if (!matchedStatus) return;

        const nextStatusId = String(filters.status_id) === String(matchedStatus.id) ? '' : matchedStatus.id;
        const nextFilters = { ...filters, status_id: nextStatusId };
        setFilters(nextFilters);
        loadLeads(1, false, nextFilters);
    };

    const toggleDropdown = (name) => {
        setActiveDropdown(activeDropdown === name ? null : name);
    };

    const renderInlineDropdown = (label, value, options, onSelect, placeholder = 'Select') => {
        const selectedOption =
            options && Array.isArray(options)
                ? options.find((opt) => String(opt.id) === String(value))
                : null;
        const displayText = selectedOption
            ? selectedOption.name ||
              selectedOption.status_name ||
              selectedOption.state_name ||
              selectedOption.city_name ||
              selectedOption.business_name ||
              selectedOption.source_name ||
              selectedOption.product_name ||
              'Selected'
            : placeholder;
        const isOpen = activeDropdown === label;

        return (
            <View className="mb-3.5" style={{ zIndex: isOpen ? 1000 : 1 }}>
                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">{label}</Text>
                <TouchableOpacity
                    className={`h-11 rounded-xl border px-3 flex-row justify-between items-center ${
                        isOpen ? 'border-[#434AFA] bg-indigo-50/30' : 'border-slate-200 bg-slate-50/90'
                    }`}
                    activeOpacity={0.8}
                    onPress={() => toggleDropdown(label)}
                >
                    <Text
                        className={`text-[13px] flex-1 mr-2 ${value ? 'text-zinc-950 font-medium' : 'text-zinc-400'}`}
                        numberOfLines={1}
                    >
                        {displayText}
                    </Text>
                    <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={17}
                        color={isOpen ? '#434AFA' : '#71717A'}
                    />
                </TouchableOpacity>

                {isOpen && (
                    <ScrollView
                        className="mt-1.5 rounded-xl border border-slate-200 bg-white max-h-48 shadow-md"
                        nestedScrollEnabled={true}
                        keyboardShouldPersistTaps="handled"
                    >
                        {options && options.length > 0 ? (
                            options.map((opt) => {
                                const optLabel =
                                    opt.name ||
                                    opt.status_name ||
                                    opt.state_name ||
                                    opt.city_name ||
                                    opt.business_name ||
                                    opt.source_name ||
                                    opt.product_name ||
                                    'Unknown';
                                const isSelected = String(opt.id) === String(value);
                                return (
                                    <TouchableOpacity
                                        key={opt.id}
                                        className={`px-3.5 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${
                                            isSelected ? 'bg-indigo-50/70' : ''
                                        }`}
                                        onPress={() => {
                                            onSelect(opt.id);
                                            setActiveDropdown(null);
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
                            })
                        ) : (
                            <View className="px-3.5 py-3">
                                <Text className="text-[12.5px] text-zinc-400">No options available</Text>
                            </View>
                        )}
                    </ScrollView>
                )}
            </View>
        );
    };

    const openProspectSearch = () => {
        setProspectPickerVisible(true);
        triggerProspectQuery('');
    };

    const triggerProspectQuery = (q) => {
        dispatch(fetchProspects({ search: q, per_page: 500 }));
    };

    const selectProspect = (item) => {
        const stateId = item.state_id ? String(item.state_id) : '';

        setLeadForm((prev) => ({
            ...prev,
            prospectus_id: String(item.id),
            prospectus_name: item.prospectus_name || '',
            leads_name: item.prospectus_name || '',
            contact_person: item.contact_person || '',
            contact_number: item.contact_number || '',
            address: item.address || '',
            email: item.email || '',
            website_link: item.website_link || '',
            business_type_id: item.business_type_id ? String(item.business_type_id) : '',
            state_id: stateId,
            city_id: item.city_id ? String(item.city_id) : '',
        }));

        if (stateId) {
            fetchCitiesForState(stateId);
        }

        setProspectPickerVisible(false);
    };

    const handleLeadSubmit = () => {
        const { prospectus_id, status_id, next_follow_up_date, remark, user_id } = leadForm;
        if (!prospectus_id || !status_id || !next_follow_up_date || !remark || !user_id) {
            Alert.alert(
                'Invalid Submission',
                'Required inputs missing:\nEnsure Prospectus, Status, Follow-up Date, Remarks, and Assignee are provided.'
            );
            return;
        }

        setSubmittingLead(true);
        dispatch(addLeadGen(leadForm))
            .unwrap()
            .then((msg) => {
                Alert.alert('Lead Recorded', msg || 'Generated lead submitted and synchronized!');
                setAddLeadModalVisible(false);
                setLeadForm(INITIAL_LEAD_FORM());
                dispatch(fetchLeadGenStats());
                loadLeads(1, false);
            })
            .catch((err) => {
                Alert.alert('Rejected', err || 'Unable to save.');
            })
            .finally(() => {
                setSubmittingLead(false);
            });
    };

    const handleProspectSubmit = () => {
        if (!prospectForm.prospectus_name) {
            Alert.alert('Required Field', 'Prospect Name is mandatory.');
            return;
        }

        dispatch(createProspect(prospectForm))
            .unwrap()
            .then((data) => {
                Alert.alert('Prospect Saved', 'New corporate entity registered.');
                setAddProspectVisible(false);
                selectProspect(data);
                setProspectForm(INITIAL_PROSPECT_FORM);
            })
            .catch((err) => {
                Alert.alert('Execution Failure', err || 'Network layer error saving prospect.');
            });
    };

    const summary = useMemo(
        () =>
            stats?.summary || {
                today_followups: 0,
                under_process: 0,
                today_completed: 0,
                today_pending: 0,
                today_new: 0,
            },
        [stats]
    );

    const bentoMetrics = [
        {
            key: 'followups',
            count: summary.today_followups || 0,
            label: "Today's Follow-ups",
            icon: 'alarm-outline',
            iconColor: '#F97316',
            iconBg: 'bg-orange-50 border-orange-100',
            accentText: 'text-orange-600',
        },
        {
            key: 'process',
            count: summary.under_process || 0,
            label: 'Under Process',
            icon: 'pulse-outline',
            iconColor: '#434AFA',
            iconBg: 'bg-indigo-50 border-indigo-100',
            accentText: 'text-[#434AFA]',
        },
        {
            key: 'completed',
            count: summary.today_completed || 0,
            label: 'Today Completed',
            icon: 'checkmark-done-circle-outline',
            iconColor: '#10B981',
            iconBg: 'bg-emerald-50 border-emerald-100',
            accentText: 'text-emerald-600',
        },
        {
            key: 'pending',
            count: summary.today_pending || 0,
            label: 'Today Pending',
            icon: 'hourglass-outline',
            iconColor: '#EF4444',
            iconBg: 'bg-rose-50 border-rose-100',
            accentText: 'text-rose-600',
        },
    ];

    const renderPipelineBento = () => (
        <View className="px-4 pt-3.5">
            {/* Hero Pipeline Pulse Card */}
            <View className="bg-white/90 rounded-3xl p-4 border border-white shadow-sm mb-3">
                <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-3 flex-1 mr-2">
                        <View className="w-11 h-11 rounded-2xl bg-[#434AFA] items-center justify-center shadow-sm">
                            <Ionicons name="sparkles" size={20} color="#FFFFFF" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                Pipeline Pulse
                            </Text>
                            <View className="flex-row items-baseline gap-2 mt-0.5">
                                <Text className="text-[24px] font-bold text-zinc-950 tracking-tight">
                                    {pagination.total || 0}
                                </Text>
                                <Text className="text-[12px] font-medium text-zinc-500">Total Leads</Text>
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity
                        className="flex-row items-center gap-1.5 bg-indigo-50 border border-indigo-200/80 px-3.5 py-2 rounded-2xl"
                        activeOpacity={0.8}
                        onPress={() => setAddLeadModalVisible(true)}
                    >
                        <Ionicons name="add-circle" size={16} color="#434AFA" />
                        <Text className="text-[12px] font-bold text-[#434AFA]">New Lead</Text>
                    </TouchableOpacity>
                </View>

                <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-100">
                    <View className="flex-row items-center gap-1.5 bg-sky-50 border border-sky-100 px-2.5 py-1 rounded-full">
                        <Ionicons name="flash" size={12} color="#0284C7" />
                        <Text className="text-[11px] font-bold text-sky-700">
                            {summary.today_new || 0} New Today
                        </Text>
                    </View>
                    <Text className="text-[11px] font-medium text-zinc-400">
                        Page {pagination.current_page || 1} of {pagination.last_page || 1}
                    </Text>
                </View>
            </View>

            {/* 2x2 Bento Metric Tiles */}
            <View className="flex-row flex-wrap justify-between gap-y-2.5">
                {bentoMetrics.map((m) => (
                    <View
                        key={m.key}
                        className="w-[48.5%] bg-white/85 rounded-2xl p-3.5 border border-white shadow-sm flex-row items-center gap-3"
                    >
                        <View className={`w-10 h-10 rounded-xl border items-center justify-center ${m.iconBg}`}>
                            <Ionicons name={m.icon} size={18} color={m.iconColor} />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[19px] font-bold text-zinc-950 leading-6">{m.count}</Text>
                            <Text className="text-[11px] font-semibold text-zinc-500 mt-0.5" numberOfLines={1}>
                                {m.label}
                            </Text>
                        </View>
                    </View>
                ))}
            </View>

            {/* Interactive Stage Funnel Pills */}
            {stats?.status_counts && stats.status_counts.length > 0 && (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    className="mt-3"
                    contentContainerStyle={{ gap: 8, paddingRight: 8 }}
                >
                    {stats.status_counts.map((sc, i) => {
                        const matched = filterOptions.statuses?.find(
                            (s) =>
                                (sc.status_id && String(s.id) === String(sc.status_id)) ||
                                (sc.id && String(s.id) === String(sc.id)) ||
                                (s.status_name &&
                                    sc.status_name &&
                                    s.status_name.toLowerCase() === sc.status_name.toLowerCase())
                        );
                        const isActive = matched && String(filters.status_id) === String(matched.id);

                        return (
                            <TouchableOpacity
                                key={i}
                                activeOpacity={0.75}
                                onPress={() => handleStatusPillPress(sc)}
                                className={`flex-row items-center gap-2 px-3 py-1.5 rounded-full border ${
                                    isActive
                                        ? 'bg-[#434AFA] border-[#434AFA] shadow-sm'
                                        : 'bg-white/85 border-white shadow-sm'
                                }`}
                            >
                                <View
                                    className={`w-2 h-2 rounded-full ${
                                        isActive ? 'bg-white' : 'bg-[#434AFA]'
                                    }`}
                                />
                                <Text
                                    className={`text-[11.5px] font-semibold ${
                                        isActive ? 'text-white' : 'text-zinc-700'
                                    }`}
                                >
                                    {sc.status_name}
                                </Text>
                                <View
                                    className={`px-1.5 py-0.5 rounded-full ${
                                        isActive ? 'bg-white/20' : 'bg-indigo-50'
                                    }`}
                                >
                                    <Text
                                        className={`text-[10px] font-bold ${
                                            isActive ? 'text-white' : 'text-[#434AFA]'
                                        }`}
                                    >
                                        {sc.count || 0}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            )}
        </View>
    );

    const renderCommandBar = () => (
        <View className="px-4 mt-3 mb-2.5">
            <View className="flex-row items-center gap-2 bg-white/90 rounded-2xl p-1.5 border border-white shadow-sm">
                <View className="flex-1 flex-row items-center bg-slate-50/90 rounded-xl px-3 h-10 border border-slate-100">
                    <Ionicons name="search-outline" size={16} color="#94A3B8" />
                    <TextInput
                        className="flex-1 ml-2 text-[13px] text-zinc-950 py-0"
                        placeholder="Search leads, contacts..."
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        onSubmitEditing={() => loadLeads(1, false)}
                        returnKeyType="search"
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity
                            onPress={() => {
                                setSearchQuery('');
                                loadLeads(1, false, filters, '');
                            }}
                        >
                            <Ionicons name="close-circle" size={16} color="#94A3B8" />
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity
                    className={`h-10 px-3 rounded-xl flex-row items-center justify-center gap-1 border ${
                        activeFiltersCount > 0
                            ? 'bg-[#434AFA] border-[#434AFA]'
                            : 'bg-indigo-50/80 border-indigo-100'
                    }`}
                    activeOpacity={0.8}
                    onPress={() => setFilterModalVisible(true)}
                >
                    <Ionicons
                        name="options-outline"
                        size={16}
                        color={activeFiltersCount > 0 ? '#FFFFFF' : '#434AFA'}
                    />
                    {activeFiltersCount > 0 && (
                        <Text className="text-[11px] font-bold text-white">{activeFiltersCount}</Text>
                    )}
                </TouchableOpacity>

                <View className="flex-row bg-slate-100/90 rounded-xl p-1 border border-slate-200/60">
                    <TouchableOpacity
                        className={`w-8 h-8 rounded-lg items-center justify-center ${
                            viewMode === 'card' ? 'bg-white shadow-sm' : ''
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
                            viewMode === 'table' ? 'bg-white shadow-sm' : ''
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
        </View>
    );

    const renderCardItem = ({ item }) => {
        const statusName = item.status?.status_name || 'Undetermined';
        const statusTheme = getStatusTheme(statusName);
        const latestRemark = item.latest_remark?.remark || item.latestRemark?.remark;
        const geoLabel = [item.city?.city_name, item.state?.state_name].filter(Boolean).join(', ');
        const followUpDate = item.next_follow_up_date ? item.next_follow_up_date.split('T')[0] : null;
        const sourceName = item.lead_source?.source_name || item.leadSource?.source_name;

        return (
            <View className="mx-4 bg-white/95 rounded-3xl p-4 mb-3.5 border border-white shadow-sm">
                {/* Header: Avatar + Lead Name + Status Pill */}
                <View className="flex-row items-start justify-between gap-2.5">
                    <View className="flex-row items-center gap-3 flex-1">
                        <View className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center">
                            <Text className="text-[14px] font-bold text-[#434AFA]">
                                {getInitials(item.leads_name || item.prospectus?.prospectus_name)}
                            </Text>
                        </View>
                        <View className="flex-1">
                            <Text className="text-[15.5px] font-bold text-zinc-950" numberOfLines={1}>
                                {item.leads_name || 'Unnamed Entity'}
                            </Text>
                            <View className="flex-row items-center flex-wrap gap-2 mt-0.5">
                                <View className="flex-row items-center gap-1">
                                    <Ionicons name="cube-outline" size={12} color="#71717A" />
                                    <Text className="text-[11.5px] font-medium text-zinc-500" numberOfLines={1}>
                                        {item.product?.product_name || 'General Domain'}
                                    </Text>
                                </View>
                                {sourceName && (
                                    <View className="flex-row items-center gap-1">
                                        <Ionicons name="compass-outline" size={12} color="#71717A" />
                                        <Text className="text-[11.5px] font-medium text-zinc-500" numberOfLines={1}>
                                            {sourceName}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>

                    <View
                        className={`flex-row items-center gap-1.5 px-2.5 py-1 rounded-full border ${statusTheme.bg} ${statusTheme.border}`}
                    >
                        <View className={`w-1.5 h-1.5 rounded-full ${statusTheme.dot}`} />
                        <Text className={`text-[10px] font-bold uppercase ${statusTheme.text}`}>
                            {statusName}
                        </Text>
                    </View>
                </View>

                {/* Owner & Follow-Up Strip */}
                <View className="flex-row items-center justify-between bg-slate-50/90 rounded-2xl px-3 py-2 mt-3 border border-slate-100">
                    <View className="flex-row items-center gap-1.5 flex-1 mr-2">
                        <Ionicons name="person-circle-outline" size={15} color="#434AFA" />
                        <Text className="text-[12px] text-zinc-600" numberOfLines={1}>
                            Sales:{' '}
                            <Text className="font-bold text-zinc-900">
                                {item.user?.name || 'Delegation Pending'}
                            </Text>
                        </Text>
                    </View>
                    {followUpDate && (
                        <View className="flex-row items-center gap-1 bg-white px-2 py-0.5 rounded-lg border border-slate-200/70">
                            <Ionicons name="calendar-clear-outline" size={12} color="#F97316" />
                            <Text className="text-[11px] font-semibold text-zinc-700">{followUpDate}</Text>
                        </View>
                    )}
                </View>

                {/* Structured Contact & Geography Details */}
                <View className="mt-3 gap-2">
                    <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-2 flex-1">
                            <View className="w-7 h-7 rounded-lg bg-slate-100 items-center justify-center">
                                <Ionicons name="business-outline" size={13} color="#52525B" />
                            </View>
                            <Text className="text-[12.5px] text-zinc-700 font-medium flex-1" numberOfLines={1}>
                                {item.prospectus?.prospectus_name || 'N/A'}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5 flex-1">
                            <View className="w-7 h-7 rounded-lg bg-slate-100 items-center justify-center">
                                <Ionicons name="person-outline" size={13} color="#52525B" />
                            </View>
                            <Text className="text-[12.5px] text-zinc-700 flex-1" numberOfLines={1}>
                                {item.contact_person || 'N/A'}
                            </Text>
                        </View>
                    </View>

                    <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-2 flex-1">
                            <View className="w-7 h-7 rounded-lg bg-slate-100 items-center justify-center">
                                <Ionicons name="location-outline" size={13} color="#52525B" />
                            </View>
                            <Text className="text-[12.5px] text-zinc-600 flex-1" numberOfLines={1}>
                                {geoLabel || 'Geography not set'}
                            </Text>
                        </View>

                        <TouchableOpacity
                            disabled={!item.contact_number}
                            activeOpacity={0.75}
                            onPress={() => item.contact_number && Linking.openURL(`tel:${item.contact_number}`)}
                            className={`flex-row items-center gap-1.5 px-2.5 py-1 rounded-xl border ${
                                item.contact_number
                                    ? 'bg-blue-50 border-blue-200/80'
                                    : 'bg-slate-50 border-slate-200/60'
                            }`}
                        >
                            <Ionicons
                                name="call"
                                size={12}
                                color={item.contact_number ? '#1D74F9' : '#94A3B8'}
                            />
                            <Text
                                className={`text-[12px] font-bold ${
                                    item.contact_number ? 'text-[#1D74F9]' : 'text-zinc-400'
                                }`}
                                numberOfLines={1}
                            >
                                {item.contact_number || 'No Contact'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Audit Trail & Latest Remark Block */}
                <TouchableOpacity
                    className="mt-3 bg-indigo-50/50 rounded-2xl p-3 border border-indigo-100/80"
                    activeOpacity={0.75}
                    onPress={() => triggerHistoryLogs(item.id)}
                >
                    <View className="flex-row items-center justify-between mb-1">
                        <View className="flex-row items-center gap-1.5">
                            <Ionicons name="chatbubble-ellipses-outline" size={13} color="#434AFA" />
                            <Text className="text-[11px] font-bold text-[#434AFA]">Audit Trail &amp; Remark</Text>
                        </View>
                        <View className="flex-row items-center gap-0.5">
                            <Text className="text-[10.5px] font-semibold text-indigo-500">History</Text>
                            <Ionicons name="chevron-forward" size={12} color="#6366F1" />
                        </View>
                    </View>
                    <Text
                        className={`text-[12px] leading-4 ${
                            latestRemark ? 'text-zinc-700' : 'text-zinc-400 italic'
                        }`}
                        numberOfLines={2}
                    >
                        {latestRemark || 'Tap to view or add remark history...'}
                    </Text>
                </TouchableOpacity>

                {/* Footer Action Row */}
                <View className="flex-row items-center gap-2.5 mt-3.5 pt-3 border-t border-slate-100">
                    <TouchableOpacity
                        className="flex-row items-center justify-center gap-1.5 px-3.5 h-10 rounded-2xl bg-slate-100 border border-slate-200/70"
                        activeOpacity={0.75}
                        onPress={() => triggerHistoryLogs(item.id)}
                    >
                        <Ionicons name="time-outline" size={15} color="#3F3F46" />
                        <Text className="text-[12px] font-bold text-zinc-700">Logs</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        className="flex-1 flex-row items-center justify-center gap-2 h-10 rounded-2xl bg-[#434AFA] shadow-sm"
                        activeOpacity={0.8}
                        onPress={() => openReassignPanel(item)}
                    >
                        <Ionicons name="swap-horizontal-outline" size={16} color="#FFFFFF" />
                        <Text className="text-[12.5px] font-bold text-white">Reallocate to Sales</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    const renderTableHeader = () => (
        <View className="flex-row bg-indigo-50/95 py-3 px-3 border-b border-indigo-100">
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Status</Text></View>
            <View className="w-[130px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Assigned To</Text></View>
            <View className="w-[140px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Prospect</Text></View>
            <View className="w-[140px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Lead</Text></View>
            <View className="w-[130px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Contact Person</Text></View>
            <View className="w-[120px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Contact No.</Text></View>
            <View className="w-[180px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Remark</Text></View>
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Next Follow</Text></View>
            <View className="w-[160px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Address</Text></View>
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">State</Text></View>
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">City</Text></View>
            <View className="w-[150px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Email</Text></View>
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Business</Text></View>
            <View className="w-[110px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Source</Text></View>
            <View className="w-[120px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Product</Text></View>
            <View className="w-[90px]"><Text className="text-[11px] font-bold text-indigo-950 uppercase">Ticket</Text></View>
        </View>
    );

    const renderTableRow = ({ item, index }) => (
        <View
            className={`flex-row items-center py-2.5 px-3 border-b border-slate-100 ${
                index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'
            }`}
        >
            <View className="w-[110px] pr-2">
                <Text className="text-[11.5px] font-bold text-[#434AFA]" numberOfLines={1}>
                    {item.status?.status_name || '-'}
                </Text>
            </View>
            <View className="w-[130px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.user?.name || '-'}
                </Text>
            </View>
            <View className="w-[140px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.prospectus?.prospectus_name || '-'}
                </Text>
            </View>
            <View className="w-[140px] pr-2">
                <Text className="text-[12.5px] font-bold text-zinc-900" numberOfLines={1}>
                    {item.leads_name || '-'}
                </Text>
            </View>
            <View className="w-[130px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.contact_person || '-'}
                </Text>
            </View>
            <View className="w-[120px] pr-2">
                <Text
                    className="text-[12.5px] font-semibold text-[#1D74F9]"
                    numberOfLines={1}
                    onPress={() => item.contact_number && Linking.openURL(`tel:${item.contact_number}`)}
                >
                    {item.contact_number || '-'}
                </Text>
            </View>
            <TouchableOpacity
                className="w-[180px] bg-indigo-50/60 px-2 py-1 rounded-lg mr-2"
                activeOpacity={0.7}
                onPress={() => triggerHistoryLogs(item.id)}
            >
                <Text className="text-[12px] italic text-[#434AFA]" numberOfLines={1}>
                    {item.latest_remark?.remark || item.latestRemark?.remark || 'View remark history...'}
                </Text>
            </TouchableOpacity>
            <View className="w-[110px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.next_follow_up_date ? item.next_follow_up_date.split('T')[0] : '-'}
                </Text>
            </View>
            <View className="w-[160px] pr-2">
                <Text className="text-[12.5px] text-zinc-600" numberOfLines={1}>
                    {item.address || '-'}
                </Text>
            </View>
            <View className="w-[110px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.state?.state_name || '-'}
                </Text>
            </View>
            <View className="w-[110px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.city?.city_name || '-'}
                </Text>
            </View>
            <View className="w-[150px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.email || '-'}
                </Text>
            </View>
            <View className="w-[110px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.business_type?.business_name || item.businessType?.business_name || '-'}
                </Text>
            </View>
            <View className="w-[110px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.lead_source?.source_name || item.leadSource?.source_name || '-'}
                </Text>
            </View>
            <View className="w-[120px] pr-2">
                <Text className="text-[12.5px] text-zinc-700" numberOfLines={1}>
                    {item.product?.product_name || '-'}
                </Text>
            </View>
            <View className="w-[90px]">
                <Text className="text-[12.5px] font-bold text-zinc-900" numberOfLines={1}>
                    {item.ticket_value || '0.00'}
                </Text>
            </View>
        </View>
    );

    const renderPaginator = () => (
        <View className="px-4 py-2.5 bg-white/90 border-t border-white flex-row items-center justify-center gap-4">
            <TouchableOpacity
                disabled={pagination.current_page === 1 || loading}
                onPress={() => loadLeads(pagination.current_page - 1)}
                className={`w-9 h-9 rounded-xl border border-slate-200 bg-white items-center justify-center ${
                    pagination.current_page === 1 ? 'opacity-35' : ''
                }`}
            >
                <Ionicons
                    name="chevron-back"
                    size={17}
                    color={pagination.current_page === 1 ? '#94A3B8' : '#09090B'}
                />
            </TouchableOpacity>
            <View className="px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-100">
                <Text className="text-[12px] font-bold text-[#434AFA]">
                    Page {pagination.current_page} / {pagination.last_page}
                </Text>
            </View>
            <TouchableOpacity
                disabled={pagination.current_page === pagination.last_page || loading}
                onPress={() => loadLeads(pagination.current_page + 1)}
                className={`w-9 h-9 rounded-xl border border-slate-200 bg-white items-center justify-center ${
                    pagination.current_page === pagination.last_page ? 'opacity-35' : ''
                }`}
            >
                <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={pagination.current_page === pagination.last_page ? '#94A3B8' : '#09090B'}
                />
            </TouchableOpacity>
        </View>
    );

    const renderFilterScrollSection = (label, icon, key, data, mapDisplay = 'name') => (
        <View className="mb-5">
            <View className="flex-row items-center gap-1.5 mb-2.5">
                <Ionicons name={icon} size={14} color="#434AFA" />
                <Text className="text-[12.5px] font-bold text-zinc-800">{label}</Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
                <TouchableOpacity
                    className={`px-3 py-1.5 rounded-full border ${
                        !filters[key]
                            ? 'bg-[#434AFA] border-[#434AFA]'
                            : 'bg-slate-100 border-slate-200'
                    }`}
                    onPress={() => {
                        let f = { ...filters, [key]: '' };
                        if (key === 'state_id') {
                            f.city_id = '';
                            dispatch(updateLeadGenCities([]));
                        }
                        setFilters(f);
                    }}
                >
                    <Text className={`text-[11.5px] font-semibold ${!filters[key] ? 'text-white' : 'text-zinc-600'}`}>
                        All
                    </Text>
                </TouchableOpacity>
                {(data || []).map((entry, idx) => {
                    const isObj = typeof entry === 'object';
                    const val = isObj ? entry.id : entry;
                    const labelTxt = isObj
                        ? entry[mapDisplay] ||
                          entry.status_name ||
                          entry.product_name ||
                          entry.state_name ||
                          entry.city_name ||
                          entry.source_name ||
                          entry.business_name
                        : entry;
                    const isSel = filters[key] === val;
                    return (
                        <TouchableOpacity
                            key={idx}
                            className={`px-3 py-1.5 rounded-full border ${
                                isSel ? 'bg-[#434AFA] border-[#434AFA]' : 'bg-slate-100 border-slate-200'
                            }`}
                            onPress={() => {
                                let f = { ...filters, [key]: val };
                                if (key === 'state_id') {
                                    f.city_id = '';
                                    fetchCitiesForState(val);
                                }
                                setFilters(f);
                            }}
                        >
                            <Text className={`text-[11.5px] font-semibold ${isSel ? 'text-white' : 'text-zinc-700'}`}>
                                {labelTxt}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );

    const listHeader = (
        <View>
            {renderPipelineBento()}
            {renderCommandBar()}
        </View>
    );

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Lead Generation" subtitle="Pipeline & Opportunity Engine" />

            {loading && pagination.current_page === 1 && !refreshing ? (
                <View className="flex-1">
                    {listHeader}
                    <View className="flex-1 justify-center items-center pb-16">
                        <View className="w-14 h-14 rounded-2xl bg-white/90 border border-white items-center justify-center shadow-sm">
                            <ActivityIndicator size="large" color="#434AFA" />
                        </View>
                        <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                            Loading generated leads...
                        </Text>
                    </View>
                </View>
            ) : (
                <View className="flex-1">
                    {viewMode === 'card' ? (
                        <FlatList
                            data={leads}
                            keyExtractor={(item, idx) => `${item.id}-${idx}`}
                            renderItem={renderCardItem}
                            ListHeaderComponent={listHeader}
                            contentContainerStyle={{ paddingBottom: 100 }}
                            showsVerticalScrollIndicator={false}
                            refreshControl={
                                <RefreshControl
                                    refreshing={refreshing}
                                    onRefresh={handleRefresh}
                                    colors={['#434AFA']}
                                />
                            }
                            ListEmptyComponent={
                                <View className="mx-4 mt-4 bg-white/90 rounded-3xl p-8 items-center border border-white shadow-sm">
                                    <View className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-4">
                                        <Ionicons name="rocket-outline" size={30} color="#434AFA" />
                                    </View>
                                    <Text className="text-[16px] font-bold text-zinc-950">No Leads Found</Text>
                                    <Text className="text-[12.5px] text-zinc-500 text-center mt-1.5 leading-5">
                                        Start recording new opportunities or adjust your search and pipeline filters.
                                    </Text>
                                    <TouchableOpacity
                                        className="mt-4 flex-row items-center gap-2 bg-[#434AFA] px-4 py-2.5 rounded-2xl"
                                        onPress={() => setAddLeadModalVisible(true)}
                                    >
                                        <Ionicons name="add" size={18} color="#FFFFFF" />
                                        <Text className="text-[13px] font-bold text-white">Create First Lead</Text>
                                    </TouchableOpacity>
                                </View>
                            }
                        />
                    ) : (
                        <View className="flex-1">
                            {listHeader}
                            <View className="flex-1 mx-4 mb-2 bg-white/95 rounded-2xl border border-white overflow-hidden shadow-sm">
                                <ScrollView horizontal showsHorizontalScrollIndicator={true} bounces={false}>
                                    <View>
                                        {renderTableHeader()}
                                        <FlatList
                                            data={leads}
                                            keyExtractor={(item, idx) => `${item.id}-${idx}`}
                                            renderItem={renderTableRow}
                                            contentContainerStyle={{ paddingBottom: 80 }}
                                            refreshControl={
                                                <RefreshControl
                                                    refreshing={refreshing}
                                                    onRefresh={handleRefresh}
                                                    colors={['#434AFA']}
                                                />
                                            }
                                            ListEmptyComponent={
                                                <View className="py-12 px-8 items-center" style={{ width: 340 }}>
                                                    <Ionicons name="folder-open-outline" size={32} color="#94A3B8" />
                                                    <Text className="text-[14px] font-bold text-zinc-700 mt-2">
                                                        Zero Records Found
                                                    </Text>
                                                </View>
                                            }
                                        />
                                    </View>
                                </ScrollView>
                            </View>
                        </View>
                    )}
                    {leads.length > 0 && renderPaginator()}
                </View>
            )}

            {/* Floating Action Button */}
            <TouchableOpacity
                className="absolute right-5 bottom-16 w-14 h-14 rounded-2xl bg-[#434AFA] items-center justify-center shadow-lg border-2 border-indigo-300/50"
                style={{ elevation: 8 }}
                activeOpacity={0.85}
                onPress={() => setAddLeadModalVisible(true)}
            >
                <Ionicons name="add" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            {/* =========================================================== */}
            {/* MODAL: ADD NEW LEAD */}
            {/* =========================================================== */}
            <Modal
                visible={addLeadModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setAddLeadModalVisible(false)}
            >
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                    <View className="flex-1 bg-slate-900/50 justify-end">
                        <View className="bg-white rounded-t-3xl h-[90%] max-h-[90%] overflow-hidden">
                            <View className="bg-[#434AFA] px-5 py-4 flex-row items-center justify-between">
                                <View className="flex-row items-center gap-2.5">
                                    <View className="w-9 h-9 rounded-xl bg-white/20 items-center justify-center">
                                        <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
                                    </View>
                                    <View>
                                        <Text className="text-[15.5px] font-bold text-white">
                                            Record New Opportunity
                                        </Text>
                                        <Text className="text-[11px] text-indigo-100">
                                            Link a prospect and assign to sales
                                        </Text>
                                    </View>
                                </View>
                                <TouchableOpacity onPress={() => setAddLeadModalVisible(false)}>
                                    <Ionicons name="close-circle" size={26} color="#FFFFFF" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView className="flex-1 px-4 pt-4" keyboardShouldPersistTaps="handled">
                                {/* Prospect Section */}
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Prospectus <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <View className="flex-row gap-2">
                                        <TouchableOpacity
                                            className="flex-1 h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 flex-row justify-between items-center"
                                            onPress={openProspectSearch}
                                        >
                                            <Text
                                                className={`text-[13px] flex-1 mr-2 ${
                                                    leadForm.prospectus_id
                                                        ? 'text-zinc-950 font-semibold'
                                                        : 'text-zinc-400'
                                                }`}
                                                numberOfLines={1}
                                            >
                                                {leadForm.prospectus_name || 'Pick Registered Prospect'}
                                            </Text>
                                            <Ionicons name="search-outline" size={16} color="#71717A" />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            className="w-11 h-11 rounded-xl bg-zinc-900 items-center justify-center"
                                            onPress={() => setAddProspectVisible(true)}
                                        >
                                            <Ionicons name="add" size={22} color="#FFFFFF" />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Lead Name (Auto-populated from prospect)
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                        placeholder="Optional descriptor name"
                                        placeholderTextColor="#A1A1AA"
                                        value={leadForm.leads_name}
                                        onChangeText={(val) => setLeadForm((p) => ({ ...p, leads_name: val }))}
                                    />
                                </View>

                                <View className="flex-row gap-2.5 mb-3.5">
                                    <View className="flex-1">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Contact Person
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="Contact Name"
                                            placeholderTextColor="#A1A1AA"
                                            value={leadForm.contact_person}
                                            onChangeText={(val) => setLeadForm((p) => ({ ...p, contact_person: val }))}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Contact Number
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="Phone number"
                                            placeholderTextColor="#A1A1AA"
                                            keyboardType="phone-pad"
                                            value={leadForm.contact_number}
                                            onChangeText={(val) => setLeadForm((p) => ({ ...p, contact_number: val }))}
                                        />
                                    </View>
                                </View>

                                <View className="flex-row gap-2.5">
                                    <View className="flex-1" style={{ zIndex: 11 }}>
                                        {renderInlineDropdown(
                                            'Status *',
                                            leadForm.status_id,
                                            filterOptions.statuses,
                                            (val) => setLeadForm((p) => ({ ...p, status_id: val }))
                                        )}
                                    </View>
                                    <View className="flex-1 mb-3.5">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Follow-up Date <Text className="text-rose-500">*</Text>
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="YYYY-MM-DD"
                                            placeholderTextColor="#A1A1AA"
                                            value={leadForm.next_follow_up_date}
                                            onChangeText={(val) =>
                                                setLeadForm((p) => ({ ...p, next_follow_up_date: val }))
                                            }
                                        />
                                    </View>
                                </View>

                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Full Street Address
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                        placeholder="Physical Location"
                                        placeholderTextColor="#A1A1AA"
                                        value={leadForm.address}
                                        onChangeText={(val) => setLeadForm((p) => ({ ...p, address: val }))}
                                    />
                                </View>

                                <View className="flex-row gap-2.5">
                                    <View className="flex-1" style={{ zIndex: 10 }}>
                                        {renderInlineDropdown('State', leadForm.state_id, filterOptions.states, (val) => {
                                            setLeadForm((p) => ({ ...p, state_id: val, city_id: '' }));
                                            fetchCitiesForState(val);
                                        })}
                                    </View>
                                    <View className="flex-1" style={{ zIndex: 9 }}>
                                        {renderInlineDropdown(
                                            'City',
                                            leadForm.city_id,
                                            filterOptions.cities,
                                            (val) => setLeadForm((p) => ({ ...p, city_id: val })),
                                            leadForm.state_id ? 'Select City' : 'Select State First'
                                        )}
                                    </View>
                                </View>

                                <View className="flex-row gap-2.5 mb-3.5">
                                    <View className="flex-1">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Email ID</Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="client@company.com"
                                            placeholderTextColor="#A1A1AA"
                                            keyboardType="email-address"
                                            value={leadForm.email}
                                            onChangeText={(val) => setLeadForm((p) => ({ ...p, email: val }))}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Website Link
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="https://"
                                            placeholderTextColor="#A1A1AA"
                                            keyboardType="url"
                                            value={leadForm.website_link}
                                            onChangeText={(val) => setLeadForm((p) => ({ ...p, website_link: val }))}
                                        />
                                    </View>
                                </View>

                                <View className="flex-row gap-2.5">
                                    <View className="flex-1" style={{ zIndex: 8 }}>
                                        {renderInlineDropdown(
                                            'Business Type',
                                            leadForm.business_type_id,
                                            filterOptions.business_types,
                                            (val) => setLeadForm((p) => ({ ...p, business_type_id: val }))
                                        )}
                                    </View>
                                    <View className="flex-1" style={{ zIndex: 7 }}>
                                        {renderInlineDropdown(
                                            'Lead Source',
                                            leadForm.lead_source_id,
                                            filterOptions.lead_sources,
                                            (val) => setLeadForm((p) => ({ ...p, lead_source_id: val }))
                                        )}
                                    </View>
                                </View>

                                <View style={{ zIndex: 6 }}>
                                    {renderInlineDropdown(
                                        'Product Portfolio Type',
                                        leadForm.products_id,
                                        filterOptions.products,
                                        (val) => setLeadForm((p) => ({ ...p, products_id: val }))
                                    )}
                                </View>

                                <View style={{ zIndex: 5 }}>
                                    {renderInlineDropdown(
                                        'Allocation Representative *',
                                        leadForm.user_id,
                                        filterOptions.sales_team,
                                        (val) => setLeadForm((p) => ({ ...p, user_id: val }))
                                    )}
                                </View>

                                <View className="mb-8">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Initialization Remarks <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <TextInput
                                        className="h-20 rounded-xl border border-slate-200 bg-slate-50/90 p-3 text-[13px] text-zinc-950"
                                        style={{ textAlignVertical: 'top' }}
                                        placeholder="Enter initial remarks..."
                                        placeholderTextColor="#A1A1AA"
                                        multiline={true}
                                        value={leadForm.remark}
                                        onChangeText={(val) => setLeadForm((p) => ({ ...p, remark: val }))}
                                    />
                                </View>
                            </ScrollView>

                            <View className="p-4 border-t border-slate-100 bg-white">
                                <TouchableOpacity
                                    className={`h-12 rounded-2xl bg-[#434AFA] items-center justify-center ${
                                        submittingLead ? 'opacity-70' : ''
                                    }`}
                                    onPress={handleLeadSubmit}
                                    disabled={submittingLead}
                                >
                                    {submittingLead ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <Text className="text-[14px] font-bold text-white">Commit Generated Lead</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* =========================================================== */}
            {/* MODAL: ADVANCED FILTERS */}
            {/* =========================================================== */}
            <Modal
                visible={filterModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setFilterModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-end">
                    <View className="bg-white rounded-t-3xl max-h-[80%] overflow-hidden">
                        <View className="w-11 h-1 rounded-full bg-slate-200 self-center mt-3" />
                        <View className="flex-row justify-between items-center px-5 py-3.5 border-b border-slate-100">
                            <View>
                                <Text className="text-[16px] font-bold text-zinc-950">Segment Lead Pipeline</Text>
                                <Text className="text-[11.5px] text-zinc-500">
                                    Filter opportunities by stage, source, or region
                                </Text>
                            </View>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                onPress={() => setFilterModalVisible(false)}
                            >
                                <Ionicons name="close" size={18} color="#3F3F46" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView className="px-5 pt-4">
                            {renderFilterScrollSection('Status Stage', 'flag-outline', 'status_id', filterOptions.statuses)}
                            {renderFilterScrollSection('Product Catalog', 'cube-outline', 'products_id', filterOptions.products)}
                            {renderFilterScrollSection(
                                'Lead Sourcing Channel',
                                'compass-outline',
                                'lead_source_id',
                                filterOptions.lead_sources
                            )}
                            {renderFilterScrollSection('Geographical Region', 'map-outline', 'state_id', filterOptions.states)}
                            {renderFilterScrollSection('Locality Cluster', 'location-outline', 'city_id', filterOptions.cities)}
                            {renderFilterScrollSection(
                                'B2B Business Mode',
                                'briefcase-outline',
                                'business_type_id',
                                filterOptions.business_types
                            )}
                        </ScrollView>

                        <View className="flex-row gap-3 p-4 border-t border-slate-100 bg-white">
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-slate-100 items-center justify-center"
                                onPress={clearIsolatedFilters}
                            >
                                <Text className="text-[13px] font-bold text-zinc-700">Clear Segment</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-[#434AFA] items-center justify-center"
                                onPress={() => applyIsolatedFilters(filters)}
                            >
                                <Text className="text-[13px] font-bold text-white">Apply Filters</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* =========================================================== */}
            {/* MODAL: PROSPECTUS SELECTOR */}
            {/* =========================================================== */}
            <Modal
                visible={prospectPickerVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setProspectPickerVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-center px-5">
                    <View className="bg-white rounded-3xl h-[75%] overflow-hidden shadow-lg">
                        <View className="flex-row justify-between items-center p-4 border-b border-slate-100">
                            <Text className="text-[15.5px] font-bold text-zinc-950">Select Prospect Registry</Text>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                onPress={() => setProspectPickerVisible(false)}
                            >
                                <Ionicons name="close" size={18} color="#3F3F46" />
                            </TouchableOpacity>
                        </View>

                        <View className="px-4 py-3">
                            <View className="h-11 rounded-xl border border-[#434AFA] bg-indigo-50/20 px-3 flex-row items-center">
                                <Ionicons name="search" size={16} color="#434AFA" />
                                <TextInput
                                    className="flex-1 ml-2 text-[13px] text-zinc-950 py-0"
                                    placeholder="Type to find Prospect..."
                                    placeholderTextColor="#94A3B8"
                                    value={prospectSearch}
                                    onChangeText={(val) => {
                                        setProspectSearch(val);
                                        triggerProspectQuery(val);
                                    }}
                                />
                            </View>
                        </View>

                        {prospectLoading ? (
                            <View className="flex-1 justify-center items-center">
                                <ActivityIndicator size="small" color="#434AFA" />
                            </View>
                        ) : (
                            <FlatList
                                data={prospectList}
                                keyExtractor={(item) => String(item.id)}
                                className="flex-1"
                                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        className="flex-row items-center gap-3 py-3 border-b border-slate-100"
                                        onPress={() => selectProspect(item)}
                                    >
                                        <View className="w-9 h-9 rounded-xl bg-indigo-50 items-center justify-center">
                                            <Text className="text-[12px] font-bold text-[#434AFA]">
                                                {getInitials(item.prospectus_name)}
                                            </Text>
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-[13.5px] font-bold text-zinc-900">
                                                {item.prospectus_name}
                                            </Text>
                                            <Text className="text-[11.5px] text-zinc-500 mt-0.5">
                                                {item.contact_person || 'No Person'} • {item.contact_number || 'No Call'}
                                            </Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
                                    </TouchableOpacity>
                                )}
                                ListEmptyComponent={
                                    <View className="py-8 items-center">
                                        <Text className="text-[13px] text-zinc-500">No prospects indexed.</Text>
                                        <TouchableOpacity
                                            className="mt-3 bg-indigo-50 px-3.5 py-2 rounded-xl"
                                            onPress={() => {
                                                setProspectPickerVisible(false);
                                                setAddProspectVisible(true);
                                            }}
                                        >
                                            <Text className="text-[12.5px] font-bold text-[#434AFA]">
                                                Create Prospect Inline +
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                }
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* =========================================================== */}
            {/* MODAL: INLINE ADD PROSPECT */}
            {/* =========================================================== */}
            <Modal
                visible={addProspectVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setAddProspectVisible(false)}
            >
                <KeyboardAvoidingView behavior="padding" className="flex-1">
                    <View className="flex-1 bg-slate-900/50 justify-center px-5">
                        <View className="bg-white rounded-3xl h-[80%] max-h-[80%] overflow-hidden shadow-lg">
                            <View className="bg-zinc-950 px-5 py-4 flex-row justify-between items-center">
                                <Text className="text-[15.5px] font-bold text-white">
                                    Add New Corporate Prospect
                                </Text>
                                <TouchableOpacity onPress={() => setAddProspectVisible(false)}>
                                    <Ionicons name="close" size={20} color="#FFFFFF" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView className="flex-1 p-4" keyboardShouldPersistTaps="handled">
                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Prospect Name <Text className="text-rose-500">*</Text>
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                        placeholder="Legal Name"
                                        placeholderTextColor="#A1A1AA"
                                        value={prospectForm.prospectus_name}
                                        onChangeText={(val) =>
                                            setProspectForm((p) => ({ ...p, prospectus_name: val }))
                                        }
                                    />
                                </View>

                                <View className="flex-row gap-2.5 mb-3.5">
                                    <View className="flex-1">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Executive Name
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="Name"
                                            placeholderTextColor="#A1A1AA"
                                            value={prospectForm.contact_person}
                                            onChangeText={(val) =>
                                                setProspectForm((p) => ({ ...p, contact_person: val }))
                                            }
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                            Contact Number
                                        </Text>
                                        <TextInput
                                            className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                            placeholder="Phone"
                                            placeholderTextColor="#A1A1AA"
                                            keyboardType="phone-pad"
                                            value={prospectForm.contact_number}
                                            onChangeText={(val) =>
                                                setProspectForm((p) => ({ ...p, contact_number: val }))
                                            }
                                        />
                                    </View>
                                </View>

                                <View className="mb-3.5">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Address</Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-[13px] text-zinc-950"
                                        placeholder="Corporate Address"
                                        placeholderTextColor="#A1A1AA"
                                        value={prospectForm.address}
                                        onChangeText={(val) => setProspectForm((p) => ({ ...p, address: val }))}
                                    />
                                </View>

                                <View className="flex-row gap-2.5">
                                    <View className="flex-1" style={{ zIndex: 10 }}>
                                        {renderInlineDropdown(
                                            'State',
                                            prospectForm.state_id,
                                            filterOptions.states,
                                            (val) => {
                                                setProspectForm((p) => ({ ...p, state_id: val, city_id: '' }));
                                                fetchCitiesForState(val);
                                            }
                                        )}
                                    </View>
                                    <View className="flex-1" style={{ zIndex: 9 }}>
                                        {renderInlineDropdown(
                                            'City',
                                            prospectForm.city_id,
                                            filterOptions.cities,
                                            (val) => setProspectForm((p) => ({ ...p, city_id: val })),
                                            prospectForm.state_id ? 'Select City' : 'Select State First'
                                        )}
                                    </View>
                                </View>

                                <View style={{ zIndex: 8 }}>
                                    {renderInlineDropdown(
                                        'B2B Business Scale',
                                        prospectForm.business_type_id,
                                        filterOptions.business_types,
                                        (val) => setProspectForm((p) => ({ ...p, business_type_id: val }))
                                    )}
                                </View>
                            </ScrollView>

                            <View className="flex-row gap-2.5 p-4 border-t border-slate-100">
                                <TouchableOpacity
                                    className="flex-1 h-11 rounded-2xl bg-slate-100 items-center justify-center"
                                    onPress={() => setAddProspectVisible(false)}
                                >
                                    <Text className="text-[13px] font-bold text-zinc-700">Discard</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    className="flex-1 h-11 rounded-2xl bg-zinc-950 items-center justify-center"
                                    onPress={handleProspectSubmit}
                                    disabled={submittingProspect}
                                >
                                    {submittingProspect ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <Text className="text-[13px] font-bold text-white">Create Entity</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* =========================================================== */}
            {/* MODAL: OWNERSHIP REASSIGNMENT */}
            {/* =========================================================== */}
            <Modal
                visible={reassignModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setReassignModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-center px-5">
                    <View className="bg-white rounded-3xl p-5 shadow-lg">
                        <View className="flex-row justify-between items-center pb-3 mb-3 border-b border-slate-100">
                            <View className="flex-row items-center gap-2">
                                <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center">
                                    <Ionicons name="git-network-outline" size={17} color="#434AFA" />
                                </View>
                                <Text className="text-[15.5px] font-bold text-zinc-950">
                                    Transfer Lead Ownership
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => setReassignModalVisible(false)}>
                                <Ionicons name="close" size={20} color="#71717A" />
                            </TouchableOpacity>
                        </View>

                        {selectedLeadForTransfer && (
                            <View className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70 mb-4">
                                <Text className="text-[14px] font-bold text-zinc-950">
                                    {selectedLeadForTransfer.leads_name}
                                </Text>
                                <Text className="text-[11.5px] text-zinc-500 mt-0.5">
                                    Currently assigned: {selectedLeadForTransfer.user?.name || 'Unallocated'}
                                </Text>
                            </View>
                        )}

                        <Text className="text-[12px] font-bold text-zinc-700 mb-2">
                            Reallocate to Sales Representative:
                        </Text>
                        <View className="border border-slate-200 rounded-2xl overflow-hidden mb-4">
                            <ScrollView className="max-h-52" nestedScrollEnabled={true}>
                                {(filterOptions.sales_team || []).map((exec) => {
                                    const isPicked = targetUserId === String(exec.id);
                                    return (
                                        <TouchableOpacity
                                            key={exec.id}
                                            className={`flex-row justify-between items-center py-3 px-3.5 border-b border-slate-100 ${
                                                isPicked ? 'bg-indigo-50' : 'bg-white'
                                            }`}
                                            onPress={() => setTargetUserId(String(exec.id))}
                                        >
                                            <Text
                                                className={`text-[13px] ${
                                                    isPicked ? 'text-[#434AFA] font-bold' : 'text-zinc-800 font-medium'
                                                }`}
                                            >
                                                {exec.name}
                                            </Text>
                                            {isPicked && <Ionicons name="checkmark-circle" size={19} color="#434AFA" />}
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </View>

                        <View className="flex-row gap-2.5">
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-slate-100 items-center justify-center"
                                onPress={() => setReassignModalVisible(false)}
                            >
                                <Text className="text-[13px] font-bold text-zinc-700">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                className="flex-1 h-11 rounded-2xl bg-[#434AFA] items-center justify-center"
                                onPress={handleReassignSubmit}
                                disabled={savingTransfer}
                            >
                                {savingTransfer ? (
                                    <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                    <Text className="text-[13px] font-bold text-white">Confirm Transfer</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </GlassBackground>
    );
};

export default MyLeadGenScreen;
