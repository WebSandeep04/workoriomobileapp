import React, { useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSelector, useDispatch } from 'react-redux';
import { fetchAttendanceStatus } from '../store/slices/attendanceSlice';
import Header from '../components/Header';
import DashboardStats from '../components/DashboardStats';
import AttendanceActionCard from '../components/AttendanceActionCard';
import AttendanceTimeline from '../components/AttendanceTimeline';

const AttandanceScreen = () => {
    const dispatch = useDispatch();
    const {
        worklogValidation,
        loading,
    } = useSelector(state => state.attendance);

    useFocusEffect(
        useCallback(() => {
            dispatch(fetchAttendanceStatus());
        }, [dispatch])
    );

    const loadStatus = () => {
        dispatch(fetchAttendanceStatus());
    };

    // 1. Loading State
    if (loading) {
        return (
            <View className="flex-1 bg-[#F8FAFC]">
                <Header title="Attendance" />
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color="#434AFA" />
                    <Text className="mt-3 text-slate-500 text-sm font-medium">Loading Status...</Text>
                </View>
            </View>
        );
    }

    // 2. Worklog Block State
    if (worklogValidation && !worklogValidation.can_perform_attendance) {
        return (
            <View className="flex-1 bg-[#F8FAFC]">
                <Header title="Access Restricted" />
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
                    refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStatus} colors={['#434AFA']} />}
                >
                    <View className="bg-white rounded-3xl p-8 items-center border border-red-100">
                        <View className="w-16 h-16 rounded-2xl bg-red-50 justify-center items-center mb-5">
                            <Ionicons name="alert-circle" size={32} color="#EF4444" />
                        </View>
                        <Text className="text-xl font-bold text-slate-900 mb-3 text-center">
                            Action Required
                        </Text>
                        <Text className="text-[15px] text-slate-500 text-center leading-6 mb-4">
                            {worklogValidation.message || 'You need to complete your pending worklogs before continuing.'}
                        </Text>
                    </View>
                </ScrollView>
            </View>
        );
    }

    return (
        <View className="flex-1 bg-[#F8FAFC]">
            <Header title="Attendance" />
            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: 32 }}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStatus} colors={['#434AFA']} />}
            >
                {/* Hero Punch Card */}
                <AttendanceActionCard />

                {/* Today's Metrics */}
                <DashboardStats />

                {/* Vertical Activity Timeline */}
                <AttendanceTimeline />
            </ScrollView>
        </View>
    );
};

export default AttandanceScreen;
