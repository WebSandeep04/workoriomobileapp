import React, { useState, useCallback, useContext, useMemo, useEffect, useRef } from 'react';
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

const DonutChart = ({ size = 104, strokeWidth = 12, segments = [], emptyColor = '#E2E8F0', showGap = false, children }) => {
    const valid = segments.filter(s => Number(s.value) > 0);
    const total = valid.reduce((sum, s) => sum + Number(s.value), 0);
    const innerSize = size - strokeWidth * 2;
    const halfSize = size / 2;

    const wedges = [];
    const dividers = [];
    if (total > 0) {
        let currentAngle = 0;
        const arcAngles = [];
        valid.forEach((seg, segIdx) => {
            const sweep = (Number(seg.value) / total) * 360;
            if (sweep <= 0) return;
            arcAngles.push({ start: currentAngle, sweep });
            if (sweep <= 180) {
                wedges.push({ key: `${segIdx}_a`, start: currentAngle, sweep, color: seg.color });
            } else {
                wedges.push({ key: `${segIdx}_a`, start: currentAngle, sweep: 180, color: seg.color });
                wedges.push({ key: `${segIdx}_b`, start: currentAngle + 180, sweep: sweep - 180, color: seg.color });
            }
            currentAngle += sweep;
        });

        if (showGap && arcAngles.length > 1) {
            arcAngles.forEach((arc, idx) => {
                const prev = arcAngles[(idx - 1 + arcAngles.length) % arcAngles.length];
                if (arc.sweep >= 2 && prev.sweep >= 2) {
                    dividers.push({ key: `div_${idx}`, angle: arc.start });
                }
            });
        }
    }

    return (
        <View
            style={{
                width: size,
                height: size,
                borderRadius: halfSize,
                backgroundColor: emptyColor,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
            }}
        >
            {wedges.map((w) => (
                <View
                    key={w.key}
                    pointerEvents="none"
                    style={{
                        position: 'absolute',
                        width: size,
                        height: size,
                        transform: [{ rotate: `${w.start}deg` }],
                    }}
                >
                    <View
                        style={{
                            position: 'absolute',
                            left: halfSize,
                            width: halfSize,
                            height: size,
                            overflow: 'hidden',
                        }}
                    >
                        <View
                            style={{
                                position: 'absolute',
                                left: -halfSize,
                                width: size,
                                height: size,
                                transform: [{ rotate: `${w.sweep - 180}deg` }],
                            }}
                        >
                            <View
                                style={{
                                    position: 'absolute',
                                    left: halfSize,
                                    width: halfSize,
                                    height: size,
                                    borderTopRightRadius: halfSize,
                                    borderBottomRightRadius: halfSize,
                                    backgroundColor: w.color,
                                }}
                            />
                        </View>
                    </View>
                </View>
            ))}
            {dividers.map((d) => (
                <View
                    key={d.key}
                    pointerEvents="none"
                    style={{
                        position: 'absolute',
                        width: size,
                        height: size,
                        zIndex: 1,
                        transform: [{ rotate: `${d.angle}deg` }],
                    }}
                >
                    <View
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: halfSize - 1,
                            width: 2,
                            height: halfSize,
                            backgroundColor: '#FFFFFF',
                        }}
                    />
                </View>
            ))}
            <View
                style={{
                    width: innerSize,
                    height: innerSize,
                    borderRadius: innerSize / 2,
                    backgroundColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2,
                }}
            >
                {children}
            </View>
        </View>
    );
};

