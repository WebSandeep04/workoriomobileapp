import React, { useCallback, useEffect, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    TextInput,
    RefreshControl,
    ActivityIndicator,
    Modal,
    Linking,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Header from '../components/Header';
import { GlassBackground } from '../components/ui';
import api from '../api/client';

const QuotationScreen = () => {
    const [quotations, setQuotations] = useState([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [customerType, setCustomerType] = useState(''); // '' | 'customer' | 'prospect'
    const [apiUnavailable, setApiUnavailable] = useState(false);
    const [summary, setSummary] = useState({ total: 0, overallValue: 0, monthCount: 0 });
    const [selectedQuotation, setSelectedQuotation] = useState(null);

    const fetchQuotations = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        try {
            const res = await api.get('/quotations', {
                params: {
                    search: searchQuery.trim() || undefined,
                    customer_type: customerType || undefined,
                    per_page: 20,
                },
            });
            const list = res?.data?.data || res?.data?.quotations || [];
            const items = Array.isArray(list) ? list : [];
            setQuotations(items);
            setApiUnavailable(false);

            const total = Number(res?.data?.total ?? items.length ?? 0);
            const overallValue = items.reduce(
                (acc, q) => acc + Number(q.total_amount ?? q.grand_total ?? 0),
                0
            );
            setSummary({
                total,
                overallValue: Number(res?.data?.overall_value ?? overallValue),
                monthCount: Number(res?.data?.month_count ?? items.length),
            });
        } catch (err) {
            if (err?.response?.status === 404) {
                setApiUnavailable(true);
            }
            setQuotations([]);
            setSummary({ total: 0, overallValue: 0, monthCount: 0 });
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [searchQuery, customerType]);

    useEffect(() => {
        fetchQuotations();
    }, [fetchQuotations]);

    const formatCurrency = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

    const renderItem = ({ item }) => {
        const qNo = item.quotation_number || `QT-${item.id || ''}`;
        const customer = item.customer_display || item.customer_name || item.prospect_name || 'Customer';
        const executive = item.creator_name || item.created_by_name || '--';
        const amount = formatCurrency(item.total_amount ?? item.grand_total ?? 0);
        const version = item.version || 1;

        return (
            <TouchableOpacity
                className="bg-white border border-slate-200/80 rounded-2xl p-4 mb-3 shadow-sm"
                activeOpacity={0.85}
                onPress={() => setSelectedQuotation(item)}
            >
                <View className="flex-row items-center justify-between mb-2">
                    <View className="flex-row items-center gap-2 flex-1 mr-2">
                        <View className="w-9 h-9 rounded-xl bg-indigo-50 items-center justify-center">
                            <Ionicons name="document-text-outline" size={18} color="#434AFA" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-[14px] font-bold text-slate-900" numberOfLines={1}>
                                {qNo}
                            </Text>
                            <Text className="text-[12px] text-slate-500" numberOfLines={1}>
                                {customer}
                            </Text>
                        </View>
                    </View>
                    <View className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100">
                        <Text className="text-[11px] font-bold text-[#434AFA]">v{version}</Text>
                    </View>
                </View>

                <View className="flex-row items-center justify-between pt-2.5 border-t border-slate-100">
                    <View className="flex-row items-center gap-1.5">
                        <Ionicons name="person-outline" size={13} color="#64748B" />
                        <Text className="text-[12px] text-slate-600 font-medium">{executive}</Text>
                    </View>
                    <Text className="text-[14px] font-bold text-emerald-700">{amount}</Text>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <GlassBackground>
            <Header title="Quotations" subtitle="Proposals & Pricing" />

            <View className="px-4 pt-3.5 pb-2">
                {/* Summary Strip */}
                <View className="flex-row gap-2.5 mb-3.5">
                    <View className="flex-1 bg-white border border-slate-200/80 rounded-2xl p-3">
                        <Text className="text-[10px] font-bold uppercase text-slate-500">Total</Text>
                        <Text className="text-[18px] font-bold text-slate-900 mt-1">{summary.total}</Text>
                    </View>
                    <View className="flex-1 bg-white border border-slate-200/80 rounded-2xl p-3">
                        <Text className="text-[10px] font-bold uppercase text-slate-500">Value</Text>
                        <Text className="text-[16px] font-bold text-emerald-700 mt-1" numberOfLines={1}>
                            {formatCurrency(summary.overallValue)}
                        </Text>
                    </View>
                    <View className="flex-1 bg-white border border-slate-200/80 rounded-2xl p-3">
                        <Text className="text-[10px] font-bold uppercase text-slate-500">This Month</Text>
                        <Text className="text-[18px] font-bold text-[#434AFA] mt-1">{summary.monthCount}</Text>
                    </View>
                </View>

                {/* Search Bar */}
                <View className="flex-row items-center h-11 bg-slate-50 rounded-2xl border border-slate-200/80 px-3.5 mb-3">
                    <Ionicons name="search" size={17} color="#434AFA" />
                    <TextInput
                        className="flex-1 ml-2.5 text-[13.5px] text-slate-900 py-0"
                        placeholder="Search quotation no. or customer..."
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        onSubmitEditing={() => fetchQuotations()}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Ionicons name="close-circle" size={17} color="#CBD5E1" />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Type Chips */}
                <View className="flex-row gap-2">
                    {[
                        { key: '', label: 'All' },
                        { key: 'customer', label: 'Customer' },
                        { key: 'prospect', label: 'Prospect' },
                    ].map((tab) => {
                        const active = customerType === tab.key;
                        return (
                            <TouchableOpacity
                                key={tab.key || 'all'}
                                className={`px-3.5 py-1.5 rounded-full border ${
                                    active ? 'bg-[#434AFA] border-[#434AFA]' : 'bg-white border-slate-200/80'
                                }`}
                                onPress={() => setCustomerType(tab.key)}
                            >
                                <Text className={`text-[12px] font-semibold ${active ? 'text-white' : 'text-slate-600'}`}>
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {loading && !refreshing ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color="#434AFA" />
                    <Text className="text-xs text-slate-500 mt-2">Loading quotations...</Text>
                </View>
            ) : (
                <FlatList
                    data={quotations}
                    keyExtractor={(item, idx) => String(item.id || idx)}
                    renderItem={renderItem}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 32 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={() => fetchQuotations(true)} colors={['#434AFA']} />
                    }
                    ListEmptyComponent={
                        <View className="bg-white border border-slate-200/80 rounded-2xl p-6 items-center mt-4">
                            <View className="w-12 h-12 rounded-full bg-indigo-50 items-center justify-center mb-2.5">
                                <Ionicons name="document-text-outline" size={24} color="#434AFA" />
                            </View>
                            <Text className="text-[15px] font-bold text-slate-900">
                                {apiUnavailable ? 'Quotation API Not Configured' : 'No Quotations Found'}
                            </Text>
                            <Text className="text-[12.5px] text-slate-500 text-center mt-1.5 leading-5">
                                {apiUnavailable
                                    ? 'The Quotation mobile API endpoint (/api/quotations) is not yet enabled on app.workorio.com. You can manage quotations on the web portal.'
                                    : 'No matching quotations found for your current filters.'}
                            </Text>
                        </View>
                    }
                />
            )}

            {/* Detail Modal */}
            <Modal
                visible={Boolean(selectedQuotation)}
                transparent
                animationType="slide"
                onRequestClose={() => setSelectedQuotation(null)}
            >
                <View className="flex-1 bg-black/40 justify-end">
                    <View className="bg-white rounded-t-3xl p-5">
                        <View className="flex-row items-center justify-between pb-3 border-b border-slate-100">
                            <Text className="text-[16px] font-bold text-slate-900">
                                {selectedQuotation?.quotation_number || 'Quotation Details'}
                            </Text>
                            <TouchableOpacity onPress={() => setSelectedQuotation(null)}>
                                <Ionicons name="close" size={22} color="#334155" />
                            </TouchableOpacity>
                        </View>
                        <View className="py-4 gap-2">
                            <Text className="text-[13px] text-slate-600">
                                Customer: <Text className="font-bold text-slate-900">{selectedQuotation?.customer_display || selectedQuotation?.customer_name || '--'}</Text>
                            </Text>
                            <Text className="text-[13px] text-slate-600">
                                Executive: <Text className="font-bold text-slate-900">{selectedQuotation?.creator_name || '--'}</Text>
                            </Text>
                            <Text className="text-[13px] text-slate-600">
                                Amount: <Text className="font-bold text-emerald-700">{formatCurrency(selectedQuotation?.total_amount ?? selectedQuotation?.grand_total)}</Text>
                            </Text>
                            <Text className="text-[13px] text-slate-600">
                                Version: <Text className="font-bold text-slate-900">v{selectedQuotation?.version || 1}</Text>
                            </Text>
                        </View>
                        {selectedQuotation?.file_url ? (
                            <TouchableOpacity
                                className="h-11 bg-[#434AFA] rounded-xl items-center justify-center flex-row gap-2"
                                onPress={() => Linking.openURL(selectedQuotation.file_url)}
                            >
                                <Ionicons name="download-outline" size={18} color="#FFF" />
                                <Text className="text-white font-bold text-[13.5px]">Download Quotation PDF</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                </View>
            </Modal>
        </GlassBackground>
    );
};

export default QuotationScreen;
