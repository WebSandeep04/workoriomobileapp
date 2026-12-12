import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    ActivityIndicator,
    RefreshControl,
    TouchableOpacity,
    Modal,
    TextInput,
    ScrollView,
    Alert
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMyLeads, fetchFilterOptions } from '../store/slices/leadSlice';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import api from '../api/client';
import AddLeadModal from '../components/AddLeadModal';
import AssignLeadModal from '../components/AssignLeadModal';
import AddProspectModal from '../components/AddProspectModal';
import Header from '../components/Header';
import LeadFilterModal from '../components/LeadFilterModal';

const LeadScreen = ({ route }) => {
    const dispatch = useDispatch();
    const { leads, pagination, loading, filterOptions, cityOptions, actionLoading } = useSelector((state) => state.lead);

    const isAllData = route.name === 'alldata';
    const isAssignedLeads = route.name === 'assignedleads';
    const isTeamLeads = route.name === 'teamleads';
    const isFollowup = route.name === 'followup';

    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const [modalVisible, setModalVisible] = useState(false);
    const [prospectModalVisible, setProspectModalVisible] = useState(false);
    const [assignModalVisible, setAssignModalVisible] = useState(false);
    const [viewMode, setViewMode] = useState(route?.params?.viewMode || 'card'); // 'card' or 'table'
    const [filterModalVisible, setFilterModalVisible] = useState(false);
    const [filters, setFilters] = useState({});

    const [summaryStats, setSummaryStats] = useState(null);
    const [statusCounts, setStatusCounts] = useState([]);
    const [activeFilterType, setActiveFilterType] = useState(route?.params?.filterType || null);
    const [activeStatusId, setActiveStatusId] = useState(null);

    const [selectedLead, setSelectedLead] = useState(null);

    // Initial Fetch & Route Param Sync (re-runs on every card click via ts)
    useEffect(() => {
        const initialFilterType = route?.params?.filterType || null;
        if (route?.params?.viewMode) {
            setViewMode(route.params.viewMode);
        }
        setActiveFilterType(initialFilterType);
        setActiveStatusId(null);
        loadLeads(1, false, null, initialFilterType, null);
        fetchDashboardStats();
        dispatch(fetchFilterOptions());
    }, [dispatch, route?.params?.filterType, route?.params?.ts, route?.params?.viewMode, route.name]);

    const STAT_CARD_KEYS = [
        'today_followups',
        'under_process',
        'today_completed',
        'today_pending',
        'today_new',
    ];

    const extractStatsObject = (payload) => {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            return null;
        }
        const candidates = [
            payload,
            payload.data,
            payload.stats,
            payload.team_stats,
            payload.summary,
            payload.counts,
            payload.data?.stats,
            payload.data?.team_stats,
            payload.data?.summary,
            payload.data?.counts,
            payload.data?.data,
        ].filter((item) => item && typeof item === 'object' && !Array.isArray(item));

        const matched = candidates.find((obj) =>
            STAT_CARD_KEYS.some((key) => {
                const compact = key.replace(/_/g, '');
                return obj[key] !== undefined || obj[compact] !== undefined;
            }) ||
            obj.today_followup !== undefined ||
            obj.todayFollowups !== undefined
        );

        if (!matched) {
            return null;
        }

        const pickCount = (...keys) => {
            for (const key of keys) {
                const val = matched[key];
                if (val !== undefined && val !== null && val !== '') {
                    const num = Number(val);
                    if (Number.isFinite(num)) return num;
                }
            }
            return 0;
        };

        return {
            today_followups: pickCount('today_followups', 'todayfollowups', 'today_followup', 'todayFollowups'),
            under_process: pickCount('under_process', 'underprocess', 'underProcess'),
            today_completed: pickCount('today_completed', 'todaycompleted', 'todayCompleted'),
            today_pending: pickCount('today_pending', 'todaypending', 'todayPending'),
            today_new: pickCount('today_new', 'todaynew', 'todayNew'),
        };
    };

    const extractListTotal = (payload) => {
        if (!payload || typeof payload !== 'object') return null;
        const candidates = [
            payload.pagination?.total,
            payload.meta?.total,
            payload.total,
            payload.data?.total,
            payload.data?.pagination?.total,
            payload.data?.meta?.total,
        ];
        for (const candidate of candidates) {
            if (candidate !== undefined && candidate !== null && candidate !== '') {
                const num = Number(candidate);
                if (Number.isFinite(num)) return num;
            }
        }
        if (Array.isArray(payload.data)) return payload.data.length;
        if (Array.isArray(payload.leads)) return payload.leads.length;
        return null;
    };

    const getStatsSum = (stats) =>
        STAT_CARD_KEYS.reduce((sum, key) => sum + Number(stats?.[key] || 0), 0);

    const fetchScopedListTotals = async (listUrl) => {
        const responses = await Promise.all(
            STAT_CARD_KEYS.map((filterKey) =>
                api
                    .get(listUrl, { params: { page: 1, per_page: 1, filter_type: filterKey } })
                    .catch(() => null)
            )
        );
        const derived = {};
        let hasAnyTotal = false;
        STAT_CARD_KEYS.forEach((key, idx) => {
            const total = extractListTotal(responses[idx]?.data);
            if (total !== null) {
                hasAnyTotal = true;
            }
            derived[key] = total ?? 0;
        });
        return hasAnyTotal ? derived : null;
    };

    const fetchDashboardStats = async () => {
        try {
            let statsUrl = '/leads/stats';
            let statusCountsUrl = '/leads/status-counts';
            let listUrl = '/leads/my-leads';
            if (isAllData) {
                statsUrl = '/leads/all-stats';
                statusCountsUrl = '/leads/all-status-counts';
                listUrl = '/leads/all-leads';
            } else if (isAssignedLeads) {
                statsUrl = '/leads/assigned-stats';
                statusCountsUrl = '/leads/assigned-status-counts';
                listUrl = '/leads/assigned-leads';
            } else if (isTeamLeads) {
                statsUrl = '/leads/team-stats';
                statusCountsUrl = '/leads/team-status-counts';
                listUrl = '/leads/team-leads';
            } else if (isFollowup) {
                listUrl = '/leads/followup-leads';
            }

            const [statsRes, statusRes] = await Promise.all([
                isFollowup ? Promise.resolve(null) : api.get(statsUrl).catch(() => null),
                api.get(statusCountsUrl).catch(() => null),
            ]);

            let resolvedStats = extractStatsObject(statsRes?.data);
            if (!resolvedStats || getStatsSum(resolvedStats) === 0) {
                const listStats = await fetchScopedListTotals(listUrl);
                if (listStats && (!resolvedStats || getStatsSum(listStats) > 0)) {
                    resolvedStats = listStats;
                } else if (isFollowup) {
                    const fallbackRes = await api.get(statsUrl).catch(() => null);
                    resolvedStats = extractStatsObject(fallbackRes?.data) || resolvedStats;
                }
            }
            setSummaryStats(resolvedStats || {});

            const rawStatuses =
                (Array.isArray(statusRes?.data?.data) && statusRes.data.data) ||
                (Array.isArray(statusRes?.data?.status_counts) && statusRes.data.status_counts) ||
                (Array.isArray(statusRes?.data?.data?.status_counts) && statusRes.data.data.status_counts) ||
                (Array.isArray(statusRes?.data) && statusRes.data) ||
                [];
            setStatusCounts(rawStatuses);
        } catch (error) {
            console.log("Error fetching dashboard stats", error);
            setSummaryStats({});
        }
    };

    const loadLeads = (page, refresh = false, newFilters = null, filterType = undefined, statusId = undefined) => {
        const activeFilters = newFilters || filters;
        const currentFilterType = filterType !== undefined ? filterType : activeFilterType;
        const currentStatusId = statusId !== undefined ? statusId : activeStatusId;

        const queryParams = {
            page,
            search: searchQuery,
            isAllData,
            isAssignedLeads,
            isTeamLeads,
            isFollowup,
            ...activeFilters,
            ...(currentFilterType && { filter_type: currentFilterType }),
            ...(currentStatusId && { status_id: currentStatusId })
        };

        dispatch(fetchMyLeads(queryParams))
            .unwrap()
            .then(() => {
                if (refresh) setRefreshing(false);
            })
            .catch(() => {
                if (refresh) setRefreshing(false);
            });
    };

    const handleApplyFilters = (newFilters) => {
        setFilters(newFilters);
        loadLeads(1, false, newFilters, activeFilterType, activeStatusId);
    };

    const handleResetFilters = () => {
        setFilters({});
        loadLeads(1, false, {}, activeFilterType, activeStatusId);
    };

    const handleDashboardFilter = (type) => {
        const newType = activeFilterType === type ? null : type;
        setActiveFilterType(newType);
        setActiveStatusId(null);
        loadLeads(1, false, null, newType, null);
    };

    const handleStatusFilter = (id) => {
        const newId = activeStatusId === id ? null : id;
        setActiveStatusId(newId);
        setActiveFilterType(null);
        loadLeads(1, false, null, null, newId);
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchDashboardStats();
        loadLeads(1, true, null, activeFilterType, activeStatusId);
    };

    const handleLoadMore = () => {
        // Need to ensure filters are passed here too? 
        // Yes, 'filters' state is accessible here.
        if (!loading && pagination.current_page < pagination.last_page) {
            loadLeads(pagination.current_page + 1);
        }
    };

    const handleSearch = () => {
        loadLeads(1);
    };

    // Helper to render Status Badge (reused)
    const renderStatusBadge = (status, mini = false) => {
        const statusName = status?.status_name || 'Unknown';
        return (
            <View
                className={`flex-row items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 ${
                    mini ? 'px-2 py-0.5' : 'px-3 py-1'
                }`}
            >
                <View className="w-1.5 h-1.5 rounded-full bg-[#434AFA]" />
                <Text
                    className={`font-semibold text-[#434AFA] ${mini ? 'text-[10px]' : 'text-[11.5px]'}`}
                    numberOfLines={1}
                >
                    {statusName}
                </Text>
            </View>
        );
    };

    const getLeadInitials = (name) => {
        if (!name) return 'L';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        return name.substring(0, 2).toUpperCase();
    };

    const navigation = useNavigation(); // Hook for navigation

    const renderCardItem = ({ item }) => {
        const followUpDate = item.next_follow_up_date
            ? item.next_follow_up_date.split('T')[0].split(' ')[0]
            : 'Not set';

        return (
            <TouchableOpacity
                activeOpacity={0.88}
                className="bg-white rounded-3xl p-4 mb-3.5 border border-slate-200/80 shadow-sm"
                onPress={() => navigation.navigate('LeadRemark', { leadId: item.id, isAllData, isAssignedLeads, isTeamLeads })}
            >
                {/* Top Header: Initials Avatar + Name + Status Pill */}
                <View className="flex-row items-start justify-between gap-2.5 mb-3">
                    <View className="flex-row items-center gap-3 flex-1">
                        <View className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center">
                            <Text className="text-sm font-bold text-[#434AFA]">
                                {getLeadInitials(item.leads_name)}
                            </Text>
                        </View>
                        <View className="flex-1">
                            <Text className="text-[16px] font-bold text-slate-900" numberOfLines={1}>
                                {item.leads_name || 'No Name'}
                            </Text>
                            <View className="flex-row items-center gap-1 mt-0.5">
                                <Ionicons name="person-outline" size={12} color="#64748B" />
                                <Text className="text-xs font-medium text-slate-500" numberOfLines={1}>
                                    {item.contact_person || 'No contact person'}
                                </Text>
                            </View>
                        </View>
                    </View>
                    {renderStatusBadge(item.status)}
                </View>

                {/* Quick Highlight Chips: Phone & Follow-up */}
                <View className="flex-row flex-wrap gap-2 mb-2.5">
                    <View className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100">
                        <Ionicons name="call" size={13} color="#059669" />
                        <Text className="text-xs font-semibold text-emerald-800">
                            {item.contact_number || 'N/A'}
                        </Text>
                    </View>

                    <View className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100">
                        <Ionicons name="calendar" size={13} color="#D97706" />
                        <Text className="text-xs font-semibold text-amber-800">
                            {followUpDate}
                        </Text>
                    </View>
                </View>

                {/* Secondary Details: Email & Sales Person */}
                <View className="gap-1.5">
                    {!!item.email && (
                        <View className="flex-row items-center gap-2">
                            <Ionicons name="mail-outline" size={14} color="#94A3B8" />
                            <Text className="text-xs text-slate-600 flex-1" numberOfLines={1}>
                                {item.email}
                            </Text>
                        </View>
                    )}
                    {isAllData && item.user && (
                        <View className="flex-row items-center gap-2">
                            <Ionicons name="briefcase-outline" size={14} color="#94A3B8" />
                            <Text className="text-xs text-slate-600 flex-1" numberOfLines={1}>
                                Owner: <Text className="font-semibold text-slate-800">{item.user.name}</Text>
                            </Text>
                        </View>
                    )}
                </View>

                {/* Latest Remark Box */}
                {item.latest_remark && (
                    <View className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                        <View className="flex-row items-center gap-1.5 mb-1">
                            <Ionicons name="chatbubble-ellipses-outline" size={13} color="#434AFA" />
                            <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Latest Remark
                            </Text>
                        </View>
                        <Text className="text-[12.5px] text-slate-700 leading-4" numberOfLines={2}>
                            {item.latest_remark.remark}
                        </Text>
                    </View>
                )}

                {/* Card Footer */}
                <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-100">
                    <View className="flex-row items-center gap-1">
                        <Text className="text-xs font-semibold text-slate-400">View remarks</Text>
                        <Ionicons name="chevron-forward" size={13} color="#94A3B8" />
                    </View>

                    {!isAllData && !isAssignedLeads && !isTeamLeads && !isFollowup && (
                        <TouchableOpacity
                            className="flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100"
                            activeOpacity={0.8}
                            onPress={() => {
                                setSelectedLead(item);
                                setAssignModalVisible(true);
                            }}
                        >
                            <Ionicons name="person-add-outline" size={14} color="#434AFA" />
                            <Text className="text-xs font-bold text-[#434AFA]">Assign</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </TouchableOpacity>
        );
    };

    const renderTableItem = ({ item }) => (
        <TouchableOpacity
            style={styles.tableRow}
            onPress={() => navigation.navigate('LeadRemark', { leadId: item.id, isAllData, isAssignedLeads, isTeamLeads })}
        >
            {/* 1. Status */}
            <View style={[styles.tableCell, { width: 120, alignItems: 'center' }]}>
                {renderStatusBadge(item.status, true)}
            </View>
            
            {/* 2. Prospect */}
            <Text style={[styles.tableCell, { width: 150 }]} numberOfLines={1}>
                {item.prospectus?.prospectus_name || '-'}
            </Text>

            {/* 3. Remark */}
            <Text style={[styles.tableCell, { width: 200 }]} numberOfLines={1}>
                {item.latest_remark?.remark || '-'}
            </Text>

            {/* 4. Next Follow */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.next_follow_up_date ? item.next_follow_up_date.split('T')[0].split(' ')[0] : '-'}
            </Text>

            {/* 5. Lead */}
            <Text style={[styles.tableCell, { width: 150, fontWeight: '500' }]} numberOfLines={1}>
                {item.leads_name || '-'}
            </Text>

            {/* 6. Contact Person */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.contact_person || '-'}
            </Text>

            {/* 7. Contact No. */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.contact_number || '-'}
            </Text>

            {/* 8. State */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.state?.state_name || item.prospectus?.state?.state_name || '-'}
            </Text>

            {/* 9. City */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.city?.city_name || item.prospectus?.city?.city_name || '-'}
            </Text>

            {/* 10. Email */}
            <Text style={[styles.tableCell, { width: 180 }]} numberOfLines={1}>
                {item.email || '-'}
            </Text>

            {/* 11. Business */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.business_type?.business_name || item.prospectus?.business_type?.business_name || '-'}
            </Text>

            {/* 12. Source */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.lead_source?.source_name || '-'}
            </Text>

            {/* 13. Products */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.product?.product_name || '-'}
            </Text>

            {/* 14. Ticket */}
            <Text style={[styles.tableCell, { width: 100 }]} numberOfLines={1}>
                {item.ticket_value || '0'}
            </Text>

            {/* 15. Assigned To */}
            <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>
                {item.user?.name || item.assigned_to?.name || '-'}
            </Text>
        </TouchableOpacity>
    );

    const renderSummaryCards = () => {
        const stats = summaryStats || {};

        const cards = [
            { label: "Today's Follow Ups", key: 'today_followups', count: stats.today_followups ?? stats.todayfollowups ?? stats.today_followup ?? 0, color: '#434AFA', bg: '#EEF2FF', icon: 'calendar' },
            { label: 'Under Process', key: 'under_process', count: stats.under_process ?? stats.underprocess ?? 0, color: '#F59E0B', bg: '#FFFBEB', icon: 'pulse' },
            { label: 'Completed', key: 'today_completed', count: stats.today_completed ?? stats.todaycompleted ?? 0, color: '#10B981', bg: '#ECFDF5', icon: 'checkmark-done-circle' },
            { label: 'Pending', key: 'today_pending', count: stats.today_pending ?? stats.todaypending ?? 0, color: '#EF4444', bg: '#FEF2F2', icon: 'hourglass' },
            { label: 'New Leads', key: 'today_new', count: stats.today_new ?? stats.todaynew ?? 0, color: '#8B5CF6', bg: '#F5F3FF', icon: 'sparkles' },
        ];

        return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {cards.map((card) => {
                    const isSelected = activeFilterType === card.key;
                    return (
                        <TouchableOpacity
                            key={card.key}
                            style={[
                                styles.statsCardModern,
                                isSelected && { borderColor: card.color, borderWidth: 1.5 }
                            ]}
                            activeOpacity={0.85}
                            onPress={() => handleDashboardFilter(card.key)}
                        >
                            <View style={styles.statsCardTopRow}>
                                <View style={[styles.statsIcon, { backgroundColor: card.bg }]}>
                                    <Ionicons name={card.icon} size={18} color={card.color} />
                                </View>
                                {isSelected && (
                                    <View style={[styles.selectedDot, { backgroundColor: card.color }]} />
                                )}
                            </View>
                            <Text style={styles.statsCardCount}>
                                {card.count || 0}
                            </Text>
                            <Text style={styles.statsCardLabel} numberOfLines={1}>
                                {card.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        );
    };

    const renderStatusFilters = () => {
        const isAllActive = !activeStatusId && !activeFilterType;
        return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
                <TouchableOpacity
                    className={`px-4 py-2 rounded-full border ${
                        isAllActive
                            ? 'bg-[#434AFA] border-[#434AFA] shadow-sm'
                            : 'bg-white border-slate-200'
                    }`}
                    onPress={() => {
                        setActiveStatusId(null);
                        setActiveFilterType(null);
                        loadLeads(1, false, null, null, null);
                    }}
                >
                    <Text className={`text-xs font-bold ${isAllActive ? 'text-white' : 'text-slate-600'}`}>
                        All
                    </Text>
                </TouchableOpacity>
                {statusCounts.map((status) => {
                    const isActive = activeStatusId === status.id;
                    return (
                        <TouchableOpacity
                            key={status.id}
                            className={`flex-row items-center gap-1.5 px-3.5 py-2 rounded-full border ${
                                isActive
                                    ? 'bg-[#434AFA] border-[#434AFA] shadow-sm'
                                    : 'bg-white border-slate-200'
                            }`}
                            onPress={() => handleStatusFilter(status.id)}
                        >
                            <Text className={`text-xs font-semibold ${isActive ? 'text-white' : 'text-slate-700'}`}>
                                {status.status_name}
                            </Text>
                            <View className={`px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20' : 'bg-slate-100'}`}>
                                <Text className={`text-[10.5px] font-bold ${isActive ? 'text-white' : 'text-slate-600'}`}>
                                    {status.count}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        );
    };

    const renderHeaderContent = () => (
        <>
            <View style={{ marginBottom: 10, marginTop: 10, flexShrink: 0 }}>
                {renderSummaryCards()}
            </View>
            <View style={{ marginBottom: 10, flexShrink: 0 }}>
                {renderStatusFilters()}
            </View>
        </>
    );

    const renderTableHeader = () => (
        <View style={styles.tableHeader}>
            <View style={{ width: 120, alignItems: 'center' }}><Text style={styles.tableHeaderText}>Status</Text></View>
            <View style={{ width: 150 }}><Text style={styles.tableHeaderText}>Prospect</Text></View>
            <View style={{ width: 200 }}><Text style={styles.tableHeaderText}>Remark</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Next Follow</Text></View>
            <View style={{ width: 150 }}><Text style={styles.tableHeaderText}>Lead</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Contact Person</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Contact No.</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>State</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>City</Text></View>
            <View style={{ width: 180 }}><Text style={styles.tableHeaderText}>Email</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Business</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Source</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Products</Text></View>
            <View style={{ width: 100 }}><Text style={styles.tableHeaderText}>Ticket</Text></View>
            <View style={{ width: 120 }}><Text style={styles.tableHeaderText}>Assigned To</Text></View>
        </View>
    );

    const PaginationControls = () => (
        <View style={styles.paginationContainer}>
            <TouchableOpacity
                style={[styles.pageButton, pagination.current_page === 1 && styles.disabledButton]}
                disabled={pagination.current_page === 1 || loading}
                onPress={() => loadLeads(pagination.current_page - 1)}
            >
                <Ionicons name="chevron-back" size={20} color={pagination.current_page === 1 ? '#ccc' : '#333'} />
            </TouchableOpacity>

            <Text style={styles.pageInfoText}>
                Page {pagination.current_page} of {pagination.last_page}
            </Text>

            <TouchableOpacity
                style={[styles.pageButton, pagination.current_page === pagination.last_page && styles.disabledButton]}
                disabled={pagination.current_page === pagination.last_page || loading}
                onPress={() => loadLeads(pagination.current_page + 1)}
            >
                <Ionicons name="chevron-forward" size={20} color={pagination.current_page === pagination.last_page ? '#ccc' : '#333'} />
            </TouchableOpacity>
        </View>
    );

    const renderList = () => {
        if (viewMode === 'card') {
            return (
                <FlatList
                    data={leads}
                    renderItem={renderCardItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListHeaderComponent={renderHeaderContent}
                    ListFooterComponent={loading && !refreshing ? <ActivityIndicator size="small" color="#434AFA" style={{ margin: 20 }} /> : null}
                    ListEmptyComponent={!loading && <Text style={styles.emptyText}>No leads found.</Text>}
                />
            );
        } else {
            return (
                <View style={{ flex: 1 }}>
                    {renderHeaderContent()}
                    <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                        <View>
                            {renderTableHeader()}
                            <FlatList
                                data={leads}
                                renderItem={renderTableItem}
                                keyExtractor={(item) => item.id.toString()}
                                contentContainerStyle={{ paddingBottom: 20 }}
                                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
                                ListEmptyComponent={!loading && <Text style={styles.emptyText}>No leads found.</Text>}
                            />
                        </View>
                    </ScrollView>
                    {leads.length > 0 && <PaginationControls />}
                </View>
            );
        }
    };

    const hasActiveFilters = Object.keys(filters).length > 0;

    const FILTER_TITLES = {
        today_followups: "Today's Followups",
        under_process: 'Under Process',
        today_completed: 'Today Completed',
        today_pending: 'Today Pending',
        today_new: 'New Followups',
    };
    const baseTitle = isAllData
        ? 'All Data'
        : isAssignedLeads
            ? 'Assigned Leads'
            : isTeamLeads
                ? 'Team Leads'
                : isFollowup
                    ? 'Follow Up'
                    : 'Lead';
    const headerTitle =
        activeFilterType && FILTER_TITLES[activeFilterType]
            ? (isAllData || isTeamLeads
                ? `${baseTitle} • ${FILTER_TITLES[activeFilterType]}`
                : FILTER_TITLES[activeFilterType])
            : baseTitle;

    return (
        <View className="flex-1 bg-white">
            <Header title={headerTitle} />

            {/* Modern Search Bar, View Switcher & Filter Dock */}
            <View className="flex-row items-center gap-2.5 px-4 pt-3.5 pb-1">
                <View className="flex-1 flex-row items-center h-12 bg-white rounded-2xl border border-slate-200/80 px-3.5 shadow-sm">
                    <Ionicons name="search" size={18} color="#434AFA" />
                    <TextInput
                        className="flex-1 ml-2.5 text-[14px] text-slate-900 py-0"
                        placeholder="Search leads, phone, company..."
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        onSubmitEditing={handleSearch}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Ionicons name="close-circle" size={17} color="#CBD5E1" />
                        </TouchableOpacity>
                    )}
                </View>

                {/* View Toggles */}
                <View className="flex-row bg-white p-1 rounded-2xl border border-slate-200/80 shadow-sm">
                    <TouchableOpacity
                        className={`w-10 h-10 rounded-xl items-center justify-center ${viewMode === 'card' ? 'bg-[#434AFA]' : ''}`}
                        onPress={() => setViewMode('card')}
                    >
                        <Ionicons name="grid-outline" size={18} color={viewMode === 'card' ? '#FFFFFF' : '#64748B'} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        className={`w-10 h-10 rounded-xl items-center justify-center ${viewMode === 'table' ? 'bg-[#434AFA]' : ''}`}
                        onPress={() => setViewMode('table')}
                    >
                        <Ionicons name="list-outline" size={18} color={viewMode === 'table' ? '#FFFFFF' : '#64748B'} />
                    </TouchableOpacity>
                </View>

                {/* Filter Button */}
                <TouchableOpacity
                    className={`w-12 h-12 rounded-2xl border items-center justify-center shadow-sm relative ${
                        hasActiveFilters
                            ? 'bg-indigo-50 border-indigo-200'
                            : 'bg-white border-slate-200/80'
                    }`}
                    onPress={() => setFilterModalVisible(true)}
                >
                    <Ionicons name="options-outline" size={20} color={hasActiveFilters ? '#434AFA' : '#64748B'} />
                    {hasActiveFilters && (
                        <View className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#434AFA]" />
                    )}
                </TouchableOpacity>
            </View>

            {/* List / Table */}
            {renderList()}

            <AddLeadModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onAddProspect={() => setProspectModalVisible(true)}
            />
            <AddProspectModal visible={prospectModalVisible} onClose={() => setProspectModalVisible(false)} />

            <AssignLeadModal
                visible={assignModalVisible}
                onClose={() => setAssignModalVisible(false)}
                lead={selectedLead}
            />

            <LeadFilterModal
                visible={filterModalVisible}
                onClose={() => setFilterModalVisible(false)}
                filterOptions={filterOptions}
                currentFilters={filters}
                onApply={handleApplyFilters}
                onReset={handleResetFilters}
                isAllData={isAllData}
            />

            {/* Modern Floating Action Button */}
            {!isAssignedLeads && !isTeamLeads && !isFollowup && (
                <TouchableOpacity
                    className="absolute right-5 bottom-6 w-14 h-14 rounded-2xl bg-[#434AFA] items-center justify-center shadow-lg"
                    activeOpacity={0.85}
                    onPress={() => setModalVisible(true)}
                >
                    <Ionicons name="add" size={28} color="#FFFFFF" />
                </TouchableOpacity>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1, backgroundColor: '#FFFFFF',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        margin: 16,
        paddingHorizontal: 16,
        height: 50,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    searchInput: {
        flex: 1,
        marginLeft: 10,
        fontSize: 16,
        color: '#333',
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 80,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    leadName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1a1a1a',
    },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: '600',
    },
    cardBody: {
        gap: 8,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    icon: {
        marginRight: 8,
    },
    infoText: {
        fontSize: 14,
        color: '#555',
    },
    remarkContainer: {
        marginTop: 8,
        padding: 10,
        backgroundColor: '#F5F5F5',
        borderRadius: 8,
    },
    remarkLabel: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#666',
        marginBottom: 4,
    },
    remarkText: {
        fontSize: 14,
        color: '#444',
        fontStyle: 'italic',
    },
    emptyText: {
        textAlign: 'center',
        marginTop: 50,
        fontSize: 16,
        color: '#999',
    },
    fab: {
        position: 'absolute',
        bottom: 24,
        right: 24,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#434AFA',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#434AFA',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    actionButtonsContainer: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        marginBottom: 10,
        justifyContent: 'space-between',
        gap: 10,
    },
    actionButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    actionButtonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 14,
    },
    statsScroll: {
        marginBottom: 8,
    },
    statsCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 12,
        marginRight: 10,
        minWidth: 140,
        elevation: 2,
        borderWidth: 1,
        borderColor: 'transparent',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        height: 70,
    },
    statsIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statsCardModern: {
        width: 144,
        minHeight: 106,
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    statsCardTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    statsCardCount: {
        fontSize: 22,
        fontWeight: '700',
        color: '#0F172A',
    },
    statsCardLabel: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#64748B',
        marginTop: 2,
    },
    selectedDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    statsCount: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
    },
    statsLabel: {
        fontSize: 12,
        color: '#666',
        maxWidth: 90,
    },
    statusScroll: {
        marginBottom: 8,
    },
    statusPill: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#fff',
        marginRight: 8,
        borderWidth: 1,
        borderColor: '#ddd',
        elevation: 1,
    },
    activePill: {
        backgroundColor: '#EEF2FF',
        borderColor: '#434AFA',
    },
    statusPillText: {
        color: '#666',
        fontSize: 12,
        fontWeight: '600',
    },
    activePillText: {
        color: '#434AFA',
    },
    cardFooter: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
        alignItems: 'flex-end',
    },
    assignButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 8,
    },
    assignButtonText: {
        marginLeft: 6,
        color: '#434AFA',
        fontWeight: '600',
        fontSize: 14,
    },
    // Table Styles
    tableHeader: {
        flexDirection: 'row',
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#E5E7EB',
        borderBottomWidth: 1,
        borderBottomColor: '#ddd',
    },
    tableHeaderText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#666',
    },
    tableRow: {
        flexDirection: 'row',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        alignItems: 'center',
        backgroundColor: '#fff',
    },
    tableCell: {
        fontSize: 12,
        color: '#333',
        paddingRight: 4,
    },
    toggleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 10,
        backgroundColor: '#fff',
        borderRadius: 8,
        padding: 4,
    },
    toggleButton: {
        padding: 8,
        borderRadius: 6,
    },
    activeToggle: {
        backgroundColor: '#434AFA',
    },
    // Pagination Styles
    paginationContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 10,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
    pageButton: {
        padding: 10,
        backgroundColor: '#f9f9f9',
        borderRadius: 8,
        marginHorizontal: 10,
        borderWidth: 1,
        borderColor: '#eee',
    },
    disabledButton: {
        opacity: 0.5,
    },
    pageInfoText: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#333',
    },
    fab: {
        position: 'absolute',
        bottom: 24,
        right: 24,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#434AFA',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#434AFA',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
});

export default LeadScreen;