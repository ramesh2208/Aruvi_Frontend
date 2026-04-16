import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Platform } from 'react-native';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';
import { useAuth } from '@/contexts/AuthContext';

const { width, height } = Dimensions.get('window');

export default function WFHManagementScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams();
  const { userData, checkPermission, isGlobalAdmin, appTheme } = useAuth();

  const canApply = isGlobalAdmin || checkPermission(32, 'create') || true;
  const canViewHistory = isGlobalAdmin || checkPermission(32, 'read') || true;
  const canApprove = isGlobalAdmin || checkPermission(32, 'view_global');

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

  // WFH balance
  const [wfhBalance, setWfhBalance] = useState({
    total: 0,
    approved: 0,
    rejected: 0
  });

  // Calendar State
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [holidays, setHolidays] = useState<any[]>([]);

  // WFH request form state
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [toDate, setToDate] = useState<string | null>(null);
  const [selectingFor, setSelectingFor] = useState<'from' | 'to'>('from');
  const [selectedDays, setSelectedDays] = useState<number>(0);
  const [daysDropdownVisible, setDaysDropdownVisible] = useState(false);
  const [reason, setReason] = useState('');

  // Approval form state
  const [approvalForm, setApprovalForm] = useState<any>({});
  const [remarks, setRemarks] = useState('');

  // Submitted requests state
  const [myRequests, setMyRequests] = useState<any[]>([]);

  // Approval requests state
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const formatDateString = (date: Date) =>
    `${date.getDate().toString().padStart(2, '0')}-${MONTHS_SHORT[date.getMonth()]}-${date.getFullYear()}`;

  const parseDateString = (value: any): Date | null => {
    if (!value || typeof value !== 'string') return null;
    const trimmed = value.trim();
    const shortFormat = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/;
    const match = trimmed.match(shortFormat);
    if (match) {
      const monthIndex = MONTHS_SHORT.findIndex((m: string) => m.toLowerCase() === match[2].toLowerCase());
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

    // Disable past dates
    if (currentDate < today) {
        return true;
    }

    // Only holidays are disabled
    if (isHoliday(currentDate)) {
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

  const isActionable = (creationDate: any) => {
    if (!creationDate) return true;
    const submitted = new Date(creationDate);
    const now = new Date();
    const diffHours = (now.getTime() - submitted.getTime()) / (1000 * 60 * 60);
    return diffHours <= 48;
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

  const handleDateSelect = (day: number, month?: number, year?: number) => {
    const dMonth = month !== undefined ? month : currentMonth;
    const dYear = year !== undefined ? year : currentYear;
    
    if (isDayDisabled(day, dMonth, dYear)) return;
    const selectedDate = new Date(dYear, dMonth, day);
    const formattedDate = formatDateString(selectedDate);

    if (selectingFor === 'from') {
      setFromDate(formattedDate);
      setSelectedDays(0); // Reset selected days when from date changes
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
      setToDate(formattedDate);
      setSelectedDays(0); // Reset selected days to force re-selection when dates change
    }
    setCalendarVisible(false);
  };

  const fetchData = async (isRefresh = false) => {
    if (!userData?.user_id) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      // Fetch WFH-stats and holidays
      const [statsRes, holidayRes] = await Promise.all([
        fetch(`${API_URL}/wfh-stats/${userData.user_id}`),
        fetch(`${API_URL}/holiday-dates`)
      ]);
      const stats = await statsRes.json();
      const holidayData = await holidayRes.json();
      setHolidays(Array.isArray(holidayData) ? holidayData : []);
      setWfhBalance({ total: stats.total || 0, approved: stats.approved || 0, rejected: stats.rejected || 0 });

      // Fetch My WFH History
      const historyRes = await fetch(`${API_URL}/wfh-history/${userData.user_id}`);
      const history = await historyRes.json();
      setMyRequests(Array.isArray(history) ? history : []);

      // Fetch All WFH History for Admin
      let allUrl = `${API_URL}/admin/all-wfh-history`;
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
    if (!fromDate || !toDate || !reason.trim()) {
      Alert.alert('Required', 'Please fill all fields');
      return;
    }
    if (calculatedDays <= 0) {
      Alert.alert('Invalid Days', 'Please select valid no of days');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/apply-wfh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emp_id: userData?.user_id,
          from_date: fromDate,
          to_date: toDate,
          days: calculatedDays,  // Use calculatedDays instead of selectedDays to avoid 0-day bug
          reason: reason.trim()
        })
      });

      if (response.ok) {
        Alert.alert('Success', 'WFH request submitted successfully!');
        setConfirmModalVisible(false);
        setFromDate(null);
        setToDate(null);
        setSelectedDays(1);
        setDaysDropdownVisible(false);
        setReason('');
        fetchData();
        setActiveTab('history');
      } else {
        const responseText = await response.text();
        let errMsg = 'Failed to submit request';
        try { errMsg = JSON.parse(responseText)?.detail || errMsg; } catch { }
        Alert.alert('Error', errMsg);
      }
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Network error');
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
      const response = await fetch(`${API_URL}/admin/approve-wfh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wfh_id: selectedApprovalItem.wfh_id, // Assuming wfh_id
          admin_id: userData?.user_id,
          action: action === 'approve' ? 'Approved' : 'Rejected',
          remarks: remarks
        })
      });

      if (response.ok) {
        Alert.alert('Success', `WFH request ${action === 'approve' ? 'approved' : 'rejected'} successfully!`);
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
    const s = (status || '').toLowerCase();
    switch (s) {
      case 'pending': return '#F59E0B';
      case 'approved': return '#10B981';
      case 'rejected': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusBgColor = (status: any) => {
    const s = (status || '').toLowerCase();
    switch (s) {
      case 'pending': return '#FEF3C7';
      case 'approved': return '#D1FAE5';
      case 'rejected': return '#FEE2E2';
      default: return '#F3F4F6';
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
              <View style={styles.balanceIconBox}>
                <Ionicons name="documents" size={24} color="#3B82F6" />
              </View>
              <Text style={styles.balanceLabel}>Overall</Text>
              <Text style={styles.balanceValue}>{wfhBalance.total}</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="checkmark-done" size={24} color="#10B981" />
              </View>
              <Text style={styles.balanceLabel}>Approved</Text>
              <Text style={styles.balanceValue}>{wfhBalance.approved}</Text>
            </View>
            <View style={styles.balanceBox}>
              <View style={styles.balanceIconBox}>
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </View>
              <Text style={styles.balanceLabel}>Rejected</Text>
              <Text style={styles.balanceValue}>{wfhBalance.rejected}</Text>
            </View>
          </View>
        </View>

        {/* From Date */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>From Date <Text style={styles.required}>*</Text></Text>
          <TouchableOpacity
            style={[styles.dateInputBox, !fromDate && { borderStyle: 'dashed', backgroundColor: '#F9FAFB' }]}
            onPress={() => { setSelectingFor('from'); setCalendarVisible(true); }}
            activeOpacity={0.7}
          >
            <Ionicons name="calendar-outline" size={20} color={fromDate ? "#F97316" : "#9CA3AF"} />
            <Text style={[styles.inputText, !fromDate && { color: '#9CA3AF' }]}>
              {fromDate || 'Select Start Date'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9CA3AF" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>

        {/* To Date */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>To Date <Text style={styles.required}>*</Text></Text>
          <TouchableOpacity
            style={[styles.dateInputBox, !toDate && { borderStyle: 'dashed', backgroundColor: '#F9FAFB' }]}
            onPress={() => { setSelectingFor('to'); setCalendarVisible(true); }}
            activeOpacity={0.7}
          >
            <Ionicons name="calendar-outline" size={20} color={toDate ? "#F97316" : "#9CA3AF"} />
            <Text style={[styles.inputText, !toDate && { color: '#9CA3AF' }]}>
              {toDate || 'Select End Date'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#9CA3AF" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>

        {/* No. of Days - conditionally visible */}
        {fromDate && toDate && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>No. of Days <Text style={styles.required}>*</Text></Text>
            <TouchableOpacity
              style={styles.dateInputBox}
              onPress={() => setDaysDropdownVisible(!daysDropdownVisible)}
              activeOpacity={0.7}
            >
              <Ionicons name="time-outline" size={20} color="#14B8A6" />
              <Text style={[styles.inputText, selectedDays === 0 && { color: '#9CA3AF' }]}>
                {selectedDays > 0 ? `${selectedDays} ${Math.abs(selectedDays) === 1 ? 'Day' : 'Days'}` : 'Select Days'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#9CA3AF" style={{ marginLeft: 'auto' }} />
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
                    <Text style={styles.daysOptionText}>{d} {Math.abs(d) === 1 ? 'Day' : 'Days'}</Text>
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
            onChangeText={(text) => setReason(text)}
            placeholder="Enter reason for WFH"
            multiline
            numberOfLines={4}
          />
        </View>
      </ScrollView>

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
      {myRequests.map((request, idx) => (
        <TouchableOpacity
          key={request.id || idx}
          style={styles.historyCard}
          onPress={() => {
            setSelectedRequest(request);
            setDetailModalVisible(true);
          }}
        >
          <View style={styles.historyHeader}>
            <View style={styles.historyDateBox}>
              <Ionicons name="calendar-outline" size={14} color="#6B7280" />
              <Text style={styles.historyDateText}>
                {(request.from_date || request.fromDate || request.date || '').replace(/-20(\d{2})$/, '-$1')} {request.to_date && request.to_date !== (request.from_date || request.fromDate || request.date) ? ` to ${request.to_date.replace(/-20(\d{2})$/, '-$1')}` : ''}
              </Text>

            </View>
            <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
              <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>{request.status}</Text>
            </View>
          </View>



          <View style={styles.historyMainContent}>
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
          <Text style={styles.emptyStateText}>No WFH request history</Text>
        </View>
      )}
    </ScrollView>
  );

  const renderMyApproval = () => {
    let filtered = approvalRequests;

    if (selectedFilter !== 'All') {
      filtered = filtered.filter(req => (req.status || 'Pending').toLowerCase() === selectedFilter.toLowerCase());
    }

    if (searchQuery.trim()) {
      filtered = filtered.filter(req =>
        (req.emp_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (req.emp_id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (req.reason || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return (
      <ScrollView
        style={styles.tabContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#14B8A6']} />
        }
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, ID or reason..."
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
                <Text style={styles.approvalEmployeeName}>{request.emp_name || 'Unknown'}</Text>
                <Text style={styles.approvalEmpId}>ID: {request.emp_id || 'N/A'}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
                <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>{request.status}</Text>
              </View>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Type:</Text>
              <Text style={styles.approvalValue}>WFH</Text>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Duration:</Text>
              <Text style={styles.approvalValue}>
                {request.days ? `${Math.floor(Number(request.days)) === Number(request.days) ? Math.floor(Number(request.days)) : request.days} ${Math.abs(Number(request.days)) === 1 ? 'Day' : 'Days'}` : '1 Day'}
              </Text>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Date Range:</Text>
              <Text style={styles.approvalValue}>
                {(request.from_date || '').replace(/-20(\d{2})$/, '-$1')} {request.to_date && request.to_date !== request.from_date ? `to ${request.to_date.replace(/-20(\d{2})$/, '-$1')}` : ''}
              </Text>
            </View>

            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Submitted:</Text>
              <Text style={styles.approvalValue}>{request.submittedDate || 'N/A'}</Text>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Reason:</Text>
              <Text style={styles.approvalValue} numberOfLines={2}>{request.reason}</Text>
            </View>
            {(request.status === 'Approved' || request.status === 'Rejected') && (
              <>
                {request.remarks && (
                  <View style={styles.approvalDetail}>
                    <Text style={styles.approvalLabel}>Remarks:</Text>
                    <Text style={[styles.approvalValue, { fontStyle: 'italic', color: '#6B7280' }]}>{request.remarks}</Text>
                  </View>
                )}
              </>
            )}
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
      <StatusBar barStyle="light-content" backgroundColor={appTheme.headerColor || '#3B82F6'} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: appTheme.headerColor || '#3B82F6' }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.push('/explore')}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>WFH Request</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        {canApply && (
          <TouchableOpacity style={[styles.tab, activeTab === 'apply' && { borderBottomColor: appTheme.headerColor || '#3B82F6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('apply')}>
            <Text style={[styles.tabText, activeTab === 'apply' && { color: appTheme.headerColor || '#3B82F6', fontWeight: 'bold' }]}>Apply WFH</Text>
          </TouchableOpacity>
        )}
        {canViewHistory && (
          <TouchableOpacity style={[styles.tab, activeTab === 'history' && { borderBottomColor: appTheme.headerColor || '#3B82F6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('history')}>
            <Text style={[styles.tabText, activeTab === 'history' && { color: appTheme.headerColor || '#3B82F6', fontWeight: 'bold' }]}>My Requests</Text>
          </TouchableOpacity>
        )}
        {canApprove && (
          <TouchableOpacity style={[styles.tab, activeTab === 'myApproval' && { borderBottomColor: appTheme.headerColor || '#3B82F6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('myApproval')}>
            <Text style={[styles.tabText, activeTab === 'myApproval' && { color: appTheme.headerColor || '#3B82F6', fontWeight: 'bold' }]}>My Approval</Text>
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
                  <Text style={styles.detailLabel}>Employee ID</Text>
                  <Text style={styles.detailValue}>{selectedRequest.emp_id || userData?.user_id}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Status</Text>
                  <View style={[styles.detailBadge, { backgroundColor: getStatusBgColor(selectedRequest.status) }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(selectedRequest.status) }]}>
                      {selectedRequest.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Duration</Text>
                  <Text style={styles.detailValue}>
                    {(selectedRequest.from_date || selectedRequest.date || '').replace(/-20(\d{2})$/, '-$1')} {selectedRequest.to_date && selectedRequest.to_date !== (selectedRequest.from_date || selectedRequest.date) ? ` to ${selectedRequest.to_date.replace(/-20(\d{2})$/, '-$1')}` : ''}
                  </Text>
                </View>

                {selectedRequest.days && (() => {
                  const dValDetail = Number(parseFloat(selectedRequest.days || '0').toFixed(1));
                  return (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>No of Days</Text>
                      <Text style={styles.detailValue}>
                        {Math.floor(dValDetail) === dValDetail ? Math.floor(dValDetail) : dValDetail} {dValDetail === 1 ? 'Day' : 'Days'}
                      </Text>
                    </View>
                  );
                })()}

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
            <Text style={styles.confirmModalTitle}>Confirm WFH Request</Text>
            <Text style={styles.confirmModalText}>Are you sure you want to submit this WFH request?</Text>

            <View style={styles.confirmModalDetails}>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>From:</Text>
                <Text style={styles.confirmModalValue}>{(fromDate || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>To:</Text>
                <Text style={styles.confirmModalValue}>{(toDate || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Days:</Text>
                <Text style={[styles.confirmModalValue, { color: '#14B8A6' }]}>{selectedDays} {selectedDays === 1 ? 'Day' : 'Days'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Reason:</Text>
                <Text style={styles.confirmModalValue}>{reason}</Text>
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
              <Text style={styles.approvalModalTitle}>WFH Request Details</Text>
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
                    <Text style={styles.editLabel}>Employee ID</Text>
                    <TextInput
                      style={styles.editInput}
                      value={approvalForm.empId || approvalForm.emp_id}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Duration</Text>
                    <TextInput
                      style={styles.editInput}
                      value={approvalForm.days ? (() => {
                        const dv = Number(parseFloat(approvalForm.days).toFixed(1));
                        return `${Math.floor(dv) === dv ? Math.floor(dv) : dv} Day${dv === 1 ? '' : 's'}`;
                      })() : '1 Day'}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>From Date</Text>
                    <TextInput
                      style={styles.editInput}
                      value={approvalForm.from_date || approvalForm.date}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>To Date</Text>
                    <TextInput
                      style={styles.editInput}
                      value={approvalForm.to_date || approvalForm.date}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Reason</Text>
                    <TextInput
                      style={[styles.editInput, styles.editTextArea]}
                      value={approvalForm.reason}
                      editable={false}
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
                <Ionicons name="chevron-back" size={24} color="#3B82F6" />
              </TouchableOpacity>
              <Text style={styles.calendarMonthYear}>
                {['January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December'][currentMonth]} {currentYear}
              </Text>
              <TouchableOpacity onPress={() => changeMonth('next')}>
                <Ionicons name="chevron-forward" size={24} color="#3B82F6" />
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

              {Array.from({ length: getDaysInMonth(currentMonth, currentYear) }).map((_, i) => {
                const day = i + 1;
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
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 15 : 0 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: width * 0.05, paddingVertical: height * 0.02, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: width * 0.055, fontWeight: '800', color: '#1F2937' }, // Increased from 0.048
  tabsContainer: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  tab: { flex: 1, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#3B82F6' },
  tabText: { fontSize: width * 0.042, fontWeight: '600', color: '#6B7280' }, // Increased from 0.038
  tabTextActive: { color: '#3B82F6', fontWeight: '700' }, // Increased weight
  formContainer: { flex: 1, padding: width * 0.05 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: width * 0.045, fontWeight: '700', color: '#1F2937', marginBottom: 12 }, // Increased from 0.04
  required: { color: '#EF4444' },
  balanceGrid: { flexDirection: 'row', gap: 12 },
  balanceBox: { flex: 1, backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  balanceIconBox: { marginBottom: 8 },
  balanceLabel: { fontSize: 10, color: '#6B7280', marginBottom: 4 },
  balanceValue: { fontSize: 12, fontWeight: 'bold', color: '#1F2937' },
  dateInputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', gap: 10 },
  inputText: { fontSize: 16, color: '#1F2937', fontWeight: '600' }, // Increased from 14
  daysDropdown: { marginTop: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, overflow: 'hidden' },
  daysOption: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  daysOptionText: { fontSize: 14, color: '#1F2937', fontWeight: '500' },
  timeInputText: { flex: 1, paddingVertical: 12, color: '#1F2937', fontSize: 10 },
  reasonInput: { backgroundColor: '#FFFFFF', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', fontSize: 11, color: '#1F2937', textAlignVertical: 'top', minHeight: 100 },
  submitButtonContainer: { padding: width * 0.05, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  submitButton: { backgroundColor: '#14B8A6', padding: 16, borderRadius: 12, alignItems: 'center' },
  submitButtonText: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' }, // Increased from 16
  tabContent: { flex: 1, padding: width * 0.05 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '600' },

  historyCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: '#F1F5F9' },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  historyDateBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4 },
  historyDateText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  historyMainContent: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 12, marginBottom: 10 },
  historyReasonBox: { backgroundColor: '#F8F9FA', padding: 8, borderRadius: 8 },
  historyReasonLabel: { fontSize: 11, color: '#94A3B8', marginBottom: 2 },
  historyReasonText: { fontSize: 12, color: '#475569' },
  historyFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tapToView: { fontSize: 12, color: '#94A3B8' },

  detailOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  detailContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, minHeight: '50%', padding: 24 },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  detailTitle: { fontSize: 20, fontWeight: 'bold', color: '#1F2937' },
  detailSection: { marginBottom: 20 },
  detailLabel: { fontSize: 12, color: '#64748B', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  detailValue: { fontSize: 15, color: '#1F2937', fontWeight: '500' },
  detailBadge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  closeDetailButton: { backgroundColor: '#F1F5F9', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  closeDetailText: { fontSize: 16, fontWeight: 'bold', color: '#475569' },

  approvalCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  approvalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  approvalEmployeeName: { fontSize: 18, fontWeight: '800', color: '#1F2937' }, // Increased from 16
  approvalEmpId: { fontSize: 14, color: '#6B7280', fontWeight: '500' }, // Increased from 12
  approvalDetail: { flexDirection: 'row', marginBottom: 4 },
  approvalLabel: { width: 80, fontSize: 13, color: '#6B7280' },
  approvalValue: { flex: 1, fontSize: 15, color: '#1F2937', fontWeight: '600' }, // Increased from 13

  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyStateText: { marginTop: 16, fontSize: 16, color: '#9CA3AF' },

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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
    padding: 0,
  },
  filterContainer: {
    flexDirection: 'row',
    marginBottom: 16,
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
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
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
  dayButtonDisabled: {
    backgroundColor: '#F9FAFB',
    opacity: 0.5,
  },
  dayTextDisabled: {
    color: '#D1D5DB',
  },
  dayButtonNonWorking: {
    backgroundColor: '#F3F4F6',
    opacity: 0.6,
  },
  dayTextNonWorking: {
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
});