export default function HomeScreen({ navigation }) {
    const dispatch = useDispatch();

    // Existing Redux slices
    const { loading, birthdays, holidays, status: attendanceStatus, cycles, movements, workingHours, completedHours } = useSelector(state => state.attendance);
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
    const isFlagEnabled = useCallback(
        (flag) => {
            const v = activeFeatureFlags?.[flag];
            return v === true || v === 1 || v === '1';
        },
        [activeFeatureFlags]
    );

    const canViewTeamDash = isAdmin || (Boolean(activeUser?.has_subordinates) && (activePermissions.includes('sales.teamleads') || activePermissions.includes('sales.calling.team')));
    const canViewSales = isFlagEnabled('is_sales_enabled') && (isAdmin || activePermissions.includes('sales.myleads') || activePermissions.includes('sales.alldata') || activePermissions.includes('sales.teamleads') || activePermissions.includes('sales.followup') || activePermissions.includes('sales.assignedleads'));
    const canViewCalling = isFlagEnabled('is_tally_calling_enabled') && (isAdmin || activePermissions.some(p => p.startsWith('sales.calling')));
    const canViewTasks = isFlagEnabled('is_task_reminders_enabled') && (isAdmin || activePermissions.includes('task.view') || activePermissions.includes('task.my_created') || activePermissions.includes('task.my_tasks'));
    const canViewSubscriptions = isFlagEnabled('is_subscription_enabled') && (isAdmin || activePermissions.includes('subscription.view'));
    const canViewPettyCash = isFlagEnabled('is_petty_cash_enable') && (isAdmin || activePermissions.some(p => p.includes('petty')));
    const canViewApprovals = isFlagEnabled('is_approval_enabled') && (isAdmin || Boolean(activeUser?.is_manager) || Boolean(activeUser?.has_subordinates) || activePermissions.some(p => p.startsWith('approvals.')));
    const canViewAttendance = isFlagEnabled('is_attendance_enabled') && (isAdmin || activePermissions.length === 0 || activePermissions.some(p => p.startsWith('attendance.')));
    const canViewLeave = isFlagEnabled('is_attendance_enabled') && (isAdmin || activePermissions.includes('attendance.leave'));
    const canViewDuePayments = canViewSales || canViewSubscriptions;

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
    const [celebrationEmployees, setCelebrationEmployees] = useState([]);
    const [apiCelebrations, setApiCelebrations] = useState([]);
    const [callingPlotWidth, setCallingPlotWidth] = useState(260);
    const [attSlideIndex, setAttSlideIndex] = useState(0);
    const [attCardWidth, setAttCardWidth] = useState(320);
    const attScrollRef = useRef(null);

    // Reset cached dashboard stats and default tab when logged-in user changes
    useEffect(() => {
        setLeadStats({});
        setStatusCounts([]);
        setCallingTotal(0);
        setCallingTodayTotal(0);
        setFollowupTotal(0);
        setTeamAttendanceSummary(null);
        setPendingWorklogCount(0);
        setCelebrationEmployees([]);
        setApiCelebrations([]);
        if (!canViewTeamDash && dashTab === 'teams') {
            setDashTab('my');
        }
    }, [activeUser?.id, canViewTeamDash, dashTab]);

    const fetchLeadDashboardData = useCallback(async (tabMode = dashTab) => {
        const isTeam = tabMode === 'teams' && canViewTeamDash;
        const useAllLeads = !isTeam && !hasPermission('sales.myleads') && hasPermission('sales.alldata');
        const useAssignedLeads = !isTeam && !useAllLeads && !hasPermission('sales.myleads') && hasPermission('sales.assignedleads');
        const statsEndpoint = isTeam
            ? '/leads/team-stats'
            : (useAllLeads ? '/leads/all-stats' : (useAssignedLeads ? '/leads/assigned-stats' : '/leads/stats'));
        let leadsScopeEndpoint = isTeam
            ? '/leads/team-leads'
            : (useAllLeads ? '/leads/all-leads' : (useAssignedLeads ? '/leads/assigned-leads' : '/leads/my-leads'));
        const callingEndpoint = isTeam
            ? '/calling/team-calls'
            : (hasPermission('sales.calling.my') ? '/calling/my-calls' : '/calling/all');

        if (canViewSales) {
            try {
                const [statsRes, filterOptsRes, followupRes] = await Promise.all([
                    api.get(statsEndpoint).catch(() => null),
                    api.get('/leads/filter-options').catch(() => null),
                    !isTeam ? api.get('/leads/followup-leads', { params: { page: 1, per_page: 1 } }).catch(() => null) : Promise.resolve(null),
                ]);
                let rawStats = statsRes?.data?.data || statsRes?.data?.stats || statsRes?.data?.team_stats || statsRes?.data;

                // If Admin has no direct subordinates, team-stats may be 0; fallback to all-stats / all-leads
                if (isTeam && isAdmin && (!rawStats || Number(rawStats.all_leads ?? rawStats.total_leads ?? 0) === 0)) {
                    const allStatsRes = await api.get('/leads/all-stats').catch(() => null);
                    const fallbackStats = allStatsRes?.data?.data || allStatsRes?.data?.stats || allStatsRes?.data;
                    if (fallbackStats && typeof fallbackStats === 'object' && !Array.isArray(fallbackStats)) {
                        rawStats = fallbackStats;
                    }
                    leadsScopeEndpoint = '/leads/all-leads';
                }

                let rawSource = [];
                const leadSourcesList =
                    filterOptsRes?.data?.lead_sources ||
                    filterOptsRes?.data?.data?.lead_sources ||
                    [];

                if (Array.isArray(leadSourcesList) && leadSourcesList.length > 0) {
                    const perSourceResults = await Promise.all(
                        leadSourcesList.slice(0, 16).map(async (src) => {
                            const r = await api
                                .get(leadsScopeEndpoint, {
                                    params: { page: 1, per_page: 1, lead_source_id: src.id },
                                })
                                .catch(() => null);
                            const cnt = Number(
                                r?.data?.total ??
                                r?.data?.data?.total ??
                                r?.data?.pagination?.total ??
                                0
                            ) || 0;
                            return {
                                id: src.id,
                                source_name: src.source_name || src.name || src.label || 'Source',
                                count: cnt,
                            };
                        })
                    );
                    rawSource = perSourceResults;
                }

                // Fallback: aggregate sources directly from leads list if filter-options was empty or counts totaled 0 while stats > 0
                const statsTotal = Number(rawStats?.all_leads ?? rawStats?.total_leads ?? 0) || 0;
                const sourceSum = rawSource.reduce((sum, s) => sum + (Number(s.count) || 0), 0);
                if (rawSource.length === 0 || (statsTotal > 0 && sourceSum === 0)) {
                    const leadsListRes = await api.get(leadsScopeEndpoint, { params: { page: 1, per_page: 100 } }).catch(() => null);
                    const leadRows = leadsListRes?.data?.data?.data || leadsListRes?.data?.data || leadsListRes?.data?.leads || [];
                    if (Array.isArray(leadRows) && leadRows.length > 0) {
                        const countsMap = {};
                        leadRows.forEach((l) => {
                            const srcName = l?.lead_source?.source_name || l?.source_name || l?.lead_source_name || 'Direct';
                            countsMap[srcName] = (countsMap[srcName] || 0) + 1;
                        });
                        rawSource = Object.entries(countsMap).map(([name, count], idx) => ({
                            id: idx + 1,
                            source_name: name,
                            count,
                        }));
                    }
                }

                if (rawStats && typeof rawStats === 'object' && !Array.isArray(rawStats)) {
                    setLeadStats(rawStats);
                } else {
                    setLeadStats({});
                }
                setStatusCounts(rawSource);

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
            if (canViewLeave) {
                dispatch(fetchLeaveHistory());
            }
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
                    const finalPresent = Math.max(summaryPresent, punchedInRows);
                    const finalTotalUsers = Number(summary.total_users ?? rows.length ?? 0);
                    const rawAbsent = Math.max(Number(summary.absent ?? 0), absentRows);
                    const finalAbsent = finalTotalUsers > 0
                        ? Math.max(0, Math.min(rawAbsent, finalTotalUsers - finalPresent))
                        : rawAbsent;
                    if (finalTotalUsers > 0 || finalPresent > 0 || rows.length > 0) {
                        setTeamAttendanceSummary({
                            ...summary,
                            present: finalPresent,
                            office_present: Math.max(inOfficeRows, punchedInRows, summaryPresent),
                            field_present: inFieldRows,
                            total_users: finalTotalUsers,
                            absent: finalAbsent,
                        });
                    }
                })
                .catch(() => {
                    api.get('/kiosk/attendance/today-logs')
                        .then(kRes => {
                            const logs = kRes?.data?.data || kRes?.data?.logs || kRes?.data || [];
                            if (Array.isArray(logs) && logs.length > 0) {
                                setTeamAttendanceSummary({
                                    present: logs.length,
                                    office_present: logs.length,
                                    field_present: 0,
                                    total_users: logs.length,
                                    absent: 0,
                                });
                            }
                        })
                        .catch(() => { });
                });
        }
        dispatch(fetchBirthdays());
        dispatch(fetchHolidays());
        api.get('/celebrations/summary')
            .then(res => {
                const list = res?.data?.list || res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
                setApiCelebrations(Array.isArray(list) ? list : []);
            })
            .catch(() => { });
        api.get('/employees', { params: { is_active: 1 } })
            .then(res => {
                const rows = res?.data?.data || (Array.isArray(res?.data) ? res.data : []);
                setCelebrationEmployees(Array.isArray(rows) ? rows : []);
            })
            .catch(() => { });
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
        canViewLeave,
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

    const upcomingCelebrations = useMemo(() => {
        const today = dayjs().startOf('day');
        const currentMonth = today.month();
        const todayDay = today.date();
        const currentYear = today.year();
        const itemsMap = new Map();

        const getThisMonthUpcoming = (rawDate, requireMinOneYear = false) => {
            if (!rawDate) return null;
            let parsed = dayjs(rawDate);
            let hasYear = parsed.isValid();
            if (!hasYear) {
                const fallback = new Date(`${String(rawDate).trim()} ${currentYear}`);
                if (!isNaN(fallback.getTime())) {
                    parsed = dayjs(fallback);
                    hasYear = false;
                } else {
                    return null;
                }
            }
            if (parsed.month() !== currentMonth) return null;
            if (parsed.date() < todayDay) return null;
            const occ = today.date(parsed.date());
            const years = hasYear ? (currentYear - parsed.year()) : 0;
            if (requireMinOneYear && years < 1) return null;
            const daysUntil = occ.diff(today, 'day');
            return { occ, daysUntil, years };
        };

        const addEntry = (entry) => {
            const nameKey = String(entry.name || '').trim().toLowerCase();
            if (!nameKey) return;
            const key = `${entry.type}_${nameKey}`;
            if (!itemsMap.has(key)) {
                itemsMap.set(key, entry);
            }
        };

        // 1. /celebrations/summary (strictly only this month's upcoming birthdays & work anniversaries)
        (apiCelebrations || []).forEach((c, idx) => {
            const rawType = String(c?.type || '').toLowerCase();
            if (rawType !== 'birthday' && rawType !== 'work_anniversary') return;
            const evt = getThisMonthUpcoming(c?.date, false);
            if (!evt) return;
            addEntry({
                id: `api_${rawType}_${c.id || idx}`,
                name: c.name || 'Employee',
                type: rawType,
                label: c.label || (rawType === 'birthday' ? 'Birthday' : 'Work Anniversary'),
                dateStr: evt.daysUntil === 0 ? 'Today' : evt.occ.format('DD MMM'),
                daysUntil: evt.daysUntil,
                image: c.image || null,
            });
        });

        // 2. /employees/birthdays (strictly this month & upcoming only)
        (birthdays || []).forEach((b, idx) => {
            const evt = getThisMonthUpcoming(b?.dob || b?.date_of_birth, false);
            if (!evt) return;
            addEntry({
                id: `bday_${b.id || idx}`,
                name: b?.name || 'Employee',
                type: 'birthday',
                label: 'Birthday',
                dateStr: evt.daysUntil === 0 ? 'Today' : evt.occ.format('DD MMM'),
                daysUntil: evt.daysUntil,
                image: b?.image || b?.avatar || null,
            });
        });

        // 3. /employees?is_active=1 (Birthdays & Work Anniversaries in this month only)
        (celebrationEmployees || []).forEach((emp, idx) => {
            const dob = emp?.date_of_birth || emp?.dob;
            const bdayEvt = getThisMonthUpcoming(dob, false);
            if (bdayEvt) {
                addEntry({
                    id: `emp_bday_${emp.id || idx}`,
                    name: emp?.name || 'Employee',
                    type: 'birthday',
                    label: 'Birthday',
                    dateStr: bdayEvt.daysUntil === 0 ? 'Today' : bdayEvt.occ.format('DD MMM'),
                    daysUntil: bdayEvt.daysUntil,
                    image: emp?.image || emp?.profile_photo || emp?.avatar || null,
                });
            }

            const doj = emp?.date_of_joining || emp?.joining_date;
            const annivEvt = getThisMonthUpcoming(doj, true);
            if (annivEvt) {
                const yrLabel = annivEvt.years === 1 ? '1 Yr Work Anniversary' : `${annivEvt.years} Yrs Work Anniversary`;
                addEntry({
                    id: `emp_anniv_${emp.id || idx}`,
                    name: emp?.name || 'Employee',
                    type: 'work_anniversary',
                    label: yrLabel,
                    dateStr: annivEvt.daysUntil === 0 ? 'Today' : annivEvt.occ.format('DD MMM'),
                    daysUntil: annivEvt.daysUntil,
                    image: emp?.image || emp?.profile_photo || emp?.avatar || null,
                });
            }
        });

        return Array.from(itemsMap.values()).sort((a, b) => a.daysUntil - b.daysUntil);
    }, [apiCelebrations, birthdays, celebrationEmployees]);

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
            filterType: 'today_followups',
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
            filterType: 'under_process',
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
            filterType: 'today_completed',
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
            filterType: 'today_pending',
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
            filterType: 'today_new',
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
            filterType: null,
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

    // Team Attendance Today / My Attendance Today metrics
    const hasOfficeActivity = Boolean(
        attendanceStatus?.office?.can_end ||
        attendanceStatus?.office?.punch_in_time ||
        attendanceStatus?.office?.last_action_time ||
        String(attendanceStatus?.office?.status || '').toLowerCase().includes('in') ||
        (workingHours && workingHours !== '0h 0m') ||
        (completedHours && completedHours !== '0h 0m') ||
        (Array.isArray(movements?.office) && movements.office.length > 0) ||
        Number(cycles?.office_cycles || 0) > 0
    );
    const hasFieldActivity = Boolean(
        attendanceStatus?.field?.can_end ||
        attendanceStatus?.field?.punch_in_time ||
        String(attendanceStatus?.field?.status || '').toLowerCase().includes('in') ||
        (Array.isArray(movements?.field) && movements.field.length > 0) ||
        Number(cycles?.field_cycles || 0) > 0
    );
    const officeCount = teamAttendanceSummary
        ? Math.max(Number(teamAttendanceSummary.office_present ?? teamAttendanceSummary.present ?? 0), hasOfficeActivity ? 1 : 0)
        : (Number(cycles?.office_cycles || 0) || (hasOfficeActivity ? 1 : 0));
    const fieldCount = teamAttendanceSummary
        ? Math.max(Number(teamAttendanceSummary.field_present ?? 0), hasFieldActivity ? 1 : 0)
        : (Number(cycles?.field_cycles || 0) || (hasFieldActivity ? 1 : 0));
    const presentCount = teamAttendanceSummary
        ? Math.max(Number(teamAttendanceSummary.present ?? 0), (hasOfficeActivity || hasFieldActivity ? 1 : 0))
        : (hasOfficeActivity || hasFieldActivity ? 1 : 0);
    const totalTeamUsers = teamAttendanceSummary ? Number(teamAttendanceSummary.total_users ?? 0) : 0;
    const absentCount = teamAttendanceSummary ? Number(teamAttendanceSummary.absent ?? 0) : 0;
    const isMyPunchedIn = Boolean(attendanceStatus?.office?.can_end || attendanceStatus?.field?.can_end);

    // Lead Source Breakdown (alphabetical legend matching dashboard, capping to top 10 if needed)
    const getSourceLabel = (item) =>
        item?.source_name || item?.label || item?.name || item?.lead_source?.source_name || item?.source?.source_name || item?.status_name || 'Source';

    const sortedStatusCounts = useMemo(() => {
        const list = statusCounts.length > 10
            ? [...statusCounts]
                .sort((a, b) => (Number(b.count ?? b.total ?? b.value ?? 0)) - (Number(a.count ?? a.total ?? a.value ?? 0)))
                .slice(0, 10)
            : [...statusCounts];
        return list.sort((a, b) => getSourceLabel(a).toLowerCase().localeCompare(getSourceLabel(b).toLowerCase()));
    }, [statusCounts]);
    const totalBreakdownLeads = sortedStatusCounts.reduce((sum, s) => sum + (Number(s.count ?? s.total ?? s.value) || 0), 0);
    const breakdownColors = ['#2563EB', '#F97316', '#EC4899', '#F59E0B', '#8B5CF6', '#10B981', '#6366F1', '#EF4444', '#0EA5E9', '#14B8A6'];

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
        <View className="flex-1 bg-white">
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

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

                    <View className="flex-row items-center justify-between mt-3.5 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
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

                {/* 2. Dashboard Tabs */}
                {canViewTeamDash && (canViewSales || canViewCalling) && (
                    <View className="px-4 mt-3 gap-2.5">
                        <View className="flex-row bg-slate-100 p-1 rounded-2xl border border-slate-200/70">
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
                        </View>
                    </View>
                )}

                {/* 3. Sales Intelligence */}
                {canViewSales && (
                    <View className="px-4 mt-5">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                            <View className="flex-row items-start justify-between mb-3.5 gap-2">
                                <View className="flex-1">
                                    <Text className="text-[16px] font-bold text-zinc-950 tracking-tight">
                                        Sales Intelligence
                                    </Text>
                                    <Text className="text-[12px] text-zinc-500 mt-0.5">
                                        Real-time performance metrics for your sales pipeline.
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={() =>
                                        navigation.navigate(
                                            dashTab === 'teams' && canViewTeamDash ? 'alldata' : 'myleads',
                                            { filterType: null, viewMode: 'card', ts: Date.now() }
                                        )
                                    }
                                    activeOpacity={0.75}
                                >
                                    <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                </TouchableOpacity>
                            </View>

                            <View className="flex-row flex-wrap justify-between gap-y-2.5">
                                {salesKpiCards.map((item) => (
                                    <View
                                        key={item.key}
                                        style={styles.kpiCard}
                                        className="bg-white border border-slate-200/80 rounded-2xl p-3.5 min-h-[126px] justify-between overflow-hidden"
                                    >
                                        {/* Subtle Dotted Background Texture */}
                                        <View style={styles.cardDotGrid} pointerEvents="none">
                                            {CARD_DOTS.map((_, idx) => (
                                                <View key={idx} style={styles.cardDot} />
                                            ))}
                                        </View>

                                        <View className="flex-row items-start justify-between gap-2">
                                            <Text className="flex-1 text-[12px] font-medium text-zinc-500 leading-4" numberOfLines={2}>
                                                {item.label}
                                            </Text>
                                            <View style={[styles.scIcon, { backgroundColor: item.iconBg }]}>
                                                <Ionicons name={item.icon} size={17} color="#FFFFFF" />
                                            </View>
                                        </View>

                                        <Text className="text-[26px] font-bold text-zinc-950 tracking-tight my-1">
                                            {item.value}
                                        </Text>

                                        <View className="flex-row items-center justify-start">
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
                                        </View>
                                    </View>
                                ))}
                            </View>
                        </View>
                    </View>
                )}

                {/* 4. Tele-Calling Status */}
                {canViewCalling && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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

                                    {/* Smooth Interpolated Shaded Area Under Line */}
                                    {(() => {
                                        const colW = callingPlotWidth / callingSeries.length;
                                        const startX = 0.5 * colW;
                                        const endX = (callingSeries.length - 0.5) * colW;
                                        const spanW = Math.max(1, endX - startX);
                                        const slices = 48;
                                        const sliceW = spanW / slices + 0.8;
                                        return Array.from({ length: slices }).map((_, sIdx) => {
                                            const frac = sIdx / (slices - 1);
                                            const segPos = frac * (callingSeries.length - 1);
                                            const segIdx = Math.min(callingSeries.length - 2, Math.floor(segPos));
                                            const localT = segPos - segIdx;
                                            const yA = 10 + (callingSeries[segIdx].val / maxCallingVal) * 86;
                                            const yB = 10 + (callingSeries[segIdx + 1].val / maxCallingVal) * 86;
                                            const h = yA + localT * (yB - yA);
                                            return (
                                                <View
                                                    key={`shade_${sIdx}`}
                                                    pointerEvents="none"
                                                    style={{
                                                        position: 'absolute',
                                                        left: startX + frac * spanW - sliceW / 2,
                                                        bottom: 0,
                                                        width: sliceW,
                                                        height: h,
                                                        backgroundColor: 'rgba(67, 74, 250, 0.13)',
                                                        zIndex: 1,
                                                    }}
                                                />
                                            );
                                        });
                                    })()}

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
                                            const dotBottom = 10 + Math.round((pt.val / maxCallingVal) * 86);
                                            return (
                                                <View key={pt.label} style={styles.pointCol}>
                                                    <Text
                                                        style={{
                                                            position: 'absolute',
                                                            bottom: dotBottom + 9,
                                                            alignSelf: 'center',
                                                            fontSize: 10,
                                                            fontWeight: '700',
                                                            color: '#434AFA',
                                                        }}
                                                    >
                                                        {pt.val}
                                                    </Text>
                                                    <View
                                                        style={{
                                                            position: 'absolute',
                                                            bottom: dotBottom - 4.5,
                                                            alignSelf: 'center',
                                                            width: 9,
                                                            height: 9,
                                                            borderRadius: 5,
                                                            backgroundColor: '#434AFA',
                                                            borderWidth: 2,
                                                            borderColor: '#FFFFFF',
                                                            zIndex: 3,
                                                        }}
                                                    />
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

                {/* 5. Swipeable My Active Hours & Team Attendance Today */}
                {canViewAttendance && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                            <View
                                onLayout={(e) => {
                                    const w = e?.nativeEvent?.layout?.width;
                                    if (w && Math.abs(w - attCardWidth) > 2) {
                                        setAttCardWidth(w);
                                    }
                                }}
                            >
                                <ScrollView
                                    ref={attScrollRef}
                                    horizontal
                                    pagingEnabled
                                    showsHorizontalScrollIndicator={false}
                                    scrollEnabled={Boolean(teamAttendanceSummary)}
                                    scrollEventThrottle={16}
                                    onScroll={(e) => {
                                        const offsetX = e?.nativeEvent?.contentOffset?.x || 0;
                                        const idx = Math.round(offsetX / Math.max(1, attCardWidth));
                                        if (idx !== attSlideIndex) {
                                            setAttSlideIndex(idx);
                                        }
                                    }}
                                    onMomentumScrollEnd={(e) => {
                                        const offsetX = e?.nativeEvent?.contentOffset?.x || 0;
                                        const idx = Math.round(offsetX / Math.max(1, attCardWidth));
                                        setAttSlideIndex(idx);
                                    }}
                                >
                                    {/* Slide 1: My Active Hours Today */}
                                    <View style={{ width: attCardWidth }}>
                                        <View className="flex-row items-center justify-between mb-3.5">
                                            <View className="flex-row items-center gap-2 flex-1 mr-2">
                                                <Text className="text-[15.5px] font-bold text-zinc-950" numberOfLines={1}>
                                                    My Active Hours Today
                                                </Text>
                                                {teamAttendanceSummary && (
                                                    <View className="px-2 py-0.5 rounded-full bg-slate-100">
                                                        <Text className="text-[10px] font-semibold text-slate-500">Swipe</Text>
                                                    </View>
                                                )}
                                            </View>
                                            <TouchableOpacity onPress={() => navigation.navigate('attendance')}>
                                                <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                            </TouchableOpacity>
                                        </View>

                                        <View className="flex-row items-center gap-3">
                                            <View className="items-center justify-center">
                                                <DonutChart
                                                    size={104}
                                                    strokeWidth={12}
                                                    segments={[
                                                        {
                                                            value: hasOfficeActivity || hasFieldActivity ? 1 : 0,
                                                            color: isMyPunchedIn ? '#10B981' : '#434AFA',
                                                        },
                                                    ]}
                                                >
                                                    <Text className="text-[14px] font-bold text-zinc-950" numberOfLines={1}>
                                                        {workingHours || completedHours || '0h 0m'}
                                                    </Text>
                                                    <Text className="text-[10px] font-semibold text-zinc-500">
                                                        {isMyPunchedIn ? 'Active' : (hasOfficeActivity || hasFieldActivity ? 'Logged' : 'Offline')}
                                                    </Text>
                                                </DonutChart>
                                            </View>

                                            <View className="flex-1 gap-1.5 bg-white/75 border border-slate-200/80 rounded-xl p-2.5">
                                                <View className="flex-row items-center justify-between">
                                                    <View className="flex-row items-center gap-1.5">
                                                        <View className={`w-2 h-2 rounded-full ${isMyPunchedIn ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                                        <Text className="text-xs font-medium text-zinc-700">Status</Text>
                                                    </View>
                                                    <Text className="text-xs font-bold text-zinc-950">
                                                        {isMyPunchedIn ? 'Punched In' : (hasOfficeActivity || hasFieldActivity ? 'Punched Out' : 'Not In')}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center justify-between">
                                                    <View className="flex-row items-center gap-1.5">
                                                        <View className="w-2 h-2 rounded-full bg-indigo-500" />
                                                        <Text className="text-xs font-medium text-zinc-700">Worked</Text>
                                                    </View>
                                                    <Text className="text-xs font-bold text-zinc-950">{completedHours || '0h 0m'}</Text>
                                                </View>
                                                <View className="flex-row items-center justify-between">
                                                    <View className="flex-row items-center gap-1.5">
                                                        <View className="w-2 h-2 rounded-full bg-emerald-500" />
                                                        <Text className="text-xs font-medium text-zinc-700">Office Cycles</Text>
                                                    </View>
                                                    <Text className="text-xs font-bold text-zinc-950">{cycles?.office_cycles || 0}</Text>
                                                </View>
                                                <View className="flex-row items-center justify-between">
                                                    <View className="flex-row items-center gap-1.5">
                                                        <View className="w-2 h-2 rounded-full bg-amber-500" />
                                                        <Text className="text-xs font-medium text-zinc-700">Field Cycles</Text>
                                                    </View>
                                                    <Text className="text-xs font-bold text-zinc-950">{cycles?.field_cycles || 0}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    </View>

                                    {/* Slide 2: Total Present in Office (Team Attendance) */}
                                    {teamAttendanceSummary && (
                                        <View style={{ width: attCardWidth }}>
                                            <View className="flex-row items-center justify-between mb-3.5">
                                                <View className="flex-row items-center gap-2 flex-1 mr-2">
                                                    <Text className="text-[15.5px] font-bold text-zinc-950" numberOfLines={1}>
                                                        Team Attendance Today
                                                    </Text>
                                                    <View className="px-2 py-0.5 rounded-full bg-slate-100">
                                                        <Text className="text-[10px] font-semibold text-slate-500">Swipe</Text>
                                                    </View>
                                                </View>
                                                {isAdmin && (
                                                    <TouchableOpacity onPress={() => navigation.navigate('attendance.report')}>
                                                        <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                                    </TouchableOpacity>
                                                )}
                                            </View>

                                            <View className="flex-row items-center gap-3">
                                                <View className="items-center justify-center">
                                                    <DonutChart
                                                        size={104}
                                                        strokeWidth={12}
                                                        segments={[
                                                            { value: Math.max(0, presentCount - fieldCount), color: '#10B981' },
                                                            { value: fieldCount, color: '#F59E0B' },
                                                            { value: absentCount, color: '#EF4444' },
                                                        ]}
                                                    >
                                                        <Text className="text-xl font-bold text-zinc-950">{presentCount}</Text>
                                                        <Text className="text-[10px] font-semibold text-zinc-500">
                                                            {totalTeamUsers > 0 ? `of ${totalTeamUsers} Present` : 'Present Today'}
                                                        </Text>
                                                    </DonutChart>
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
                                    )}
                                </ScrollView>
                            </View>

                            {teamAttendanceSummary && (
                                <View className="flex-row items-center justify-center gap-2 mt-3">
                                    {[0, 1].map((idx) => (
                                        <TouchableOpacity
                                            key={idx}
                                            onPress={() => {
                                                setAttSlideIndex(idx);
                                                attScrollRef.current?.scrollTo({ x: idx * attCardWidth, animated: true });
                                            }}
                                            className={`h-1.5 rounded-full ${attSlideIndex === idx ? 'w-5 bg-[#434AFA]' : 'w-1.5 bg-slate-300'
                                                }`}
                                        />
                                    ))}
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* 6. Lead Source Breakdown */}
                {canViewSales && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                            <View className="flex-row items-center justify-between mb-4">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Lead Source Breakdown</Text>
                            </View>

                            <View className="flex-row items-center gap-5">
                                <DonutChart
                                    size={126}
                                    strokeWidth={15}
                                    showGap
                                    segments={sortedStatusCounts.map((item, idx) => ({
                                        value: Number(item.count ?? item.total ?? item.value ?? 0),
                                        color: breakdownColors[idx % breakdownColors.length],
                                    }))}
                                >
                                    <Text className="text-[20px] font-extrabold text-zinc-950">{totalBreakdownLeads}</Text>
                                    <Text className="text-[11px] font-medium text-zinc-500">Leads</Text>
                                </DonutChart>

                                <View className="flex-1 gap-2">
                                    {sortedStatusCounts.length > 0 ? (
                                        sortedStatusCounts.map((item, idx) => {
                                            const cnt = Number(item.count ?? item.total ?? item.value ?? 0);
                                            const pct = totalBreakdownLeads > 0 ? Math.round((cnt / totalBreakdownLeads) * 100) : 0;
                                            return (
                                                <View key={item.id || idx} className="flex-row items-center justify-between">
                                                    <View className="flex-row items-center gap-2 flex-1 mr-2">
                                                        <View
                                                            style={[
                                                                styles.legendDot,
                                                                { backgroundColor: breakdownColors[idx % breakdownColors.length] },
                                                            ]}
                                                        />
                                                        <Text className="text-[12.5px] font-medium text-zinc-700" numberOfLines={1}>
                                                            {getSourceLabel(item)}
                                                        </Text>
                                                    </View>
                                                    <Text className="text-[12.5px] font-medium text-zinc-500">{pct}%</Text>
                                                </View>
                                            );
                                        })
                                    ) : (
                                        <Text className="text-xs text-zinc-500">No lead source data yet</Text>
                                    )}
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* 7. Task Card */}
                {canViewTasks && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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
                {canViewDuePayments && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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
                )}

                {/* 9. Due Subscriptions */}
                {canViewSubscriptions && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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
                    <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Pending Approvals</Text>
                                {/* <TouchableOpacity onPress={() => navigation.navigate('leave.approvals')}>
                                    <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>
                                </TouchableOpacity> */}
                            </View>

                            <View className="gap-2">
                                {[
                                    ...(isAdmin || (isFlagEnabled('is_worklog_enabled') && activePermissions.includes('approvals.worklog'))
                                        ? [{ label: 'Timesheet', count: pendingWorklogCount, icon: 'time-outline', bg: '#EEF2FF', color: '#434AFA', route: 'worklog-approvals' }]
                                        : []),
                                    ...(canViewTasks && isAdmin
                                        ? [{ label: 'Task', count: 0, icon: 'checkbox-outline', bg: '#F5F3FF', color: '#8B5CF6', route: 'all-tasks.index' }]
                                        : []),
                                    ...(isAdmin || activePermissions.includes('approvals.leave')
                                        ? [{ label: 'Leave', count: Array.isArray(leaveApprovals) ? leaveApprovals.length : 0, icon: 'person-outline', bg: '#FFF7ED', color: '#F97316', route: 'leave.approvals' }]
                                        : []),
                                    ...(isFlagEnabled('is_petty_cash_enable') && (isAdmin || activePermissions.includes('approvals.petty'))
                                        ? [{ label: 'Petty Cash', count: pettyCashStats?.total_pending_count ?? 0, icon: 'wallet-outline', bg: '#EFF6FF', color: '#2563EB', route: 'approvals.petty' }]
                                        : []),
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
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                            <View className="flex-row items-center justify-between mb-3.5">
                                <Text className="text-[15.5px] font-bold text-zinc-950">Petty Cash</Text>
                                <TouchableOpacity

                                    onPress={() => navigation.navigate('petty-cash.index')}
                                >
                                    <Text className="text-xs font-semibold text-brand-indigo">View All →</Text>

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
                {canViewLeave && (
                    <View className="px-4 mt-4">
                        <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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

                            {/* <View className="mt-3 py-2 px-3 rounded-xl bg-zinc-100/90 items-center">
                                <Text className="text-xs text-zinc-500">
                                    New earned leave will be earned in days: <Text className="font-bold text-zinc-950">/ 45</Text>
                                </Text>
                            </View> */}
                        </View>
                    </View>
                )}

                {/* 14. Upcoming Holidays */}
                <View className="px-4 mt-4">
                    <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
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

                {/* 15. Upcoming Celebrations (This Month's Upcoming Birthdays & Work Anniversaries) */}
                <View className="px-4 mt-4">
                    <View className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                        <View className="flex-row items-center justify-between mb-3.5">
                            <Text className="text-[15.5px] font-bold text-zinc-950">Upcoming Celebrations</Text>
                            <Text className="text-[11px] font-semibold text-zinc-400">
                                {dayjs().format('MMMM')}
                            </Text>
                        </View>
                        {upcomingCelebrations.length > 0 ? (
                            <WishThem wishes={upcomingCelebrations} title="" />
                        ) : (
                            <View className="items-center justify-center py-4 gap-1.5">
                                <View className="w-11 h-11 rounded-full bg-zinc-100 items-center justify-center">
                                    <Ionicons name="sparkles-outline" size={20} color={COLORS.textMuted} />
                                </View>
                                <Text className="text-xs text-zinc-500">No upcoming celebrations this month</Text>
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
