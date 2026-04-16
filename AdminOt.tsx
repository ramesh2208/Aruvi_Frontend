import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Platform } from 'react-native';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';
import { useAuth } from '@/contexts/AuthContext';

const { width, height } = Dimensions.get('window');

export default function OTManagementScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams();
  const { userData, checkPermission, isGlobalAdmin, appTheme } = useAuth();

  const canApply = isGlobalAdmin || checkPermission(33, 'create') || true;
  const canViewHistory = isGlobalAdmin || checkPermission(33, 'read') || true;
  const canApprove = isGlobalAdmin || checkPermission(33, 'view_global');

  const [activeTab, setActiveTab] = useState(tab === 'myApproval' ? 'myApproval' : (tab === 'history' ? 'history' : (canApprove ? 'myApproval' : 'apply'))); // 'apply', 'history', 'myApproval'
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);

  const [approvalDetailModal, setApprovalDetailModal] = useState(false);
  const [selectedApprovalItem, setSelectedApprovalItem] = useState<any>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // OT balance
  const [otBalance, setOtBalance] = useState({
    total: 0,
    Approved: 0
  });

  // Calendar State
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [holidays, setHolidays] = useState<any[]>([]);

  // OT request form state
  const [otForm, setOtForm] = useState({
    date: null as string | null, // Changed to string
    startTime: null as Date | null,
    endTime: null as Date | null,
    duration: '',
    reason: '',
  });

  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);

  // Custom Time Picker States
  const [selectedHour, setSelectedHour] = useState(12);
  const [selectedMinute, setSelectedMinute] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState<'AM' | 'PM'>('AM');

  const formatDateString = (date: Date) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate().toString().padStart(2, '0')}-${months[date.getMonth()]}-${date.getFullYear()}`;
  };

  const parseDateString = (value: any): Date | null => {
    if (!value || typeof value !== 'string') return null;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const parts = value.split('-');
    if (parts.length === 3 && isNaN(Number(parts[1]))) {
      const monthIdx = months.findIndex(m => m.toLowerCase() === parts[1].toLowerCase().substring(0, 3));
      if (monthIdx !== -1) return new Date(Number(parts[2]), monthIdx, Number(parts[0]));
    }
    const parsed = new Date(value);
    if (!isNaN(parsed.getTime())) return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    return null;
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

    // Lock to current month
    if (currentMonth !== today.getMonth() || currentYear !== today.getFullYear()) {
      return true;
    }
    return false;
  };

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (month: number, year: number) => {
    return new Date(year, month, 1).getDay();
  };

  const isWeekend = (date: Date) => {
    const day = date.getDay();
    return day === 0 || day === 6;
  };

  const isActionable = (creationDate: any) => {
    if (!creationDate) return true;
    const submitted = new Date(creationDate);
    const now = new Date();
    const diffHours = (now.getTime() - submitted.getTime()) / (1000 * 60 * 60);
    return diffHours <= 48;
  };

  const changeMonth = (direction: 'prev' | 'next') => {
    // Point 1: Only Shows the Current Month
    const today = new Date();
    if (direction === 'prev') {
      if (currentMonth === today.getMonth() && currentYear === today.getFullYear()) return; 
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(currentYear - 1);
      } else {
        setCurrentMonth(currentMonth - 1);
      }
    } else {
      if (currentMonth === today.getMonth() && currentYear === today.getFullYear()) return;
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(currentYear + 1);
      } else {
        setCurrentMonth(currentMonth + 1);
      }
    }
  };

  const handleDateSelect = (day: number) => {
    if (isDayDisabled(day)) return;
    const selectedDate = new Date(currentYear, currentMonth, day);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedDate = `${selectedDate.getDate().toString().padStart(2, '0')}-${months[selectedDate.getMonth()]}-${selectedDate.getFullYear()}`;
    setOtForm({ ...otForm, date: formattedDate });
    setCalendarVisible(false);
  };

  const formatDisplayHours = (hours: number) => {
    if (isNaN(hours) || hours === 0) return '0h';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (m === 0) return `${h}h`;
    if (h === 0) return `${m}m`;
    return `${h}h ${m}m`;
  };

  const formatIndividualDuration = (duration: any) => {
    if (!duration) return '0h 0m';
    const dStr = String(duration);
    // If it already looks like "2h 30m" or "2:30", return as is
    if (dStr.includes('h') || dStr.includes('m') || dStr.includes(':')) return dStr;
    // Otherwise try to convert from float hours
    const hours = parseFloat(dStr);
    if (isNaN(hours)) return dStr;
    return formatDisplayHours(hours);
  };

  const formatTime = (date: Date) => {
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    const strMinutes = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${strMinutes} ${ampm}`;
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
    const startDate = new Date(start);
    const endDate = new Date(end);
    const baseDate = new Date();
    startDate.setFullYear(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    endDate.setFullYear(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    let diff = endDate.getTime() - startDate.getTime();
    if (diff < 0) diff += 24 * 60 * 60 * 1000;
    
    // Robust calculation to avoid 59m issue (Point 3)
    const totalMinutes = Math.round(diff / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    
    setOtForm(prev => ({ ...prev, duration: `${hours}h ${minutes}m` }));
  };

  // Approval form state
  const [approvalForm, setApprovalForm] = useState<any>({});
  const [remarks, setRemarks] = useState('');

  // Submitted requests state
  const [myRequests, setMyRequests] = useState<any[]>([]);

  // Approval requests state
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);

  const fetchData = async (isRefresh = false) => {
    if (!userData?.user_id) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [statsRes, holidayRes] = await Promise.all([
        fetch(`${API_URL}/ot-stats/${userData.user_id}`),
        fetch(`${API_URL}/holiday-dates`)
      ]);
      const stats = await statsRes.json();
      const holidayData = await holidayRes.json();
      setHolidays(Array.isArray(holidayData) ? holidayData : []);
      setOtBalance({
        total: Math.round(Number(stats.total || 0)),
        Approved: Math.round(Number(stats.approved || 0))
      });

      const historyRes = await fetch(`${API_URL}/ot-history/${userData.user_id}`);
      const history = await historyRes.json();
      setMyRequests(Array.isArray(history) ? history : []);

      let allUrl = `${API_URL}/admin/all-ot-history`;
      if (!userData?.is_global_admin) {
        allUrl += `?manager_id=${userData?.user_id}`;
      }
      const pendingRes = await fetch(allUrl);
      const pending = await pendingRes.json();
      setApprovalRequests(Array.isArray(pending) ? pending : []);
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [userData])
  );

  const onRefresh = () => {
    fetchData(true);
  };

  useEffect(() => {
    if (tab) {
      setActiveTab(tab as string);
    }
  }, [tab]);

  const handleSubmitRequest = async () => {
    if (loading) return;
    if (!otForm.date || !otForm.startTime || !otForm.endTime || !otForm.reason || otForm.reason.trim() === '') {
      Alert.alert('Required', 'Please fill all required fields');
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
        Alert.alert('Success', 'OT request submitted successfully!');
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
      Alert.alert('Error', 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleApprovalItemClick = (item: any) => {
    setSelectedApprovalItem(item);
    setApprovalForm({ ...item });
    setRemarks(item.remarks || '');
    setApprovalDetailModal(true);
  };

  const handleApproveReject = async (action: string) => {
    if (loading) return;
    if (!selectedApprovalItem) return;

    if (!remarks || remarks.trim() === '') {
      Alert.alert('Required', `Please provide remarks before you ${action === 'approve' ? 'approve' : 'reject'} the request.`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/admin/approve-ot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ot_id: selectedApprovalItem.ot_id, // Assuming ID field is ot_id based on pattern
          admin_id: userData?.user_id,
          action: action === 'approve' ? 'Approved' : 'Rejected',
          remarks: remarks
        })
      });

      if (response.ok) {
        Alert.alert('Success', `OT request ${action === 'approve' ? 'approved' : 'rejected'} successfully!`);
        setApprovalDetailModal(false);
        setRemarks('');
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to update request');
      }
    } catch (error) {
      Alert.alert('Error', 'Connection error');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: any) => {
    switch (status) {
      case 'Pending': return '#F59E0B';
      case 'Approved': return '#10B981';
      case 'Rejected': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusBgColor = (status: any) => {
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
              <Text style={styles.balanceValue}>{formatDisplayHours(otBalance.total)}</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="checkmark-done" size={24} color="#10B981" />
              </View>
              <Text style={styles.balanceLabel}>Approved</Text>
              <Text style={styles.balanceValue}>{formatDisplayHours(otBalance.Approved)}</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </View>
              <Text style={styles.balanceLabel}>Rejected</Text>
              <Text style={styles.balanceValue}>{formatDisplayHours(otBalance.total - otBalance.Approved)}</Text>
            </View>
          </View>
        </View>

        {/* Date */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>OT Date <Text style={styles.required}>*</Text></Text>
          <TouchableOpacity
            style={[styles.dateInputBox, !otForm.date && { borderStyle: 'dashed', backgroundColor: '#F9FAFB' }]}
            onPress={() => setCalendarVisible(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="calendar-outline" size={20} color={otForm.date ? "#F97316" : "#9CA3AF"} />
            <Text style={[styles.inputText, !otForm.date && { color: '#9CA3AF' }]}>
              {otForm.date || 'Select OT Date'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9CA3AF" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>

        {/* Time */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Time Slot <Text style={styles.required}>*</Text></Text>
          <View style={styles.timeRow}>
            <View style={styles.timeInputContainer}>
              <Text style={styles.timeLabel}>Start Time</Text>
              <TouchableOpacity
                style={[styles.dateInputBox, !otForm.startTime && { borderStyle: 'dashed', backgroundColor: '#F9FAFB' }]}
                onPress={openStartTimePicker}
              >
                <Ionicons name="time-outline" size={18} color={otForm.startTime ? "#F97316" : "#9CA3AF"} />
                <Text style={[styles.inputText, !otForm.startTime && { color: '#9CA3AF' }]}>
                  {otForm.startTime ? formatTime(otForm.startTime) : 'Set Start'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.timeInputContainer}>
              <Text style={styles.timeLabel}>End Time</Text>
              <TouchableOpacity
                style={[styles.dateInputBox, !otForm.endTime && { borderStyle: 'dashed', backgroundColor: '#F9FAFB' }]}
                onPress={openEndTimePicker}
              >
                <Ionicons name="time-outline" size={18} color={otForm.endTime ? "#F97316" : "#9CA3AF"} />
                <Text style={[styles.inputText, !otForm.endTime && { color: '#9CA3AF' }]}>
                  {otForm.endTime ? formatTime(otForm.endTime) : 'Set End'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Duration */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Duration</Text>
          <View style={[styles.dateInputBox, { backgroundColor: '#F3F4F6' }]}>
            <Ionicons name="hourglass-outline" size={18} color="#6B7280" />
            <TextInput
              style={[styles.inputText, { color: '#1F2937' }]}
              placeholder="0h 0m"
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
            textAlignVertical="top"
          />
        </View>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.submitButtonContainer}>
        <TouchableOpacity
          style={styles.submitButton}
          onPress={() => setConfirmModalVisible(true)}
        >
          <Text style={styles.submitButtonText}>Submit Request</Text>
        </TouchableOpacity>
      </View>

      {/* Custom Time Pickers */}
      {renderCustomTimePicker(true)}
      {renderCustomTimePicker(false)}
    </View>
  );

  const renderHistory = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      {myRequests.map((request, idx) => (
        <TouchableOpacity
          key={idx}
          style={styles.historyCard}
          onPress={() => {
            setSelectedRequest(request);
            setDetailModalVisible(true);
          }}
        >
          <View style={styles.historyHeader}>
            <View style={styles.historyDateBox}>
              <Ionicons name="calendar-outline" size={14} color="#6B7280" />
              <Text style={styles.historyDateText}>{request.ot_date || request.date}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
              <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>{request.status}</Text>
            </View>
          </View>

          <View style={styles.historyMainContent}>
            <View style={styles.historyInfoRow}>
              <View style={styles.historyInfoItem}>
                <Ionicons name="time-outline" size={16} color="#F97316" />
                <Text style={styles.historyInfoValue}>{request.start_time || request.from_time || request.startTime} - {request.end_time || request.to_time || request.endTime}</Text>
              </View>
              <View style={styles.historyInfoItem}>
                <Ionicons name="hourglass-outline" size={16} color="#F97316" />
                <Text style={styles.historyInfoValue}>{formatIndividualDuration(request.duration)}</Text>
              </View>
            </View>

            <View style={styles.historyReasonBox}>
              <Text style={styles.historyReasonLabel}>Reason:</Text>
              <Text style={styles.historyReasonText} numberOfLines={1}>{request.reason}</Text>
            </View>
          </View>

          <View style={styles.historyFooter}>
            <Text style={styles.tapToView}>Tap to view details</Text>
            <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />
          </View>
        </TouchableOpacity>
      ))}
      {myRequests.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="documents-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyStateText}>No OT history found</Text>
        </View>
      )}
    </ScrollView>
  );

  const renderMyApproval = () => {
    let filtered = approvalRequests;

    if (selectedFilter !== 'All') {
      filtered = filtered.filter(req => req.status === selectedFilter);
    }

    if (searchQuery.trim()) {
      filtered = filtered.filter(req =>
        (req.employeeName || req.emp_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (req.empId || req.emp_id || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return (
      <ScrollView
        style={styles.tabContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#F97316']} />
        }
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or ID..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter Buttons */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterContainer}>
          {['All', 'Pending', 'Approved', 'Rejected'].map((status) => (
            <TouchableOpacity
              key={status}
              style={[styles.filterButton, selectedFilter === status && styles.filterButtonActive]}
              onPress={() => setSelectedFilter(status)}
            >
              <Text style={[styles.filterText, selectedFilter === status && styles.filterTextActive]}>{status}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {filtered.map((request, idx) => (
          <TouchableOpacity key={idx} style={styles.approvalCard} onPress={() => handleApprovalItemClick(request)}>
            <View style={styles.approvalHeader}>
              <View>
                <Text style={styles.approvalEmployeeName}>{request.employeeName || request.emp_name}</Text>
                <Text style={styles.approvalEmpId}>ID: {request.empId || request.emp_id}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
                <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>{request.status}</Text>
              </View>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Details:</Text>
              <Text style={styles.approvalValue}>
                {request.date || request.ot_date} ({request.startTime || request.start_time} - {request.endTime || request.end_time})
              </Text>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Reason:</Text>
              <Text style={styles.approvalValue} numberOfLines={1}>{request.reason}</Text>
            </View>
          </TouchableOpacity>
        ))}
        {filtered.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>No requests found</Text>
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: appTheme.bodyColor || '#F3F4F6' }]}>
      <StatusBar barStyle="light-content" backgroundColor={appTheme.headerColor || '#8B5CF6'} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: appTheme.headerColor || '#8B5CF6' }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.push('/explore')}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>OT Request</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        {canApply && (
          <TouchableOpacity style={[styles.tab, activeTab === 'apply' && { borderBottomColor: appTheme.headerColor || '#8B5CF6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('apply')}>
            <Text style={[styles.tabText, activeTab === 'apply' && { color: appTheme.headerColor || '#8B5CF6', fontWeight: 'bold' }]}>Apply OT</Text>
          </TouchableOpacity>
        )}
        {canViewHistory && (
          <TouchableOpacity style={[styles.tab, activeTab === 'history' && { borderBottomColor: appTheme.headerColor || '#8B5CF6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('history')}>
            <Text style={[styles.tabText, activeTab === 'history' && { color: appTheme.headerColor || '#8B5CF6', fontWeight: 'bold' }]}>My Requests</Text>
          </TouchableOpacity>
        )}
        {canApprove && (
          <TouchableOpacity style={[styles.tab, activeTab === 'myApproval' && { borderBottomColor: appTheme.headerColor || '#8B5CF6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('myApproval')}>
            <Text style={[styles.tabText, activeTab === 'myApproval' && { color: appTheme.headerColor || '#8B5CF6', fontWeight: 'bold' }]}>My Approval</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      {activeTab === 'apply' ? renderApplyForm() : activeTab === 'history' ? renderHistory() : renderMyApproval()}

      {/* Detail Modal for Request */}
      <Modal
        visible={detailModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.detailOverlay}>
          <View style={styles.detailContent}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>Request Details</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            {selectedRequest && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Status</Text>
                  <View style={[styles.detailBadge, { backgroundColor: getStatusBgColor(selectedRequest.status) }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(selectedRequest.status) }]}>
                      {selectedRequest.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>OT Date</Text>
                  <Text style={styles.detailValue}>{selectedRequest.ot_date || selectedRequest.date}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Time Slot</Text>
                  <Text style={styles.detailValue}>{selectedRequest.start_time || selectedRequest.startTime} - {selectedRequest.end_time || selectedRequest.endTime}</Text>
                </View>


                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Reason</Text>
                  <Text style={styles.detailValue}>{selectedRequest.reason}</Text>
                </View>

                {selectedRequest.remarks && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Admin Remarks</Text>
                    <Text style={[styles.detailValue, { fontStyle: 'italic', color: '#64748B' }]}>
                      {selectedRequest.remarks}
                    </Text>
                  </View>
                )}

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Submitted On</Text>
                  <Text style={styles.detailValue}>{selectedRequest.created_at || selectedRequest.submittedDate || 'N/A'}</Text>
                </View>

                <TouchableOpacity
                  style={styles.closeDetailButton}
                  onPress={() => setDetailModalVisible(false)}
                >
                  <Text style={styles.closeDetailText}>Close</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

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
                <Text style={styles.confirmModalValue}>{(otForm.date || '').replace(/-20(\d{2})$/, '-$1')}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Time:</Text>
                <Text style={styles.confirmModalValue}>{otForm.startTime ? formatTime(otForm.startTime) : ''} - {otForm.endTime ? formatTime(otForm.endTime) : ''}</Text>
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

      {/* Approval Detail Modal */}
      <Modal
        visible={approvalDetailModal}
        transparent
        animationType="slide"
        onRequestClose={() => setApprovalDetailModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.approvalModal}>
            <View style={styles.approvalModalHeader}>
              <Text style={styles.approvalModalTitle}>OT Request Details</Text>
              <TouchableOpacity onPress={() => setApprovalDetailModal(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.approvalModalContent} showsVerticalScrollIndicator={false}>
              {selectedApprovalItem && (
                <>
                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Employee Name</Text>
                    <TextInput
                      style={styles.editInput}
                      value={approvalForm.employeeName || approvalForm.emp_name}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Date</Text>
                    <TextInput
                      style={styles.editInput}
                      value={approvalForm.date || approvalForm.ot_date}
                      onChangeText={(text) => setApprovalForm({ ...approvalForm, ot_date: text, date: text })}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Time</Text>
                    <TextInput
                      style={styles.editInput}
                      value={`${approvalForm.startTime || approvalForm.start_time} - ${approvalForm.endTime || approvalForm.end_time}`}
                      editable={false}
                    />
                  </View>


                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Reason</Text>
                    <TextInput
                      style={[styles.editInput, styles.editTextArea]}
                      value={approvalForm.reason}
                      onChangeText={(text) => setApprovalForm({ ...approvalForm, reason: text })}
                      multiline
                      numberOfLines={3}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Remarks <Text style={styles.required}>*</Text></Text>
                    <TextInput
                      style={[styles.editInput, styles.editTextArea]}
                      value={remarks}
                      onChangeText={(text) => setRemarks(text)}
                      placeholder="Enter your remarks here..."
                      multiline
                      numberOfLines={4}
                      editable={selectedApprovalItem.status === 'Pending' && isActionable(selectedApprovalItem.creation_date)}
                    />
                  </View>

                  {selectedApprovalItem.status === 'Pending' && isActionable(selectedApprovalItem.creation_date) && (
                    <View style={styles.actionButtons}>
                      <TouchableOpacity
                        style={[styles.rejectButton, loading && { opacity: 0.5 }]}
                        onPress={() => handleApproveReject('reject')}
                        disabled={loading}
                      >
                        <Ionicons name="close-circle-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.rejectButtonText}>Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.approveButton, loading && { opacity: 0.5 }]}
                        onPress={() => handleApproveReject('approve')}
                        disabled={loading}
                      >
                        <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.approveButtonText}>Approve</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ height: 20 }} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Custom Calendar Picker Modal */}
      <Modal
        visible={calendarVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCalendarVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setCalendarVisible(false)}
        >
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={() => changeMonth('prev')}>
                <Ionicons name="chevron-back" size={24} color="#F97316" />
              </TouchableOpacity>
              <Text style={styles.calendarMonthYear}>
                {['January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December'][currentMonth]} {currentYear}
              </Text>
              <TouchableOpacity onPress={() => changeMonth('next')}>
                <Ionicons name="chevron-forward" size={24} color="#F97316" />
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
              onPress={() => setCalendarVisible(false)}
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
    fontSize: width * 0.055, // Increased from 0.048
    fontWeight: '800',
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
    fontSize: width * 0.042, // Increased from 0.038
    fontWeight: '600',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#F97316',
    fontWeight: '700',
  },

  formContainer: {
    flex: 1,
    padding: width * 0.05,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: width * 0.045, // Increased from 0.04
    fontWeight: '700',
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
    fontSize: 10,
    color: '#6B7280',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1F2937',
  },

  dateInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 10,
  },
  inputText: {
    fontSize: 16, // Increased from 14
    color: '#1F2937',
    fontWeight: '600',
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
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 8,
    marginLeft: 4,
  },

  inputField: {
    backgroundColor: '#FFFFFF',
    padding: 16, // Increased padding
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 16, // Increased from 14
    color: '#1F2937',
    fontWeight: '500',
  },
  reasonInput: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 14,
    color: '#1F2937',
    textAlignVertical: 'top',
    minHeight: 120,
  },

  submitButtonContainer: {
    padding: width * 0.05,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  submitButton: {
    backgroundColor: '#14B8A6', // Teal
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 18, // Increased from 16
    fontWeight: '700',
    color: '#FFFFFF',
  },

  tabContent: {
    flex: 1,
    padding: width * 0.05,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyDateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  historyDateText: {
    fontSize: 14, // Increased from 12
    fontWeight: '700',
    color: '#64748B',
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
  historyMainContent: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12,
    marginBottom: 10,
  },
  historyInfoRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  historyInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyInfoValue: {
    fontSize: 15, // Increased from 13
    color: '#334155',
    fontWeight: '600',
  },
  historyReasonBox: {
    backgroundColor: '#F8F9FA',
    padding: 8,
    borderRadius: 8,
  },
  historyReasonLabel: {
    fontSize: 11,
    color: '#94A3B8',
    marginBottom: 2,
  },
  historyReasonText: {
    fontSize: 12,
    color: '#475569',
  },
  historyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tapToView: {
    fontSize: 12,
    color: '#94A3B8',
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: '#1F2937',
    fontSize: 14,
  },
  filterContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    maxHeight: 40,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 8,
  },
  filterButtonActive: {
    backgroundColor: '#F97316',
    borderColor: '#F97316',
  },
  filterText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 100,
  },
  emptyStateText: {
    marginTop: 16,
    fontSize: 16,
    color: '#9CA3AF',
  },

  approvalCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  approvalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  approvalEmployeeName: {
    fontSize: 18, // Increased from 16
    fontWeight: '800',
    color: '#1F2937',
  },
  approvalEmpId: {
    fontSize: 14, // Increased from 12
    color: '#6B7280',
    fontWeight: '500',
  },
  approvalDetail: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  approvalLabel: {
    width: 80,
    fontSize: 13,
    color: '#6B7280',
  },
  approvalValue: {
    flex: 1,
    fontSize: 15, // Increased from 13
    color: '#1F2937',
    fontWeight: '600',
  },

  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  detailContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: '50%',
    padding: 24,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  detailSection: {
    marginBottom: 20,
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '500',
  },
  detailBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  closeDetailButton: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  closeDetailText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#475569',
  },

  approvalModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 0,
    width: '100%',
    maxHeight: '90%',
  },
  approvalModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  approvalModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  approvalModalContent: {
    padding: 20,
  },
  editSection: {
    marginBottom: 16,
  },
  editLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  editInput: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 14,
    color: '#1F2937',
  },
  editTextArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#EF4444',
  },
  rejectButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  approveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#10B981',
  },
  approveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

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
    width: 60,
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
    backgroundColor: '#14B8A6',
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
  dayText: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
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
  dayButtonDisabled: {
    backgroundColor: '#F9FAFB',
    opacity: 0.5,
  },
  dayTextDisabled: { color: '#D1D5DB' },
  dayButtonNonWorking: {
    backgroundColor: '#F3F4F6',
    opacity: 0.6,
  },
  dayTextNonWorking: {
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
});
