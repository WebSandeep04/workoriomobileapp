import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Platform,
    ActivityIndicator,
    Alert,
    PermissionsAndroid,
    TextInput,
    KeyboardAvoidingView,
    FlatList,
    Linking,
    RefreshControl,
    StatusBar,
} from 'react-native';
import Toast from 'react-native-toast-message';
import { useDispatch, useSelector } from 'react-redux';
import {
    saveBusinessCard,
    fetchBusinessCards,
    updateBusinessCard,
    deleteBusinessCard,
} from '../store/slices/businessCardSlice';
import { launchCamera } from 'react-native-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import Header from '../components/Header';
import { GlassBackground } from '../components/ui';
import Ionicons from 'react-native-vector-icons/Ionicons';
import api from '../api/client';

const INITIAL_FORM_STATE = {
    name: null,
    designation: null,
    company_name: null,
    email: null,
    phone_primary: null,
    phone_secondary: null,
    website: null,
    address: null,
    city: null,
    state: null,
    pincode: null,
    country: null,
    social_links: {
        linkedin: null,
        twitter: null,
        facebook: null,
        instagram: null,
        other: [],
    },
    raw_text: null,
    card_image_url: null,
    raw_ai_response: null,
};

const getInitials = (name) => {
    if (!name) return 'BC';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
};

