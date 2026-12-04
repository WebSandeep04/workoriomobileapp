import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    FlatList,
    ActivityIndicator,
    Modal,
    StatusBar,
    RefreshControl,
} from 'react-native';
import Header from '../components/Header';
import { GlassBackground } from '../components/ui';
import Toast from 'react-native-toast-message';
import Ionicons from 'react-native-vector-icons/Ionicons';
import api from '../api/client';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

const getInitials = (name) => {
    if (!name) return 'E';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.substring(0, 2).toUpperCase();
};

const PayrollReportScreen = () => {
    const [reportData, setReportData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState('');
    const [monthModalVisible, setMonthModalVisible] = useState(false);
    const [tempYear, setTempYear] = useState(new Date().getFullYear());

    useEffect(() => {
        const today = new Date();
        const curYear = today.getFullYear();
        const curMonth = String(today.getMonth() + 1).padStart(2, '0');
        setSelectedMonth(`${curYear}-${curMonth}`);
        setTempYear(curYear);
    }, []);

    const fetchReport = useCallback(async () => {
        if (!selectedMonth) return;
        setLoading(true);
        try {
            const [y, m] = selectedMonth.split('-');
            const response = await api.get('/payroll/report', {
                params: { month: parseInt(m, 10), year: parseInt(y, 10) },
            });
            if (response.data?.success) {
                setReportData(Array.isArray(response.data.data) ? response.data.data : []);
            } else {
                Toast.show({
                    type: 'error',
                    text1: 'Load Failed',
                    text2: response.data?.message || 'Unable to load payroll records.',
                });
            }
        } catch (error) {
            console.error('[PayrollReport] fetch failed:', error);
            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to fetch report data.' });
        } finally {
            setLoading(false);
        }
    }, [selectedMonth]);

    useEffect(() => {
        if (selectedMonth) {
            fetchReport();
        }
    }, [selectedMonth, fetchReport]);

    const payrollSummary = useMemo(() => {
        const count = reportData.length;
        const totalBase = reportData.reduce((sum, item) => sum + (Number(item.base_salary) || 0), 0);
        return { count, totalBase };
    }, [reportData]);

    const periodLabel = selectedMonth
        ? `${MONTHS_FULL[parseInt(selectedMonth.split('-')[1], 10) - 1]} ${selectedMonth.split('-')[0]}`
        : 'Choose Month';

    const renderMonthYearPicker = () => (
        <Modal
            visible={monthModalVisible}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setMonthModalVisible(false)}
        >
            <View className="flex-1 bg-slate-900/50 justify-center px-5">
                <View className="bg-white rounded-3xl p-5 border border-slate-200">
                    <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-slate-100">
                        <TouchableOpacity
                            className="w-9 h-9 rounded-xl bg-slate-100 items-center justify-center"
                            onPress={() => setTempYear((prev) => prev - 1)}
                        >
                            <Ionicons name="chevron-back" size={18} color="#1E293B" />
                        </TouchableOpacity>
                        <Text className="text-[17px] font-bold text-zinc-950">{tempYear}</Text>
                        <TouchableOpacity
                            className="w-9 h-9 rounded-xl bg-slate-100 items-center justify-center"
                            onPress={() => setTempYear((prev) => prev + 1)}
                        >
                            <Ionicons name="chevron-forward" size={18} color="#1E293B" />
                        </TouchableOpacity>
                    </View>

                    <View className="flex-row flex-wrap justify-between gap-y-2.5 mb-4">
                        {MONTHS_SHORT.map((mLabel, idx) => {
                            const target = `${tempYear}-${String(idx + 1).padStart(2, '0')}`;
                            const act = selectedMonth === target;
                            return (
                                <TouchableOpacity
                                    key={idx}
                                    className={`w-[23%] py-3 rounded-xl items-center border ${
                                        act
                                            ? 'bg-[#434AFA] border-[#434AFA]'
                                            : 'bg-slate-50 border-slate-200/80'
                                    }`}
                                    onPress={() => {
                                        setSelectedMonth(target);
                                        setMonthModalVisible(false);
                                    }}
                                >
                                    <Text
                                        className={`text-[12.5px] font-bold ${
                                            act ? 'text-white' : 'text-zinc-700'
                                        }`}
                                    >
                                        {mLabel}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <TouchableOpacity
                        className="h-11 rounded-2xl bg-slate-100 items-center justify-center"
                        onPress={() => setMonthModalVisible(false)}
                    >
                        <Text className="text-[13px] font-bold text-zinc-700">Cancel</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );

    const renderHeaderBento = () => (
        <View className="px-4 pt-3.5 pb-2">
            {/* Period Selector & Summary Hero */}
            <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3">
                <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center gap-3 flex-1 mr-2">
                        <View className="w-11 h-11 rounded-2xl bg-[#434AFA] items-center justify-center">
                            <Ionicons name="cash-outline" size={20} color="#FFFFFF" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                Payroll Cycle
                            </Text>
                            <Text className="text-[16px] font-bold text-zinc-950 mt-0.5" numberOfLines={1}>
                                {periodLabel}
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        className="flex-row items-center gap-1.5 bg-indigo-50 border border-indigo-200 px-3 py-2 rounded-2xl"
                        onPress={() => setMonthModalVisible(true)}
                    >
                        <Ionicons name="calendar-outline" size={15} color="#434AFA" />
                        <Text className="text-[12px] font-bold text-[#434AFA]">Change</Text>
                    </TouchableOpacity>
                </View>

                <View className="flex-row gap-2.5 pt-3 border-t border-slate-100">
                    <View className="flex-1 bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3">
                        <Text className="text-[10.5px] font-bold uppercase text-indigo-500">Employees</Text>
                        <Text className="text-[18px] font-bold text-zinc-950 mt-0.5">{payrollSummary.count}</Text>
                    </View>
                    <View className="flex-1 bg-emerald-50/70 border border-emerald-100 rounded-2xl p-3">
                        <Text className="text-[10.5px] font-bold uppercase text-emerald-700">Total Base</Text>
                        <Text className="text-[18px] font-bold text-zinc-950 mt-0.5" numberOfLines={1}>
                            ₹{payrollSummary.totalBase.toLocaleString('en-IN')}
                        </Text>
                    </View>
                </View>
            </View>
        </View>
    );

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Salary Report" subtitle="Monthly Payroll & Attendance" />

            {loading && reportData.length === 0 ? (
                <View className="flex-1">
                    {renderHeaderBento()}
                    <View className="flex-1 justify-center items-center pb-16">
                        <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                            <ActivityIndicator size="large" color="#434AFA" />
                        </View>
                        <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                            Loading salary statements...
                        </Text>
                    </View>
                </View>
            ) : (
                <FlatList
                    data={reportData}
                    keyExtractor={(item, idx) =>
                        item?.employee_id != null ? String(item.employee_id) : String(idx)
                    }
                    ListHeaderComponent={renderHeaderBento()}
                    contentContainerStyle={{ paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={loading} onRefresh={fetchReport} colors={['#434AFA']} />
                    }
                    ListEmptyComponent={
                        <View className="mx-4 mt-2 bg-white rounded-3xl p-8 items-center border border-slate-200/80">
                            <View className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-3">
                                <Ionicons name="cash-outline" size={26} color="#434AFA" />
                            </View>
                            <Text className="text-[15px] font-bold text-zinc-950">No Payroll Records</Text>
                            <Text className="text-[12px] text-zinc-500 text-center mt-1">
                                No salary records found for {periodLabel}.
                            </Text>
                        </View>
                    }
                    renderItem={({ item }) => (
                        <View className="mx-4 bg-white rounded-3xl p-4 mb-3 border border-slate-200/80">
                            <View className="flex-row items-center justify-between gap-2.5 mb-3">
                                <View className="flex-row items-center gap-3 flex-1">
                                    <View className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center">
                                        <Text className="text-[13px] font-bold text-[#434AFA]">
                                            {getInitials(item.employee_name)}
                                        </Text>
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-[15px] font-bold text-zinc-950" numberOfLines={1}>
                                            {item.employee_name}
                                        </Text>
                                        <Text className="text-[11px] font-medium text-zinc-400">
                                            Base Compensation
                                        </Text>
                                    </View>
                                </View>

                                <View className="px-3 py-1.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                                    <Text className="text-[14px] font-bold text-emerald-700">
                                        ₹{item.base_salary || 0}
                                    </Text>
                                </View>
                            </View>

                            <View className="flex-row gap-2 pt-3 border-t border-slate-100">
                                <View className="flex-1 bg-slate-50 rounded-2xl p-2.5 items-center border border-slate-100">
                                    <Ionicons name="calendar-clear-outline" size={14} color="#434AFA" />
                                    <Text className="text-[14px] font-bold text-zinc-950 mt-1">
                                        {item.attendance_summary?.total_working_days || 0}
                                    </Text>
                                    <Text className="text-[10px] font-semibold text-zinc-500">Work Days</Text>
                                </View>

                                <View className="flex-1 bg-emerald-50/70 rounded-2xl p-2.5 items-center border border-emerald-100">
                                    <Ionicons name="checkmark-circle-outline" size={14} color="#10B981" />
                                    <Text className="text-[14px] font-bold text-emerald-700 mt-1">
                                        {item.attendance_summary?.total_present_combined || 0}
                                    </Text>
                                    <Text className="text-[10px] font-semibold text-emerald-700">Present</Text>
                                </View>

                                <View className="flex-1 bg-rose-50/70 rounded-2xl p-2.5 items-center border border-rose-100">
                                    <Ionicons name="close-circle-outline" size={14} color="#EF4444" />
                                    <Text className="text-[14px] font-bold text-rose-600 mt-1">
                                        {item.attendance_summary?.days_absent || 0}
                                    </Text>
                                    <Text className="text-[10px] font-semibold text-rose-600">Absent</Text>
                                </View>
                            </View>
                        </View>
                    )}
                />
            )}
            {renderMonthYearPicker()}
        </GlassBackground>
    );
};

export default PayrollReportScreen;
