import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    Modal,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { addLead, fetchCities, resetCityOptions, clearLeadMessages } from '../store/slices/leadSlice';
import { fetchProspects } from '../store/slices/prospectSlice';
import Ionicons from 'react-native-vector-icons/Ionicons';
import FormPickerModal from './FormPickerModal';

const AddLeadModal = ({ visible, onClose, onAddProspect }) => {
    const dispatch = useDispatch();
    const { filterOptions, cityOptions, actionLoading, successMessage } = useSelector((state) => state.lead);
    const { prospects, loading: prospectLoading } = useSelector((state) => state.prospect);

    // Form State
    const [formData, setFormData] = useState({
        leads_name: '',
        contact_person: '',
        contact_number: '',
        email: '',
        status_id: null,
        next_follow_up_date: '', // YYYY-MM-DD
        remark: '',
        prospectus_id: null, // Should be null initially
        address: '',
        state_id: null,
        city_id: null,
        business_type_id: null,
        lead_source_id: null,
        products_id: null,
    });

    // Prospect Search State
    const [prospectSearch, setProspectSearch] = useState('');
    const [showProspectDropdown, setShowProspectDropdown] = useState(false);

    // Dropdown picker state (uses FormPickerModal for reliable mobile touch/scroll)
    const [pickerConfig, setPickerConfig] = useState(null);
    const [pickerSearch, setPickerSearch] = useState('');

    const resetForm = useCallback(() => {
        setFormData({
            leads_name: '',
            contact_person: '',
            contact_number: '',
            email: '',
            status_id: null,
            next_follow_up_date: '',
            remark: '',
            prospectus_id: null,
            address: '',
            state_id: null,
            city_id: null,
            business_type_id: null,
            lead_source_id: null,
            products_id: null,
        });
        setProspectSearch('');
        dispatch(resetCityOptions());
        setPickerConfig(null);
        setPickerSearch('');
    }, [dispatch]);

    useEffect(() => {
        if (successMessage) {
            resetForm();
            dispatch(clearLeadMessages()); // Clear message to prevent loop
            onClose();
        }
    }, [successMessage, onClose, dispatch, resetForm]);

    // Fetch cities when state changes
    const handleStateChange = (id) => {
        setFormData(prev => ({ ...prev, state_id: id, city_id: null }));
        dispatch(fetchCities(id));
        setPickerConfig(null);
    };

    const handleChange = (name, value) => {
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleProspectSearch = (text) => {
        setProspectSearch(text);
        if (text.length > 2) {
            dispatch(fetchProspects({ search: text }));
            setShowProspectDropdown(true);
        } else {
            setShowProspectDropdown(false);
        }
    };

    const handleSelectProspect = (prospect) => {
        setProspectSearch(prospect.prospectus_name); // Show name in search box
        setShowProspectDropdown(false);

        // Auto-fill form
        setFormData(prev => ({
            ...prev,
            prospectus_id: prospect.id,
            leads_name: prospect.prospectus_name || '',
            contact_person: prospect.contact_person || '',
            contact_number: prospect.contact_number || '',
            email: prospect.email || '',
            address: prospect.address || '',
            state_id: prospect.state_id || null,
            city_id: prospect.city_id || null,
            business_type_id: prospect.business_type_id || null,
        }));

        // Fetch cities for the selected state if existing
        if (prospect.state_id) {
            dispatch(fetchCities(prospect.state_id));
        }
    };

    const handleSubmit = () => {
        if (!formData.status_id || !formData.next_follow_up_date || !formData.remark) {
            Alert.alert("Required Fields", "Please fill Status, Next Follow-up, and Remark.");
            return;
        }

        if (!formData.prospectus_id) {
            Alert.alert("Required", "Please select a valid Prospect from the search.");
            return;
        }

        dispatch(addLead(formData));
    };

    const getOptionLabel = (opt, labelKey = 'name') => {
        if (!opt) return 'Unknown';
        return opt[labelKey] || opt.name || opt.status_name || opt.state_name || opt.city_name || opt.business_name || opt.source_name || opt.product_name || 'Unknown';
    };

    const openPicker = (label, valueKey, options, labelKey = 'name', onSelect) => {
        setPickerSearch('');
        setPickerConfig({
            title: label.replace(' *', ''),
            valueKey,
            options: Array.isArray(options) ? options : [],
            labelKey,
            onSelect,
        });
    };

    const renderInlineDropdown = (label, valueKey, options, labelKey = 'name', onSelect, placeholder = 'Select') => {
        const selectedOption = options && Array.isArray(options) ? options.find(opt => String(opt.id) === String(formData[valueKey])) : null;
        const displayText = selectedOption ? getOptionLabel(selectedOption, labelKey) : placeholder;

        return (
            <View className="mb-3.5">
                <Text className="text-xs font-semibold text-slate-700 mb-1.5">{label}</Text>
                <TouchableOpacity
                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3 flex-row justify-between items-center"
                    activeOpacity={0.75}
                    onPress={() => openPicker(label, valueKey, options, labelKey, onSelect)}
                >
                    <Text className={`text-[13.5px] flex-1 mr-2 ${formData[valueKey] ? 'text-slate-900 font-medium' : 'text-slate-400'}`} numberOfLines={1}>
                        {displayText}
                    </Text>
                    <Ionicons name="chevron-down" size={18} color="#94A3B8" />
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View className="flex-1 bg-slate-900/50 justify-end">
                    <View className="bg-white rounded-t-3xl max-h-[92%] h-[90%] overflow-hidden">
                        {/* Header */}
                        <View className="bg-[#434AFA] px-5 py-4 flex-row justify-between items-center">
                            <View>
                                <Text className="text-base font-bold text-white">Add New Lead</Text>
                                <Text className="text-xs text-indigo-100">Fill in prospect and follow-up details</Text>
                            </View>
                            <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-white/20 items-center justify-center"
                                onPress={onClose}
                            >
                                <Ionicons name="close" size={20} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            className="flex-1 px-4 pt-4"
                            contentContainerClassName="pb-7"
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >
                            {/* Prospect Search */}
                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">
                                    Select Prospect <Text className="text-red-500">*</Text>
                                </Text>
                                <View className="flex-row items-center gap-2">
                                    <TextInput
                                        className="flex-1 h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                        placeholder="Search Company Name..."
                                        placeholderTextColor="#94A3B8"
                                        value={prospectSearch}
                                        onChangeText={handleProspectSearch}
                                    />
                                    <TouchableOpacity
                                        className="w-11 h-11 bg-[#434AFA] rounded-xl items-center justify-center"
                                        onPress={() => {
                                            if (onAddProspect) onAddProspect();
                                        }}
                                    >
                                        <Ionicons name="add" size={22} color="#FFF" />
                                    </TouchableOpacity>
                                </View>

                                {/* In-flow Search Dropdown (never clipped on Android) */}
                                {showProspectDropdown && (
                                    <View className="mt-2 bg-white border border-indigo-200 rounded-xl overflow-hidden shadow-sm">
                                        {prospectLoading ? (
                                            <View className="p-3">
                                                <ActivityIndicator size="small" color="#434AFA" />
                                            </View>
                                        ) : (
                                            <ScrollView nestedScrollEnabled={true} keyboardShouldPersistTaps="handled" className="max-h-[180px]">
                                                {prospects.length > 0 ? (
                                                    prospects.map((item) => (
                                                        <TouchableOpacity
                                                            key={item.id}
                                                            className="p-3 border-b border-slate-100"
                                                            onPress={() => handleSelectProspect(item)}
                                                        >
                                                            <Text className="text-[13.5px] font-bold text-slate-900">{item.prospectus_name}</Text>
                                                            <Text className="text-xs text-slate-500 mt-0.5">{item.contact_person}</Text>
                                                        </TouchableOpacity>
                                                    ))
                                                ) : (
                                                    <Text className="p-3 text-xs text-slate-400">No prospects found</Text>
                                                )}
                                            </ScrollView>
                                        )}
                                    </View>
                                )}
                            </View>

                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">Lead Name (Auto-populated)</Text>
                                <TextInput
                                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                    placeholder="e.g. Acme Corp"
                                    placeholderTextColor="#94A3B8"
                                    value={formData.leads_name}
                                    onChangeText={(text) => handleChange('leads_name', text)}
                                />
                            </View>

                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">Contact Person</Text>
                                <TextInput
                                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                    placeholder="Contact Name"
                                    placeholderTextColor="#94A3B8"
                                    value={formData.contact_person}
                                    onChangeText={(text) => handleChange('contact_person', text)}
                                />
                            </View>

                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">Contact Number</Text>
                                <TextInput
                                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                    placeholder="Phone number"
                                    placeholderTextColor="#94A3B8"
                                    keyboardType="phone-pad"
                                    value={formData.contact_number}
                                    onChangeText={(text) => handleChange('contact_number', text)}
                                />
                            </View>

                            {renderInlineDropdown('Status *', 'status_id', filterOptions.statuses || [], 'status_name')}

                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">
                                    Follow-up Date <Text className="text-red-500">*</Text>
                                </Text>
                                <TextInput
                                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                    placeholder="YYYY-MM-DD"
                                    placeholderTextColor="#94A3B8"
                                    value={formData.next_follow_up_date}
                                    onChangeText={(text) => handleChange('next_follow_up_date', text)}
                                />
                            </View>

                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">Full Street Address</Text>
                                <TextInput
                                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                    placeholder="Physical Location"
                                    placeholderTextColor="#94A3B8"
                                    value={formData.address}
                                    onChangeText={(text) => handleChange('address', text)}
                                />
                            </View>

                            {renderInlineDropdown('State', 'state_id', filterOptions.states || [], 'name', handleStateChange)}
                            {renderInlineDropdown('City', 'city_id', cityOptions || [], 'name', null, formData.state_id ? 'Select City' : 'Select State First')}

                            <View className="mb-3.5">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">Email ID</Text>
                                <TextInput
                                    className="h-11 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-[13.5px] text-slate-900"
                                    placeholder="client@company.com"
                                    placeholderTextColor="#94A3B8"
                                    keyboardType="email-address"
                                    value={formData.email}
                                    onChangeText={(text) => handleChange('email', text)}
                                />
                            </View>

                            {renderInlineDropdown('Business Type', 'business_type_id', filterOptions.business_types || [], 'business_name')}
                            {renderInlineDropdown('Lead Source', 'lead_source_id', filterOptions.lead_sources || [], 'source_name')}
                            {renderInlineDropdown('Interested Product', 'products_id', filterOptions.products || [], 'product_name')}

                            <View className="mb-4">
                                <Text className="text-xs font-semibold text-slate-700 mb-1.5">
                                    Initialization Remarks <Text className="text-red-500">*</Text>
                                </Text>
                                <TextInput
                                    className="min-h-[84px] bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-[13.5px] text-slate-900"
                                    textAlignVertical="top"
                                    placeholder="Enter initial remarks..."
                                    placeholderTextColor="#94A3B8"
                                    multiline={true}
                                    numberOfLines={3}
                                    value={formData.remark}
                                    onChangeText={(text) => handleChange('remark', text)}
                                />
                            </View>
                        </ScrollView>

                        {/* Footer CTA */}
                        <View className="p-4 border-t border-slate-100 bg-white">
                            <TouchableOpacity
                                className={`h-12 rounded-xl bg-[#434AFA] items-center justify-center ${actionLoading ? 'opacity-70' : ''}`}
                                onPress={handleSubmit}
                                disabled={actionLoading}
                            >
                                {actionLoading ? (
                                    <ActivityIndicator size="small" color="#FFF" />
                                ) : (
                                    <Text className="text-sm font-bold text-white">Commit Lead</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </KeyboardAvoidingView>

            <FormPickerModal
                visible={!!pickerConfig}
                title={pickerConfig ? `Select ${pickerConfig.title}` : 'Select'}
                data={pickerConfig?.options || []}
                searchQuery={pickerSearch}
                onSearchChange={setPickerSearch}
                labelExtractor={(item) => getOptionLabel(item, pickerConfig?.labelKey)}
                onClose={() => setPickerConfig(null)}
                onSelect={(item) => {
                    if (pickerConfig?.onSelect) {
                        pickerConfig.onSelect(item.id);
                    } else if (pickerConfig?.valueKey) {
                        handleChange(pickerConfig.valueKey, item.id);
                    }
                    setPickerConfig(null);
                }}
            />
        </Modal>
    );
};

export default AddLeadModal;