const Scanner = () => {
    const dispatch = useDispatch();
    const { cards = [], loading: cardsLoading = false } = useSelector((state) => state.businessCard || {});

    const [loading, setLoading] = useState(false);
    const [viewMode, setViewMode] = useState('list'); // 'list' | 'edit'
    const [searchQuery, setSearchQuery] = useState('');
    const [formData, setFormData] = useState(INITIAL_FORM_STATE);

    useEffect(() => {
        if (viewMode === 'list') {
            dispatch(fetchBusinessCards());
        }
    }, [viewMode, dispatch]);

    const startNewScan = () => {
        setFormData(INITIAL_FORM_STATE);
        scanVisitingCard();
    };

    const startManualEntry = () => {
        setFormData(INITIAL_FORM_STATE);
        setViewMode('edit');
    };

    const requestCameraPermission = async () => {
        if (Platform.OS === 'android') {
            try {
                const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
                    title: 'Camera Permission',
                    message: 'Workorio needs access to your camera to scan visiting cards.',
                    buttonNeutral: 'Ask Me Later',
                    buttonNegative: 'Cancel',
                    buttonPositive: 'OK',
                });
                return granted === PermissionsAndroid.RESULTS.GRANTED;
            } catch (err) {
                console.warn(err);
                return false;
            }
        }
        return true;
    };

    const scanVisitingCard = async () => {
        setLoading(true);

        try {
            if (Platform.OS === 'android') {
                const hasPermission = await requestCameraPermission();
                if (!hasPermission) {
                    Toast.show({
                        type: 'error',
                        text1: 'Permission Denied',
                        text2: 'Camera permission is required to scan cards.',
                    });
                    setLoading(false);
                    return;
                }
            }

            const result = await launchCamera({
                mediaType: 'photo',
                cameraType: 'back',
                quality: 1,
            });

            if (result.didCancel) {
                setLoading(false);
                return;
            }

            if (result.errorCode) {
                Toast.show({
                    type: 'error',
                    text1: 'Camera Error',
                    text2: result.errorMessage || 'Unknown error',
                });
                setLoading(false);
                return;
            }

            if (!result.assets || !result.assets.length) {
                setLoading(false);
                return;
            }

            const imageUri = result.assets[0].uri;
            const ocrResult = await TextRecognition.recognize(imageUri);
            await processCardWithGemini(ocrResult.text);
        } catch (error) {
            console.error('OCR Error:', error);
            Toast.show({
                type: 'error',
                text1: 'Scan Failed',
                text2: error.message,
            });
        } finally {
            setLoading(false);
        }
    };

    const processCardWithGemini = async (text) => {
        try {
            const response = await api.post('/gemini/parse-card', { text });
            if (response.data) {
                const mergedData = {
                    ...INITIAL_FORM_STATE,
                    ...response.data,
                    raw_text: text,
                    social_links: {
                        ...INITIAL_FORM_STATE.social_links,
                        ...(response.data.social_links || {}),
                    },
                };
                setFormData(mergedData);
                setViewMode('edit');
            }
        } catch (error) {
            console.error('Gemini API Error:', error);
            setFormData({
                ...INITIAL_FORM_STATE,
                raw_text: text,
                name: 'Extracted Name',
            });
            setViewMode('edit');
            Toast.show({
                type: 'info',
                text1: 'Processing Note',
                text2: 'Switched to manual edit mode.',
            });
        }
    };

    const handleInputChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const handleSocialChange = (platform, value) => {
        setFormData((prev) => ({
            ...prev,
            social_links: {
                ...prev.social_links,
                [platform]: value,
            },
        }));
    };

    const handleSave = async () => {
        if (!formData.name) {
            Toast.show({
                type: 'error',
                text1: 'Validation Error',
                text2: 'Name is required',
            });
            return;
        }

        try {
            if (formData.id) {
                await dispatch(updateBusinessCard({ id: formData.id, data: formData })).unwrap();
                Toast.show({
                    type: 'success',
                    text1: 'Success',
                    text2: 'Business card updated successfully!',
                });
            } else {
                await dispatch(saveBusinessCard(formData)).unwrap();
                Toast.show({
                    type: 'success',
                    text1: 'Success',
                    text2: 'Business card saved successfully!',
                });
            }
            setViewMode('list');
            setFormData(INITIAL_FORM_STATE);
        } catch (error) {
            console.error('Save Error:', error);
        }
    };

    const handleEditCard = (card) => {
        setFormData(card);
        setViewMode('edit');
    };

    const handleDeleteCard = (id) => {
        Alert.alert('Confirm Delete', 'Are you sure you want to delete this card?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    await dispatch(deleteBusinessCard(id));
                },
            },
        ]);
    };

    const filteredCards = useMemo(() => {
        if (!searchQuery.trim()) return cards;
        const q = searchQuery.trim().toLowerCase();
        return cards.filter(
            (c) =>
                (c.name || '').toLowerCase().includes(q) ||
                (c.company_name || '').toLowerCase().includes(q) ||
                (c.designation || '').toLowerCase().includes(q) ||
                (c.phone_primary || '').toLowerCase().includes(q) ||
                (c.email || '').toLowerCase().includes(q)
        );
    }, [cards, searchQuery]);

    const renderVaultBento = () => (
        <View className="px-4 pt-3.5 pb-2">
            {/* Smart Card Vault Hero */}
            <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3">
                <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-3 flex-1 mr-2">
                        <View className="w-11 h-11 rounded-2xl bg-[#434AFA] items-center justify-center">
                            <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
                        </View>
                        <View className="flex-1">
                            <View className="flex-row items-center gap-1.5">
                                <Text className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                    Card Vault
                                </Text>
                                <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-100">
                                    <Ionicons name="sparkles" size={10} color="#434AFA" />
                                    <Text className="text-[9.5px] font-bold text-[#434AFA]">AI OCR</Text>
                                </View>
                            </View>
                            <View className="flex-row items-baseline gap-2 mt-0.5">
                                <Text className="text-[24px] font-bold text-zinc-950 tracking-tight">
                                    {cards.length}
                                </Text>
                                <Text className="text-[12px] font-medium text-zinc-500">Saved Contacts</Text>
                            </View>
                        </View>
                    </View>
                </View>

                <View className="flex-row gap-2.5 mt-3.5 pt-3 border-t border-slate-100">
                    <TouchableOpacity
                        className="flex-1 h-10 rounded-2xl bg-[#434AFA] flex-row items-center justify-center gap-1.5"
                        activeOpacity={0.85}
                        onPress={startNewScan}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <>
                                <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                                <Text className="text-[12.5px] font-bold text-white">Scan Card</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        className="flex-1 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 flex-row items-center justify-center gap-1.5"
                        activeOpacity={0.8}
                        onPress={startManualEntry}
                    >
                        <Ionicons name="person-add-outline" size={15} color="#434AFA" />
                        <Text className="text-[12.5px] font-bold text-[#434AFA]">Add Manual</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Search Bar */}
            <View className="bg-white rounded-2xl px-3 h-11 border border-slate-200/80 flex-row items-center">
                <Ionicons name="search-outline" size={16} color="#94A3B8" />
                <TextInput
                    className="flex-1 ml-2 text-[13px] text-zinc-950 py-0"
                    placeholder="Search contacts, companies, phones..."
                    placeholderTextColor="#94A3B8"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );

    if (viewMode === 'edit') {
        return (
            <GlassBackground>
                <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
                <Header
                    title={formData.id ? 'Edit Contact' : 'New Contact'}
                    subtitle="Verify & Save Card Details"
                />
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    className="flex-1"
                >
                    <ScrollView
                        className="flex-1 px-4 pt-3.5"
                        contentContainerStyle={{ paddingBottom: 40 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {/* 1. Basic Info */}
                        <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3.5">
                            <View className="flex-row items-center gap-2 mb-3">
                                <View className="w-8 h-8 rounded-xl bg-indigo-50 items-center justify-center">
                                    <Ionicons name="person-outline" size={16} color="#434AFA" />
                                </View>
                                <Text className="text-[14.5px] font-bold text-zinc-950">Basic Identity</Text>
                            </View>

                            <View className="mb-3">
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                    Full Name <Text className="text-rose-500">*</Text>
                                </Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.name || ''}
                                    onChangeText={(t) => handleInputChange('name', t)}
                                    placeholder="Full Name"
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>

                            <View className="mb-3">
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                    Designation
                                </Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.designation || ''}
                                    onChangeText={(t) => handleInputChange('designation', t)}
                                    placeholder="Job Title"
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>

                            <View>
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                    Company
                                </Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.company_name || ''}
                                    onChangeText={(t) => handleInputChange('company_name', t)}
                                    placeholder="Company Name"
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>
                        </View>

                        {/* 2. Contact Details */}
                        <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3.5">
                            <View className="flex-row items-center gap-2 mb-3">
                                <View className="w-8 h-8 rounded-xl bg-sky-50 items-center justify-center">
                                    <Ionicons name="call-outline" size={16} color="#0284C7" />
                                </View>
                                <Text className="text-[14.5px] font-bold text-zinc-950">Contact Channels</Text>
                            </View>

                            <View className="mb-3">
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Email</Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.email || ''}
                                    onChangeText={(t) => handleInputChange('email', t)}
                                    keyboardType="email-address"
                                    placeholder="email@example.com"
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>

                            <View className="flex-row gap-2.5 mb-3">
                                <View className="flex-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Primary Phone
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={formData.phone_primary || ''}
                                        onChangeText={(t) => handleInputChange('phone_primary', t)}
                                        keyboardType="phone-pad"
                                        placeholder="Phone 1"
                                        placeholderTextColor="#A1A1AA"
                                    />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                        Secondary Phone
                                    </Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={formData.phone_secondary || ''}
                                        onChangeText={(t) => handleInputChange('phone_secondary', t)}
                                        keyboardType="phone-pad"
                                        placeholder="Phone 2"
                                        placeholderTextColor="#A1A1AA"
                                    />
                                </View>
                            </View>

                            <View>
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Website</Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.website || ''}
                                    onChangeText={(t) => handleInputChange('website', t)}
                                    autoCapitalize="none"
                                    placeholder="https://"
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>
                        </View>

                        {/* 3. Address */}
                        <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-3.5">
                            <View className="flex-row items-center gap-2 mb-3">
                                <View className="w-8 h-8 rounded-xl bg-emerald-50 items-center justify-center">
                                    <Ionicons name="location-outline" size={16} color="#10B981" />
                                </View>
                                <Text className="text-[14.5px] font-bold text-zinc-950">Location &amp; Address</Text>
                            </View>

                            <View className="mb-3">
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">
                                    Full Address
                                </Text>
                                <TextInput
                                    className="h-16 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[13px] text-zinc-950"
                                    style={{ textAlignVertical: 'top' }}
                                    value={formData.address || ''}
                                    onChangeText={(t) => handleInputChange('address', t)}
                                    multiline
                                    placeholder="Street, suite, area..."
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>

                            <View className="flex-row gap-2.5 mb-3">
                                <View className="flex-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">City</Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={formData.city || ''}
                                        onChangeText={(t) => handleInputChange('city', t)}
                                    />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">State</Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={formData.state || ''}
                                        onChangeText={(t) => handleInputChange('state', t)}
                                    />
                                </View>
                            </View>

                            <View className="flex-row gap-2.5">
                                <View className="flex-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Pincode</Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={formData.pincode || ''}
                                        onChangeText={(t) => handleInputChange('pincode', t)}
                                        keyboardType="numeric"
                                    />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Country</Text>
                                    <TextInput
                                        className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                        value={formData.country || ''}
                                        onChangeText={(t) => handleInputChange('country', t)}
                                    />
                                </View>
                            </View>
                        </View>

                        {/* 4. Social Links */}
                        <View className="bg-white rounded-3xl p-4 border border-slate-200/80 mb-5">
                            <View className="flex-row items-center gap-2 mb-3">
                                <View className="w-8 h-8 rounded-xl bg-violet-50 items-center justify-center">
                                    <Ionicons name="share-social-outline" size={16} color="#8B5CF6" />
                                </View>
                                <Text className="text-[14.5px] font-bold text-zinc-950">Social Profiles</Text>
                            </View>

                            <View className="mb-3">
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">LinkedIn</Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.social_links?.linkedin || ''}
                                    onChangeText={(t) => handleSocialChange('linkedin', t)}
                                    autoCapitalize="none"
                                    placeholder="linkedin.com/in/..."
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>

                            <View>
                                <Text className="text-[11.5px] font-semibold text-slate-600 mb-1.5">Twitter</Text>
                                <TextInput
                                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] text-zinc-950"
                                    value={formData.social_links?.twitter || ''}
                                    onChangeText={(t) => handleSocialChange('twitter', t)}
                                    autoCapitalize="none"
                                    placeholder="@handle"
                                    placeholderTextColor="#A1A1AA"
                                />
                            </View>
                        </View>

                        {/* Save / Cancel Actions */}
                        <View className="flex-row gap-3">
                            <TouchableOpacity
                                className="flex-1 h-12 rounded-2xl bg-white border border-slate-200 items-center justify-center"
                                onPress={() => setViewMode('list')}
                            >
                                <Text className="text-[13.5px] font-bold text-zinc-700">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                className="flex-1 h-12 rounded-2xl bg-[#434AFA] items-center justify-center"
                                onPress={handleSave}
                            >
                                <Text className="text-[13.5px] font-bold text-white">
                                    {formData.id ? 'Update' : 'Save'} Details
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </GlassBackground>
        );
    }

    return (
        <GlassBackground>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <Header title="Contact Management" subtitle="Smart Card Vault & AI OCR" />

            {cardsLoading && cards.length === 0 ? (
                <View className="flex-1">
                    {renderVaultBento()}
                    <View className="flex-1 justify-center items-center pb-16">
                        <View className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 items-center justify-center">
                            <ActivityIndicator size="large" color="#434AFA" />
                        </View>
                        <Text className="mt-3 text-[13px] font-semibold text-zinc-500">
                            Loading business cards...
                        </Text>
                    </View>
                </View>
            ) : (
                <FlatList
                    data={filteredCards}
                    keyExtractor={(item, idx) => (item?.id != null ? String(item.id) : String(idx))}
                    ListHeaderComponent={renderVaultBento()}
                    contentContainerStyle={{ paddingBottom: 100 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={cardsLoading}
                            onRefresh={() => dispatch(fetchBusinessCards())}
                            colors={['#434AFA']}
                        />
                    }
                    renderItem={({ item }) => {
                        const geo = [item.city, item.state].filter(Boolean).join(', ');
                        return (
                            <View className="mx-4 bg-white rounded-3xl p-4 mb-3.5 border border-slate-200/80">
                                {/* Top Identity Row */}
                                <View className="flex-row items-start justify-between gap-2.5">
                                    <View className="flex-row items-center gap-3 flex-1">
                                        <View className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center">
                                            <Text className="text-[15px] font-bold text-[#434AFA]">
                                                {getInitials(item.name)}
                                            </Text>
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-[15.5px] font-bold text-zinc-950" numberOfLines={1}>
                                                {item.name}
                                            </Text>
                                            {(item.designation || item.company_name) && (
                                                <View className="flex-row items-center gap-1 mt-0.5">
                                                    <Ionicons name="briefcase-outline" size={12} color="#71717A" />
                                                    <Text className="text-[12px] text-zinc-500 flex-1" numberOfLines={1}>
                                                        {[item.designation, item.company_name]
                                                            .filter(Boolean)
                                                            .join(' at ')}
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                    </View>

                                    <View className="flex-row items-center gap-1.5">
                                        <TouchableOpacity
                                            className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 items-center justify-center"
                                            onPress={() => handleEditCard(item)}
                                        >
                                            <Ionicons name="create-outline" size={16} color="#434AFA" />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 items-center justify-center"
                                            onPress={() => handleDeleteCard(item.id)}
                                        >
                                            <Ionicons name="trash-outline" size={16} color="#EF4444" />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* Interactive Contact Pills */}
                                {(item.phone_primary || item.email || geo || item.website) && (
                                    <View className="mt-3 pt-3 border-t border-slate-100 gap-2">
                                        <View className="flex-row flex-wrap gap-2">
                                            {item.phone_primary && (
                                                <TouchableOpacity
                                                    className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50 border border-blue-200/80"
                                                    onPress={() => Linking.openURL(`tel:${item.phone_primary}`)}
                                                >
                                                    <Ionicons name="call" size={12} color="#1D74F9" />
                                                    <Text className="text-[12px] font-bold text-[#1D74F9]">
                                                        {item.phone_primary}
                                                    </Text>
                                                </TouchableOpacity>
                                            )}

                                            {item.email && (
                                                <TouchableOpacity
                                                    className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100"
                                                    onPress={() => Linking.openURL(`mailto:${item.email}`)}
                                                >
                                                    <Ionicons name="mail-outline" size={13} color="#434AFA" />
                                                    <Text
                                                        className="text-[12px] font-semibold text-[#434AFA]"
                                                        numberOfLines={1}
                                                    >
                                                        {item.email}
                                                    </Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        {(geo || item.website) && (
                                            <View className="flex-row items-center gap-3 mt-0.5">
                                                {geo ? (
                                                    <View className="flex-row items-center gap-1 flex-1">
                                                        <Ionicons name="location-outline" size={12} color="#71717A" />
                                                        <Text className="text-[11.5px] text-zinc-500" numberOfLines={1}>
                                                            {geo}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                                {item.website ? (
                                                    <View className="flex-row items-center gap-1 flex-1">
                                                        <Ionicons name="globe-outline" size={12} color="#71717A" />
                                                        <Text className="text-[11.5px] text-zinc-500" numberOfLines={1}>
                                                            {item.website}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                            </View>
                                        )}
                                    </View>
                                )}
                            </View>
                        );
                    }}
                    ListEmptyComponent={
                        <View className="mx-4 mt-2 bg-white rounded-3xl p-8 items-center border border-slate-200/80">
                            <View className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center mb-4">
                                <Ionicons name="scan-outline" size={30} color="#434AFA" />
                            </View>
                            <Text className="text-[16px] font-bold text-zinc-950">No Saved Cards</Text>
                            <Text className="text-[12.5px] text-zinc-500 text-center mt-1.5 leading-5">
                                Scan a visiting card with AI OCR or add a contact manually.
                            </Text>
                        </View>
                    }
                />
            )}

            {/* Floating Scan FAB */}
            <TouchableOpacity
                className="absolute right-5 bottom-6 w-14 h-14 rounded-2xl bg-[#434AFA] items-center justify-center border-2 border-indigo-300/50"
                style={{ elevation: 8 }}
                onPress={startNewScan}
                disabled={loading}
            >
                {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                ) : (
                    <Ionicons name="scan-outline" size={26} color="#FFFFFF" />
                )}
            </TouchableOpacity>
        </GlassBackground>
    );
};

export default Scanner;
