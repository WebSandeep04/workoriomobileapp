import React, { useState, useEffect, useMemo } from 'react';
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
import { Calendar } from 'react-native-calendars';
import dayjs from 'dayjs';

const getOptionLabel = (opt, labelKey) =>
    String(
        opt?.[labelKey] ||
            opt?.name ||
            opt?.status_name ||
            opt?.source_name ||
            opt?.business_name ||
            opt?.product_name ||
            opt?.state_name ||
            opt?.city_name ||
            ''
    );

const LeadFilterModal = ({ visible, onClose, filterOptions = {}, onApply, onReset, currentFilters, isAllData }) => {
    const [filters, setFilters] = useState(currentFilters || {});
    const [openDropdown, setOpenDropdown] = useState(null);
    const [dropdownSearches, setDropdownSearches] = useState({});
    const [showCalendar, setShowCalendar] = useState(false);
    const [activeDateTarget, setActiveDateTarget] = useState('start_date'); // 'start_date' | 'end_date'

    useEffect(() => {
        if (visible) {
            setFilters(currentFilters || {});
            setOpenDropdown(null);
            setDropdownSearches({});
            setShowCalendar(false);
            setActiveDateTarget('start_date');
        }
    }, [visible, currentFilters]);

    const handleChange = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
    };

    const handleApply = () => {
        setOpenDropdown(null);
        setShowCalendar(false);
        onApply(filters);
        onClose();
    };

    const handleReset = () => {
        const resetFilters = {};
        setFilters(resetFilters);
        setOpenDropdown(null);
        setDropdownSearches({});
        setShowCalendar(false);
        onReset();
        onClose();
    };

    const markedRangeDates = useMemo(() => {
        const marked = {};
        const start = filters.start_date;
        const end = filters.end_date;

        if (start && end) {
            let cursor = dayjs(start);
            const endDay = dayjs(end);
            if (cursor.isValid() && endDay.isValid() && !cursor.isAfter(endDay)) {
                while (!cursor.isAfter(endDay)) {
                    const key = cursor.format('YYYY-MM-DD');
                    const isStart = key === start;
                    const isEnd = key === end;
                    marked[key] = {
                        startingDay: isStart,
                        endingDay: isEnd,
                        color: isStart || isEnd ? '#434AFA' : '#EEF2FF',
                        textColor: isStart || isEnd ? '#FFFFFF' : '#434AFA',
                    };
                    cursor = cursor.add(1, 'day');
                }
                return marked;
            }
        }

        if (start) {
            marked[start] = {
                startingDay: true,
                endingDay: true,
                color: '#434AFA',
                textColor: '#FFFFFF',
            };
        } else if (end) {
            marked[end] = {
                startingDay: true,
                endingDay: true,
                color: '#434AFA',
                textColor: '#FFFFFF',
            };
        }

        return marked;
    }, [filters.start_date, filters.end_date]);

    const handleDayPress = (day) => {
        const picked = day?.dateString;
        if (!picked) return;

        if (activeDateTarget === 'start_date') {
            setFilters((prev) => ({
                ...prev,
                start_date: picked,
                end_date: prev.end_date && picked > prev.end_date ? '' : prev.end_date,
            }));
            setActiveDateTarget('end_date');
        } else {
            setFilters((prev) => {
                if (!prev.start_date) {
                    return { ...prev, start_date: picked };
                }
                if (picked < prev.start_date) {
                    return { ...prev, start_date: picked, end_date: prev.start_date };
                }
                return { ...prev, end_date: picked };
            });
        }
    };

    const renderDropdownSection = (title, key, options, labelKey = 'name') => {
        if (!Array.isArray(options) || options.length === 0) return null;

        const isOpen = openDropdown === key;
        const selectedOption = options.find((opt) => String(opt.id) === String(filters[key]));
        const searchValue = dropdownSearches[key] || '';
        const q = searchValue.trim().toLowerCase();
        const filteredOptions = q
            ? options.filter((opt) => getOptionLabel(opt, labelKey).toLowerCase().includes(q))
            : options;

        return (
            <View style={styles.section} key={key}>
                <Text style={styles.sectionTitle}>{title}</Text>
                <TouchableOpacity
                    style={[
                        styles.dropdownTrigger,
                        isOpen && styles.dropdownTriggerOpen,
                        selectedOption && !isOpen && styles.dropdownTriggerSelected,
                    ]}
                    activeOpacity={0.8}
                    onPress={() => {
                        setShowCalendar(false);
                        setOpenDropdown(isOpen ? null : key);
                    }}
                >
                    <Text
                        style={[
                            styles.dropdownTriggerText,
                            selectedOption && styles.dropdownTriggerTextSelected,
                        ]}
                        numberOfLines={1}
                    >
                        {selectedOption ? getOptionLabel(selectedOption, labelKey) : `Select ${title}`}
                    </Text>
                    <View style={styles.dropdownIcons}>
                        {!!selectedOption && (
                            <TouchableOpacity
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                onPress={() => handleChange(key, null)}
                            >
                                <Ionicons name="close-circle" size={17} color="#94A3B8" />
                            </TouchableOpacity>
                        )}
                        <Ionicons
                            name={isOpen ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={isOpen ? '#434AFA' : '#64748B'}
                        />
                    </View>
                </TouchableOpacity>

                {isOpen && (
                    <View style={styles.dropdownPanel}>
                        <View style={styles.searchBox}>
                            <Ionicons name="search-outline" size={15} color="#94A3B8" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder={`Search ${title.toLowerCase()}...`}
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
                                    !selectedOption && styles.dropdownItemActive,
                                ]}
                                onPress={() => {
                                    handleChange(key, null);
                                    setOpenDropdown(null);
                                }}
                            >
                                <Text
                                    style={[
                                        styles.dropdownItemText,
                                        !selectedOption && styles.dropdownItemTextActive,
                                    ]}
                                >
                                    All {title}
                                </Text>
                                {!selectedOption && <Ionicons name="checkmark" size={16} color="#434AFA" />}
                            </TouchableOpacity>

                            {filteredOptions.length === 0 ? (
                                <View style={styles.emptySearchRow}>
                                    <Text style={styles.emptySearchText}>No matches found</Text>
                                </View>
                            ) : (
                                filteredOptions.map((opt) => {
                                    const active = String(filters[key]) === String(opt.id);
                                    return (
                                        <TouchableOpacity
                                            key={String(opt.id)}
                                            style={[
                                                styles.dropdownItem,
                                                active && styles.dropdownItemActive,
                                            ]}
                                            onPress={() => {
                                                handleChange(key, opt.id);
                                                setOpenDropdown(null);
                                            }}
                                        >
                                            <Text
                                                style={[
                                                    styles.dropdownItemText,
                                                    active && styles.dropdownItemTextActive,
                                                ]}
                                                numberOfLines={1}
                                            >
                                                {getOptionLabel(opt, labelKey)}
                                            </Text>
                                            {active && <Ionicons name="checkmark" size={16} color="#434AFA" />}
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
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.keyboardView}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <View style={styles.header}>
                            <Text style={styles.headerTitle}>Filter Leads</Text>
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
                            {isAllData && renderDropdownSection('Sales Person', 'user_id', filterOptions?.users, 'name')}
                            {renderDropdownSection('Status', 'status_id', filterOptions?.statuses, 'status_name')}
                            {renderDropdownSection('Lead Source', 'lead_source_id', filterOptions?.lead_sources, 'source_name')}
                            {renderDropdownSection('Business Type', 'business_type_id', filterOptions?.business_types, 'business_name')}
                            {renderDropdownSection('Product', 'products_id', filterOptions?.products, 'product_name')}
                            {renderDropdownSection('State', 'state_id', filterOptions?.states, 'state_name')}
                            {renderDropdownSection('City', 'city_id', filterOptions?.cities, 'city_name')}

                            <View style={styles.section}>
                                <View style={styles.dateHeaderRow}>
                                    <Text style={styles.sectionTitle}>Date Range</Text>
                                    {(filters.start_date || filters.end_date) && (
                                        <TouchableOpacity
                                            onPress={() =>
                                                setFilters((prev) => ({ ...prev, start_date: '', end_date: '' }))
                                            }
                                        >
                                            <Text style={styles.clearDateText}>Clear Dates</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>

                                <View style={styles.row}>
                                    <TouchableOpacity
                                        style={[
                                            styles.dateBox,
                                            showCalendar && activeDateTarget === 'start_date' && styles.dateBoxActive,
                                        ]}
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            setOpenDropdown(null);
                                            setActiveDateTarget('start_date');
                                            setShowCalendar(true);
                                        }}
                                    >
                                        <Text style={styles.label}>From</Text>
                                        <View style={styles.dateValueRow}>
                                            <Text
                                                style={[
                                                    styles.dateValueText,
                                                    !filters.start_date && styles.datePlaceholder,
                                                ]}
                                            >
                                                {filters.start_date || 'Select start'}
                                            </Text>
                                            <Ionicons name="calendar-outline" size={16} color="#434AFA" />
                                        </View>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[
                                            styles.dateBox,
                                            showCalendar && activeDateTarget === 'end_date' && styles.dateBoxActive,
                                        ]}
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            setOpenDropdown(null);
                                            setActiveDateTarget('end_date');
                                            setShowCalendar(true);
                                        }}
                                    >
                                        <Text style={styles.label}>To</Text>
                                        <View style={styles.dateValueRow}>
                                            <Text
                                                style={[
                                                    styles.dateValueText,
                                                    !filters.end_date && styles.datePlaceholder,
                                                ]}
                                            >
                                                {filters.end_date || 'Select end'}
                                            </Text>
                                            <Ionicons name="calendar-outline" size={16} color="#434AFA" />
                                        </View>
                                    </TouchableOpacity>
                                </View>

                                {showCalendar && (
                                    <View style={styles.calendarCard}>
                                        <View style={styles.calendarHintBar}>
                                            <Text style={styles.calendarHintText}>
                                                {activeDateTarget === 'start_date'
                                                    ? 'Tap a date for From'
                                                    : 'Tap a date for To'}
                                            </Text>
                                            <TouchableOpacity onPress={() => setShowCalendar(false)}>
                                                <Text style={styles.calendarDoneText}>Done</Text>
                                            </TouchableOpacity>
                                        </View>
                                        <Calendar
                                            markingType="period"
                                            markedDates={markedRangeDates}
                                            onDayPress={handleDayPress}
                                            current={
                                                (activeDateTarget === 'end_date'
                                                    ? filters.end_date || filters.start_date
                                                    : filters.start_date || filters.end_date) || undefined
                                            }
                                            theme={{
                                                todayTextColor: '#434AFA',
                                                arrowColor: '#434AFA',
                                                textDayFontWeight: '500',
                                                textMonthFontWeight: 'bold',
                                                textDayHeaderFontWeight: '600',
                                            }}
                                        />
                                    </View>
                                )}
                            </View>
                        </ScrollView>

                        <View style={styles.footer}>
                            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
                                <Text style={styles.resetButtonText}>Reset</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.applyButton} onPress={handleApply}>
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
        height: '85%',
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    headerTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#18181B',
    },
    body: {
        flex: 1,
    },
    bodyContent: {
        padding: 20,
        paddingBottom: 28,
    },
    section: {
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
        color: '#64748B',
        marginBottom: 8,
    },
    dropdownTrigger: {
        height: 44,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    dropdownTriggerOpen: {
        borderColor: '#434AFA',
        backgroundColor: '#EEF2FF',
    },
    dropdownTriggerSelected: {
        borderColor: '#A5B4FC',
        backgroundColor: '#F5F7FF',
    },
    dropdownTriggerText: {
        fontSize: 13.5,
        color: '#64748B',
        fontWeight: '500',
        flex: 1,
        marginRight: 8,
    },
    dropdownTriggerTextSelected: {
        color: '#18181B',
        fontWeight: '600',
    },
    dropdownIcons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    dropdownPanel: {
        marginTop: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
    },
    searchBox: {
        height: 38,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
    },
    searchInput: {
        flex: 1,
        marginLeft: 8,
        fontSize: 13,
        color: '#18181B',
        paddingVertical: 0,
    },
    dropdownList: {
        maxHeight: 180,
    },
    dropdownItem: {
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: '#F8FAFC',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    dropdownItemActive: {
        backgroundColor: '#EEF2FF',
    },
    dropdownItemText: {
        fontSize: 13,
        color: '#27272A',
        fontWeight: '500',
        flex: 1,
        marginRight: 8,
    },
    dropdownItemTextActive: {
        color: '#434AFA',
        fontWeight: '700',
    },
    emptySearchRow: {
        padding: 14,
        alignItems: 'center',
    },
    emptySearchText: {
        fontSize: 12.5,
        color: '#94A3B8',
    },
    dateHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    clearDateText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#E11D48',
        marginBottom: 8,
    },
    row: {
        flexDirection: 'row',
        gap: 10,
    },
    dateBox: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    dateBoxActive: {
        borderColor: '#434AFA',
        backgroundColor: '#EEF2FF',
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        color: '#64748B',
        marginBottom: 3,
    },
    dateValueRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    dateValueText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#18181B',
    },
    datePlaceholder: {
        color: '#94A3B8',
        fontWeight: '500',
    },
    calendarCard: {
        marginTop: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
    },
    calendarHintBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 9,
        backgroundColor: '#EEF2FF',
        borderBottomWidth: 1,
        borderBottomColor: '#E0E7FF',
    },
    calendarHintText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#434AFA',
    },
    calendarDoneText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#434AFA',
    },
    footer: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderTopWidth: 1,
        borderTopColor: '#eee',
        gap: 10,
        backgroundColor: '#fff',
    },
    resetButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#ddd',
        alignItems: 'center',
    },
    resetButtonText: {
        color: '#52525B',
        fontWeight: '600',
    },
    applyButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: '#434AFA',
        alignItems: 'center',
    },
    applyButtonText: {
        color: '#fff',
        fontWeight: '600',
    },
});

export default LeadFilterModal;
