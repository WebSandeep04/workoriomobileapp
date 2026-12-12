import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    ScrollView,
    TextInput,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';

const getOptionValue = (opt) => {
    if (opt === null || opt === undefined) return '';
    if (typeof opt !== 'object') return opt;
    return opt.id ?? opt.value ?? opt.name ?? opt.state_name ?? opt.city_name ?? '';
};

const getOptionLabel = (opt, labelKey) => {
    if (opt === null || opt === undefined) return '';
    if (typeof opt !== 'object') return String(opt);
    return String(
        (labelKey && opt[labelKey]) ||
            opt.name ||
            opt.label ||
            opt.title ||
            opt.state_name ||
            opt.city_name ||
            ''
    );
};

const CallingFilterModal = ({
    visible,
    title = 'Filter Calls',
    fields = [],
    currentFilters = {},
    onApply,
    onReset,
    onClose,
    accentColor = '#434AFA',
}) => {
    const [draftFilters, setDraftFilters] = useState(currentFilters || {});
    const [openDropdown, setOpenDropdown] = useState(null);
    const [dropdownSearches, setDropdownSearches] = useState({});

    useEffect(() => {
        if (visible) {
            setDraftFilters(currentFilters || {});
            setOpenDropdown(null);
            setDropdownSearches({});
        }
    }, [visible, currentFilters]);

    const handleChange = (key, value) => {
        setDraftFilters((prev) => ({ ...prev, [key]: value }));
    };

    const handleApply = () => {
        setOpenDropdown(null);
        if (onApply) {
            onApply(draftFilters);
        }
        if (onClose) {
            onClose();
        }
    };

    const handleReset = () => {
        const blank = {};
        fields.forEach((field) => {
            blank[field.key] = '';
        });
        setDraftFilters(blank);
        setOpenDropdown(null);
        setDropdownSearches({});
        if (onReset) {
            onReset();
        }
        if (onClose) {
            onClose();
        }
    };

    const renderDropdownField = (field) => {
        const { key, label, options = [], labelKey = 'name' } = field;
        const safeOptions = Array.isArray(options) ? options : [];
        const isOpen = openDropdown === key;
        const currentValue = draftFilters?.[key];
        const hasValue =
            currentValue !== undefined && currentValue !== null && currentValue !== '';

        const selectedOption = hasValue
            ? safeOptions.find((opt) => String(getOptionValue(opt)) === String(currentValue))
            : null;
        const selectedDisplay = selectedOption
            ? getOptionLabel(selectedOption, labelKey)
            : hasValue
              ? String(currentValue)
              : '';

        const searchValue = dropdownSearches[key] || '';
        const q = searchValue.trim().toLowerCase();
        const filteredOptions = q
            ? safeOptions.filter((opt) =>
                  getOptionLabel(opt, labelKey).toLowerCase().includes(q)
              )
            : safeOptions;

        return (
            <View style={styles.section} key={key}>
                <Text style={styles.sectionTitle}>{label}</Text>
                <TouchableOpacity
                    style={[
                        styles.dropdownTrigger,
                        isOpen && { borderColor: accentColor, backgroundColor: '#FFFFFF' },
                        hasValue && !isOpen && { borderColor: accentColor, backgroundColor: '#F8FAFF' },
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setOpenDropdown(isOpen ? null : key)}
                >
                    <Text
                        style={[
                            styles.dropdownTriggerText,
                            hasValue && styles.dropdownTriggerTextSelected,
                        ]}
                        numberOfLines={1}
                    >
                        {hasValue ? selectedDisplay : `Select ${label}`}
                    </Text>
                    <View style={styles.dropdownIcons}>
                        {hasValue && (
                            <TouchableOpacity
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                onPress={() => handleChange(key, '')}
                            >
                                <Ionicons name="close-circle" size={17} color="#94A3B8" />
                            </TouchableOpacity>
                        )}
                        <Ionicons
                            name={isOpen ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={isOpen ? accentColor : '#64748B'}
                        />
                    </View>
                </TouchableOpacity>

                {isOpen && (
                    <View style={styles.dropdownPanel}>
                        <View style={styles.searchBox}>
                            <Ionicons name="search-outline" size={15} color="#94A3B8" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder={`Search ${label.toLowerCase()}...`}
                                placeholderTextColor="#94A3B8"
                                value={searchValue}
                                onChangeText={(txt) =>
                                    setDropdownSearches((prev) => ({ ...prev, [key]: txt }))
                                }
                            />
                            {searchValue.length > 0 && (
                                <TouchableOpacity
                                    onPress={() =>
                                        setDropdownSearches((prev) => ({ ...prev, [key]: '' }))
                                    }
                                >
                                    <Ionicons name="close-circle" size={15} color="#94A3B8" />
                                </TouchableOpacity>
                            )}
                        </View>

                        <ScrollView
                            style={styles.dropdownList}
                            nestedScrollEnabled
                            keyboardShouldPersistTaps="handled"
                        >
                            <TouchableOpacity
                                style={[
                                    styles.dropdownItem,
                                    !hasValue && styles.dropdownItemActive,
                                ]}
                                onPress={() => {
                                    handleChange(key, '');
                                    setOpenDropdown(null);
                                }}
                            >
                                <Text
                                    style={[
                                        styles.dropdownItemText,
                                        !hasValue && [styles.dropdownItemTextActive, { color: accentColor }],
                                    ]}
                                >
                                    All {label}
                                </Text>
                                {!hasValue && (
                                    <Ionicons name="checkmark" size={16} color={accentColor} />
                                )}
                            </TouchableOpacity>

                            {filteredOptions.length === 0 ? (
                                <View style={styles.emptySearchRow}>
                                    <Text style={styles.emptySearchText}>
                                        {safeOptions.length === 0 ? 'No options available' : 'No matches found'}
                                    </Text>
                                </View>
                            ) : (
                                filteredOptions.map((opt, idx) => {
                                    const optVal = getOptionValue(opt);
                                    const optLabel = getOptionLabel(opt, labelKey);
                                    const active = hasValue && String(currentValue) === String(optVal);
                                    return (
                                        <TouchableOpacity
                                            key={`${String(optVal)}-${idx}`}
                                            style={[
                                                styles.dropdownItem,
                                                active && styles.dropdownItemActive,
                                            ]}
                                            onPress={() => {
                                                handleChange(key, optVal);
                                                setOpenDropdown(null);
                                            }}
                                        >
                                            <Text
                                                style={[
                                                    styles.dropdownItemText,
                                                    active && [styles.dropdownItemTextActive, { color: accentColor }],
                                                ]}
                                                numberOfLines={1}
                                            >
                                                {optLabel}
                                            </Text>
                                            {active && (
                                                <Ionicons name="checkmark" size={16} color={accentColor} />
                                            )}
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </ScrollView>
                    </View>
                )}
            </View>
        );
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.keyboardView}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.header}>
                            <Text style={styles.headerTitle}>{title}</Text>
                            <TouchableOpacity onPress={onClose}>
                                <Ionicons name="close" size={24} color="#333" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            style={styles.body}
                            contentContainerStyle={styles.bodyContent}
                            nestedScrollEnabled
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >
                            {fields.map(renderDropdownField)}
                        </ScrollView>

                        <View style={styles.footer}>
                            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
                                <Text style={styles.resetButtonText}>Reset</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.applyButton, { backgroundColor: accentColor }]}
                                onPress={handleApply}
                            >
                                <Text style={styles.applyButtonText}>Apply Filters</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    keyboardView: {
        flex: 1,
    },
    modalContainer: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        height: '78%',
        padding: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
    },
    body: {
        flex: 1,
        marginTop: 12,
    },
    bodyContent: {
        paddingBottom: 20,
    },
    section: {
        marginBottom: 14,
    },
    sectionTitle: {
        fontSize: 13.5,
        fontWeight: '600',
        color: '#334155',
        marginBottom: 8,
    },
    dropdownTrigger: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    dropdownTriggerText: {
        flex: 1,
        fontSize: 14,
        color: '#94A3B8',
        marginRight: 8,
    },
    dropdownTriggerTextSelected: {
        color: '#0F172A',
        fontWeight: '600',
    },
    dropdownIcons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    dropdownPanel: {
        marginTop: 6,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 10,
        overflow: 'hidden',
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 13.5,
        color: '#0F172A',
        paddingVertical: 2,
    },
    dropdownList: {
        maxHeight: 190,
    },
    dropdownItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    dropdownItemActive: {
        backgroundColor: '#F5F7FF',
    },
    dropdownItemText: {
        flex: 1,
        fontSize: 13.5,
        color: '#334155',
        marginRight: 8,
    },
    dropdownItemTextActive: {
        fontWeight: '600',
    },
    emptySearchRow: {
        paddingVertical: 14,
        alignItems: 'center',
    },
    emptySearchText: {
        fontSize: 13,
        color: '#94A3B8',
    },
    footer: {
        flexDirection: 'row',
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: '#eee',
        gap: 12,
    },
    resetButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#ddd',
        alignItems: 'center',
    },
    resetButtonText: {
        fontSize: 16,
        color: '#666',
        fontWeight: '600',
    },
    applyButton: {
        flex: 2,
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: 'center',
    },
    applyButtonText: {
        fontSize: 16,
        color: '#fff',
        fontWeight: '600',
    },
});

export default CallingFilterModal;
