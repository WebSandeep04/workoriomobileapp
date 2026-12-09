import React from 'react';
import { View, Text } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Header from '../components/Header';
import { GlassBackground } from '../components/ui';

const LeaveBalance = () => {
    return (
        <GlassBackground>
            <Header title="Leave Balance" />
            <View className="flex-1 p-4">
                <View className="bg-white rounded-[20px] border border-slate-200/80 p-6 items-center shadow-sm">
                    <View className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-3">
                        <Ionicons name="calendar-outline" size={24} color="#434AFA" />
                    </View>
                    <Text className="text-[15px] font-bold text-zinc-950 mb-1">Leave Balances</Text>
                    <Text className="text-xs text-zinc-500 text-center">
                        View your available leave quotas and balances.
                    </Text>
                </View>
            </View>
        </GlassBackground>
    );
};

export default LeaveBalance;
