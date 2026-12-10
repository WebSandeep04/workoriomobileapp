import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Calendar } from 'react-native-calendars';

const isValidYmd = (val) => /^\d{4}-\d{2}-\d{2}$/.test(String(val || '').trim());

const CalendarDateField = ({
  label,
  required = false,
  value = '',
  onChange,
  placeholder = 'YYYY-MM-DD',
  containerStyle,
  showClear = true,
}) => {
  const [open, setOpen] = useState(false);
  const trimmed = String(value || '').trim();
  const validYmd = isValidYmd(trimmed) ? trimmed : '';

  const markedDates = validYmd
    ? {
        [validYmd]: {
          selected: true,
          selectedColor: '#434AFA',
          selectedTextColor: '#FFFFFF',
        },
      }
    : {};

  return (
    <View style={[styles.container, containerStyle]}>
      {!!label && (
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      )}

      <View style={[styles.inputRow, open && styles.inputRowActive]}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          value={value || ''}
          onChangeText={(txt) => onChange && onChange(txt)}
          maxLength={10}
        />

        {showClear && !!value && (
          <TouchableOpacity
            style={styles.clearBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => onChange && onChange('')}
          >
            <Ionicons name="close-circle" size={16} color="#94A3B8" />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.calBtn}
          activeOpacity={0.8}
          onPress={() => setOpen((prev) => !prev)}
        >
          <Ionicons
            name="calendar-outline"
            size={16}
            color={open ? '#312E81' : '#434AFA'}
          />
        </TouchableOpacity>
      </View>

      {open && (
        <View style={styles.calendarCard}>
          <View style={styles.calendarBar}>
            <Text style={styles.calendarBarTitle}>Select Date</Text>
            <View style={styles.calendarBarActions}>
              <TouchableOpacity
                onPress={() => {
                  const now = new Date();
                  const today = `${now.getFullYear()}-${String(
                    now.getMonth() + 1
                  ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                  if (onChange) onChange(today);
                  setOpen(false);
                }}
              >
                <Text style={styles.todayText}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Calendar
            current={validYmd || undefined}
            markedDates={markedDates}
            onDayPress={(day) => {
              if (day?.dateString && onChange) {
                onChange(day.dateString);
              }
              setOpen(false);
            }}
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
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  required: {
    color: '#EF4444',
  },
  inputRow: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    paddingLeft: 12,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputRowActive: {
    borderColor: '#434AFA',
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearBtn: {
    paddingHorizontal: 6,
  },
  calBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCard: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  calendarBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#EEF2FF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E7FF',
  },
  calendarBarTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#312E81',
  },
  calendarBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  todayText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#434AFA',
  },
  closeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
});

export default CalendarDateField;
