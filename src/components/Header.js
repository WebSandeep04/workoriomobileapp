import React, { useContext, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Pressable, ScrollView, Image } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import dayjs from 'dayjs';
import { AuthContext } from '../navigation/AuthContext';
import WorkorioMark from '../../workorio-design/img/w.png';
import {
    COLORS,
    SPACING,
    RADIUS,
    BORDER_WIDTH,
    SHADOWS,
    COMPONENT_HEIGHTS,
} from '../theme';

const Header = ({ title = "Workorio", subtitle, showBack = false }) => {
    const navigation = useNavigation();
    const { user } = useContext(AuthContext);
    const officeStatus = useSelector(state => state.attendance?.status?.office);
    const isPunchedIn = !!officeStatus?.can_end;

    // Local Notifications Tray Visibility
    const [trayVisible, setTrayVisible] = useState(false);

    // Helper to get formatted date string if no subtitle is provided
    const getDateString = () => {
        const date = new Date();
        const options = { month: 'short', day: 'numeric', year: 'numeric' };
        return `${date.toLocaleDateString('en-US', options)}`;
    };

    // Extract initials for a sleek custom profile badge
    const getInitials = (name) => {
        if (!name) return 'U';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[1][0]}`;
        }
        return name.substring(0, 2);
    };

    const formatPunchTime = (raw) => {
        if (!raw) return '';
        const str = String(raw).trim();
        if (str.includes('T') || /^\d{4}-\d{2}-\d{2}/.test(str)) {
            const parsed = dayjs(str);
            if (parsed.isValid()) return parsed.format('hh:mm A');
        }
        return str;
    };

    const formattedPunchTime = formatPunchTime(officeStatus?.last_action_time);

    // Context-Aware Premium System Notifications 
    const mockNotifications = [
        {
            id: 1,
            type: 'info',
            title: 'Runtime Security Active',
            msg: 'Your local secure credential cache is fully validated and active.',
            time: 'Just now',
            unread: true,
            icon: 'shield-checkmark-outline',
            color: '#3B82F6'
        },
        {
            id: 2,
            type: 'success',
            title: 'Greetings, ' + (user?.name?.split(' ')[0] || 'Partner'),
            msg: 'Daily sync checks established. Tap dashboard shortcut grids to log metrics.',
            time: '5 mins ago',
            unread: true,
            icon: 'sparkles-outline',
            color: '#8B5CF6'
        },
        {
            id: 3,
            type: 'task',
            title: 'Operation Sync Log',
            msg: 'Confirm complete timesheet submissions and field visit entries before cycle resets.',
            time: '1 hr ago',
            unread: false,
            icon: 'time-outline',
            color: '#F59E0B'
        },
        {
            id: 4,
            type: 'check',
            title: 'GPS Dispatch Engaged',
            msg: 'Autonomous background presence coordinates are running normal pings.',
            time: '2 hrs ago',
            unread: false,
            icon: 'navigate-outline',
            color: '#10B981'
        }
    ];

    const unreadCount = mockNotifications.filter(n => n.unread).length;

    // Dynamic Bottom-Sheet Notifications Drawer
    const renderNotificationsTray = () => {
        return (
            <Modal
                visible={trayVisible}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setTrayVisible(false)}
            >
                <Pressable style={styles.trayOverlay} onPress={() => setTrayVisible(false)}>
                    <Pressable style={styles.trayContent} onPress={(e) => e.stopPropagation()}>

                        {/* Grab Handle bar for native feel */}
                        <View style={styles.dragHandle} />

                        {/* Header Header */}
                        <View style={styles.trayHeader}>
                            <View>
                                <Text style={styles.trayTitle}>Alerts Hub</Text>
                                <Text style={styles.traySubtitle}>{unreadCount} pending system notices</Text>
                            </View>
                            <TouchableOpacity
                                style={styles.clearAllBtn}
                                onPress={() => setTrayVisible(false)}
                            >
                                <Text style={styles.clearAllText}>Dismiss All</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Scrollable Feed Body */}
                        <ScrollView
                            style={styles.alertsList}
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ paddingBottom: 20 }}
                        >
                            {mockNotifications.map((item) => (
                                <View key={item.id} style={[styles.alertItem, item.unread && styles.alertItemUnread]}>
                                    {/* Accent Rounded Icon Box */}
                                    <View style={[styles.alertIconWrap, { backgroundColor: `${item.color}15` }]}>
                                        <Ionicons name={item.icon} size={18} color={item.color} />
                                    </View>

                                    {/* Message Data Column */}
                                    <View style={styles.alertBody}>
                                        <View style={styles.alertMetaRow}>
                                            <Text style={styles.alertTitle} numberOfLines={1}>{item.title}</Text>
                                            <Text style={styles.alertTime}>{item.time}</Text>
                                        </View>
                                        <Text style={styles.alertMsg} numberOfLines={2}>{item.msg}</Text>
                                    </View>

                                    {/* High contrast unread dot indicator */}
                                    {item.unread && <View style={styles.unreadPill} />}
                                </View>
                            ))}
                        </ScrollView>

                    </Pressable>
                </Pressable>
            </Modal>
        );
    };

    return (
        <SafeAreaView edges={['top']} className="bg-white/85 border-b border-white/90 z-50">
            <View className="h-[60px] flex-row items-center justify-between px-3.5 bg-white/80">

                {/* Left Section: Hamburger/Back + Brand Box */}
                <View className="flex-row items-center flex-1 mr-2">
                    {showBack ? (
                        <TouchableOpacity
                            className="w-9 h-9 rounded-xl bg-white/90 border border-slate-200/80 items-center justify-center mr-2.5"
                            activeOpacity={0.7}
                            onPress={() => navigation.goBack()}
                        >
                            <Ionicons name="chevron-back-outline" size={20} color="#09090B" />
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            className="w-9 h-9 rounded-xl bg-white/90 border border-slate-200/80 items-center justify-center mr-2.5"
                            activeOpacity={0.7}
                            onPress={() => navigation.openDrawer()}
                        >
                            <Ionicons name="menu-outline" size={20} color="#09090B" />
                        </TouchableOpacity>
                    )}

                    <View className="w-9 h-9 rounded-xl bg-white border border-slate-200/70 items-center justify-center mr-2.5">
                        <Image source={WorkorioMark} className="w-5 h-5" resizeMode="contain" />
                    </View>

                    <View className="justify-center flex-1">
                        <Text className="text-[15px] font-bold text-zinc-950 leading-5" numberOfLines={1}>
                            {title === 'Dashboard' ? 'Workorio' : title}
                        </Text>

                        <Text className="text-[11px] font-medium text-zinc-500 leading-3.5" numberOfLines={1}>
                            {title === 'Dashboard' ? 'CRM & Workspace' : (subtitle || getDateString())}
                        </Text>
                    </View>
                </View>

                {/* Right Section: Attendance Pill + Prominent Circular Blue Settings Button */}
                <View className="flex-row items-center gap-2.5">
                    <TouchableOpacity
                        className={`flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border ${
                            isPunchedIn
                                ? 'bg-emerald-50/90 border-emerald-200'
                                : 'bg-orange-50/90 border-orange-200'
                        }`}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('attendance')}
                    >
                        <View className={`w-2 h-2 rounded-full ${isPunchedIn ? 'bg-emerald-500' : 'bg-orange-500'}`} />
                        <Text
                            className={`text-[11px] font-semibold ${
                                isPunchedIn ? 'text-emerald-700' : 'text-orange-700'
                            }`}
                            numberOfLines={1}
                        >
                            {isPunchedIn
                                ? (formattedPunchTime ? `In ${formattedPunchTime}` : 'In Office')
                                : 'Punch In'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        className="w-10 h-10 rounded-full bg-[#1D74F9] items-center justify-center border-2 border-blue-300/60"
                        activeOpacity={0.85}
                        onPress={() => navigation.navigate('Profile')}
                    >
                        <Ionicons name="settings" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>

            </View>

            {/* Slide up bottom sheet component */}
            {renderNotificationsTray()}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        borderBottomWidth: BORDER_WIDTH.hairline,
        borderBottomColor: COLORS.border,
        zIndex: 100,
    },
    container: {
        height: COMPONENT_HEIGHTS.header,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
    },
    leftSection: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: SPACING.sm,
    },

    menuButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderWidth: 1,
        borderColor: 'rgba(228, 231, 236, 0.9)',
        marginRight: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },

    backButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderWidth: 1,
        borderColor: 'rgba(228, 231, 236, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    brandBox: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: 'rgba(228, 231, 236, 0.85)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    brandImg: {
        width: 20,
        height: 20,
        resizeMode: 'contain',
    },
    titleArea: {
        justifyContent: 'center',
        flex: 1,
    },
    titleText: {
        fontSize: 14.5,
        fontWeight: '700',
        color: COLORS.textPrimary,
        lineHeight: 17,
    },
    subtitleText: {
        fontSize: 10.5,
        fontWeight: '500',
        color: COLORS.textMuted,
        lineHeight: 13,
    },
    rightSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    attPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
        backgroundColor: 'rgba(236, 253, 245, 0.9)',
        borderWidth: 1,
        borderColor: '#D1FAE5',
    },
    attPillOut: {
        backgroundColor: 'rgba(255, 247, 237, 0.9)',
        borderColor: '#FFEDD5',
    },
    attDot: {
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: '#10B981',
    },
    attDotOut: {
        backgroundColor: '#F97316',
    },
    attPillText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#047857',
    },
    attPillTextOut: {
        color: '#C2410C',
    },
    actionBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(255, 255, 255, 0.88)',
        borderWidth: 1,
        borderColor: COLORS.border,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    notificationDot: {
        position: 'absolute',
        top: 9,
        right: 9,
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: COLORS.error,
        borderWidth: 1.5,
        borderColor: COLORS.surface,
    },

    // --- Notification Bottom Sheet Styles ---
    trayOverlay: {
        flex: 1,
        backgroundColor: COLORS.overlay,
        justifyContent: 'flex-end',
    },
    trayContent: {
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: RADIUS.xxl,
        borderTopRightRadius: RADIUS.xxl,
        paddingBottom: SPACING.lg,
        maxHeight: '70%',
        ...SHADOWS.lg,
    },
    dragHandle: {
        width: 44,
        height: 4.5,
        borderRadius: 2.5,
        backgroundColor: COLORS.border,
        alignSelf: 'center',
        marginTop: SPACING.md,
        marginBottom: SPACING.lg,
    },
    trayHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: SPACING.xl,
        marginBottom: SPACING.lg,
    },
    trayTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.textPrimary,
        letterSpacing: -0.3,
    },
    traySubtitle: {
        fontSize: 12,
        color: COLORS.textMuted,
        fontWeight: '600',
        marginTop: 1,
    },
    clearAllBtn: {
        paddingHorizontal: SPACING.md,
        paddingVertical: 7,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.surfaceMuted,
    },
    clearAllText: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textSecondary,
    },
    alertsList: {
        paddingHorizontal: SPACING.lg,
    },
    alertItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: SPACING.md,
        borderRadius: RADIUS.lg + 2,
        marginBottom: SPACING.sm,
        backgroundColor: COLORS.backgroundAlt,
        borderWidth: BORDER_WIDTH.hairline,
        borderColor: COLORS.divider,
        position: 'relative',
    },
    alertItemUnread: {
        backgroundColor: COLORS.surface,
        borderColor: COLORS.primaryMuted,
        ...SHADOWS.sm,
    },
    alertIconWrap: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.md,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: SPACING.md,
    },
    alertBody: {
        flex: 1,
    },
    alertMetaRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 3,
    },
    alertTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: COLORS.textPrimary,
        flex: 1,
        paddingRight: 10,
    },
    alertTime: {
        fontSize: 11,
        color: COLORS.textMuted,
        fontWeight: '600',
    },
    alertMsg: {
        fontSize: 12,
        color: COLORS.textMuted,
        fontWeight: '400',
        lineHeight: 16,
    },
    unreadPill: {
        position: 'absolute',
        top: 12,
        right: 12,
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: COLORS.primary,
    }
});

export default Header;
