import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';

const { width, height } = Dimensions.get('window');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function EmployeeWfhScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams();
  const [activeTab, setActiveTab] = useState('apply');
  const { userData } = useAuth();
  const [loading, setLoading] = useState(false);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [wfhBalance, setWfhBalance] = useState({ total: 0, approved: 0, rejected: 0 });

  // Form State
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [toDate, setToDate] = useState<string | null>(null);
  const [selectedDays, setSelectedDays] = useState<number>(0);
  const [daysDropdownVisible, setDaysDropdownVisible] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);

  // Calendar State
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarFor, setCalendarFor] = useState<'from' | 'to'>('from');
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [blockedDates, setBlockedDates] = useState<Set<string>>(new Set());
  const [holidays, setHolidays] = useState<any[]>([]);

  const formatDateString = (date: Date) =>
    `${date.getDate().toString().padStart(2, '0')}-${MONTHS_SHORT[date.getMonth()]}-${date.getFullYear()}`;

  const parseDateString = (value: any): Date | null => {
    if (!value || typeof value !== 'string') return null;
    const trimmed = value.trim();
    const shortFormat = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/;
    const match = trimmed.match(shortFormat);
    if (match) {
      const monthIndex = MONTHS_SHORT.findIndex(m => m.toLowerCase() === match[2].toLowerCase());
      if (monthIndex === -1) return null;
      return new Date(Number(match[3]), monthIndex, Number(match[1]));
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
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
    const day = date.getDay();
    return day === 0 || day === 6; // Sunday or Saturday
  };

  const isDayDisabled = (day: number, month?: number, year?: number) => {
    const dMonth = month !== undefined ? month : currentMonth;
    const dYear = year !== undefined ? year : currentYear;
    const currentDate = new Date(dYear, dMonth, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Past dates are disabled
    if (currentDate < today) return true;

    // Holidays are disabled
    if (isHoliday(currentDate)) return true;

    const dateString = formatDateString(currentDate);
    return blockedDates.has(dateString);
  };

  const calculateDays = (fromStr: string | null, toStr: string | null, manualDays: number) => {
    if (!fromStr || !toStr) return 0;
    try {
      const from = parseDateString(fromStr);
      const to = parseDateString(toStr);
      if (!from || !to) return 0;

      // If same date, use selectedDays (0.5 or 1)
      if (fromStr === toStr) return manualDays;

      let count = 0;
      const cursor = new Date(from.getTime());
      while (cursor <= to) {
        if (!isWeekend(cursor) && !isHoliday(cursor)) {
          count++;
        }
        cursor.setDate(cursor.getDate() + 1);
      }
      return count;
    } catch (e) {
      return 0;
    }
  };

  const getPureWorkingDays = (fromStr: string | null, toStr: string | null) => {
    if (!fromStr || !toStr) return 0;
    const from = parseDateString(fromStr);
    const to = parseDateString(toStr);
    if (!from || !to) return 0;
    let count = 0;
    const cursor = new Date(from.getTime());
    while (cursor <= to) {
      if (!isWeekend(cursor) && !isHoliday(cursor)) count++;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  };

  const workingDaysCount = getPureWorkingDays(fromDate, toDate);
  const calculatedDays = (fromDate && toDate) ? (fromDate === toDate ? (selectedDays || 1) : workingDaysCount) : 0;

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


  const fetchData = async () => {
    if (!userData?.user_id) return;
    setLoading(true);
    try {
      const [statsRes, historyRes, holidayRes] = await Promise.all([
        fetch(`${API_URL}/wfh-stats/${userData.user_id}`),
        fetch(`${API_URL}/wfh-history/${userData.user_id}`),
        fetch(`${API_URL}/holiday-dates`)
      ]);
      const stats = await statsRes.json();
      const historyRaw = await historyRes.json();
      const holidayData = await holidayRes.json();
      const history = Array.isArray(historyRaw) ? historyRaw : [];
      setHolidays(Array.isArray(holidayData) ? holidayData : []);
      setWfhBalance({ total: stats.total || 0, approved: stats.approved || 0, rejected: stats.rejected || 0 });
      setMyRequests(Array.isArray(history) ? history : []);

      const [leaveRes, permissionRes, otRes] = await Promise.all([
        fetch(`${API_URL}/leave-history/${userData.user_id}`),
        fetch(`${API_URL}/permission-history/${userData.user_id}`),
        fetch(`${API_URL}/ot-history/${userData.user_id}`),
      ]);
      const [leaveHistory, permissionHistory, otHistory] = await Promise.all([
        leaveRes.json(),
        permissionRes.json(),
        otRes.json(),
      ]);

      const blocked = new Set<string>();
      (Array.isArray(history) ? history : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.date || item?.from_date || item?.fromDate, item?.to_date || item?.toDate);
      });
      (Array.isArray(leaveHistory) ? leaveHistory : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.from_date || item?.fromDate, item?.to_date || item?.toDate);
      });
      (Array.isArray(permissionHistory) ? permissionHistory : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.date);
      });
      (Array.isArray(otHistory) ? otHistory : []).forEach((item: any) => {
        if (!isBlockingStatus(item?.status)) return;
        addDateRangeToSet(blocked, item?.ot_date || item?.date);
      });
      setBlockedDates(blocked);
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, [userData]));

  useEffect(() => { if (tab) setActiveTab(tab as string); }, [tab]);

  const getDaysInMonth = (month: number, year: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (month: number, year: number) => new Date(year, month, 1).getDay();

  const changeMonth = (direction: 'prev' | 'next') => {
    if (direction === 'prev') {
      if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(currentYear - 1); }
      else setCurrentMonth(currentMonth - 1);
    } else {
      if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(currentYear + 1); }
      else setCurrentMonth(currentMonth + 1);
    }
  };

  const handleDateSelect = (day: number, month?: number, year?: number) => {
    const dMonth = month !== undefined ? month : currentMonth;
    const dYear = year !== undefined ? year : currentYear;
    
    if (isDayDisabled(day, dMonth, dYear)) return;
    const selectedDate = new Date(dYear, dMonth, day);
    const formatted = formatDateString(selectedDate);
    
    if (calendarFor === 'from') {
      setFromDate(formatted);
      setSelectedDays(0); // Reset selected days when from date changes
      // No longer auto-selecting toDate. ToDate must be picked independently.
      if (toDate) {
        const to = parseDateString(toDate);
        if (to && selectedDate > to) setToDate(null);
      }
    } else {
      if (fromDate) {
        const from = parseDateString(fromDate);
        if (from && selectedDate < from) {
          Alert.alert('Invalid Date', 'To Date must be on or after From Date.');
          return;
        }
      }
      setToDate(formatted);
      setSelectedDays(0); // Reset selected days to force re-selection when dates change
    }
    setCalendarVisible(false);
  };

  const openCalendar = (forField: 'from' | 'to') => {
    setCalendarFor(forField);
    setCalendarVisible(true);
  };

  const handleSubmitRequest = async () => {
    if (loading) return;
    if (!fromDate || !toDate) {
      Alert.alert('Error', 'Please select both From Date and To Date');
      return;
    }
    if (!reason.trim()) {
      Alert.alert('Error', 'Please enter a reason for WFH');
      return;
    }
    if (![1, 0.5].includes(calculatedDays)) {
      Alert.alert('Error', 'Please select valid number of days');
      return;
    }

    setLoading(true);
    try {
      const empId = (userData?.user_id || '').trim();
      if (!empId) {
        Alert.alert('❌ Error', 'Employee ID not found. Please login again.');
        return;
      }
      const body = {
        emp_id: empId,
        from_date: fromDate,
        to_date: toDate,
        days: calculatedDays,     // Use calculatedDays instead of selectedDays to avoid 0-day bug
        reason: reason.trim(),
        status: 'Pending'
      };

      console.log('📤 WFH Submit payload:', JSON.stringify(body));

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);
      let response: Response;
      try {
        response = await fetch(`${API_URL}/apply-wfh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const responseText = await response.text();
      console.log('📥 WFH Response:', response.status, responseText);

      if (response.ok) {
        Alert.alert('✅ Success', 'WFH request submitted successfully!');
        setConfirmModalVisible(false);
        setFromDate(null);
        setToDate(null);
        setSelectedDays(1);
        setDaysDropdownVisible(false);
        setReason('');
        fetchData();
        setActiveTab('history');
      } else {
        let errMsg = responseText || 'Failed to submit request';
        try {
          const parsed = JSON.parse(responseText);
          errMsg = parsed?.detail || parsed?.message || errMsg;
        } catch { }
        Alert.alert('❌ Error', errMsg);
      }
    } catch (error: any) {
      console.error('Submit error:', error);
      const isTimeout = error?.name === 'AbortError';
      Alert.alert(
        '❌ Network Error',
        isTimeout ? 'Server timed out. Please try again.' : (error?.message || 'Could not connect to server')
      );
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Approved': return '#10B981';
      case 'Rejected': return '#EF4444';
      default: return '#F59E0B';
    }
  };
  const getStatusBgColor = (status: string) => {
    switch (status) {
      case 'Approved': return '#D1FAE5';
      case 'Rejected': return '#FEE2E2';
      default: return '#FEF3C7';
    }
  };

  const renderApplyForm = () => (
    <View style={{ flex: 1 }}>
      <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
        {/* WFH Balance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>WFH Balance</Text>
          <View style={styles.balanceGrid}>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}><Ionicons name="calendar" size={24} color="#F97316" /></View>
              <Text style={styles.balanceLabel}>Overall</Text>
              <Text style={styles.balanceValue}>{wfhBalance.total}</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}><Ionicons name="checkmark-done" size={24} color="#10B981" /></View>
              <Text style={styles.balanceLabel}>Approved</Text>
              <Text style={styles.balanceValue}>{wfhBalance.approved}</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}><Ionicons name="close-circle" size={24} color="#EF4444" /></View>
              <Text style={styles.balanceLabel}>Rejected</Text>
              <Text style={styles.balanceValue}>{wfhBalance.rejected}</Text>
            </View>
          </View>
        </View>

        {/* From Date */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>From Date <Text style={styles.required}>*</Text></Text>
          <TouchableOpacity style={styles.dateInputBox} onPress={() => openCalendar('from')}>
            <Ionicons name="calendar-outline" size={18} color="#14B8A6" />
            <Text style={[styles.timeInputText, !fromDate && { color: '#9CA3AF' }]}>
              {fromDate || 'Select From Date'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* To Date */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>To Date <Text style={styles.required}>*</Text></Text>
          <TouchableOpacity style={styles.dateInputBox} onPress={() => openCalendar('to')}>
            <Ionicons name="calendar-outline" size={18} color="#14B8A6" />
            <Text style={[styles.timeInputText, !toDate && { color: '#9CA3AF' }]}>
              {toDate || 'Select To Date'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* No. of Days */}
        {fromDate && toDate && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>No. of Days <Text style={styles.required}>*</Text></Text>
            <TouchableOpacity
              style={styles.dateInputBox}
              onPress={() => setDaysDropdownVisible((prev) => !prev)}
              activeOpacity={0.8}
            >
              <Ionicons name="time-outline" size={18} color="#14B8A6" />
              <Text style={[styles.timeInputText, selectedDays === 0 && { color: '#9CA3AF' }]}>
                {selectedDays > 0 ? `${selectedDays} ${selectedDays === 1 ? 'Day' : 'Days'}` : 'Select Days'}
              </Text>
              <Ionicons name={daysDropdownVisible ? "chevron-up" : "chevron-down"} size={20} color="#9CA3AF" />
            </TouchableOpacity>
            {daysDropdownVisible && (
              <View style={styles.daysDropdown}>
                {Array.from(new Set([workingDaysCount, workingDaysCount - 0.5])).filter(d => d > 0).map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={styles.daysOption}
                    onPress={() => {
                      setSelectedDays(d);
                      setDaysDropdownVisible(false);
                    }}
                  >
                    <Text style={styles.daysOptionText}>{d} {d === 1 ? 'Day' : 'Days'}</Text>
                    {selectedDays === d && <Ionicons name="checkmark" size={18} color="#14B8A6" />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Reason */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reason <Text style={styles.required}>*</Text></Text>
          <TextInput
            style={styles.reasonInput}
            placeholderTextColor="#9CA3AF"
            value={reason}
            onChangeText={t => setReason(t)}
            placeholder="Enter reason for WFH"
            multiline
            numberOfLines={4}
          />
        </View>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.submitButtonContainer}>
        <TouchableOpacity
          style={[styles.submitButton, (!fromDate || !toDate || !reason.trim() || selectedDays <= 0) && { backgroundColor: '#94A3B8' }]}
          disabled={!fromDate || !toDate || !reason.trim() || selectedDays <= 0}
          onPress={() => {
            setConfirmModalVisible(true);
          }}
        >
          <Text style={styles.submitButtonText}>Submit Request</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderHistory = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      {myRequests.length === 0 ? (
        <View style={{ padding: 40, alignItems: 'center' }}>
          <Ionicons name="home-outline" size={60} color="#D1D5DB" />
          <Text style={{ color: '#6B7280', marginTop: 12, fontSize: 16, fontWeight: '500' }}>No WFH requests yet</Text>
        </View>
      ) : myRequests.map((request, idx) => {
        const dVal = Number(parseFloat(request.days || '0').toFixed(1));
        const dayLabel = dVal === 1 ? 'Day' : 'Days';
        return (
          <TouchableOpacity key={request.id || idx} style={styles.requestCard} onPress={() => { setSelectedRequest(request); setDetailModalVisible(true); }}>
            <View style={styles.requestHeader}>
              <View>
                <Text style={styles.requestDateTitle}>
                  {(request.from_date || request.fromDate || request.date || '').replace(/-20(\d{2})$/, '-$1')} {request.to_date && request.to_date !== (request.from_date || request.date) ? ` to ${request.to_date.replace(/-20(\d{2})$/, '-$1')}` : ''}
                </Text>
                <Text style={styles.requestDaysSub}>{Math.floor(dVal) === dVal ? Math.floor(dVal) : dVal} {dayLabel}</Text>

              </View>

              <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
                <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>{request.status}</Text>
              </View>
            </View>
            <View style={styles.requestDetail}>
              <Text style={styles.requestLabel}>Reason:</Text>
              <Text style={styles.requestValue}>{request.reason}</Text>
            </View>
          </TouchableOpacity>
        );
      })}

    </ScrollView>
  );

  // Calendar renderer
  const renderCalendar = () => (
    <Modal
      visible={calendarVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setCalendarVisible(false)}
    >
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setCalendarVisible(false)}>
        <View style={styles.calendarModal}>
          <Text style={styles.calendarLabel}>
            {calendarFor === 'from' ? '📅 Select From Date' : '📅 Select To Date'}
          </Text>
          <View style={styles.calendarHeader}>
            <TouchableOpacity onPress={() => changeMonth('prev')}>
              <Ionicons name="chevron-back" size={24} color="#14B8A6" />
            </TouchableOpacity>
            <Text style={styles.calendarMonthYear}>{MONTHS[currentMonth]} {currentYear}</Text>
            <TouchableOpacity onPress={() => changeMonth('next')}>
              <Ionicons name="chevron-forward" size={24} color="#14B8A6" />
            </TouchableOpacity>
          </View>
          <View style={styles.calendarWeekDays}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <Text key={d} style={styles.weekDayText}>{d}</Text>
            ))}
          </View>
          <View style={styles.calendarDays}>
            {Array.from({ length: getFirstDayOfMonth(currentMonth, currentYear) }).map((_, i) => (
              <View key={`e-${i}`} style={styles.emptyDay} />
            ))}
              {Array.from({ length: getDaysInMonth(currentMonth, currentYear) }).map((_, i) => {
                const day = i + 1;
                const currentDate = new Date(currentYear, currentMonth, day);
                const dateStr = formatDateString(currentDate);
                const isFrom = dateStr === fromDate;
                const isTo = dateStr === toDate;
                const isSelected = isFrom || isTo;
                const disabled = isDayDisabled(day);
                const holiday = isHoliday(currentDate);
                const weekend = isWeekend(currentDate);

                return (
                  <TouchableOpacity
                    key={day}
                    style={[
                      styles.dayButton,
                      isSelected && styles.dayButtonSelected,
                      disabled && styles.dayButtonDisabled,
                      holiday && { backgroundColor: '#E5E7EB' }
                    ]}
                    onPress={() => !disabled && handleDateSelect(day)}
                    disabled={disabled}
                  >
                    <Text style={[
                      styles.dayText,
                      isSelected && styles.dayTextSelected,
                      disabled && styles.dayTextDisabled
                    ]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </View>
          <TouchableOpacity style={styles.calendarCloseButton} onPress={() => setCalendarVisible(false)}>
            <Text style={styles.calendarCloseButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Work From Home</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity style={[styles.tab, activeTab === 'apply' && styles.tabActive]} onPress={() => setActiveTab('apply')}>
          <Text style={[styles.tabText, activeTab === 'apply' && styles.tabTextActive]}>Apply WFH</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'history' && styles.tabActive]} onPress={() => setActiveTab('history')}>
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>My Requests</Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'apply' ? renderApplyForm() : renderHistory()}

      {/* Confirmation Modal */}
      <Modal visible={confirmModalVisible} transparent animationType="fade" onRequestClose={() => setConfirmModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.confirmModalTitle}>Confirm WFH Request</Text>
            <Text style={styles.confirmModalText}>Are you sure you want to submit this WFH request?</Text>
            <View style={styles.confirmModalDetails}>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>From Date:</Text>
                <Text style={styles.confirmModalValue}>{(fromDate || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>To Date:</Text>
                <Text style={styles.confirmModalValue}>{(toDate || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Days:</Text>
                <Text style={[styles.confirmModalValue, { color: '#14B8A6', fontWeight: '700' }]}>{selectedDays} {selectedDays === 1 ? 'Day' : 'Days'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Reason:</Text>
                <Text style={styles.confirmModalValue}>{reason}</Text>
              </View>
            </View>
            <View style={styles.confirmModalButtons}>
              <TouchableOpacity style={[styles.cancelButton, loading && { opacity: 0.5 }]} onPress={() => !loading && setConfirmModalVisible(false)} disabled={loading}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.confirmButton, loading && { opacity: 0.7 }]} onPress={handleSubmitRequest} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.confirmButtonText}>Submit</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {renderCalendar()}
      
      {/* History Detail Modal */}
      <Modal visible={detailModalVisible} transparent animationType="slide" onRequestClose={() => setDetailModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1F2937' }}>WFH Request Details</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}><Ionicons name="close" size={24} color="#1F2937" /></TouchableOpacity>
            </View>
            {selectedRequest && (() => {
              const dValDetail = Number(parseFloat(selectedRequest.days || '0').toFixed(1));
              return (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={styles.confirmModalDetails}>
                    <View style={styles.confirmModalRow}>
                      <Text style={styles.confirmModalLabel}>Status:</Text>
                      <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(selectedRequest.status), alignSelf: 'flex-start' }]}>
                        <Text style={[styles.statusText, { color: getStatusColor(selectedRequest.status) }]}>{selectedRequest.status}</Text>
                      </View>
                    </View>
                    <View style={styles.confirmModalRow}>
                      <Text style={styles.confirmModalLabel}>Duration:</Text>
                      <Text style={styles.confirmModalValue}>
                        {(selectedRequest.from_date || selectedRequest.fromDate || selectedRequest.date || '').replace(/-20(\d{2})$/, '-$1')} {selectedRequest.to_date && selectedRequest.to_date !== (selectedRequest.from_date || selectedRequest.date) ? ` to ${selectedRequest.to_date.replace(/-20(\d{2})$/, '-$1')}` : ''}
                      </Text>
                    </View>
                    <View style={styles.confirmModalRow}>
                      <Text style={styles.confirmModalLabel}>No of Days:</Text>
                      <Text style={styles.confirmModalValue}>
                        {Math.floor(dValDetail) === dValDetail ? Math.floor(dValDetail) : dValDetail} {dValDetail === 1 ? 'Day' : 'Days'}
                      </Text>
                    </View>
                    <View style={styles.confirmModalRow}>
                      <Text style={styles.confirmModalLabel}>Reason:</Text>
                      <Text style={styles.confirmModalValue}>{selectedRequest.reason}</Text>
                    </View>
                    {selectedRequest.remarks && (
                      <View style={styles.confirmModalRow}>
                        <Text style={styles.confirmModalLabel}>Remarks:</Text>
                        <Text style={[styles.confirmModalValue, { fontStyle: 'italic', color: '#64748B' }]}>{selectedRequest.remarks}</Text>
                      </View>
                    )}
                  </View>
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      <PremiumLoader visible={loading} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 15 : 0 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: width * 0.05, paddingVertical: height * 0.02,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  backButton: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: width * 0.048, fontWeight: 'bold', color: '#1F2937' },

  tabsContainer: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  tab: { flex: 1, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#14B8A6' },
  tabText: { fontSize: width * 0.038, fontWeight: '500', color: '#6B7280' },
  tabTextActive: { color: '#14B8A6', fontWeight: '600' },

  formContainer: { flex: 1, padding: width * 0.05 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: width * 0.04, fontWeight: '600', color: '#1F2937', marginBottom: 10 },
  required: { color: '#EF4444' },

  balanceGrid: { flexDirection: 'row', gap: 10 },
  balanceBox: {
    flex: 1, backgroundColor: '#FFFFFF', padding: 14,
    borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  balanceIconBox: { marginBottom: 8 },
  balanceLabel: { fontSize: 11, color: '#6B7280', marginBottom: 4 },
  balanceValue: { fontSize: 16, fontWeight: 'bold', color: '#1F2937' },

  dateInputBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB',
    gap: 10, height: 52,
  },
  timeInputText: { flex: 1, color: '#1F2937', fontSize: 14 },

  daysInfoBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F0FDFA', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#99F6E4', marginBottom: 20,
  },
  daysInfoText: { fontSize: 14, color: '#374151' },
  daysInfoValue: { fontWeight: '700', color: '#0F766E', fontSize: 15 },
  daysDropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    marginTop: 8,
    overflow: 'hidden',
  },
  daysOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  daysOptionText: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },

  reasonInput: {
    backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E5E7EB', fontSize: 13, color: '#1F2937',
    textAlignVertical: 'top', minHeight: 100,
  },

  submitButtonContainer: {
    padding: width * 0.05, backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
  },
  submitButton: {
    backgroundColor: '#14B8A6', padding: 16, borderRadius: 14, alignItems: 'center',
  },
  submitButtonText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },

  tabContent: { flex: 1, padding: width * 0.05 },
  requestCard: {
    backgroundColor: '#FFFFFF', padding: 16, borderRadius: 14, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  requestHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10,
  },
  requestDateTitle: { fontSize: 13, fontWeight: '700', color: '#1F2937' },
  requestDaysSub: { fontSize: 11, color: '#14B8A6', fontWeight: '600', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '600' },
  requestDetail: { flexDirection: 'row', marginBottom: 8 },
  requestLabel: { fontSize: 13, color: '#6B7280', width: 80 },
  requestValue: { flex: 1, fontSize: 13, color: '#374151' },
  submittedDate: { fontSize: 11, color: '#9CA3AF', marginTop: 6, fontStyle: 'italic' },


  // Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  confirmModal: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, width: '100%', maxWidth: 400 },
  confirmModalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1F2937', marginBottom: 6 },
  confirmModalText: { fontSize: 14, color: '#6B7280', marginBottom: 16 },
  confirmModalDetails: { backgroundColor: '#F8FAFC', padding: 16, borderRadius: 12, marginBottom: 16, gap: 8 },
  confirmModalRow: { flexDirection: 'row', alignItems: 'flex-start' },
  confirmModalLabel: { fontSize: 13, color: '#6B7280', width: 90 },
  confirmModalValue: { flex: 1, fontSize: 13, color: '#1F2937', fontWeight: '500' },
  confirmModalButtons: { flexDirection: 'row', gap: 12 },
  cancelButton: {
    flex: 1, padding: 14, borderRadius: 12,
    backgroundColor: '#F3F4F6', alignItems: 'center',
  },
  cancelButtonText: { fontSize: 15, fontWeight: '600', color: '#1F2937' },
  confirmButton: {
    flex: 1, padding: 14, borderRadius: 12,
    backgroundColor: '#14B8A6', alignItems: 'center',
  },
  confirmButtonText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },

  // Calendar
  calendarLabel: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 14, textAlign: 'center' },
  calendarModal: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, width: '90%', maxWidth: 400 },
  calendarHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  calendarMonthYear: { fontSize: 17, fontWeight: 'bold', color: '#1F2937' },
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
  calendarDays: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  emptyDay: { width: '13%', height: 40, margin: 2 },
  dayButton: {
    width: '13%', height: 40, margin: 2,
    justifyContent: 'center', alignItems: 'center',
    borderRadius: 8, backgroundColor: '#F3F4F6',
  },
  dayButtonSelected: { backgroundColor: '#14B8A6' },
  dayButtonDisabled: { backgroundColor: '#F9FAFB', opacity: 0.5 },
  dayText: { fontSize: 14, color: '#1F2937', fontWeight: '500' },
  dayTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  dayTextDisabled: { color: '#D1D5DB' },
  dayButtonNonWorking: {
    backgroundColor: '#F3F4F6',
    opacity: 0.6,
  },
  dayTextNonWorking: {
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  calendarCloseButton: {
    backgroundColor: '#F3F4F6', padding: 14, borderRadius: 12,
    alignItems: 'center', marginTop: 14,
  },
  calendarCloseButtonText: { fontSize: 15, fontWeight: '600', color: '#374151' },
});
