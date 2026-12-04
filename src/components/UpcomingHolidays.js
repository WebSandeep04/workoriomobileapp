import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { COLORS, SPACING, RADIUS, BORDER_WIDTH, SHADOWS } from '../theme';

const HolidayItem = ({ name, date, day }) => {
    return (
        <View style={styles.card}>
            <View style={styles.contentContainer}>
                <Text style={styles.holidayName} numberOfLines={1}>
                    {name}
                </Text>

                <Text style={styles.holidayDate}>
                    {date}
                </Text>

                <Text style={styles.holidayDay}>
                    {day}
                </Text>
            </View>
        </View>
    );
};

const UpcomingHolidays = ({ holidays = [] }) => {
    if (!holidays || holidays.length === 0) {
        return null;
    }

    return (
        <View style={styles.container}>
            
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled={true}
                contentContainerStyle={styles.listContainer}
            >
                {holidays.map((item, index) => (
                    <HolidayItem
                        key={item.id || index}
                        name={item.name}
                        date={item.display_date}
                        day={item.day}
                    />
                ))}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginTop: 0,
    },
    listContainer: {
        paddingHorizontal: SPACING.lg,
        paddingVertical: 2,
    },
    card: {
        width: 142,
        minHeight: 88,
        backgroundColor: COLORS.backgroundAlt,
        borderRadius: RADIUS.lg + 2,
        paddingHorizontal: SPACING.md + 2,
        paddingVertical: SPACING.md,
        marginRight: SPACING.md,
        borderWidth: BORDER_WIDTH.hairline,
        borderColor: COLORS.border,
        ...SHADOWS.sm,
    },
    contentContainer: {
        flex: 1,
        justifyContent: 'space-between',
    },
    holidayName: {
        fontSize: 13,
        fontWeight: '700',
        color: COLORS.textPrimary,
        marginBottom: 6,
    },
    holidayDate: {
        fontSize: 11.5,
        fontWeight: '700',
        color: COLORS.primary,
        marginBottom: 2,
    },
    holidayDay: {
        fontSize: 10.5,
        fontWeight: '600',
        color: COLORS.textMuted,
        textTransform: 'capitalize',
    },
});

export default UpcomingHolidays;
