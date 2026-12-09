import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Modal, TextInput, Alert, Image, ScrollView, PermissionsAndroid, Platform } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { NativeModules } from 'react-native';

const { WorkorioLocation } = NativeModules;
import { useNavigation, useIsFocused } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { punchIn, punchOut, clearMessages } from '../store/slices/attendanceSlice';
import Toast from 'react-native-toast-message';
import {
    COLORS as THEME_COLORS,
    SPACING,
    RADIUS,
    BORDER_WIDTH,
    SHADOWS,
} from '../theme';

const COLORS = {
    cardBg: THEME_COLORS.primary,
    primary: THEME_COLORS.primary,
    textWhite: THEME_COLORS.textInverse,
    textGray: THEME_COLORS.primaryMuted,
    buttonBg: THEME_COLORS.surface,
    buttonText: THEME_COLORS.primary,
    inputBg: THEME_COLORS.backgroundAlt,
    textDark: THEME_COLORS.textPrimary,
};

const AttendanceCard = () => {
    const navigation = useNavigation();
    const dispatch = useDispatch();
    const isFocused = useIsFocused();
    const { status, loading, actionLoading, validationError, successMessage, error } = useSelector(state => state.attendance);
    const { user } = useSelector(state => state.auth);
    const officeStatus = status?.office || {};

    // Local State
    const [lateModalVisible, setLateModalVisible] = useState(false);
    const [lateReason, setLateReason] = useState('');
    const [lateReasonOptions, setLateReasonOptions] = useState([]); // Store reasons locally
    const [pendingAction, setPendingAction] = useState(null);

    // --- Effects ---
    useEffect(() => {
        if (!isFocused) return;

        if (successMessage) {
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: successMessage,
            });
            dispatch(clearMessages());
            setLateModalVisible(false);
            setLateReason('');
            setLateReasonOptions([]);
            setPendingAction(null);
        }

        if (error) {
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: error,
            });
            dispatch(clearMessages());
        }

        if (validationError) {
            const isLate = validationError.require_late_reason || validationError.data?.require_late_reason;
            const reasons = validationError.late_reasons || validationError.data?.late_reasons || [];

            if (isLate) {
                setLateReasonOptions(reasons);
                setLateModalVisible(true);
            } else {
                Toast.show({
                    type: 'error',
                    text1: 'Action Failed',
                    text2: validationError.message || validationError.data?.message || "Validation Error",
                });
            }
            dispatch(clearMessages());
        }
    }, [successMessage, error, validationError, dispatch, isFocused]);

    // --- Location Permission Helper ---
    const requestLocationPermission = async () => {
        if (Platform.OS === 'ios') {
            const auth = await Geolocation.requestAuthorization('whenInUse');
            return auth === 'granted';
        }

        if (Platform.OS === 'android') {
            const granted = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                {
                    title: "Location Permission",
                    message: "Workorio needs access to your location to verify your punch-in.",
                    buttonNeutral: "Ask Me Later",
                    buttonNegative: "Cancel",
                    buttonPositive: "OK"
                }
            );
            return granted === PermissionsAndroid.RESULTS.GRANTED;
        }
        return true;
    };

    const getCurrentLocation = async () => {
        try {
            return await WorkorioLocation.getCurrentLocation();
        } catch (error) {
            console.error('[AttendanceCard] Native Location Error:', error);
            throw error;
        }
    };

    // --- Handlers ---
    const handlePress = async () => {
        if (officeStatus.can_start) {
            setPendingAction({ type: 'office' }); // Optimistic
            console.log('[AttendanceCard] Starting punch sequence. Checking permissions...');

            // 1. Check Permission
            const hasPermission = await requestLocationPermission();
            if (!hasPermission) {
                Toast.show({ type: 'error', text1: 'Permission Denied', text2: 'Location permission is required to punch in.' });
                setPendingAction(null);
                return;
            }

            // 2. Get Location
            try {
                const coords = await getCurrentLocation();
                if (!coords || !coords.latitude || !coords.longitude) {
                    Toast.show({ type: 'error', text1: 'Location Error', text2: 'Could not fetch valid coordinates.' });
                    setPendingAction(null);
                    return;
                }

                // 3. Dispatch
                console.log(`[AttendanceCard] Punching In. Lat: ${coords.latitude}, Long: ${coords.longitude}`);
                dispatch(punchIn({
                    type: 'office',
                    latitude: coords.latitude,
                    longitude: coords.longitude
                }));
            } catch (error) {
                Toast.show({ type: 'error', text1: 'Location Error', text2: 'Failed to get current location. Please ensure GPS is on.' });
                setPendingAction(null);
            }

        } else if (officeStatus.can_end) {
            // Punch Out with Location
            const hasPermission = await requestLocationPermission();
            if (!hasPermission) {
                Toast.show({ type: 'error', text1: 'Permission Denied', text2: 'Location permission is required to punch out.' });
                return;
            }

            try {
                const coords = await getCurrentLocation();
                dispatch(punchOut({
                    type: 'office',
                    latitude: coords.latitude,
                    longitude: coords.longitude
                }));
            } catch (error) {
                Toast.show({ type: 'error', text1: 'Location Error', text2: 'Failed to get location for punch out.' });
            }
        }
    };

    const submitLateReason = async () => {
        if (!lateReason.trim()) {
            Toast.show({
                type: 'info',
                text1: 'Validation',
                text2: 'Please enter a reason.'
            });
            return;
        }

        // Retry with location if needed
        let coords = null;
        try {
            const hasPermission = await requestLocationPermission();
            if (hasPermission) {
                coords = await getCurrentLocation();
            }
        } catch (e) {
            console.log("Location retry error", e);
        }

        dispatch(punchIn({
            type: 'office',
            reason: lateReason,
            latitude: coords?.latitude,
            longitude: coords?.longitude
        }));
    };

    const formatDate = (date) => {
        const options = { day: 'numeric', month: 'long', weekday: 'long' };
        // Example: "6 July Saturday"
        return date.toLocaleDateString('en-GB', options);
    };

    const getButtonLabel = () => {
        if (loading) return "Loading...";
        if (officeStatus.can_start) return "Punch In";
        if (officeStatus.can_end) return "Punch Out";
        return "Please Relogin...";
    };

    const isActionable = !loading && (officeStatus.can_start || officeStatus.can_end);
    const workingHours = officeStatus.last_action_time ? ` | ${officeStatus.working_hours || '0hr 0min'}` : '';

    const formatTime = (timeString) => {
        if (!timeString) return '';
        const [hours, minutes] = timeString.split(':');
        const date = new Date();
        date.setHours(parseInt(hours, 10));
        date.setMinutes(parseInt(minutes, 10));
        return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true });
    };

    const shift = user?.employee_details?.shift;
    const shiftName = shift?.name ? shift.name.toUpperCase() : "GENERAL";
    const shiftTiming = shift?.start_time && shift?.end_time
        ? `( ${formatTime(shift.start_time)} - ${formatTime(shift.end_time)} )`
        : "( 10:00 AM - 6:35 PM )";

    return (
        <View style={styles.card}>
            {/* Subtle decorative accent */}
            <View style={styles.cardGlow} pointerEvents="none" />

            {/* Header: Shift Info + Live Status Pill */}
            <View style={styles.headerRow}>
                <View style={styles.shiftPill}>
                    <Ionicons name="time-outline" size={13} color={COLORS.textWhite} style={{ marginRight: 5 }} />
                    <Text style={styles.headerLabel} numberOfLines={1}>
                        {shiftName} <Text style={styles.headerValue}>{shiftTiming}</Text>
                    </Text>
                </View>
                <View style={[
                    styles.livePill,
                    officeStatus.can_end ? styles.livePillIn : styles.livePillReady
                ]}>
                    <View style={[
                        styles.liveDot,
                        { backgroundColor: officeStatus.can_end ? '#10B981' : '#FCD34D' }
                    ]} />
                    <Text style={styles.livePillText}>
                        {officeStatus.can_end ? 'In Office' : officeStatus.can_start ? 'Ready' : 'Offline'}
                    </Text>
                </View>
            </View>

            {/* User Profile Row */}
            <View style={styles.profileRow}>
                <View style={styles.avatarContainer}>
                    {user?.image ? (
                        <Image
                            source={{ uri: user.image }}
                            style={styles.avatar}
                        />
                    ) : (
                        <Ionicons name="person" size={22} color={COLORS.primary} />
                    )}
                </View>

                <View style={styles.userInfo}>
                    <Text style={styles.userName} numberOfLines={1}>{user?.name || "Sasha Sh."}</Text>
                    <Text style={styles.userDate} numberOfLines={1}>{formatDate(new Date())}{workingHours}</Text>
                </View>

                <TouchableOpacity
                    style={styles.arrowBtn}
                    onPress={() => navigation.navigate('attendance')}
                    activeOpacity={0.75}
                >
                    <Ionicons name="chevron-forward" size={18} color={COLORS.textWhite} />
                </TouchableOpacity>
            </View>

            {/* Action Button */}
            <TouchableOpacity
                style={[styles.button, !isActionable && styles.disabledBtn]}
                onPress={handlePress}
                disabled={!isActionable || actionLoading}
                activeOpacity={0.85}
            >
                {actionLoading ? (
                    <ActivityIndicator color={COLORS.primary} />
                ) : (
                    <View style={styles.buttonInner}>
                        <Ionicons
                            name={officeStatus.can_end ? 'log-out-outline' : 'finger-print-outline'}
                            size={18}
                            color={COLORS.buttonText}
                            style={{ marginRight: 8 }}
                        />
                        <Text style={styles.buttonText}>{getButtonLabel()}</Text>
                    </View>
                )}
            </TouchableOpacity>

            {/* Late Reason Modal */}
            <Modal
                visible={lateModalVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setLateModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Running Late?</Text>
                        <Text style={{ marginBottom: 12, color: '#6B7280', fontSize: 14 }}>
                            {lateReasonOptions.length > 0 ? "Please select a reason for late punch-in:" : "Please provide a reason for late punch-in:"}
                        </Text>

                        {lateReasonOptions.length > 0 ? (
                            <View style={{ maxHeight: 300 }}>
                                <ScrollView showsVerticalScrollIndicator={true}>
                                    {lateReasonOptions.map((item) => (
                                        <TouchableOpacity
                                            key={item.id}
                                            style={[
                                                styles.reasonItem,
                                                lateReason === item.reason && styles.selectedReasonItem
                                            ]}
                                            onPress={() => setLateReason(item.reason)}
                                        >
                                            <Text style={[
                                                styles.reasonText,
                                                lateReason === item.reason && styles.selectedReasonText
                                            ]}>
                                                {item.reason}
                                            </Text>

                                            {lateReason === item.reason && (
                                                <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                                            )}
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        ) : (
                            <TextInput
                                style={styles.input}
                                placeholder="Reason for late..."
                                value={lateReason}
                                onChangeText={setLateReason}
                            />
                        )}

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.cancelBtn]}
                                onPress={() => {
                                    setLateModalVisible(false);
                                    setLateReason('');
                                    setLateReasonOptions([]);
                                }}
                            >
                                <Text>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.submitBtn, !lateReason && { opacity: 0.5 }]}
                                onPress={submitLateReason}
                                disabled={!lateReason}
                            >
                                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.cardBg,
        borderRadius: RADIUS.xl,
        padding: SPACING.xl,
        marginHorizontal: SPACING.lg,
        marginVertical: SPACING.sm,
        overflow: 'hidden',
        position: 'relative',
        ...SHADOWS.md,
    },
    cardGlow: {
        position: 'absolute',
        top: -40,
        right: -40,
        width: 140,
        height: 140,
        borderRadius: 70,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: SPACING.lg,
        gap: SPACING.sm,
    },
    shiftPill: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
    },
    headerLabel: {
        color: COLORS.textGray,
        fontSize: 11.5,
        fontWeight: '600',
        flex: 1,
    },
    headerValue: {
        color: COLORS.textWhite,
        fontWeight: '700',
    },
    livePill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADIUS.pill,
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
    },
    livePillIn: {
        backgroundColor: 'rgba(16, 185, 129, 0.24)',
    },
    livePillReady: {
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
    },
    liveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginRight: 5,
    },
    livePillText: {
        color: COLORS.textWhite,
        fontSize: 11,
        fontWeight: '700',
    },
    profileRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: SPACING.lg + 2,
    },
    avatarContainer: {
        width: 46,
        height: 46,
        borderRadius: RADIUS.lg,
        backgroundColor: THEME_COLORS.surface,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: SPACING.md,
        overflow: 'hidden',
        borderWidth: BORDER_WIDTH.medium,
        borderColor: 'rgba(255,255,255,0.28)'
    },
    avatar: {
        width: '100%',
        height: '100%',
    },
    userInfo: {
        flex: 1,
        justifyContent: 'center',
    },
    userName: {
        color: COLORS.textWhite,
        fontSize: 17,
        fontWeight: '700',
        marginBottom: 2,
        letterSpacing: -0.2,
    },
    userDate: {
        color: COLORS.textGray,
        fontSize: 12.5,
        fontWeight: '500',
    },
    arrowBtn: {
        width: 34,
        height: 34,
        borderRadius: RADIUS.md,
        backgroundColor: 'rgba(255, 255, 255, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    button: {
        backgroundColor: COLORS.buttonBg,
        minHeight: 46,
        paddingVertical: 12,
        borderRadius: RADIUS.md,
        alignItems: 'center',
        justifyContent: 'center',
        ...SHADOWS.sm,
    },
    buttonInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    disabledBtn: {
        opacity: 0.75,
        backgroundColor: THEME_COLORS.surfaceSoft,
    },
    buttonText: {
        color: COLORS.buttonText,
        fontSize: 15,
        fontWeight: '700',
    },

    // Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: THEME_COLORS.overlay,
        justifyContent: 'center',
        padding: SPACING.xxl,
    },
    modalContent: {
        backgroundColor: THEME_COLORS.surface,
        padding: SPACING.xl,
        borderRadius: RADIUS.xl,
        borderWidth: BORDER_WIDTH.hairline,
        borderColor: THEME_COLORS.border,
        ...SHADOWS.lg,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: THEME_COLORS.textPrimary,
        marginBottom: SPACING.sm,
    },
    input: {
        borderWidth: BORDER_WIDTH.hairline,
        borderColor: THEME_COLORS.borderStrong,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.lg,
        color: THEME_COLORS.textPrimary,
        backgroundColor: THEME_COLORS.surface,
    },
    modalButtons: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: SPACING.md,
        marginTop: SPACING.sm,
    },
    modalBtn: {
        paddingVertical: 10,
        paddingHorizontal: 18,
        borderRadius: RADIUS.md,
    },
    cancelBtn: {
        backgroundColor: THEME_COLORS.surfaceMuted,
    },
    submitBtn: {
        backgroundColor: COLORS.primary,
    },
    reasonItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: RADIUS.md,
        borderWidth: BORDER_WIDTH.hairline,
        borderColor: THEME_COLORS.border,
        marginBottom: SPACING.sm,
        backgroundColor: THEME_COLORS.backgroundAlt,
    },
    selectedReasonItem: {
        borderColor: COLORS.primary,
        backgroundColor: THEME_COLORS.primaryLight,
    },
    reasonText: {
        fontSize: 14,
        color: THEME_COLORS.textSecondary,
        flex: 1,
        marginRight: 8,
    },
    selectedReasonText: {
        color: COLORS.primary,
        fontWeight: '700',
    }
});

export default AttendanceCard;
