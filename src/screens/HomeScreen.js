import React, { useState, useCallback, useContext, useMemo, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    RefreshControl,
    Modal,
    Linking,
    TouchableOpacity,
    StatusBar,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import dayjs from 'dayjs';

import api from '../api/client';
import { fetchAttendanceStatus, fetchBirthdays, fetchHolidays } from '../store/slices/attendanceSlice';
import { fetchCreatedTasks, fetchAssignedTasks } from '../store/slices/taskSlice';
import { fetchPettyCashStats } from '../store/slices/pettyCashSlice';
import { fetchSubscriptions, fetchSubscriptionStats } from '../store/slices/subscriptionSlice';
import { fetchLeaveHistory, fetchLeaveApprovals } from '../store/slices/leaveSlice';
import { AuthContext } from '../navigation/AuthContext';

import WishThem from '../components/WishThem';
import UpcomingHolidays from '../components/UpcomingHolidays';
import Header from '../components/Header';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../theme';

const CARD_DOTS = Array.from({ length: 24 });

export default function HomeScreen({ navigation }) {
    const dispatch = useDispatch();

    // Existing Redux slices
    const { loading, birthdays, holidays, status: attendanceStatus, cycles } = useSelector(state => state.attendance);
    const { createdTasks = [], assignedTasks = [] } = useSelector(state => state.task || {});
    const { stats: pettyCashStats = {} } = useSelector(state => state.pettyCash || {});
    const { subscriptions = [] } = useSelector(state => state.subscription || {});
    const { leaveHistory = [], approvals: leaveApprovals = [] } = useSelector(state => state.leave || {});
    const { versionMismatch, user: reduxUser } = useSelector(state => state.auth);

    const { user, permissions = [], featureFlags = {} } = useContext(AuthContext);
    const activeUser = user || reduxUser;
    const activePermissions = useMemo(
        () => (permissions && permissions.length > 0 ? permissions : (activeUser?.permissions || [])),
        [permissions, activeUser]
    );
    const activeFeatureFlags = useMemo(
        () => (featureFlags && Object.keys(featureFlags).length > 0 ? featureFlags : (activeUser?.feature_flags || {})),
        [featureFlags, activeUser]
    );

    const isAdmin = useMemo(
        () => (activeUser?.role_name?.toLowerCase() === 'admin') || (Number(activeUser?.role_id) === 1),
        [activeUser]
    );
    const hasPermission = useCallback(
        (perm) => isAdmin || !perm || activePermissions.includes(perm),
        [isAdmin, activePermissions]
    );

    const canViewTeamDash = isAdmin || Boolean(activeUser?.has_subordinates) || hasPermission('sales.teamleads') || hasPermission('sales.calling.team');
    const canViewSales = activeFeatureFlags.is_sales_enabled !== false && (isAdmin || hasPermission('sales.myleads') || hasPermission('sales.alldata') || hasPermission('sales.teamleads'));
    const canViewCalling = activeFeatureFlags.is_tally_calling_enabled !== false && (isAdmin || hasPermission('sales.calling.my') || hasPermission('sales.calling.all') || hasPermission('sales.calling.team'));
    const canViewTasks = activeFeatureFlags.is_task_reminders_enabled !== false;
    const canViewSubscriptions = activeFeatureFlags.is_subscription_enabled !== false && hasPermission('subscription.view');
    const canViewPettyCash = activeFeatureFlags.is_petty_cash_enable !== false;
    const canViewApprovals = isAdmin || Boolean(activeUser?.is_manager) || Boolean(activeUser?.has_subordinates) || activePermissions.some(p => p.includes('approve') || p.includes('unlock'));
    const canViewAttendance = activeFeatureFlags.is_attendance_enabled !== false;

    // UI-only local state matching app-design/dashboard.html controls
    const [dashTab, setDashTab] = useState('my'); // 'my' | 'teams'
    const [taskTab, setTaskTab] = useState('toMe'); // 'byMe' | 'toMe'
    const [calDate, setCalDate] = useState(dayjs());
    const [pcPeriodLabel] = useState('This Month');

    // Live dashboard metrics fetched from existing mobile API endpoints
    const [leadStats, setLeadStats] = useState({});
    const [statusCounts, setStatusCounts] = useState([]);
    const [callingTotal, setCallingTotal] = useState(0);
    const [callingTodayTotal, setCallingTodayTotal] = useState(0);
    const [followupTotal, setFollowupTotal] = useState(0);
    const [teamAttendanceSummary, setTeamAttendanceSummary] = useState(null);
    const [pendingWorklogCount, setPendingWorklogCount] = useState(0);
    const [callingPlotWidth, setCallingPlotWidth] = useState(260);

    // Reset cached dashboard stats and default tab when logged-in user changes
    useEffect(() => {
        setLeadStats({});
        setStatusCounts([]);
        setCallingTotal(0);
        setCallingTodayTotal(0);
        setFollowupTotal(0);
        setTeamAttendanceSummary(null);
        setPendingWorklogCount(0);
        if (!canViewTeamDash && dashTab === 'teams') {
            setDashTab('my');
        }
    }, [activeUser?.id, canViewTeamDash, dashTab]);

    const fetchLeadDashboardData = useCallback(async (tabMode = dashTab) => {
        const isTeam = tabMode === 'teams' && canViewTeamDash;
        const useAllLeads = !isTeam && !hasPermission('sales.myleads') && hasPermission('sales.alldata');
        const statsEndpoint = isTeam ? '/leads/team-stats' : (useAllLeads ? '/leads/all-stats' : '/leads/stats');
        const statusEndpoint = isTeam ? '/leads/team-status-counts' : (useAllLeads ? '/leads/all-status-counts' : '/leads/status-counts');
        const callingEndpoint = isTeam
            ? '/calling/team-calls'
            : (hasPermission('sales.calling.my') ? '/calling/my-calls' : '/calling/all');

        if (canViewSales) {
            try {
                const [statsRes, statusRes, followupRes] = await Promise.all([
                    api.get(statsEndpoint).catch(() => null),
                    api.get(statusEndpoint).catch(() => null),
                    !isTeam ? api.get('/leads/followup-leads', { params: { page: 1, per_page: 1 } }).catch(() => null) : Promise.resolve(null),
                ]);
                let rawStats = statsRes?.data?.data || statsRes?.data?.stats || statsRes?.data?.team_stats || statsRes?.data;
                let rawStatus = statusRes?.data?.data || statusRes?.data?.status_counts || statusRes?.data;

                // If Admin has no direct subordinates, team-stats may be 0; fallback to all-stats
                if (isTeam && isAdmin && (!rawStats || Number(rawStats.all_leads ?? rawStats.total_leads ?? 0) === 0)) {
                    const [allStatsRes, allStatusRes] = await Promise.all([
                        api.get('/leads/all-stats').catch(() => null),
                        api.get('/leads/all-status-counts').catch(() => null),
                    ]);
                    const fallbackStats = allStatsRes?.data?.data || allStatsRes?.data?.stats || allStatsRes?.data;
                    const fallbackStatus = allStatusRes?.data?.data || allStatusRes?.data?.status_counts || allStatusRes?.data;
                    if (fallbackStats && typeof fallbackStats === 'object' && !Array.isArray(fallbackStats)) {
                        rawStats = fallbackStats;
                    }
                    if (Array.isArray(fallbackStatus)) {
                        rawStatus = fallbackStatus;
                    }
                }

                if (rawStats && typeof rawStats === 'object' && !Array.isArray(rawStats)) {
                    setLeadStats(rawStats);
                } else {
                    setLeadStats({});
                }
                if (Array.isArray(rawStatus)) {
                    setStatusCounts(rawStatus);
                } else {
                    setStatusCounts([]);
                }

                const fTotal = followupRes?.data?.total ?? followupRes?.data?.data?.total ?? followupRes?.data?.pagination?.total;
                if (fTotal !== undefined) {
                    setFollowupTotal(Number(fTotal) || 0);
                }
            } catch (err) {
                // Non-blocking
            }
        }

        if (canViewCalling) {
            try {
                const [callingRes, todaysRes] = await Promise.all([
                    api.get(callingEndpoint, { params: { page: 1, per_page: 1 } }).catch(() => null),
                    api.get('/calling/todays-calls', { params: { page: 1, per_page: 1 } }).catch(() => null),
                ]);
                const totalCalls = callingRes?.data?.total ?? callingRes?.data?.data?.total ?? callingRes?.data?.pagination?.total;
                setCallingTotal(totalCalls !== undefined ? (Number(totalCalls) || 0) : 0);
                const todayCalls = todaysRes?.data?.total ?? todaysRes?.data?.data?.total ?? todaysRes?.data?.pagination?.total;
                setCallingTodayTotal(todayCalls !== undefined ? (Number(todayCalls) || 0) : 0);
            } catch (err) {
                // Non-blocking
            }
        }
    }, [dashTab, canViewTeamDash, canViewSales, canViewCalling, hasPermission, isAdmin]);

    const loadData = useCallback(() => {
        if (!activeUser) return;
        if (canViewAttendance) {
            dispatch(fetchAttendanceStatus());
            dispatch(fetchLeaveHistory());
            if (isAdmin || canViewTeamDash || hasPermission('attendance.report')) {
                api.get('/attendance/report/date-wise', { params: { date: dayjs().format('YYYY-MM-DD') } })
                    .then(res => {
                        const summary = res?.data?.summary || res?.data?.data?.summary || {};
                        const rows = Array.isArray(res?.data?.data?.data)
                            ? res.data.data.data
                            : (Array.isArray(res?.data?.data) ? res.data.data : []);
                        const punchedInRows = rows.filter(r => {
                            const st = String(r.status || '').toLowerCase();
                            return (r.first_in && r.first_in !== '-') || st.includes('present') || st === 'p' || st === 'full day';
                        }).length;
                        const inOfficeRows = rows.filter(r =>
                            Number(r.office_hours || 0) > 0 || (r.first_in && r.first_in !== '-' && (!r.last_out || r.last_out === '-'))
                        ).length;
                        const inFieldRows = rows.filter(r => Number(r.field_hours || 0) > 0).length;
                        const absentRows = rows.filter(r => {
                            const st = String(r.status || '').toLowerCase();
                            return st.includes('absent') || st === 'a';
                        }).length;
                        const summaryPresent = Number(summary.present ?? summary.total_present ?? 0);
                        setTeamAttendanceSummary({
                            ...summary,
                            present: Math.max(summaryPresent, punchedInRows),
                            office_present: Math.max(inOfficeRows, punchedInRows, summaryPresent),
                            field_present: inFieldRows,
                            total_users: Number(summary.total_users ?? rows.length ?? 0),
                            absent: Math.max(Number(summary.absent ?? 0), absentRows),
                        });
                    })
                    .catch(() => { });
            }
        }
        dispatch(fetchBirthdays());
        dispatch(fetchHolidays());
        if (canViewTasks) {
            dispatch(fetchCreatedTasks());
            dispatch(fetchAssignedTasks());
        }
        if (canViewPettyCash) {
            dispatch(fetchPettyCashStats());
        }
        if (canViewSubscriptions) {
            dispatch(fetchSubscriptions({ page: 1, per_page: 5 }));
            dispatch(fetchSubscriptionStats());
        }
        if (canViewApprovals) {
            dispatch(fetchLeaveApprovals());
            api.get('/worklog/pending-approvals', { params: { page: 1, per_page: 1 } })
                .then(res => {
                    const total = res?.data?.total ?? res?.data?.data?.total ?? (Array.isArray(res?.data?.data) ? res.data.data.length : undefined);
                    if (total !== undefined) {
                        setPendingWorklogCount(Number(total) || 0);
                    }
                })
                .catch(() => { });
        }
        if (canViewSales || canViewCalling) {
            fetchLeadDashboardData(dashTab);
        }
    }, [
        activeUser,
        dispatch,
        fetchLeadDashboardData,
        dashTab,
        canViewAttendance,
        canViewTasks,
        canViewPettyCash,
        canViewSubscriptions,
        canViewApprovals,
        canViewSales,
        canViewCalling,
        isAdmin,
        canViewTeamDash,
        hasPermission,
    ]);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [loadData])
    );

    const handleTabSwitch = (nextTab) => {
        if (nextTab === 'teams' && !canViewTeamDash) return;
        setDashTab(nextTab);
        fetchLeadDashboardData(nextTab);
    };

    const handleUpdate = () => {
        Linking.openURL('https://app.workorio.com/download');
    };

    const wishes = useMemo(() => {
        return (birthdays || []).map((b, index) => ({
            id: b.id || index,
            name: b.name,
            type: "B'DAY",
            dob: b.dob,
            image: b.image,
        }));
    }, [birthdays]);

    const firstName = activeUser?.name ? activeUser.name.trim().split(/\s+/)[0] : '';

    // 6 Sales Intelligence KPI Cards
    const salesKpiCards = [
        {
            key: 'followups',
            label: "Today's Followups",
            value: Number(leadStats.today_followups ?? leadStats.todayfollowups ?? leadStats.today_followup ?? 0) || followupTotal,
            pill: 'Scheduled',
            icon: 'call-outline',
            iconBg: '#F97316',
            pillBg: '#FFF7ED',
            pillText: '#C2410C',
            pillBorder: '#FFEDD5',
            route: 'followup',
        },
        {
            key: 'underprocess',
            label: 'Under Process',
            value: leadStats.under_process ?? leadStats.underprocess ?? 0,
            pill: 'In Pipeline',
            icon: 'pulse-outline',
            iconBg: '#10B981',
            pillBg: '#ECFDF5',
            pillText: '#047857',
            pillBorder: '#D1FAE5',
            route: 'myleads',
        },
        {
            key: 'completed',
            label: 'Today Completed',
            value: leadStats.today_completed ?? leadStats.todaycompleted ?? 0,
            pill: 'Done Today',
            icon: 'checkmark-circle-outline',
            iconBg: '#2563EB',
            pillBg: '#EFF6FF',
            pillText: '#1D4ED8',
            pillBorder: '#DBEAFE',
            route: 'myleads',
        },
        {
            key: 'pending',
            label: 'Today Pending',
            value: leadStats.today_pending ?? leadStats.todaypending ?? 0,
            pill: 'Action Due',
            icon: 'calendar-outline',
            iconBg: '#8B5CF6',
            pillBg: '#F5F3FF',
            pillText: '#6D28D9',
            pillBorder: '#EDE9FE',
            route: 'followup',
        },
        {
            key: 'new',
            label: 'New Followups',
            value: leadStats.today_new ?? leadStats.todaynew ?? 0,
            pill: 'Fresh',
            icon: 'person-add-outline',
            iconBg: '#EF4444',
            pillBg: '#FEF2F2',
            pillText: '#B91C1C',
            pillBorder: '#FEE2E2',
            route: 'myleads',
        },
        {
            key: 'all',
            label: 'All Leads',
            value: leadStats.all_leads ?? leadStats.allleads ?? leadStats.total_leads ?? 0,
            pill: 'Total',
            icon: 'funnel-outline',
            iconBg: '#434AFA',
            pillBg: '#EEF2FF',
            pillText: '#434AFA',
            pillBorder: '#E0E7FF',
            route: 'myleads',
        },
    ];

    const callingSeries = [
        { label: 'Followups', val: Number(leadStats.today_followups ?? leadStats.todayfollowups ?? 0) },
        { label: 'In Process', val: Number(leadStats.under_process ?? leadStats.underprocess ?? 0) },
        { label: 'Completed', val: Number(leadStats.today_completed ?? leadStats.todaycompleted ?? 0) },
        { label: 'Pending', val: Number(leadStats.today_pending ?? leadStats.todaypending ?? 0) },
        { label: 'New', val: Number(callingTodayTotal || leadStats.today_new || leadStats.todaynew || 0) },
    ];
    const maxCallingVal = Math.max(10, ...callingSeries.map(item => item.val));

    // Team Attendance Today metrics (count-based from /attendance/report/date-wise)
    const officeCount = teamAttendanceSummary
        ? Number(teamAttendanceSummary.office_present ?? teamAttendanceSummary.present ?? 0)
        : (cycles?.office_cycles ?? (attendanceStatus?.office?.can_end ? 1 : 0));
    const fieldCount = teamAttendanceSummary
        ? Number(teamAttendanceSummary.field_present ?? 0)
        : (cycles?.field_cycles ?? 0);
    const presentCount = teamAttendanceSummary
        ? Number(teamAttendanceSummary.present ?? 0)
        : (officeCount > 0 || fieldCount > 0 ? 1 : 0);
    const totalTeamUsers = teamAttendanceSummary ? Number(teamAttendanceSummary.total_users ?? 0) : 0;
    const absentCount = teamAttendanceSummary ? Number(teamAttendanceSummary.absent ?? 0) : 0;

    // Lead Source Breakdown (sorted by highest count so top statuses like Close Won / Close Lost appear)
    const sortedStatusCounts = useMemo(() => {
        return [...statusCounts].sort(
            (a, b) => (Number(b.count ?? b.total ?? 0)) - (Number(a.count ?? a.total ?? 0))
        );
    }, [statusCounts]);
    const totalBreakdownLeads = sortedStatusCounts.reduce((sum, s) => sum + (Number(s.count ?? s.total) || 0), 0);
    const breakdownColors = ['#434AFA', '#10B981', '#F97316', '#8B5CF6', '#2563EB', '#EF4444'];

    // Tasks
    const displayedTasks = taskTab === 'byMe' ? createdTasks : assignedTasks;

    // Calendar Grid
    const calendarDays = useMemo(() => {
        const startOfMonth = calDate.startOf('month');
        const daysInMonth = calDate.daysInMonth();
        const startWeekday = startOfMonth.day();
        const cells = [];
        for (let i = 0; i < startWeekday; i++) {
            cells.push(null);
        }
        for (let d = 1; d <= daysInMonth; d++) {
            cells.push(d);
        }
        return cells;
    }, [calDate]);

    const isCurrentMonth = calDate.isSame(dayjs(), 'month');
    const todayDateNum = dayjs().date();

    return (
        <View className="flex-1 bg-[#EEF4FF]">
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

            {/* Soft Pastel Glassmorphism Gradient Mesh Background */}
            <View className="absolute inset-0 overflow-hidden" pointerEvents="none">
                <View className="absolute -top-12 -left-20 w-80 h-80 rounded-full bg-blue-400/20" />
                <View className="absolute top-16 -right-24 w-72 h-72 rounded-full bg-purple-400/20" />
                <View className="absolute top-72 left-10 w-64 h-64 rounded-full bg-cyan-300/15" />
                <View className="absolute top-[540px] -right-16 w-72 h-72 rounded-full bg-emerald-300/15" />
                <View className="absolute bottom-10 -left-16 w-80 h-80 rounded-full bg-sky-300/20" />
                <View className="absolute -bottom-16 -right-16 w-72 h-72 rounded-full bg-violet-300/15" />
            </View>

            <Header title="Dashboard" subtitle={dayjs().format('dddd, MMMM D')} />

            <ScrollView
                className="flex-1"
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={loading}
                        onRefresh={loadData}
                        colors={[COLORS.primary]}
                    />
                }
            >
                {/* 1. Welcome Section + Date/Time Container */}
                <View className="px-4 pt-5 pb-2">
                    <Text className="text-[22px] font-bold text-zinc-950 tracking-tight" numberOfLines={1}>
                        Welcome back{firstName ? `, ${firstName}` : ''}! 👋
                    </Text>
                    <Text className="text-[13.5px] text-zinc-500 mt-1">
                        Here is your business overview for today.
                    </Text>

                    <View className="flex-row items-center justify-between mt-3.5 px-3.5 py-2.5 rounded-2xl bg-white/85 border border-white/95">
                        <View className="flex-row items-center gap-2">
                            <Ionicons name="calendar-outline" size={15} color="#434AFA" />
                            <Text className="text-[12.5px] font-semibold text-zinc-900">
                                {dayjs().format('dddd, DD MMM YYYY')}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                            <Ionicons name="time-outline" size={15} color="#71717A" />
                            <Text className="text-[12.5px] font-medium text-zinc-500">
                                {dayjs().format('hh:mm A')}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* 2. Dashboard Tabs + Quick Timesheet Pill */}
                <View className="px-4 mt-3 gap-2.5">
                    <View className="flex-row bg-white/80 p-1 rounded-2xl border border-white">
                        <TouchableOpacity
                            className={`flex-1 py-2.5 rounded-xl items-center ${dashTab === 'my' ? 'bg-white' : 'bg-transparent'
                                }`}
                            onPress={() => handleTabSwitch('my')}
                            activeOpacity={0.8}
                        >
                            <Text
                                className={`text-[13px] font-semibold ${dashTab === 'my' ? 'text-zinc-950' : 'text-zinc-500'
                                    }`}
                            >
                                My Dashboard
                            </Text>
                        </TouchableOpacity>

                        {canViewTeamDash && (
                            <TouchableOpacity
                                className={`flex-1 py-2.5 rounded-xl items-center ${dashTab === 'teams' ? 'bg-white' : 'bg-transparent'
                                    }`}
                                onPress={() => handleTabSwitch('teams')}
                                activeOpacity={0.8}
                            >
                                <Text
                                    className={`text-[13px] font-semibold ${dashTab === 'teams' ? 'text-zinc-950' : 'text-zinc-500'
                                        }`}
                                >
                                    Teams Dashboard
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <TouchableOpacity
                        className="flex-row items-center self-start gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 border border-white"
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('worklog')}
                    >
                        <Ionicons name="document-text-outline" size={14} color="#434AFA" />
                        <Text className="text-xs font-semibold text-zinc-900">Quick Timesheet</Text>
                    </TouchableOpacity>
                </View>

                {/* 3. Sales Intelligence */}
                {canViewSales && (
                    <View className="px-4 mt-5">
                        <View className="mb-3.5">
                            <Text className="text-[17px] font-bold text-zinc-950 tracking-tight">
                                Sales Intelligence
                            </Text>
                            <Text className="text-[12.5px] text-zinc-500 mt-0.5">
                                Real-time performance metrics for your sales pipeline.
                            </Text>
                        </View>

                        <View className="flex-row flex-wrap justify-between gap-y-3">
                            {salesKpiCards.map((item) => (
                                <TouchableOpacity
                                    key={item.key}
                                    style={styles.kpiCard}
                                    className="bg-white/85 border border-white rounded-[20px] p-4 min-h-[132px] justify-between overflow-hidden"
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate(item.route)}
                                >
                                    {/* Subtle Dotted Background Texture */}
                                    <View style={styles.cardDotGrid} pointerEvents="none">
                                        {CARD_DOTS.map((_, idx) => (
                                            <View key={idx} style={styles.cardDot} />
                                        ))}
                                    </View>

                                    <View className="flex-row items-start justify-between gap-2">
                                        <Text className="flex-1 text-[12.5px] font-medium text-zinc-500 leading-4" numberOfLines={2}>
                                            {item.label}
                                        </Text>
                                        <View style={[styles.scIcon, { backgroundColor: item.iconBg }]}>
                                            <Ionicons name={item.icon} size={18} color="#FFFFFF" />
                                        </View>
                                    </View>

                                    <Text className="text-[28px] font-bold text-zinc-950 tracking-tight my-1.5">
                                        {item.value}
                                    </Text>

                                    <View className="flex-row items-center justify-between gap-1.5">
                                        <View
                                            style={[
                                                styles.scPill,
                                                { backgroundColor: item.pillBg, borderColor: item.pillBorder },
                                            ]}
                                        >
                                            <Text style={[styles.scPillText, { color: item.pillText }]}>
                                                {item.pill}
                                            </Text>
                                        </View>
                                        <Ionicons name="arrow-forward" size={14} color="#A1A1AA" />
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                {/* 4. Tele-Calling Status */}
                {canViewCalling && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-start justify-between mb-3.5 gap-2">
                                <View className="flex-1">
                                    <Text className="text-[15.5px] font-bold text-zinc-950">Tele-Calling Status</Text>
                                    <Text className="text-xs text-zinc-500 mt-0.5">
                                        Daily calling activity and follow-up tracking
                                    </Text>
                                </View>
                                <View className="flex-row items-center gap-1.5">
                                    <View className="w-2 h-2 rounded-full bg-violet-600" />
                                    <Text className="text-[11.5px] font-semibold text-zinc-500">Calling Activity</Text>
                                </View>
                            </View>

                            {/* Line/Dot Chart matching #callingChart */}
                            <View style={styles.lineChartBox}>
                                <View style={styles.yAxisCol}>
                                    {[
                                        maxCallingVal,
                                        Math.round(maxCallingVal * 0.75),
                                        Math.round(maxCallingVal * 0.5),
                                        Math.round(maxCallingVal * 0.25),
                                        0,
                                    ].map((tick, idx) => (
                                        <Text key={`${tick}_${idx}`} style={styles.yAxisText}>{tick}</Text>
                                    ))}
                                </View>

                                <View
                                    style={styles.plotArea}
                                    onLayout={(e) => {
                                        const w = e?.nativeEvent?.layout?.width;
                                        if (w && Math.abs(w - callingPlotWidth) > 2) {
                                            setCallingPlotWidth(w);
                                        }
                                    }}
                                >
                                    <View style={styles.plotGrid}>
                                        {[0, 1, 2, 3, 4].map((tick) => (
                                            <View key={tick} style={styles.gridLine} />
                                        ))}
                                    </View>

                                    <View style={styles.lineBaseline} />

                                    {/* Connected Line Segments */}
                                    {callingSeries.map((pt, idx) => {
                                        if (idx >= callingSeries.length - 1) return null;
                                        const nextPt = callingSeries[idx + 1];
                                        const colW = callingPlotWidth / callingSeries.length;
                                        const x1 = (idx + 0.5) * colW;
                                        const x2 = (idx + 1.5) * colW;
                                        const y1 = 10 + Math.round((pt.val / maxCallingVal) * 86);
                                        const y2 = 10 + Math.round((nextPt.val / maxCallingVal) * 86);
                                        const dx = x2 - x1;
                                        const dy = y2 - y1;
                                        const len = Math.sqrt(dx * dx + dy * dy);
                                        const angleDeg = (-Math.atan2(dy, dx) * 180) / Math.PI;
                                        const midX = (x1 + x2) / 2;
                                        const midY = (y1 + y2) / 2;
                                        return (
                                            <View
                                                key={`seg_${pt.label}`}
                                                pointerEvents="none"
                                                style={{
                                                    position: 'absolute',
                                                    left: midX - len / 2,
                                                    bottom: midY - 1,
                                                    width: len,
                                                    height: 2.5,
                                                    backgroundColor: '#434AFA',
                                                    transform: [{ rotate: `${angleDeg}deg` }],
                                                    zIndex: 2,
                                                }}
                                            />
                                        );
                                    })}

                                    <View style={styles.pointsRow}>
                                        {callingSeries.map((pt) => {
                                            const areaHeight = 10 + Math.round((pt.val / maxCallingVal) * 86);
                                            return (
                                                <View key={pt.label} style={[styles.pointCol, { justifyContent: 'flex-end', alignItems: 'center' }]}>
                                                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#434AFA', marginBottom: 4 }}>
                                                        {pt.val}
                                                    </Text>
                                                    <View
                                                        style={{
                                                            width: '100%',
                                                            height: areaHeight,
                                                            backgroundColor: 'rgba(67, 74, 250, 0.11)',
                                                            alignItems: 'center',
                                                        }}
                                                    >
                                                        <View
                                                            style={{
                                                                width: 9,
                                                                height: 9,
                                                                borderRadius: 5,
                                                                backgroundColor: '#434AFA',
                                                                borderWidth: 2,
                                                                borderColor: '#FFFFFF',
                                                                marginTop: -4.5,
                                                                zIndex: 3,
                                                            }}
                                                        />
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            </View>

                            <View style={styles.xAxisRow}>
                                {callingSeries.map((pt) => (
                                    <Text key={pt.label} style={styles.barXLabel} numberOfLines={1}>
                                        {pt.label}
                                    </Text>
                                ))}
                            </View>

                            <View className="flex-row flex-wrap justify-between gap-y-2">
                                {[
                                    { lbl: 'Followups', val: callingSeries[0].val },
                                    { lbl: 'In Process', val: callingSeries[1].val },
                                    { lbl: 'Completed', val: callingSeries[2].val },
                                    { lbl: 'Pending', val: callingSeries[3].val },
                                    { lbl: 'New', val: callingSeries[4].val },
                                    { lbl: 'All Leads', val: callingTotal },
                                ].map((chip) => (
                                    <TouchableOpacity
                                        key={chip.lbl}
                                        style={styles.tcMetricChip}
                                        className="bg-white/80 border border-slate-200/80 rounded-xl py-2 px-2 items-center"
                                        activeOpacity={0.75}
                                        onPress={() => navigation.navigate(
                                            dashTab === 'teams' && canViewTeamDash
                                                ? 'calling.team'
                                                : (hasPermission('sales.calling.my') ? 'calling.my' : 'calling.all')
                                        )}
                                    >
                                        <Text className="text-base font-bold text-zinc-950">{chip.val}</Text>
                                        <Text className="text-[10.5px] font-semibold text-zinc-500 mt-0.5" numberOfLines={1}>{chip.lbl}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    </View>
                )}

                {/* 5. Team Attendance Today */}
                {canViewAttendance && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">
                                    {canViewTeamDash ? 'Team Attendance Today' : 'My Attendance Today'}
                                </Text>
                                <TouchableOpacity onPress={() => navigation.navigate('attendance')}>
                                    {/* <Text className="text-xs font-semibold text-brand-indigo">View All →</Text> */}
                                </TouchableOpacity>
                            </View>

                            <View className="flex-row items-center gap-3">
                                <View className="items-center justify-center">
                                    <View
                                        style={[
                                            styles.attDonutRing,
                                            {
                                                borderTopColor: '#10B981',
                                                borderRightColor: '#10B981',
                                                borderBottomColor: absentCount > 0 ? '#EF4444' : '#10B981',
                                                borderLeftColor: fieldCount > 0 ? '#F59E0B' : (absentCount > 0 ? '#EF4444' : '#E2E8F0'),
                                            },
                                        ]}
                                    >
                                        <Text className="text-xl font-bold text-zinc-950">{presentCount}</Text>
                                        <Text className="text-[10px] font-semibold text-zinc-500">
                                            {totalTeamUsers > 0 ? `of ${totalTeamUsers} Present` : 'Present Today'}
                                        </Text>
                                    </View>
                                </View>

                                <View className="flex-1 gap-1.5 bg-white/75 border border-slate-200/80 rounded-xl p-2.5">
                                    <View className="flex-row items-center justify-between">
                                        <View className="flex-row items-center gap-1.5">
                                            <View className="w-2 h-2 rounded-full bg-emerald-500" />
                                            <Text className="text-xs font-medium text-zinc-700">In Office</Text>
                                        </View>
                                        <Text className="text-xs font-bold text-zinc-950">{officeCount}</Text>
                                    </View>
                                    <View className="flex-row items-center justify-between">
                                        <View className="flex-row items-center gap-1.5">
                                            <View className="w-2 h-2 rounded-full bg-blue-600" />
                                            <Text className="text-xs font-medium text-zinc-700">Remote</Text>
                                        </View>
                                        <Text className="text-xs font-bold text-zinc-950">0</Text>
                                    </View>
                                    <View className="flex-row items-center justify-between">
                                        <View className="flex-row items-center gap-1.5">
                                            <View className="w-2 h-2 rounded-full bg-amber-500" />
                                            <Text className="text-xs font-medium text-zinc-700">In Field</Text>
                                        </View>
                                        <Text className="text-xs font-bold text-zinc-950">{fieldCount}</Text>
                                    </View>
                                    <View className="flex-row items-center justify-between">
                                        <View className="flex-row items-center gap-1.5">
                                            <View className="w-2 h-2 rounded-full bg-violet-500" />
                                            <Text className="text-xs font-medium text-zinc-700">WFH</Text>
                                        </View>
                                        <Text className="text-xs font-bold text-zinc-950">0</Text>
                                    </View>
                                </View>

                                <View className="w-[68px] py-3 px-2 rounded-xl bg-red-50/90 border border-red-100 items-center justify-center gap-0.5">
                                    <Ionicons name="people-outline" size={20} color="#EF4444" />
                                    <Text className="text-lg font-bold text-red-700">{absentCount}</Text>
                                    <Text className="text-[11px] font-semibold text-red-700">Absent</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* 6. Lead Source Breakdown */}
                {canViewSales && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Lead Source Breakdown</Text>
                                {/* <Ionicons name="ellipsis-horizontal" size={18} color={COLORS.textMuted} /> */}
                            </View>

                            <View className="flex-row items-center gap-4">
                                <View
                                    style={[
                                        styles.leadDonutRing,
                                        sortedStatusCounts.length > 0 && {
                                            borderTopColor: breakdownColors[0],
                                            borderRightColor: breakdownColors[1 % breakdownColors.length],
                                            borderBottomColor: breakdownColors[2 % breakdownColors.length],
                                            borderLeftColor: breakdownColors[3 % breakdownColors.length],
                                        },
                                    ]}
                                >
                                    <Text className="text-lg font-bold text-zinc-950">{totalBreakdownLeads}</Text>
                                    <Text className="text-[10.5px] font-semibold text-zinc-500">Leads</Text>
                                </View>

                                <View className="flex-1 gap-1.5">
                                    {sortedStatusCounts.length > 0 ? (
                                        sortedStatusCounts.slice(0, 8).map((item, idx) => (
                                            <View key={item.id || idx} className="flex-row items-center justify-between">
                                                <View className="flex-row items-center gap-1.5 flex-1 mr-2">
                                                    <View
                                                        style={[
                                                            styles.legendDot,
                                                            { backgroundColor: breakdownColors[idx % breakdownColors.length] },
                                                        ]}
                                                    />
                                                    <Text className="text-xs font-medium text-zinc-700" numberOfLines={1}>
                                                        {item.status_name || item.name || 'Status'}
                                                    </Text>
                                                </View>
                                                <Text className="text-xs font-bold text-zinc-950">{item.count ?? item.total ?? 0}</Text>
                                            </View>
                                        ))
                                    ) : (
                                        <Text className="text-xs text-zinc-500">No lead breakdown data yet</Text>
                                    )}
                                </View>
                            </View>

                            {totalBreakdownLeads > 0 && sortedStatusCounts.length > 0 && (
                                <View style={{ marginTop: 12, height: 8, width: '100%', borderRadius: 999, backgroundColor: '#F1F5F9', overflow: 'hidden', flexDirection: 'row' }}>
                                    {sortedStatusCounts.slice(0, 8).map((item, idx) => {
                                        const cnt = Number(item.count ?? item.total ?? 0);
                                        const pct = Math.max(0, (cnt / totalBreakdownLeads) * 100);
                                        if (pct <= 0) return null;
                                        return (
                                            <View
                                                key={item.id || idx}
                                                style={{
                                                    width: `${pct}%`,
                                                    backgroundColor: breakdownColors[idx % breakdownColors.length],
                                                }}
                                            />
                                        );
                                    })}
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* 7. Task Card */}
                {canViewTasks && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Task</Text>
                                <TouchableOpacity onPress={() => navigation.navigate('all-tasks.index')}>
                                    <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                </TouchableOpacity>
                            </View>

                            <View className="flex-row bg-zinc-100/90 p-1 rounded-xl mb-3.5">
                                <TouchableOpacity
                                    className={`flex-1 py-2 rounded-lg items-center ${taskTab === 'byMe' ? 'bg-white' : ''}`}
                                    onPress={() => setTaskTab('byMe')}
                                >
                                    <Text className={`text-xs font-semibold ${taskTab === 'byMe' ? 'text-zinc-950' : 'text-zinc-500'}`}>
                                        Assigned by You
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    className={`flex-1 py-2 rounded-lg items-center ${taskTab === 'toMe' ? 'bg-white' : ''}`}
                                    onPress={() => setTaskTab('toMe')}
                                >
                                    <Text className={`text-xs font-semibold ${taskTab === 'toMe' ? 'text-zinc-950' : 'text-zinc-500'}`}>
                                        Assigned to You
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {displayedTasks.length > 0 ? (
                                <View className="gap-2.5">
                                    {displayedTasks.slice(0, 4).map((t, idx) => (
                                        <TouchableOpacity
                                            key={t.id || idx}
                                            className="flex-row items-center p-3 rounded-2xl bg-white/85 border border-slate-100 gap-3"
                                            onPress={() => navigation.navigate('all-tasks.index')}
                                        >
                                            <View className="w-9 h-9 rounded-xl bg-indigo-50 items-center justify-center">
                                                <Ionicons name="clipboard-outline" size={17} color="#434AFA" />
                                            </View>
                                            <View className="flex-1">
                                                <Text className="text-[13.5px] font-bold text-zinc-950" numberOfLines={1}>
                                                    {t.task_name || t.title || 'Task'}
                                                </Text>
                                                <Text className="text-[11.5px] text-zinc-500 mt-0.5" numberOfLines={1}>
                                                    {t.due_date ? `Due: ${t.due_date}` : (t.status?.name || 'Pending')}
                                                </Text>
                                            </View>
                                            <View className="px-2.5 py-1 rounded-full bg-violet-50 border border-violet-100">
                                                <Text className="text-[10.5px] font-semibold text-violet-700" numberOfLines={1}>
                                                    {t.status?.name || 'Action Due'}
                                                </Text>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            ) : (
                                <View className="items-center justify-center py-4 gap-1.5">
                                    <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center mb-0.5">
                                        <Ionicons name="clipboard-outline" size={20} color={COLORS.primary} />
                                    </View>
                                    <Text className="text-[13.5px] font-bold text-zinc-950">No tasks found</Text>
                                    <Text className="text-xs text-zinc-500">
                                        {taskTab === 'byMe' ? 'No tasks assigned by you' : 'No tasks assigned to you'}
                                    </Text>
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* 8. Due Payments */}
                <View className="px-4 mt-4">
                    <View className="bg-white/85 rounded-[20px] border border-white p-4">
                        <View className="flex-row items-center justify-between mb-3.5">
                            <Text className="text-[15.5px] font-bold text-zinc-950">Due Payments</Text>
                            <View className="bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
                                <Text className="text-[11px] font-semibold text-red-700">0 Overdue</Text>
                            </View>
                        </View>
                        <TouchableOpacity
                            className="items-center justify-center py-4 gap-1.5"
                            activeOpacity={0.75}
                            onPress={() => navigation.navigate('payment-followup')}
                        >
                            <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center">
                                <Ionicons name="card-outline" size={20} color={COLORS.textMuted} />
                            </View>
                            <Text className="text-xs text-zinc-500">No pending payments</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* 9. Due Subscriptions */}
                {canViewSubscriptions && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Due Subscriptions</Text>
                                <TouchableOpacity onPress={() => navigation.navigate('subscriptions.index')}>
                                    <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                </TouchableOpacity>
                            </View>
                            {subscriptions.length > 0 ? (
                                <View className="gap-2.5">
                                    {subscriptions.slice(0, 4).map((sub, idx) => (
                                        <TouchableOpacity
                                            key={sub.id || idx}
                                            className="flex-row items-center p-3 rounded-2xl bg-white/85 border border-slate-100 gap-3"
                                            onPress={() => navigation.navigate('subscriptions.index')}
                                        >
                                            <View className="w-9 h-9 rounded-xl bg-indigo-50 items-center justify-center">
                                                <Ionicons name="repeat-outline" size={17} color="#434AFA" />
                                            </View>
                                            <View className="flex-1">
                                                <Text className="text-[13.5px] font-bold text-zinc-950" numberOfLines={1}>
                                                    {sub.customer?.name || sub.customer_name || sub.subscription_name || 'Subscription'}
                                                </Text>
                                                <Text className="text-[11.5px] text-zinc-500 mt-0.5" numberOfLines={1}>
                                                    {sub.end_date || sub.next_renewal_date || 'Active'}
                                                </Text>
                                            </View>
                                            <View className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200">
                                                <Text className="text-[10.5px] font-semibold text-orange-700">Due Soon</Text>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            ) : (
                                <View className="items-center justify-center py-4 gap-1.5">
                                    <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center">
                                        <Ionicons name="repeat-outline" size={20} color={COLORS.textMuted} />
                                    </View>
                                    <Text className="text-xs text-zinc-500">No active subscriptions</Text>
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* 10. Calendar */}
                <View className="px-4 mt-4">
                    <View className="bg-white/85 rounded-[20px] border border-white p-4">
                        <View className="flex-row items-center justify-between mb-3">
                            <TouchableOpacity
                                className="w-8 h-8 rounded-lg bg-zinc-100 items-center justify-center"
                                onPress={() => setCalDate(prev => prev.subtract(1, 'month'))}
                            >
                                <Ionicons name="chevron-back" size={16} color={COLORS.textPrimary} />
                            </TouchableOpacity>
                            <Text className="text-sm font-bold text-zinc-950">{calDate.format('MMMM YYYY')}</Text>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-lg bg-zinc-100 items-center justify-center"
                                onPress={() => setCalDate(prev => prev.add(1, 'month'))}
                            >
                                <Ionicons name="chevron-forward" size={16} color={COLORS.textPrimary} />
                            </TouchableOpacity>
                        </View>

                        <View className="flex-row mb-1.5">
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                                <Text key={d} style={styles.calDn}>{d}</Text>
                            ))}
                        </View>

                        <View className="flex-row flex-wrap">
                            {calendarDays.map((day, idx) => {
                                const isToday = isCurrentMonth && day === todayDateNum;
                                return (
                                    <TouchableOpacity
                                        key={`${idx}_${day}`}
                                        style={[styles.calCell, isToday && styles.calCellToday]}
                                        disabled={!day}
                                        onPress={() => navigation.navigate('calendar.index')}
                                    >
                                        <Text style={[styles.calCellText, isToday && styles.calCellTextToday]}>
                                            {day ? day : ''}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </View>

                {/* 11. Pending Approvals */}
                {canViewApprovals && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Pending Approvals</Text>
                                <TouchableOpacity onPress={() => navigation.navigate('leave.approvals')}>
                                    <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                </TouchableOpacity>
                            </View>

                            <View className="gap-2">
                                {[
                                    { label: 'Timesheet', count: pendingWorklogCount, icon: 'time-outline', bg: '#EEF2FF', color: '#434AFA', route: 'worklog-approvals' },
                                    { label: 'Attendance', count: 0, icon: 'calendar-outline', bg: '#ECFDF5', color: '#10B981', route: 'attendance.unlock' },
                                    { label: 'Task', count: 0, icon: 'checkbox-outline', bg: '#F5F3FF', color: '#8B5CF6', route: 'all-tasks.index' },
                                    { label: 'Leave', count: Array.isArray(leaveApprovals) ? leaveApprovals.length : 0, icon: 'person-outline', bg: '#FFF7ED', color: '#F97316', route: 'leave.approvals' },
                                    { label: 'Petty Cash', count: pettyCashStats?.total_pending_count ?? 0, icon: 'wallet-outline', bg: '#EFF6FF', color: '#2563EB', route: 'approvals.petty' },
                                ].map((ap) => (
                                    <TouchableOpacity
                                        key={ap.label}
                                        className="flex-row items-center py-2.5 px-3 rounded-xl bg-white/85 border border-slate-100 gap-2.5"
                                        activeOpacity={0.75}
                                        onPress={() => navigation.navigate(ap.route)}
                                    >
                                        <View style={[styles.apRowIcon, { backgroundColor: ap.bg }]}>
                                            <Ionicons name={ap.icon} size={16} color={ap.color} />
                                        </View>
                                        <Text className="flex-1 text-[13.5px] font-semibold text-zinc-950">{ap.label}</Text>
                                        <View className="min-w-[28px] h-6 px-2 rounded-full bg-white border border-slate-200 items-center justify-center">
                                            <Text className="text-xs font-bold text-zinc-950">{ap.count}</Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    </View>
                )}

                {/* 12. Petty Cash */}
                {canViewPettyCash && (
                    <View className="px-4 mt-4">
                        <View className="bg-white/85 rounded-[20px] border border-white p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Petty Cash</Text>
                                <TouchableOpacity
                                    className="flex-row items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-slate-200"
                                    onPress={() => navigation.navigate('petty-cash.index')}
                                >
                                    <Text className="text-xs font-semibold text-zinc-700">{pcPeriodLabel}</Text>
                                    <Ionicons name="chevron-down" size={13} color={COLORS.textMuted} />
                                </TouchableOpacity>
                            </View>

                            <View className="gap-2.5">
                                <View style={[styles.pcTile, styles.pcOpenTile]}>
                                    <View style={[styles.pcTileIcon, styles.pcOpenIcon]}>
                                        <Ionicons name="wallet-outline" size={18} color="#434AFA" />
                                    </View>
                                    <View>
                                        <Text className="text-base font-bold text-zinc-950">
                                            ₹{Number(pettyCashStats?.total_opening_balance || 0).toLocaleString('en-IN')}
                                        </Text>
                                        <Text className="text-xs font-medium text-zinc-500">Opening Balance</Text>
                                    </View>
                                </View>

                                <View style={[styles.pcTile, styles.pcUsedTile]}>
                                    <View style={[styles.pcTileIcon, styles.pcUsedIcon]}>
                                        <Ionicons name="card-outline" size={18} color="#F97316" />
                                    </View>
                                    <View>
                                        <Text className="text-base font-bold text-zinc-950">
                                            ₹{Number(pettyCashStats?.total_expense || 0).toLocaleString('en-IN')}
                                        </Text>
                                        <Text className="text-xs font-medium text-zinc-500">Balance Used</Text>
                                    </View>
                                </View>

                                <View style={[styles.pcTile, styles.pcRemTile]}>
                                    <View style={[styles.pcTileIcon, styles.pcRemIcon]}>
                                        <Ionicons name="layers-outline" size={18} color="#10B981" />
                                    </View>
                                    <View>
                                        <Text className="text-base font-bold text-zinc-950">
                                            ₹{Number(pettyCashStats?.remaining_balance || 0).toLocaleString('en-IN')}
                                        </Text>
                                        <Text className="text-xs font-medium text-zinc-500">Remaining</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* 13. Upcoming Leaves */}
                <View className="px-4 mt-4">
                    <View className="bg-white/85 rounded-[20px] border border-white p-4">
                        <View className="flex-row items-center justify-between mb-3.5">
                            <Text className="text-[15.5px] font-bold text-zinc-950">Upcoming Leaves</Text>
                            <TouchableOpacity onPress={() => navigation.navigate('leave.index')}>
                                <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                            </TouchableOpacity>
                        </View>

                        {Array.isArray(leaveHistory) && leaveHistory.length > 0 ? (
                            <View className="gap-2">
                                {leaveHistory.slice(0, 3).map((lv, idx) => (
                                    <View key={lv.id || idx} className="flex-row items-center py-2.5 px-3 rounded-xl bg-white/85 border border-slate-100 gap-2.5">
                                        <View className="w-8 h-8 rounded-lg bg-indigo-50 items-center justify-center">
                                            <Ionicons name="calendar-outline" size={16} color={COLORS.primary} />
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-[13px] font-semibold text-zinc-950" numberOfLines={1}>
                                                {lv.leave_type?.name || lv.leave_type_name || 'Leave'}
                                            </Text>
                                            <Text className="text-[11.5px] text-zinc-500 mt-0.5" numberOfLines={1}>
                                                {lv.start_date || lv.from_date || ''} {lv.status ? `• ${lv.status}` : ''}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        ) : (
                            <View className="items-center justify-center py-4 gap-1.5">
                                <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center">
                                    <Ionicons name="calendar-outline" size={20} color={COLORS.textMuted} />
                                </View>
                                <Text className="text-xs text-zinc-500">No upcoming leaves</Text>
                            </View>
                        )}

                        <View className="mt-3 py-2 px-3 rounded-xl bg-zinc-100/90 items-center">
                            <Text className="text-xs text-zinc-500">
                                New earned leave will be earned in days: <Text className="font-bold text-zinc-950">/ 45</Text>
                            </Text>
                        </View>
                    </View>
                </View>

                {/* 14. Upcoming Holidays */}
                <View className="px-4 mt-4">
                    <View className="bg-white/85 rounded-[20px] border border-white p-4">
                        <View className="flex-row items-center justify-between mb-3.5">
                            <Text className="text-[15.5px] font-bold text-zinc-950">Upcoming Holidays</Text>
                        </View>
                        {holidays && holidays.length > 0 ? (
                            <UpcomingHolidays holidays={holidays} />
                        ) : (
                            <View className="items-center justify-center py-4 gap-1.5">
                                <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center">
                                    <Ionicons name="calendar-clear-outline" size={20} color={COLORS.textMuted} />
                                </View>
                                <Text className="text-xs text-zinc-500">No upcoming Holidays</Text>
                            </View>
                        )}
                    </View>
                </View>

                {/* 15. Celebrations */}
                <View className="px-4 mt-4">
                    <View className="bg-white/85 rounded-[20px] border border-white p-4">
                        <View className="flex-row items-center justify-between mb-3.5">
                            <Text className="text-[15.5px] font-bold text-zinc-950">Celebrations</Text>
                        </View>
                        {wishes.length > 0 ? (
                            <WishThem wishes={wishes} title="" />
                        ) : (
                            <View className="items-center justify-center py-4 gap-1.5">
                                <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center">
                                    <Ionicons name="sparkles-outline" size={20} color={COLORS.textMuted} />
                                </View>
                                <Text className="text-xs text-zinc-500">No upcoming celebrations</Text>
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>

            {/* Application Version Lock Overlay */}
            <Modal
                transparent={true}
                animationType="fade"
                visible={!!versionMismatch}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.updateModal}>
                        <View style={styles.updateIconBox}>
                            <Ionicons name="cloud-download-outline" size={32} color={COLORS.primary} />
                        </View>
                        <Text style={styles.updateTitle}>Upgrade Recommended</Text>
                        <Text style={styles.updateMsg}>
                            A vital system performance patch is available. Please update to the latest client revision.
                        </Text>
                        <TouchableOpacity
                            style={styles.updateBtn}
                            activeOpacity={0.85}
                            onPress={handleUpdate}
                        >
                            <Text style={styles.updateBtnTxt}>Download Revision</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        paddingBottom: 44,
    },
    kpiCard: {
        width: '48.2%',
        position: 'relative',
    },
    cardDotGrid: {
        position: 'absolute',
        inset: 0,
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        padding: 10,
        opacity: 0.35,
    },
    cardDot: {
        width: 2,
        height: 2,
        borderRadius: 1,
        backgroundColor: '#CBD5E1',
        margin: 8,
    },
    scIcon: {
        width: 36,
        height: 36,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scPill: {
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
    },
    scPillText: {
        fontSize: 11,
        fontWeight: '600',
    },
    lineChartBox: {
        height: 120,
        flexDirection: 'row',
        alignItems: 'stretch',
        marginBottom: 6,
    },
    yAxisCol: {
        width: 22,
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingRight: 6,
        paddingVertical: 2,
    },
    yAxisText: {
        fontSize: 10,
        color: '#94A3B8',
        fontWeight: '500',
    },
    plotArea: {
        flex: 1,
        position: 'relative',
        justifyContent: 'flex-end',
    },
    plotGrid: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'space-between',
        paddingVertical: 7,
    },
    gridLine: {
        height: 1,
        backgroundColor: '#F1F5F9',
    },
    lineBaseline: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 7,
        height: 2,
        backgroundColor: '#7C3AED',
    },
    pointsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        height: '100%',
        paddingHorizontal: 8,
    },
    pointCol: {
        alignItems: 'center',
        justifyContent: 'flex-end',
        height: '100%',
    },
    pointDot: {
        position: 'absolute',
        bottom: 3,
        width: 9,
        height: 9,
        borderRadius: 4.5,
        backgroundColor: '#7C3AED',
        borderWidth: 2,
        borderColor: '#FFFFFF',
    },
    xAxisRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingLeft: 22,
        marginBottom: 14,
    },
    barXLabel: {
        fontSize: 10.5,
        fontWeight: '500',
        color: '#71717A',
    },
    tcMetricChip: {
        width: '31.5%',
    },
    attDonutRing: {
        width: 94,
        height: 94,
        borderRadius: 47,
        borderWidth: 10,
        borderColor: '#D1FAE5',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
    },
    leadDonutRing: {
        width: 94,
        height: 94,
        borderRadius: 47,
        borderWidth: 10,
        borderColor: '#E0E7FF',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    calDn: {
        width: '14.28%',
        textAlign: 'center',
        fontSize: 11,
        fontWeight: '600',
        color: '#71717A',
    },
    calCell: {
        width: '14.28%',
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
    },
    calCellToday: {
        backgroundColor: '#434AFA',
    },
    calCellText: {
        fontSize: 12.5,
        fontWeight: '500',
        color: '#3F3F46',
    },
    calCellTextToday: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    apRowIcon: {
        width: 32,
        height: 32,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pcTile: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        gap: 12,
    },
    pcOpenTile: {
        backgroundColor: '#F8FAFF',
        borderColor: '#E0E7FF',
    },
    pcUsedTile: {
        backgroundColor: '#FFFBF5',
        borderColor: '#FFEDD5',
    },
    pcRemTile: {
        backgroundColor: '#F6FEF9',
        borderColor: '#D1FAE5',
    },
    pcTileIcon: {
        width: 38,
        height: 38,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pcOpenIcon: {
        backgroundColor: '#EEF2FF',
    },
    pcUsedIcon: {
        backgroundColor: '#FFF7ED',
    },
    pcRemIcon: {
        backgroundColor: '#ECFDF5',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: COLORS.overlay,
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.xxl,
    },
    updateModal: {
        width: '100%',
        maxWidth: 340,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.xl,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.xxl,
        alignItems: 'center',
        ...SHADOWS.lg,
    },
    updateIconBox: {
        width: 60,
        height: 60,
        borderRadius: RADIUS.xl,
        backgroundColor: COLORS.primaryLight,
        borderWidth: 1,
        borderColor: COLORS.primaryBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    updateTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginTop: SPACING.lg,
        color: COLORS.textPrimary,
    },
    updateMsg: {
        fontSize: 13,
        color: COLORS.textMuted,
        textAlign: 'center',
        marginTop: SPACING.sm,
        marginBottom: SPACING.xl,
        lineHeight: 19,
    },
    updateBtn: {
        backgroundColor: COLORS.primary,
        paddingVertical: 12,
        paddingHorizontal: 32,
        borderRadius: RADIUS.md,
        width: '100%',
        alignItems: 'center',
    },
    updateBtnTxt: {
        color: '#FFFFFF',
        fontWeight: '700',
        fontSize: 14,
    },
});
