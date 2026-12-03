import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSelector } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';

const StatCard = ({ title, value, iconName, color, bgTint }) => {
    return (
        <View className="flex-1 bg-white rounded-2xl p-4 border border-slate-200/80 justify-between min-h-[104px]">
            <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[11.5px] font-semibold text-slate-500 flex-1" numberOfLines={1}>
                    {title}
                </Text>
                <View style={[styles.iconBadge, { backgroundColor: bgTint }]}>
                    <Ionicons name={iconName} size={17} color={color} />
                </View>
            </View>
            <Text className="text-[22px] font-bold text-slate-900 tracking-tight mt-2" numberOfLines={1}>
                {value}
            </Text>
        </View>
    );
};

const DashboardStats = () => {
    const { workingHours, completedHours, cycles } = useSelector(state => state.attendance);

    return (
        <View className="px-4 pt-4 gap-3">
            <Text className="text-[15px] font-bold text-slate-900 tracking-tight">Today&apos;s Overview</Text>
            <View className="flex-row gap-3">
                <StatCard
                    title="Worked Today"
                    value={completedHours || '0h 0m'}
                    iconName="time-outline"
                    color="#434AFA"
                    bgTint="#EEF2FF"
                />
                <StatCard
                    title="Total Elapsed"
                    value={workingHours || '0h 0m'}
                    iconName="hourglass-outline"
                    color="#10B981"
                    bgTint="#ECFDF5"
                />
            </View>
            <View className="flex-row gap-3">
                <StatCard
                    title="Office Cycles"
                    value={cycles?.office_cycles || '0'}
                    iconName="business-outline"
                    color="#EC4899"
                    bgTint="#FDF2F8"
                />
                <StatCard
                    title="Field Visits"
                    value={cycles?.field_cycles || '0'}
                    iconName="navigate-circle-outline"
                    color="#F97316"
                    bgTint="#FFF7ED"
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    iconBadge: {
        width: 34,
        height: 34,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default DashboardStats;
