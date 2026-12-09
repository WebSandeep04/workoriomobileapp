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

const PAGE_SIZE = 10;

const WhatsappCampaignReportScreen = () => {
    const [campaigns, setCampaigns] = useState([]);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [loading, setLoading] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedCampaign, setSelectedCampaign] = useState(null);

    useEffect(() => {
        fetchCampaigns(1);
    }, []);

    const fetchCampaigns = async (targetPage = 1) => {
        setLoading(true);
        try {
            const response = await api.get('/whatsapp-campaigns/report', {
                params: { page: targetPage, per_page: PAGE_SIZE },
            });
            if (response.data?.success) {
                const payload = response.data.data;
                const list = Array.isArray(payload)
                    ? payload
                    : (Array.isArray(payload?.data) ? payload.data : (response.data.campaigns || []));

                const serverCurrent = Number(payload?.current_page ?? response.data?.current_page ?? 0);
                const serverLast = Number(payload?.last_page ?? response.data?.last_page ?? 0);
                const serverTotal = Number(payload?.total ?? response.data?.total ?? list.length ?? 0);

                if (serverLast > 0) {
                    setCampaigns(list);
                    setPage(serverCurrent || targetPage);
                    setPagination({
                        current_page: serverCurrent || targetPage,
                        last_page: serverLast,
                        total: serverTotal,
                    });
                } else {
                    // Fallback client-side pagination if backend returns full flat array
                    const computedLast = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
                    const safePage = Math.min(Math.max(1, targetPage), computedLast);
                    setCampaigns(list);
                    setPage(safePage);
                    setPagination({
                        current_page: safePage,
                        last_page: computedLast,
                        total: list.length,
                        isClientPaged: true,
                    });
                }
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

    const displayedCampaigns = useMemo(() => {
        if (!pagination.isClientPaged) return campaigns;
        const start = (page - 1) * PAGE_SIZE;
        return campaigns.slice(start, start + PAGE_SIZE);
    }, [campaigns, page, pagination.isClientPaged]);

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
        const totalMembers = campaigns.reduce((s, c) => s + (Number(c.members_count ?? c.total_members) || 0), 0);
        const totalPending = Math.max(0, totalMembers - totalSent - totalFailed);
        return {
            count: pagination.total || campaigns.length,
            totalSent,
            totalFailed,
            totalPending,
        };
    }, [campaigns, pagination.total]);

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
                        onPress={() => fetchCampaigns(page)}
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
                    data={displayedCampaigns}
                    keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                    ListHeaderComponent={renderHeroBento()}
                    contentContainerStyle={{ paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={loading} onRefresh={() => fetchCampaigns(1)} colors={['#10B981']} />
                    }
                    ListFooterComponent={
                        pagination.last_page > 1 ? (
                            <View className="mx-4 mt-1 mb-4 bg-white rounded-2xl px-4 py-3 border border-slate-200/80 flex-row items-center justify-between">
                                <TouchableOpacity
                                    className={`flex-row items-center gap-1 px-3 py-2 rounded-xl border ${
                                        page <= 1 ? 'bg-slate-50 border-slate-200 opacity-50' : 'bg-emerald-50 border-emerald-200'
                                    }`}
                                    disabled={page <= 1 || loading}
                                    onPress={() => fetchCampaigns(page - 1)}
                                >
                                    <Ionicons name="chevron-back" size={14} color={page <= 1 ? '#94A3B8' : '#047857'} />
                                    <Text className={`text-xs font-bold ${page <= 1 ? 'text-slate-400' : 'text-emerald-700'}`}>
                                        Prev
                                    </Text>
                                </TouchableOpacity>

                                <View className="items-center">
                                    <Text className="text-xs font-bold text-slate-800">
                                        Page {page} of {pagination.last_page}
                                    </Text>
                                    <Text className="text-[10.5px] font-medium text-slate-500">
                                        {pagination.total} campaigns
                                    </Text>
                                </View>

                                <TouchableOpacity
                                    className={`flex-row items-center gap-1 px-3 py-2 rounded-xl border ${
                                        page >= pagination.last_page ? 'bg-slate-50 border-slate-200 opacity-50' : 'bg-emerald-50 border-emerald-200'
                                    }`}
                                    disabled={page >= pagination.last_page || loading}
                                    onPress={() => fetchCampaigns(page + 1)}
                                >
                                    <Text className={`text-xs font-bold ${page >= pagination.last_page ? 'text-slate-400' : 'text-emerald-700'}`}>
                                        Next
                                    </Text>
                                    <Ionicons name="chevron-forward" size={14} color={page >= pagination.last_page ? '#94A3B8' : '#047857'} />
                                </TouchableOpacity>
                            </View>
                        ) : null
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
                        const failed = Number(item.failed_count) || 0;
                        const total = Number(item.members_count ?? item.total_members) || 0;
                        const pending = item.pending_count !== undefined
                            ? Number(item.pending_count) || 0
                            : Math.max(0, total - sent - failed);
                        const pct = total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0;
                        const metaText = [
                            item.template_name || item.template?.name,
                            item.created_at ? String(item.created_at).slice(0, 10) : null,
                        ].filter(Boolean).join(' • ');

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
                                        <View className="flex-1">
                                            <Text className="text-[15px] font-bold text-zinc-950" numberOfLines={1}>
                                                {item.name || item.campaign_name || `Campaign #${item.id}`}
                                            </Text>
                                            {!!metaText && (
                                                <Text className="text-[11px] text-slate-500 mt-0.5" numberOfLines={1}>
                                                    {metaText}
                                                </Text>
                                            )}
                                        </View>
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

                                {/* 4-Column Funnel */}
                                <View className="flex-row gap-2 mb-3">
                                    <View className="flex-1 bg-emerald-50/70 border border-emerald-100 rounded-2xl p-2 items-center">
                                        <Text className="text-[15px] font-bold text-emerald-700">{sent}</Text>
                                        <Text className="text-[10px] font-semibold text-emerald-700">Sent</Text>
                                    </View>
                                    <View className="flex-1 bg-rose-50/70 border border-rose-100 rounded-2xl p-2 items-center">
                                        <Text className="text-[15px] font-bold text-rose-600">{failed}</Text>
                                        <Text className="text-[10px] font-semibold text-rose-600">Failed</Text>
                                    </View>
                                    <View className="flex-1 bg-amber-50/70 border border-amber-100 rounded-2xl p-2 items-center">
                                        <Text className="text-[15px] font-bold text-amber-700">{pending}</Text>
                                        <Text className="text-[10px] font-semibold text-amber-700">Pending</Text>
                                    </View>
                                    <View className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl p-2 items-center">
                                        <Text className="text-[15px] font-bold text-zinc-950">{total}</Text>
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
                        ) : selectedCampaign ? (() => {
                            const camp = selectedCampaign.campaign || selectedCampaign;
                            const rawMembers =
                                selectedCampaign.members?.data ||
                                selectedCampaign.members ||
                                camp.members?.data ||
                                camp.members ||
                                selectedCampaign.recipients ||
                                (Array.isArray(selectedCampaign.data) ? selectedCampaign.data : []);
                            const membersList = Array.isArray(rawMembers) ? rawMembers : [];
                            const mSent = Number(camp.sent_count ?? membersList.filter(m => ['sent', 'delivered', 'read', 'completed'].includes(String(m.status || '').toLowerCase())).length) || 0;
                            const mFailed = Number(camp.failed_count ?? membersList.filter(m => String(m.status || '').toLowerCase() === 'failed').length) || 0;
                            const mTotal = Number(camp.members_count ?? membersList.length) || 0;
                            const mPending = Math.max(0, mTotal - mSent - mFailed);

                            return (
                                <FlatList
                                    data={membersList}
                                    keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                                    contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
                                    ListHeaderComponent={
                                        <View className="mb-3">
                                            {!!(camp.name || camp.campaign_name) && (
                                                <Text className="text-[15px] font-bold text-slate-900 mb-2">
                                                    {camp.name || camp.campaign_name}
                                                </Text>
                                            )}
                                            <View className="flex-row gap-2">
                                                <View className="flex-1 bg-slate-50 border border-slate-200/80 rounded-xl p-2 items-center">
                                                    <Text className="text-[14px] font-bold text-slate-900">{mTotal}</Text>
                                                    <Text className="text-[10px] font-semibold text-slate-500">Members</Text>
                                                </View>
                                                <View className="flex-1 bg-emerald-50 border border-emerald-100 rounded-xl p-2 items-center">
                                                    <Text className="text-[14px] font-bold text-emerald-700">{mSent}</Text>
                                                    <Text className="text-[10px] font-semibold text-emerald-700">Sent</Text>
                                                </View>
                                                <View className="flex-1 bg-rose-50 border border-rose-100 rounded-xl p-2 items-center">
                                                    <Text className="text-[14px] font-bold text-rose-600">{mFailed}</Text>
                                                    <Text className="text-[10px] font-semibold text-rose-600">Failed</Text>
                                                </View>
                                                <View className="flex-1 bg-amber-50 border border-amber-100 rounded-xl p-2 items-center">
                                                    <Text className="text-[14px] font-bold text-amber-700">{mPending}</Text>
                                                    <Text className="text-[10px] font-semibold text-amber-700">Pending</Text>
                                                </View>
                                            </View>
                                        </View>
                                    }
                                    ListEmptyComponent={
                                        <Text className="text-center text-zinc-400 mt-8 text-[13px]">
                                            No members found in this campaign.
                                        </Text>
                                    }
                                    renderItem={({ item }) => {
                                        const mVis = getStatusVisual(item.status);
                                        const errTxt = item.error_message || item.error || item.reason;
                                        return (
                                            <View className="flex-row items-center justify-between py-3 px-3 mb-2 rounded-2xl bg-slate-50 border border-slate-100">
                                                <View className="flex-1 mr-3">
                                                    <Text className="text-[13.5px] font-bold text-zinc-900" numberOfLines={1}>
                                                        {item.name || item.contact_name || 'Unknown'}
                                                    </Text>
                                                    <Text className="text-[11.5px] text-zinc-500 mt-0.5">
                                                        {item.phone_number || item.phone || '--'}
                                                    </Text>
                                                </View>
                                                <View className="items-end">
                                                    <View
                                                        className={`px-2.5 py-0.5 rounded-full border ${mVis.bg} ${mVis.border}`}
                                                    >
                                                        <Text className={`text-[10px] font-bold uppercase ${mVis.text}`}>
                                                            {item.status || 'unknown'}
                                                        </Text>
                                                    </View>
                                                    {!!errTxt && (
                                                        <Text
                                                            className="text-[10.5px] text-rose-600 mt-1 max-w-[160px]"
                                                            numberOfLines={2}
                                                        >
                                                            {errTxt}
                                                        </Text>
                                                    )}
                                                </View>
                                            </View>
                                        );
                                    }}
                                />
                            );
                        })() : (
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
