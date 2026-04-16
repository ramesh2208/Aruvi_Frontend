import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';

const { width, height } = Dimensions.get('window');

export default function EmployeeOtScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams();
  const { userData } = useAuth();
  const [activeTab, setActiveTab] = useState('apply');

  useEffect(() => {
    if (tab) {
      setActiveTab(tab as string);
    }
  }, [tab]);
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);

  const [otBalance, setOtBalance] = useState({
    total: 0,
    Approved: 0
  });

  // OT request form state
  const [otForm, setOtForm] = useState({
    date: null as string | null,
    startTime: null as Date | null,
    endTime: null as Date | null,
    duration: '',
    reason: '',
  });

  // Date Picker State
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerMode, setDatePickerMode] = useState<'date' | 'time'>('date');
  const [currentPickerField, setCurrentPickerField] = useState<'startTime' | 'endTime'>('startTime');

  // Calendar State
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [blockedDates, setBlockedDates] = useState<Set<string>>(new Set());
  const [holidays, setHolidays] = useState<any[]>([]);

  // Custom Time Picker States
  const [selectedHour, setSelectedHour] = useState(12);
  const [selectedMinute, setSelectedMinute] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState<'AM' | 'PM'>('AM');
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (month: number, year: number) => {
    return new Date(year, month, 1).getDay();
  };

  const changeMonth = (direction: 'prev' | 'next') => {
    if (direction === 'prev') {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(currentYear - 1);
      } else {
        setCurrentMonth(currentMonth - 1);
      }
    } else {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(currentYear + 1);
      } else {
        setCurrentMonth(currentMonth + 1);
      }
    }
  };

  const formatDateString = (date: Date) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate().toString().padStart(2, '0')}-${months[date.getMonth()]}-${date.getFullYear()}`;
  };

  const parseDateString = (value: any): Date | null => {
    if (!value || typeof value !== 'string') return null;
    const trimmed = value.trim();
    const shortFormat = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/;
    const match = trimmed.match(shortFormat);
    if (match) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthIndex = months.findIndex(m => m.toLowerCase() === match[2].toLowerCase());
      if (monthIndex === -1) return null;
      return new Date(Number(match[3]), monthIndex, Number(match[1]));
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  };

  const addDateRangeToSet = (target: Set<string>, startValue: any, endValue?: any) => {
    const startDate = parseDateString(startValue);
    if (!startDate) return;
    const endDate = parseDateString(endValue) || startDate;
    const start = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (cursor <= end) {
      target.add(formatDateString(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
  };

  const isBlockingStatus = (status: any) => {
    const normalized = String(status ?? '').trim().toLowerCase();
    return normalized === '' || normalized === 'pending' || normalized === 'approved';
  };

  const isHoliday = (date: Date) => {
    const dateKey = formatDateString(date);
    return Array.isArray(holidays) && holidays.some(h => {
      if (!h) return false;
      const hStr = String(h).trim();
      let hDate = parseDateString(hStr);
      if (!hDate) {
        const iso = new Date(hStr);
        if (!isNaN(iso.getTime())) hDate = new Date(iso.getFullYear(), iso.getMonth(), iso.getDate());
      }
      if (!hDate) return false;
      return formatDateString(hDate) === dateKey;
    });
  };

  const isWeekend = (date: Date) => {
    return date.getDay() === 0 || date.getDay() === 6;
  };

  const isDayDisabled = (day: number) => {
    const currentDate = new Date(currentYear, currentMonth, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Disable past dates
    if (currentDate < today) {
        return true;
    }

    // Only holidays are disabled
    if (isHoliday(currentDate)) {
        return true;
    }

    const dateString = formatDateString(currentDate);
    return blockedDates.has(dateString);
  };

  const handleDateSelect = (day: number) => {
    if (isDayDisabled(day)) return;
    const selectedDate = new Date(currentYear, currentMonth, day);
    const formattedDate = formatDateString(selectedDate);

    setOtForm({ ...otForm, date: formattedDate });
    setShowDatePicker(false);
  };

  const onTimeChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false); // Close ONLY for android native picker which is time here
    }

    if (event.type === 'set' && selectedDate) {
      if (currentPickerField === 'startTime') {
        const currentTime = selectedDate || otForm.startTime;
        setOtForm({ ...otForm, startTime: currentTime });
        if (otForm.endTime) calculateDuration(currentTime, otForm.endTime);
      } else if (currentPickerField === 'endTime') {
        const currentTime = selectedDate || otForm.endTime;
        setOtForm({ ...otForm, endTime: currentTime });
        if (otForm.startTime) calculateDuration(otForm.startTime, currentTime);
      }
    } else {
      // If dismissed
      if (datePickerMode === 'time') setShowDatePicker(false);
    }
  };


  const showMode = (currentMode: 'date' | 'time', field: 'date' | 'startTime' | 'endTime') => {
    if (currentMode === 'date') {
      // For date, show our custom calendar modal
      setShowDatePicker(true);
      setDatePickerMode('date');
    } else {
      if (field === 'startTime') {
        openStartTimePicker();
      } else {
        openEndTimePicker();
      }
    }
  };

  // Open Start Time Picker
  const openStartTimePicker = () => {
    if (otForm.startTime) {
      const hours = otForm.startTime.getHours();
      const minutes = otForm.startTime.getMinutes();
      setSelectedHour(hours % 12 || 12);
      setSelectedMinute(minutes);
      setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
    } else {
      setSelectedHour(12);
      setSelectedMinute(0);
      setSelectedPeriod('AM');
    }
    setShowStartTimePicker(true);
  };

  // Open End Time Picker
  const openEndTimePicker = () => {
    if (otForm.endTime) {
      const hours = otForm.endTime.getHours();
      const minutes = otForm.endTime.getMinutes();
      setSelectedHour(hours % 12 || 12);
      setSelectedMinute(minutes);
      setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
    } else {
      setSelectedHour(12);
      setSelectedMinute(0);
      setSelectedPeriod('PM');
    }
    setShowEndTimePicker(true);
  };

  // Confirm Start Time
  const confirmStartTime = () => {
    let hour24 = selectedHour;
    if (selectedPeriod === 'PM' && selectedHour !== 12) {
      hour24 = selectedHour + 12;
    } else if (selectedPeriod === 'AM' && selectedHour === 12) {
      hour24 = 0;
    }

    const newDate = new Date();
    newDate.setHours(hour24);
    newDate.setMinutes(selectedMinute);
    newDate.setSeconds(0);

    setOtForm({ ...otForm, startTime: newDate });
    setShowStartTimePicker(false);
    if (otForm.endTime) calculateDuration(newDate, otForm.endTime);
  };

  // Confirm End Time
  const confirmEndTime = () => {
    let hour24 = selectedHour;
    if (selectedPeriod === 'PM' && selectedHour !== 12) {
      hour24 = selectedHour + 12;
    } else if (selectedPeriod === 'AM' && selectedHour === 12) {
      hour24 = 0;
    }

    const newDate = new Date();
    newDate.setHours(hour24);
    newDate.setMinutes(selectedMinute);
    newDate.setSeconds(0);

    setOtForm({ ...otForm, endTime: newDate });
    setShowEndTimePicker(false);
    if (otForm.startTime) calculateDuration(otForm.startTime, newDate);
  };

  const calculateDuration = (start: Date, end: Date) => {
    if (!start || !end) return;

    // We only care about the time part, so let's normalize the date part
    const startDate = new Date(start);
    const endDate = new Date(end);

    // Set same year/month/day to ensure we only calculate time diff
    const baseDate = new Date();
    startDate.setFullYear(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    startDate.setMilliseconds(0);
    startDate.setSeconds(0);
    endDate.setFullYear(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    endDate.setMilliseconds(0);
    endDate.setSeconds(0);

    let diff = endDate.getTime() - startDate.getTime();

    // If negative, it means end time is on the next day (e.g., 11 PM to 1 AM)
    if (diff < 0) {
      diff += 24 * 60 * 60 * 1000;
    }

    // Use Math.round on total minutes to avoid floating-point 59m issue (Point 3)
    const totalMinutes = Math.round(diff / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    setOtForm(prev => ({ ...prev, duration: `${hours}h ${minutes}m` }));
  };

  const formatTime = (date: Date | null) => {
    if (!date) return 'Select Time';
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    const strMinutes = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${strMinutes} ${ampm}`;
  };

  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    if (!userData?.user_id) return;
    setLoading(true);
    try {
      const [statsRes, historyRes, holidayRes] = await Promise.all([
        fetch(`${API_URL}/ot-stats/${userData.user_id}`),
        fetch(`${API_URL}/ot-history/${userData.user_id}`),
        fetch(`${API_URL}/holiday-dates`)
      ]);
      const stats = await statsRes.json();
      const historyRaw = await historyRes.json();
      const holidayData = await holidayRes.json();
      const history = Array.isArray(historyRaw) ? historyRaw : [];
      setHolidays(Array.isArray(holidayData) ? holidayData : []);
      setOtBalance({
        total: Math.round(Number(stats.total || 0)),
        Approved: Math.round(Number(stats.approved || 0))
      });
      setMyRequests(history);

      const [leaveRes, permissionRes, wfhRes] = await Promise.all([
        fetch(`${API_URL}/leave-history/${userData.user_id}`),
        fetch(`${API_URL}/permission-history/${userData.user_id}`),
        fetch(`${API_URL}/wfh-history/${userData.user_id}`),
      ]);
      const [leaveHistory, permissionHistory, wfhHistory] = await Promise.all([
        leaveRes.json(),
        permissionRes.json(),
        wfhRes.json(),
      ]);

      const blocked = new Set<string>();
      (Array.isArray(history) ? history : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.ot_date || item?.date);
      });
      (Array.isArray(leaveHistory) ? leaveHistory : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.from_date || item?.fromDate, item?.to_date || item?.toDate);
      });
      (Array.isArray(permissionHistory) ? permissionHistory : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.date);
      });
      (Array.isArray(wfhHistory) ? wfhHistory : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.date || item?.from_date || item?.fromDate, item?.to_date || item?.toDate);
      });
      setBlockedDates(blocked);
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [userData])
  );

  const handleSubmitRequest = async () => {
    if (loading) return;
    if (!otForm.date || !otForm.startTime || !otForm.endTime || !otForm.reason || otForm.reason.trim() === '') {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    // Check for duplicate OT on the same date
    const existingOT = otHistory.find((ot: any) => 
      ot.ot_date === otForm.date && 
      (ot.status === 'Pending' || ot.status === 'Approved')
    );
    
    if (existingOT) {
      Alert.alert(
        'OT Already Applied',
        `You have already applied for OT on ${otForm.date} from ${existingOT.from_time} to ${existingOT.to_time} (${existingOT.status}).\n\nPlease select a different date.`,
        [{ text: 'OK' }]
      );
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/apply-ot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emp_id: userData?.user_id || '',
          ot_date: otForm.date,
          from_time: formatTime(otForm.startTime),
          to_time: formatTime(otForm.endTime),
          duration: otForm.duration || '0h 0m',
          reason: otForm.reason,
          status: 'Pending'
        })
      });

      if (response.ok) {
        const data = await response.json();
        Alert.alert('Success', `OT request submitted successfully!\nRequest ID: ${data.ot_id || 'N/A'}`);
        setConfirmModalVisible(false);
        setOtForm({
          date: null,
          startTime: null,
          endTime: null,
          duration: '',
          reason: '',
        });
        fetchData();
        setActiveTab('history');
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.detail || 'Failed to submit request');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending': return '#F59E0B';
      case 'Approved': return '#10B981';
      case 'Rejected': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusBgColor = (status: string) => {
    switch (status) {
      case 'Pending': return '#FEF3C7';
      case 'Approved': return '#D1FAE5';
      case 'Rejected': return '#FEE2E2';
      default: return '#F3F4F6';
    }
  };

  // Custom Time Picker Component
  const renderCustomTimePicker = (isStartTime: boolean) => {
    const hours = Array.from({ length: 12 }, (_, i) => i + 1);
    const minutes = Array.from({ length: 60 }, (_, i) => i);

    return (
      <Modal
        visible={isStartTime ? showStartTimePicker : showEndTimePicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => isStartTime ? setShowStartTimePicker(false) : setShowEndTimePicker(false)}
      >
        <View style={styles.timePickerOverlay}>
          <View style={styles.timePickerBottomSheet}>
            {/* Header */}
            <View style={styles.timePickerHeader}>
              <Text style={styles.timePickerTitle}>
                {isStartTime ? 'Select Start Time' : 'Select End Time'}
              </Text>
              <TouchableOpacity onPress={() => isStartTime ? setShowStartTimePicker(false) : setShowEndTimePicker(false)}>
                <Ionicons name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Time Display */}
            <View style={styles.timeDisplayContainer}>
              <Text style={styles.timeDisplayText}>
                {selectedHour.toString().padStart(2, '0')}:{selectedMinute.toString().padStart(2, '0')} {selectedPeriod}
              </Text>
            </View>

            {/* Pickers Container */}
            <View style={styles.pickersContainer}>
              {/* Hour Picker */}
              <View style={styles.pickerColumn}>
                <Text style={styles.pickerLabel}>Hour</Text>
                <ScrollView
                  style={styles.pickerScroll}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.pickerScrollContent}
                >
                  {hours.map((hour) => (
                    <TouchableOpacity
                      key={hour}
                      style={[
                        styles.pickerItem,
                        selectedHour === hour && styles.pickerItemSelected
                      ]}
                      onPress={() => setSelectedHour(hour)}
                    >
                      <Text style={[
                        styles.pickerItemText,
                        selectedHour === hour && styles.pickerItemTextSelected
                      ]}>
                        {hour.toString().padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Minute Picker */}
              <View style={styles.pickerColumn}>
                <Text style={styles.pickerLabel}>Minute</Text>
                <ScrollView
                  style={styles.pickerScroll}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.pickerScrollContent}
                >
                  {minutes.map((minute) => (
                    <TouchableOpacity
                      key={minute}
                      style={[
                        styles.pickerItem,
                        selectedMinute === minute && styles.pickerItemSelected
                      ]}
                      onPress={() => setSelectedMinute(minute)}
                    >
                      <Text style={[
                        styles.pickerItemText,
                        selectedMinute === minute && styles.pickerItemTextSelected
                      ]}>
                        {minute.toString().padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* AM/PM Picker */}
              <View style={styles.pickerColumn}>
                <Text style={styles.pickerLabel}>Period</Text>
                <View style={styles.periodContainer}>
                  <TouchableOpacity
                    style={[
                      styles.periodButton,
                      selectedPeriod === 'AM' && styles.periodButtonSelected
                    ]}
                    onPress={() => setSelectedPeriod('AM')}
                  >
                    <Text style={[
                      styles.periodButtonText,
                      selectedPeriod === 'AM' && styles.periodButtonTextSelected
                    ]}>
                      AM
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.periodButton,
                      selectedPeriod === 'PM' && styles.periodButtonSelected
                    ]}
                    onPress={() => setSelectedPeriod('PM')}
                  >
                    <Text style={[
                      styles.periodButtonText,
                      selectedPeriod === 'PM' && styles.periodButtonTextSelected
                    ]}>
                      PM
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Confirm Button */}
            <TouchableOpacity
              style={styles.timePickerDoneButton}
              onPress={isStartTime ? confirmStartTime : confirmEndTime}
            >
              <Text style={styles.timePickerDoneText}>Confirm Time</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  const renderApplyForm = () => (
    <View style={{ flex: 1 }}>
      <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
        {/* OT Balance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>OT Balance</Text>
          <View style={styles.balanceGrid}>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="hourglass" size={24} color="#F97316" />
              </View>
              <Text style={styles.balanceLabel}>Overall</Text>
              <Text style={styles.balanceValue}>{otBalance.total}h</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="checkmark-done" size={24} color="#10B981" />
              </View>
              <Text style={styles.balanceLabel}>Approved</Text>
              <Text style={styles.balanceValue}>{otBalance.Approved}h</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </View>
              <Text style={styles.balanceLabel}>Rejected</Text>
              <Text style={styles.balanceValue}>{otBalance.total - otBalance.Approved}h</Text>
            </View>
          </View>
        </View>

        {/* Date */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>OT Date <Text style={styles.required}>*</Text></Text>
          <TouchableOpacity
            style={styles.dateInputBox}
            onPress={() => showMode('date', 'date')}
          >
            <Ionicons name="calendar-outline" size={22} color={otForm.date ? "#8B5CF6" : "#6B7280"} />
            <Text style={[styles.timeInputText, !otForm.date && { color: '#9CA3AF' }]}>
              {otForm.date || 'Select Date'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Time */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Time Duration <Text style={styles.required}>*</Text></Text>
          <View style={styles.timeRow}>
            <View style={styles.timeInputContainer}>
              <Text style={styles.timeLabel}>Start Time</Text>
              <TouchableOpacity
                style={styles.dateInputBox}
                onPress={() => showMode('time', 'startTime')}
              >
                <Ionicons name="time-outline" size={20} color={otForm.startTime ? "#8B5CF6" : "#6B7280"} />
                <Text style={[styles.timeInputText, !otForm.startTime && { color: '#9CA3AF' }]}>
                  {formatTime(otForm.startTime)}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.timeInputContainer}>
              <Text style={styles.timeLabel}>End Time</Text>
              <TouchableOpacity
                style={styles.dateInputBox}
                onPress={() => showMode('time', 'endTime')}
              >
                <Ionicons name="time-outline" size={20} color={otForm.endTime ? "#8B5CF6" : "#6B7280"} />
                <Text style={[styles.timeInputText, !otForm.endTime && { color: '#9CA3AF' }]}>
                  {formatTime(otForm.endTime)}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Duration */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Duration</Text>
          <View style={styles.dateInputBox}>
            <Ionicons name="hourglass-outline" size={20} color="#6B7280" />
            <TextInput
              style={styles.timeInputText}
              placeholder="0h 0m"
              placeholderTextColor="#9CA3AF"
              value={otForm.duration}
              editable={false}
            />
          </View>
        </View>

        {/* Reason */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reason <Text style={styles.required}>*</Text></Text>
          <TextInput
            style={styles.reasonInput}
            placeholderTextColor="#9CA3AF"
            value={otForm.reason}
            onChangeText={(text) => setOtForm({ ...otForm, reason: text })}
            placeholder="Enter reason for OT"
            multiline
            numberOfLines={4}
          />
        </View>

      </ScrollView>

      {/* Custom Time Pickers */}
      {renderCustomTimePicker(true)}
      {renderCustomTimePicker(false)}

      {/* Submit Button */}
      <View style={styles.submitButtonContainer}>
        <TouchableOpacity
          style={styles.submitButton}
          onPress={() => setConfirmModalVisible(true)}
        >
          <Text style={styles.submitButtonText}>Submit Request</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderHistory = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      {myRequests.map((request) => (
        <View key={request.id} style={styles.requestCard}>
          <View style={styles.requestHeader}>
            <Text style={styles.requestDate}>{request.ot_date}</Text>
            <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
              <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>
                {request.status}
              </Text>
            </View>
          </View>

          <View style={styles.requestDetail}>
            <Text style={styles.requestLabel}>Time:</Text>
            <Text style={styles.requestValue}>{request.from_time} - {request.to_time}</Text>
          </View>

          <View style={styles.requestDetail}>
            <Text style={styles.requestLabel}>Duration:</Text>
            <Text style={styles.requestValue}>{request.duration}</Text>
          </View>

          <View style={styles.requestDetail}>
            <Text style={styles.requestLabel}>Reason:</Text>
            <Text style={styles.requestValue}>{request.reason}</Text>
          </View>

          <Text style={styles.submittedDate}>Submitted on {request.applied_date || request.submittedDate}</Text>
        </View>
      ))}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Overtime Request</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'apply' && styles.tabActive]}
          onPress={() => setActiveTab('apply')}
        >
          <Text style={[styles.tabText, activeTab === 'apply' && styles.tabTextActive]}>
            Apply OT
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.tabActive]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
            My Requests
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'apply' ? renderApplyForm() : renderHistory()}

      {/* Confirmation Modal */}
      <Modal
        visible={confirmModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.confirmModalTitle}>Confirm OT Request</Text>
            <Text style={styles.confirmModalText}>Are you sure you want to submit this OT request?</Text>

            <View style={styles.confirmModalDetails}>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Date:</Text>
                <Text style={styles.confirmModalValue}>{(otForm.date || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Time:</Text>
                <Text style={styles.confirmModalValue}>
                  {otForm.startTime ? formatTime(otForm.startTime) : 'N/A'} - {otForm.endTime ? formatTime(otForm.endTime) : 'N/A'}
                </Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Reason:</Text>
                <Text style={styles.confirmModalValue}>{otForm.reason}</Text>
              </View>
            </View>

            <View style={styles.confirmModalButtons}>
              <TouchableOpacity
                style={[styles.cancelButton, loading && { opacity: 0.5 }]}
                onPress={() => !loading && setConfirmModalVisible(false)}
                disabled={loading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, loading && { opacity: 0.7 }]}
                onPress={handleSubmitRequest}
                disabled={loading}
              >
                <Text style={styles.confirmButtonText}>{loading ? 'Submitting...' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Custom Calendar Picker Modal */}
      <Modal
        visible={showDatePicker && datePickerMode === 'date'}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowDatePicker(false)}
        >
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={() => changeMonth('prev')}>
                <Ionicons name="chevron-back" size={24} color="#8B5CF6" />
              </TouchableOpacity>
              <Text style={styles.calendarMonthYear}>
                {['January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December'][currentMonth]} {currentYear}
              </Text>
              <TouchableOpacity onPress={() => changeMonth('next')}>
                <Ionicons name="chevron-forward" size={24} color="#8B5CF6" />
              </TouchableOpacity>
            </View>

            <View style={styles.calendarWeekDays}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <Text key={day} style={styles.weekDayText}>{day}</Text>
              ))}
            </View>

            <View style={styles.calendarDays}>
              {Array.from({ length: getFirstDayOfMonth(currentMonth, currentYear) }).map((_, index) => (
                <View key={`empty-${index}`} style={styles.emptyDay} />
              ))}

              {Array.from({ length: getDaysInMonth(currentMonth, currentYear) }).map((_, index) => {
              const day = index + 1;
              const currentDate = new Date(currentYear, currentMonth, day);
              const disabled = isDayDisabled(day);
                const holiday = isHoliday(currentDate);
                const weekend = isWeekend(currentDate);

                return (
                  <TouchableOpacity
                    key={day}
                    style={[
                      styles.dayButton,
                      disabled && styles.dayButtonDisabled,
                      holiday && { backgroundColor: '#E5E7EB' }
                    ]}
                    onPress={() => !disabled && handleDateSelect(day)}
                    disabled={disabled}
                  >
                    <Text style={[
                      styles.dayText,
                      disabled && styles.dayTextDisabled
                    ]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
            })}
            </View>

            <TouchableOpacity
              style={styles.calendarCloseButton}
              onPress={() => setShowDatePicker(false)}
            >
              <Text style={styles.calendarCloseButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      <PremiumLoader visible={loading} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 15 : 0
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: width * 0.05,
    paddingVertical: height * 0.02,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: width * 0.048,
    fontWeight: 'bold',
    color: '#1F2937',
  },

  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#F97316',
  },
  tabText: {
    fontSize: width * 0.038,
    fontWeight: '500',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#F97316',
    fontWeight: '600',
  },

  formContainer: {
    flex: 1,
    padding: width * 0.05,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: width * 0.04,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  required: {
    color: '#EF4444',
  },

  balanceGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  balanceBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  balanceIconBox: {
    marginBottom: 8,
  },
  balanceLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },

  dateInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
    height: 50,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeInputContainer: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 8,
    fontWeight: '500',
  },
  timeInputText: {
    flex: 1,
    color: '#1F2937',
    fontSize: 14,
  },

  reasonInput: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 12,
    color: '#1F2937',
    textAlignVertical: 'top',
    minHeight: 100,
  },

  submitButtonContainer: {
    padding: width * 0.05,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  submitButton: {
    backgroundColor: '#F97316',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  tabContent: {
    flex: 1,
    padding: width * 0.05,
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  requestDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  requestDetail: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  requestLabel: {
    fontSize: 14,
    color: '#6B7280',
    width: 100,
  },
  requestValue: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
  },
  submittedDate: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 8,
    fontStyle: 'italic',
  },

  // Modal Common Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  confirmModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  confirmModalText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  confirmModalDetails: {
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  confirmModalRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  confirmModalLabel: {
    fontSize: 14,
    color: '#6B7280',
    width: 100,
  },
  confirmModalValue: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  confirmModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  confirmButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#F97316',
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Calendar Modal Styles
  calendarModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  calendarMonthYear: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  calendarWeekDays: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 8,
    paddingHorizontal: 0,
  },
  weekDayText: {
    width: '13%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    margin: 2,
  },
  calendarDays: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  emptyDay: {
    width: '13%',
    height: 44,
    margin: 2,
  },
  dayButton: {
    width: '13%',
    height: 44,
    margin: 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  dayButtonDisabled: {
    backgroundColor: '#F9FAFB',
    opacity: 0.5,
  },
  dayText: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  dayTextDisabled: { color: '#9CA3AF' },
  dayButtonNonWorking: {
    backgroundColor: '#F3F4F6',
    opacity: 0.6,
  },
  dayTextNonWorking: {
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  calendarCloseButton: {
    backgroundColor: '#F3F4F6',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  calendarCloseButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  // Custom Time Picker Styles
  timePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  timePickerBottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  timePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  timePickerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  timeDisplayContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    backgroundColor: '#F8FAFC',
    marginHorizontal: 24,
    marginTop: 16,
    borderRadius: 16,
  },
  timeDisplayText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#F97316',
    letterSpacing: 2,
  },
  pickersContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingVertical: 20,
    gap: 12,
  },
  pickerColumn: {
    flex: 1,
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 12,
    textAlign: 'center',
  },
  pickerScroll: {
    maxHeight: 200,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pickerScrollContent: {
    paddingVertical: 8,
  },
  pickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 2,
    borderRadius: 8,
  },
  pickerItemSelected: {
    backgroundColor: '#F97316',
  },
  pickerItemText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1F2937',
  },
  pickerItemTextSelected: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  periodContainer: {
    gap: 8,
  },
  periodButton: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  periodButtonSelected: {
    backgroundColor: '#F97316',
    borderColor: '#F97316',
  },
  periodButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  periodButtonTextSelected: {
    color: '#FFFFFF',
  },
  timePickerDoneButton: {
    backgroundColor: '#F97316',
    marginHorizontal: 24,
    marginTop: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  timePickerDoneText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
