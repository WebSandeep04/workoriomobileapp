import React, { useCallback, useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl, ScrollView, TouchableOpacity } from 'react-native';
import dayjs from 'dayjs';
import Header from '../components/Header';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAttendanceSummary } from '../store/slices/attendanceSlice';
import { useFocusEffect } from '@react-navigation/native';
import { styles, COLORS } from '../css/AttandanceSummaryStyles';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { GlassBackground } from '../components/ui';



const parseAttendanceDateMs = (item) => {
    const raw = item?.date || item?.display_date;
    if (!raw) return Number.MAX_SAFE_INTEGER;
    const d = dayjs(raw);
    if (d.isValid()) return d.valueOf();
    const parsed = Date.parse(String(raw));
    return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
};

const AttandanceSummary = () => {
    const dispatch = useDispatch();
    const { summary, loadingSummary, currentPage, lastPage } = useSelector(state => state.attendance);
    const [currentDate, setCurrentDate] = useState(new Date());

    const loadData = useCallback((pageNum = 1) => {
        const month = currentDate.getMonth() + 1; // 1-indexed
        const year = currentDate.getFullYear();
        dispatch(fetchAttendanceSummary({ page: pageNum, month, year }));
    }, [currentDate, dispatch]);

    useFocusEffect(
        useCallback(() => {
            loadData(1);
        }, [loadData])
    );

    // React to date changes automatically
    useEffect(() => {
        loadData(1);
    }, [loadData]);

    // Ensure earlier dates (e.g. 1st, 2nd) on subsequent pages of the same month load for ascending order
    useEffect(() => {
        if (!loadingSummary && currentPage < lastPage && currentPage < 5) {
            const month = currentDate.getMonth() + 1;
            const year = currentDate.getFullYear();
            dispatch(fetchAttendanceSummary({ page: currentPage + 1, month, year }));
        }
    }, [loadingSummary, currentPage, lastPage, currentDate, dispatch]);

    const sortedSummary = useMemo(() => {
        if (!Array.isArray(summary) || summary.length === 0) return [];
        return [...summary].sort((a, b) => parseAttendanceDateMs(a) - parseAttendanceDateMs(b));
    }, [summary]);

    const onRefresh = () => {
        loadData(1);
    };

    const onLoadMore = () => {
        if (!loadingSummary && currentPage < lastPage) {
            const month = currentDate.getMonth() + 1;
            const year = currentDate.getFullYear();
            dispatch(fetchAttendanceSummary({ page: currentPage + 1, month, year }));
        }
    };

    const changeMonth = (increment) => {
        const next = new Date(currentDate);
        next.setMonth(next.getMonth() + increment);
        
        // Optional: Don't allow going past current month in future?
        // if (next > new Date()) return;

        setCurrentDate(next);
    };

    const formattedMonthYear = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

    const formatDuration = (val) => {
        if (!val || val === 0 || val === '0h 0m' || val === '-') return '-';
        if (typeof val === 'string' && (val.includes('h') || val.includes('m'))) return val;
        const hrs = Math.floor(val);
        const mins = Math.round((val - hrs) * 60);
        return `${hrs}h ${mins}m`;
    };

    const renderHeader = () => (
        <View style={styles.tableHeader}>
            <Text style={[styles.columnHeader, { width: 120 }]}>Date</Text>
            <Text style={[styles.columnHeader, { width: 120 }]}>Status</Text>
            <Text style={[styles.columnHeader, { width: 160 }]}>Status Reason</Text>
            <Text style={[styles.columnHeader, { width: 90 }]}>First In</Text>
            <Text style={[styles.columnHeader, { width: 90 }]}>Last Out</Text>
            <Text style={[styles.columnHeader, { width: 100 }]}>Total Hours</Text>
            <Text style={[styles.columnHeader, { width: 100 }]}>Office</Text>
            <Text style={[styles.columnHeader, { width: 100 }]}>Field</Text>
            <Text style={[styles.columnHeader, { width: 90 }]}>Break</Text>
            <Text style={[styles.columnHeader, { width: 90 }]}>Late By</Text>
            <Text style={[styles.columnHeader, { width: 90 }]}>Grace Bal</Text>
            <Text style={[styles.columnHeader, { width: 140 }]}>Late Reason</Text>
        </View>
    );

    const renderItem = ({ item, index }) => {
        const isEven = index % 2 === 0;
        const rowBg = isEven ? COLORS.rowEven : COLORS.rowOdd;
        const statusColor = getStatusColor(item.status);

        const officeTime = item.formatted_hours?.office || item.formattedHours?.office || formatDuration(item.office_hours || item.officeHours) || '-';
        const fieldTime = item.formatted_hours?.field || item.formattedHours?.field || formatDuration(item.field_hours || item.fieldHours) || '-';
        const totalTime = item.formatted_hours?.total || item.formattedHours?.total || formatDuration(item.hours) || '-';
        const firstIn = item.first_in || item.firstIn || item.punch_in || '-';
        const lastOut = item.last_out || item.lastOut || item.punch_out || '-';
        
        const statusReason = item.status_reason || item.statusReason || '-';
        const breakTime = item.break_time || item.breakTime || 0;
        const lateBy = item.late_by || item.lateBy || '-';
        const graceBalance = item.grace_balance || item.graceBalance || '-';
        const lateReason = item.late_reason || item.lateReason || '-';

        return (
            <View style={[styles.tableRow, { backgroundColor: rowBg }]}>
                <Text style={[styles.cell, { width: 120, fontSize: 12, fontWeight: '600', textAlign: 'left', paddingLeft: 12, color: '#1E293B' }]}>{item.display_date || item.date}</Text>
                <View style={{ width: 120 }}>
                    <View style={[styles.statusBadge, { backgroundColor: `${statusColor}15`, width: '90%' }]}>
                        <Text style={[styles.statusText, { color: statusColor }]}>{item.status || 'N/A'}</Text>
                    </View>
                </View>
                <Text style={[styles.cell, { width: 160, fontSize: 11, fontStyle: 'italic', color: '#64748B' }]}>{statusReason}</Text>

                <Text style={[styles.cell, { width: 90 }]}>{firstIn}</Text>
                <Text style={[styles.cell, { width: 90 }]}>{lastOut}</Text>
                
                <Text style={[styles.cell, { width: 100, color: COLORS.primary, fontWeight: '700' }]}>{totalTime}</Text>
                <Text style={[styles.cell, { width: 100, fontWeight: '600' }]}>{officeTime}</Text>
                <Text style={[styles.cell, { width: 100, fontWeight: '600' }]}>{fieldTime}</Text>
                
                <Text style={[styles.cell, { width: 90 }]}>{formatDuration(breakTime)}</Text>
                <Text style={[styles.cell, { width: 90, color: '#F59E0B' }]}>{lateBy !== '-' ? lateBy : '-'}</Text>
                <Text style={[styles.cell, { width: 90, color: '#10B981' }]}>{graceBalance !== '-' ? graceBalance : '-'}</Text>
                <Text style={[styles.cell, { width: 140, fontSize: 11, color: '#EF4444' }]} numberOfLines={2}>{lateReason !== '-' ? lateReason : '-'}</Text>
            </View>
        );
    };

    const getStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'present': return COLORS.success;
            case 'absent': return COLORS.danger;
            case 'leave': return COLORS.warning;
            case 'half day': return COLORS.warning;
            case 'late': return '#F97316'; // Orange
            case 'holiday': return '#8B5CF6'; // Violet
            case 'weekoff': return '#64748B'; // Slate Gray
            default: return '#475569';
        }
    };

    const renderFooter = () => {
        if (!loadingSummary || currentPage === 1) return null;
        return (
            <View style={styles.footerLoader}>
                <ActivityIndicator color={COLORS.primary} />
            </View>
        );
    };

    return (
        <GlassBackground>
            <Header title="Attendance Summary" />

            <View className="flex-1 px-3.5 pt-3">
                {/* Period Filter Bar */}
                <View className="flex-row items-center justify-between bg-white rounded-2xl border border-slate-200/80 p-2.5 mb-3 shadow-sm">
                    <TouchableOpacity
                        className="w-9 h-9 rounded-xl bg-zinc-50 border border-slate-200 items-center justify-center"
                        onPress={() => changeMonth(-1)}
                    >
                        <Ionicons name="chevron-back" size={18} color="#3F3F46" />
                    </TouchableOpacity>
                    
                    <View className="flex-row items-center gap-2">
                        <Text className="text-[15px] font-bold text-zinc-950">{formattedMonthYear}</Text>
                        {loadingSummary && <ActivityIndicator size="small" color={COLORS.primary} />}
                    </View>
                    
                    <TouchableOpacity
                        className="w-9 h-9 rounded-xl bg-zinc-50 border border-slate-200 items-center justify-center"
                        onPress={() => changeMonth(1)}
                    >
                        <Ionicons name="chevron-forward" size={18} color="#3F3F46" />
                    </TouchableOpacity>
                </View>

                <View className="flex-1 bg-white rounded-[20px] border border-slate-200/80 overflow-hidden shadow-sm mb-4">
                    <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                        <View>
                            {renderHeader()}

                            {loadingSummary && currentPage === 1 ? (
                                <View style={[styles.center, { width: 1000 }]}>
                                    <ActivityIndicator size="large" color={COLORS.primary} />
                                    <Text className="mt-3 text-zinc-500 text-sm font-medium">Fetching records...</Text>
                                </View>
                            ) : (
                                <FlatList
                                    data={sortedSummary}
                                    keyExtractor={(item, index) => String(item?.date || item?.id || index)}
                                    renderItem={renderItem}
                                    refreshControl={<RefreshControl refreshing={loadingSummary && currentPage === 1} onRefresh={onRefresh} />}
                                    onEndReached={onLoadMore}
                                    onEndReachedThreshold={0.5}
                                    ListFooterComponent={renderFooter}
                                    ListEmptyComponent={<Text style={styles.emptyText}>No attendance records found.</Text>}
                                    contentContainerStyle={{ paddingBottom: 20 }}
                                />
                            )}
                        </View>
                    </ScrollView>
                </View>
            </View>
        </GlassBackground>
    );
};



export default AttandanceSummary;
