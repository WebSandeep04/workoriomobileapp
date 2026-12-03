import React, { useState, useEffect, useMemo } from 'react';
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

const getStatusVisual = (status = '') => {
    const s = String(status).toLowerCase();
    if (['sent', 'delivered', 'read', 'completed'].includes(s)) {
        return {
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            text: 'text-emerald-700',
            dot: 'bg-emerald-500',
            hex: '#10B981',
        };
    }
    if (s === 'failed') {
        return {
            bg: 'bg-rose-50',
            border: 'border-rose-200',
            text: 'text-rose-700',
            dot: 'bg-rose-500',
            hex: '#EF4444',
        };
    }
    return {
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        text: 'text-amber-700',
        dot: 'bg-amber-500',
        hex: '#F59E0B',
    };
};

const WhatsappCampaignReportScreen = () => {
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedCampaign, setSelectedCampaign] = useState(null);

    useEffect(() => {
        fetchCampaigns();
    }, []);

    const fetchCampaigns = async () => {
        setLoading(true);
        try {
            const response = await api.get('/whatsapp-campaigns/report');
            if (response.data?.success) {
                setCampaigns(response.data.data?.data || response.data.data || []);
            } else {
                Toast.show({ type: 'error', text1: 'Load Failed', text2: 'Unable to load campaigns.' });
            }
        } catch (error) {
            console.error('[WhatsAppReport] fetch failed:', error);
            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to fetch campaigns.' });
        } finally {
            setLoading(false);
        }
    };

    const fetchCampaignDetails = async (id) => {
        setDetailLoading(true);
        setModalVisible(true);
        try {
            const response = await api.get(`/whatsapp-campaigns/report/${id}`);
            if (response.data?.success) {
                setSelectedCampaign(response.data.data);
            } else {
                Toast.show({ type: 'error', text1: 'Load Failed', text2: 'Unable to load details.' });
                setModalVisible(false);
            }
        } catch (error) {
            console.error('[WhatsAppReport] detail fetch failed:', error);
            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to fetch details.' });
            setModalVisible(false);
        } finally {
            setDetailLoading(false);
        }
    };

    const totals = useMemo(() => {
        const totalSent = campaigns.reduce((s, c) => s + (Number(c.sent_count) || 0), 0);
        const totalFailed = campaigns.reduce((s, c) => s + (Number(c.failed_count) || 0), 0);
        return { count: campaigns.length, totalSent, totalFailed };
    }, [campaigns]);

    const renderHeroBento = () => (
        <View className="px-4 pt-3.5 pb-2">
            <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-2">
                <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center gap-3 flex-1 mr-2">
                        <View className="w-11 h-11 rounded-2xl bg-emerald-500 items-center justify-center">
                            <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                Broadcast Analytics
                            </Text>
                            <View className="flex-row items-baseline gap-2 mt-0.5">
                                <Text className="text-[22px] font-bold text-zinc-950">{totals.count}</Text>
                                <Text className="text-[12px] font-medium text-zinc-500">Campaigns</Text>
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity
                        className="flex-row items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-2xl"
                        onPress={fetchCampaigns}
                        disabled={loading}
                    >
                        <Ionicons name="refresh" size={15} color="#047857" />
                        <Text className="text-[12px] font-bold text-emerald-700">Refresh</Text>
                    </TouchableOpacity>
                </View>

                <View className="flex-row gap-2.5 pt-3 border-t border-slate-100">
                    <View className="flex-1 bg-emerald-50/80 border border-emerald-100 rounded-2xl p-2.5 flex-row items-center gap-2">
                        <Ionicons name="checkmark-done-outline" size={16} color="#10B981" />
                        <View>
                            <Text className="text-[15px] font-bold text-zinc-950">{totals.totalSent}</Text>
                            <Text className="text-[10px] font-semibold text-emerald-700">Total Sent</Text>
                        </View>
                    </View>
                    <View className="flex-1 bg-rose-50/80 border border-rose-100 rounded-2xl p-2.5 flex-row items-center gap-2">
                        <Ionicons name="alert-circle-outline" size={16} color="#EF4444" />
                        <View>
                            <Text className="text-[15px] font-bold text-zinc-950">{totals.totalFailed}</Text>
                            <Text className="text-[10px] font-semibold text-rose-600">Total Failed</Text>
                        </View>
                    </View>
                </View>
            </View>
        </View>
    );

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="WhatsApp Campaigns" subtitle="Broadcast Delivery & Engagement" />

            {loading && campaigns.length === 0 ? (
                <View className="flex-1">
                    {renderHeroBento()}
                    <View className="flex-1 justify-center items-center pb-16">
                        <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                            <ActivityIndicator size="large" color="#10B981" />
                        </View>
                        <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                            Loading campaigns...
                        </Text>
                    </View>
                </View>
            ) : (
                <FlatList
                    data={campaigns}
                    keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                    ListHeaderComponent={renderHeroBento()}
                    contentContainerStyle={{ paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={loading} onRefresh={fetchCampaigns} colors={['#10B981']} />
                    }
                    ListEmptyComponent={
                        <View className="mx-4 mt-2 bg-white rounded-3xl p-8 items-center border border-slate-200/80">
                            <View className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 items-center justify-center mb-3">
                                <Ionicons name="logo-whatsapp" size={28} color="#10B981" />
                            </View>
                            <Text className="text-[15px] font-bold text-zinc-950">No Campaigns Found</Text>
                            <Text className="text-[12px] text-zinc-500 text-center mt-1">
                                Broadcast campaign reports will appear here.
                            </Text>
                        </View>
                    }
                    renderItem={({ item }) => {
                        const statusVis = getStatusVisual(item.status);
                        const sent = Number(item.sent_count) || 0;
                        const total = Number(item.members_count) || 0;
                        const pct = total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0;

                        return (
                            <TouchableOpacity
                                className="mx-4 bg-white rounded-3xl p-4 mb-3 border border-slate-200/80"
                                activeOpacity={0.8}
                                onPress={() => fetchCampaignDetails(item.id)}
                            >
                                <View className="flex-row items-center justify-between gap-2.5 mb-3">
                                    <View className="flex-row items-center gap-2.5 flex-1">
                                        <View className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 items-center justify-center">
                                            <Ionicons name="megaphone-outline" size={18} color="#10B981" />
                                        </View>
                                        <Text className="text-[15px] font-bold text-zinc-950 flex-1" numberOfLines={1}>
                                            {item.name}
                                        </Text>
                                    </View>

                                    <View
                                        className={`flex-row items-center gap-1.5 px-2.5 py-1 rounded-full border ${statusVis.bg} ${statusVis.border}`}
                                    >
                                        <View className={`w-1.5 h-1.5 rounded-full ${statusVis.dot}`} />
                                        <Text className={`text-[10px] font-bold uppercase ${statusVis.text}`}>
                                            {item.status || 'pending'}
                                        </Text>
                                    </View>
                                </View>

                                {/* 3-Column Funnel */}
                                <View className="flex-row gap-2 mb-3">
                                    <View className="flex-1 bg-emerald-50/70 border border-emerald-100 rounded-2xl p-2.5 items-center">
                                        <Text className="text-[16px] font-bold text-emerald-700">{sent}</Text>
                                        <Text className="text-[10px] font-semibold text-emerald-700">Sent</Text>
                                    </View>
                                    <View className="flex-1 bg-rose-50/70 border border-rose-100 rounded-2xl p-2.5 items-center">
                                        <Text className="text-[16px] font-bold text-rose-600">
                                            {item.failed_count || 0}
                                        </Text>
                                        <Text className="text-[10px] font-semibold text-rose-600">Failed</Text>
                                    </View>
                                    <View className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl p-2.5 items-center">
                                        <Text className="text-[16px] font-bold text-zinc-950">{total}</Text>
                                        <Text className="text-[10px] font-semibold text-zinc-500">Total</Text>
                                    </View>
                                </View>

                                {/* Delivery Progress */}
                                <View className="flex-row items-center gap-2">
                                    <View className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                        <View
                                            className="h-1.5 rounded-full bg-emerald-500"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </View>
                                    <Text className="text-[11px] font-bold text-zinc-500">{pct}%</Text>
                                    <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
                                </View>
                            </TouchableOpacity>
                        );
                    }}
                />
            )}

            {/* Detail Modal */}
            <Modal
                visible={modalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setModalVisible(false)}
            >
                <View className="flex-1 bg-slate-900/50 justify-end">
                    <View className="bg-white rounded-t-3xl h-[80%] max-h-[80%] overflow-hidden">
                        <View className="w-11 h-1 rounded-full bg-slate-200 self-center mt-3" />
                        <View className="flex-row justify-between items-center px-5 py-3.5 border-b border-slate-100">
                            <View>
                                <Text className="text-[16px] font-bold text-zinc-950">Campaign Details</Text>
                                <Text className="text-[11.5px] text-zinc-500">
                                    Recipient delivery status log
                                </Text>
                            </View>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
                                onPress={() => setModalVisible(false)}
                            >
                                <Ionicons name="close" size={18} color="#3F3F46" />
                            </TouchableOpacity>
                        </View>

                        {detailLoading ? (
                            <View className="flex-1 justify-center items-center">
                                <ActivityIndicator size="large" color="#10B981" />
                            </View>
                        ) : selectedCampaign ? (
                            <FlatList
                                data={selectedCampaign.members || []}
                                keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                                contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
                                renderItem={({ item }) => {
                                    const mVis = getStatusVisual(item.status);
                                    return (
                                        <View className="flex-row items-center justify-between py-3 px-3 mb-2 rounded-2xl bg-slate-50 border border-slate-100">
                                            <View className="flex-1 mr-3">
                                                <Text className="text-[13.5px] font-bold text-zinc-900" numberOfLines={1}>
                                                    {item.name}
                                                </Text>
                                                <Text className="text-[11.5px] text-zinc-500 mt-0.5">
                                                    {item.phone_number}
                                                </Text>
                                            </View>
                                            <View className="items-end">
                                                <View
                                                    className={`px-2.5 py-0.5 rounded-full border ${mVis.bg} ${mVis.border}`}
                                                >
                                                    <Text className={`text-[10px] font-bold uppercase ${mVis.text}`}>
                                                        {item.status}
                                                    </Text>
                                                </View>
                                                {!!item.error_message && (
                                                    <Text
                                                        className="text-[10.5px] text-rose-600 mt-1 max-w-[150px]"
                                                        numberOfLines={1}
                                                    >
                                                        {item.error_message}
                                                    </Text>
                                                )}
                                            </View>
                                        </View>
                                    );
                                }}
                            />
                        ) : (
                            <Text className="text-center text-zinc-400 mt-8 text-[13px]">
                                No details available.
                            </Text>
                        )}
                    </View>
                </View>
            </Modal>
        </GlassBackground>
    );
};

export default WhatsappCampaignReportScreen;
