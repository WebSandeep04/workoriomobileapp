import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Modal, Dimensions, Pressable } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, SPACING, RADIUS, BORDER_WIDTH, SHADOWS } from '../theme';

const { width } = Dimensions.get('window');

const WishItem = ({ name, image, dob, dateStr, type, label, onPress }) => {
    const isWorkAnniv = type === 'work_anniversary';
    let formattedDate = dateStr || '';
    if (!formattedDate && dob) {
        try {
            const date = new Date(dob);
            if (!isNaN(date.getTime())) {
                formattedDate = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
            }
        } catch (e) {}
    }

    const shortBadge = isWorkAnniv
        ? (label && /\d+\s*Yr/i.test(label) ? label.replace(/\s*Work Anniversary/i, ' Work') : 'Work Anniv')
        : "B'Day";

    return (
        <TouchableOpacity style={styles.itemContainer} onPress={onPress} activeOpacity={0.75}>
            <View style={styles.avatarOuter}>
                <View style={[styles.avatarWrapper, isWorkAnniv && styles.avatarWrapperWork]}>
                    {image ? (
                        <Image
                            source={{ uri: image }}
                            style={styles.avatar}
                            resizeMode="cover"
                        />
                    ) : (
                        <View style={[styles.iconAvatar, isWorkAnniv && styles.iconAvatarWork]}>
                            <Ionicons
                                name={isWorkAnniv ? 'briefcase-outline' : 'gift-outline'}
                                size={20}
                                color={isWorkAnniv ? '#434AFA' : '#EC4899'}
                            />
                        </View>
                    )}
                </View>
                <View style={[styles.typeDotBadge, isWorkAnniv ? styles.typeDotWork : styles.typeDotBday]}>
                    <Ionicons
                        name={isWorkAnniv ? 'briefcase' : 'gift'}
                        size={9}
                        color="#FFFFFF"
                    />
                </View>
            </View>
            <Text style={styles.name} numberOfLines={1}>{String(name || '').trim().split(/\s+/)[0]}</Text>
            {!!formattedDate && <Text style={styles.dobText}>{formattedDate}</Text>}
            <View style={[styles.typePill, isWorkAnniv ? styles.typePillWork : styles.typePillBday]}>
                <Text style={[styles.typePillTxt, isWorkAnniv ? styles.typePillTxtWork : styles.typePillTxtBday]} numberOfLines={1}>
                    {shortBadge}
                </Text>
            </View>
        </TouchableOpacity>
    );
};

const WishThem = ({ title = "Wish Them :", wishes = [] }) => {
    const [selectedImage, setSelectedImage] = useState(null);

    if (!wishes || wishes.length === 0) {
        return null; // Return null for weightless dashboard state if no birthdays exist
    }

    return (
        <View style={styles.container}>
            {!!title && <Text style={styles.title}>{title}</Text>}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled={true}
                contentContainerStyle={styles.listContainer}
            >
                {wishes.map((item, index) => (
                    <WishItem
                        key={item.id || index}
                        name={item.name}
                        image={item.image}
                        dob={item.dob}
                        dateStr={item.dateStr}
                        type={item.type}
                        label={item.label}
                        onPress={() => {
                            if (item.image) {
                                setSelectedImage(item.image);
                            }
                        }}
                    />
                ))}
            </ScrollView>

            <Modal
                visible={!!selectedImage}
                transparent={true}
                onRequestClose={() => setSelectedImage(null)}
                animationType="fade"
            >
                <Pressable
                    style={styles.modalOverlay}
                    onPress={() => setSelectedImage(null)}
                >
                    <TouchableOpacity
                        style={styles.closeButton}
                        onPress={() => setSelectedImage(null)}
                    >
                        <Ionicons name="close-circle" size={40} color="#fff" />
                    </TouchableOpacity>
                    {selectedImage && (
                        <Image
                            source={{ uri: selectedImage }}
                            style={styles.modalImage}
                            resizeMode="contain"
                        />
                    )}
                </Pressable>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: 0,
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: COLORS.textPrimary,
        marginBottom: SPACING.md,
        paddingHorizontal: SPACING.lg,
        letterSpacing: -0.2,
    },
    listContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        paddingHorizontal: SPACING.xs,
        paddingVertical: 2,
    },
    itemContainer: {
        alignItems: 'center',
        marginRight: SPACING.md,
        width: 74,
    },
    avatarOuter: {
        position: 'relative',
        marginBottom: 6,
    },
    avatarWrapper: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: COLORS.surface,
        borderWidth: BORDER_WIDTH.medium,
        borderColor: '#FBCFE8',
        padding: 2,
        ...SHADOWS.sm,
    },
    avatarWrapperWork: {
        borderColor: '#C7D2FE',
    },
    typeDotBadge: {
        position: 'absolute',
        right: -1,
        bottom: -1,
        width: 18,
        height: 18,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
    },
    typeDotBday: {
        backgroundColor: '#EC4899',
    },
    typeDotWork: {
        backgroundColor: '#434AFA',
    },
    avatar: {
        width: '100%',
        height: '100%',
        borderRadius: 24,
    },
    iconAvatar: {
        width: '100%',
        height: '100%',
        borderRadius: 24,
        backgroundColor: '#FDF2F8',
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconAvatarWork: {
        backgroundColor: '#EEF2FF',
    },
    name: {
        fontSize: 12,
        color: COLORS.textPrimary,
        textAlign: 'center',
        fontWeight: '600',
    },
    dobText: {
        fontSize: 10,
        color: COLORS.textMuted,
        fontWeight: '600',
        textAlign: 'center',
        marginTop: 1,
    },
    typePill: {
        marginTop: 3,
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 999,
    },
    typePillBday: {
        backgroundColor: '#FCE7F3',
    },
    typePillWork: {
        backgroundColor: '#EEF2FF',
    },
    typePillTxt: {
        fontSize: 9,
        fontWeight: '700',
    },
    typePillTxtBday: {
        color: '#BE185D',
    },
    typePillTxtWork: {
        color: '#434AFA',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(9, 9, 11, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeButton: {
        position: 'absolute',
        top: 50,
        right: 20,
        zIndex: 10,
        padding: 10,
    },
    modalImage: {
        width: width * 0.9,
        height: width * 0.9,
        borderRadius: RADIUS.xl,
    },
});

export default WishThem;
