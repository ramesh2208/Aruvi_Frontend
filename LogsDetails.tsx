import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL, OFFLINE_LOGIN } from '@/constants/Config';

const { width, height } = Dimensions.get('window');

export default function AttendanceOverviewScreen() {
  const router = useRouter();
  const { userData, appTheme } = useAuth() as any;
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [detailPopupVisible, setDetailPopupVisible] = useState(false);
  const [selectedDayData, setSelectedDayData] = useState<any>(null);
  const [monthLogs, setMonthLogs] = useState<any[]>([]);
  const [permissionHistory, setPermissionHistory] = useState<any[]>([]);
  const [leaveHistory, setLeaveHistory] = useState<any[]>([]);
  const [wfhHistory, setWfhHistory] = useState<any[]>([]);
  const [otHistory, setOtHistory] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Sample attendance data - 9 categories
  const attendanceData = {
    present: 72,
    late: 6,
    lateWithExcuse: 72,
    absent: 12,
    leave: 4,
    weekend: 52,
    holiday: 8,
    halfDay: 3,
    workFromHome: 15
  };

  const months = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const legendItems = [
    { label: 'Present', color: '#10B981' },
    { label: 'Absent', color: '#F97316' },
    { label: 'Casual Leave', color: '#EF4444' },
    { label: 'Sick Leave', color: '#3B82F6' },
    { label: 'Holidays', color: '#8B5CF6' },
    { label: 'WFH', color: '#aedb27' },
    { label: 'Comp-off', color: '#1aa7bd' },
    { label: 'LOP', color: '#00ff0d' },
  ];

  // Check if a date is in the future
  const isFutureDate = (day: number) => {
    const today = new Date();
    const checkDate = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), day);

    // Set both dates to midnight for accurate comparison
    today.setHours(0, 0, 0, 0);
    checkDate.setHours(0, 0, 0, 0);

    return checkDate > today;
  };

  // Get calendar data
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;

    return { daysInMonth, startingDayOfWeek };
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(selectedMonth);

  // Generate calendar days
  const generateCalendarDays = () => {
    const days = [];
    const prevMonthDays = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), 0).getDate();

    // Previous month days
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      days.push({ day: prevMonthDays - i, isCurrentMonth: false, isPrevMonth: true });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      const isFuture = isFutureDate(i);
      const status = isFuture ? null : getAttendanceStatus(i);
      days.push({
        day: i,
        isCurrentMonth: true,
        status,
        isFuture
      });
    }

    // Next month days
    const remainingDays = 42 - days.length;
    for (let i = 1; i <= remainingDays; i++) {
      days.push({ day: i, isCurrentMonth: false, isNextMonth: true });
    }

    return days;
  };

  // Fetch comprehensive attendance data for the month
  useEffect(() => {
    if (userData?.user_id) {
      if (OFFLINE_LOGIN) {
        // Mock data for offline mode
        const today = new Date();
        const mockLogs = [];
        for (let i = 1; i <= 28; i++) {
          const dateStr = `${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
          const date = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), i);
          const dayOfWeek = date.getDay();
          
          if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Weekdays
            mockLogs.push({
              t_date: dateStr,
              status: i % 10 === 0 ? 'CL' : i % 15 === 0 ? 'A' : 'P',
              in_time: '09:30:00',
              out_time: '18:30:00',
              Total_hours: '09:00'
            });
          }
        }
        setMonthLogs(mockLogs);
        return;
      }

      setLoading(true);
      const m = selectedMonth.getMonth() + 1;
      const y = selectedMonth.getFullYear();

      const safeFetch = async (url: string) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return [];
          return await res.json();
        } catch {
          return [];
        }
      };

      const fetchAttendance = safeFetch(`${API_URL}/attendance-month/${userData.user_id}?month=${m}&year=${y}`);
      const fetchPermissions = safeFetch(`${API_URL}/permission-history/${userData.user_id}`);
      const fetchLeave = safeFetch(`${API_URL}/leave-history/${userData.user_id}`);
      const fetchWfh = safeFetch(`${API_URL}/wfh-history/${userData.user_id}`);
      const fetchOT = safeFetch(`${API_URL}/ot-history/${userData.user_id}`);
      const fetchHolidays = safeFetch(`${API_URL}/holidays`);

      Promise.all([fetchAttendance, fetchPermissions, fetchLeave, fetchWfh, fetchOT, fetchHolidays])
        .then(([attendanceData, permData, leaveData, wfhData, otData, holidayData]) => {
          setMonthLogs(Array.isArray(attendanceData) ? attendanceData : []);
          console.info(`Fetched ${Array.isArray(attendanceData) ? attendanceData.length : 0} attendance logs for ${userData.user_id}`);
          setPermissionHistory(Array.isArray(permData) ? permData : []);
          setLeaveHistory(Array.isArray(leaveData) ? leaveData : []);
          setWfhHistory(Array.isArray(wfhData) ? wfhData : []);
          setOtHistory(Array.isArray(otData) ? otData : []);
          setHolidays(Array.isArray(holidayData) ? holidayData : []);
          setLoading(false);
        })
        .catch(err => {
          console.error('Fetch attendance data error:', err);
          setLoading(false);
        });
    }
  }, [selectedMonth, userData]);

  const mapDbStatusToUi = (dbStatus: string, log?: any) => {
    if (!dbStatus) return 'absent';
    const s = dbStatus.trim().toUpperCase();
    if (s === 'P' || s === 'PRESENT') {
      if (log && (!log.out_time || log.out_time === '00:00:00' || log.out_time === '--:--')) {
        return 'pending';
      }
      return 'present';
    }
    if (s === 'LT4') return 'lessThan4';
    if (s === '0.5CL' || s === '0.5/CL') return 'halfDayCL';
    if (s === '0.5SL' || s === '0.5/SL') return 'halfDaySL';
    if (s === '0.5LOP') return 'halfDayLOP';
    if (s === 'CL' || s === 'CASUAL LEAVE') return 'casualLeave';
    if (s === 'SL' || s === 'SICK LEAVE' || s === 'SICK') return 'sickLeave';
    if (s === 'WFH' || s === 'WORK FROM HOME') return 'wfh';
    if (s === 'LOP' || s === 'LOSS OF PAY') return 'lop';
    if (s === 'CO' || s === 'C-O' || s === 'COMP OFF') return 'compOff';
    if (s === 'PH' || s === 'PUBLIC HOLIDAY' || s === 'H' || s === 'HOLIDAY' || s === 'HOLIDAYS') return 'holiday';
    if (s === 'OFF' || s === 'W' || s === 'WEEKEND') return 'weekend';
    if (s === 'A' || s === 'ABSENT') return 'absent';
    return 'present';
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'present': return 'Present';
      case 'pending': return 'Pending';
      case 'lessThan4': return 'less than 4 hours';
      case 'absent': return 'Absent';
      case 'casualLeave': return 'Casual Leave';
      case 'halfDayCL': return '0.5 Casual Leave';
      case 'halfDaySL': return '0.5 Sick Leave';
      case 'halfDayLOP': return '0.5 Loss of Pay';
      case 'sickLeave': return 'Sick Leave';
      case 'holiday': return 'Holidays';
      case 'wfh': return 'WFH';
      case 'compOff': return 'Comp-off';
      case 'lop': return 'Loss of Pay';
      case 'weekend': return 'Weekend';
      default: return status;
    }
  };

  const getStatusCode = (status: string) => {
    switch (status) {
      case 'present': return 'P';
      case 'pending': return 'P';
      case 'lessThan4': return 'LT4';
      case 'absent': return 'A';
      case 'casualLeave': return 'CL';
      case 'halfDayCL': return '0.5CL';
      case 'halfDaySL': return '0.5SL';
      case 'halfDayLOP': return '0.5LOP';
      case 'sickLeave': return 'SL';
      case 'wfh': return 'WFH';
      case 'compOff': return 'CO';
      case 'lop': return 'LOP';
      case 'holiday': return 'H';
      case 'weekend': return 'W';
      default: return '';
    }
  };

  const normalizeDate = (d: any) => {
    if (!d) return '';
    if (typeof d === 'string') {
      const trimmed = d.trim();
      // Directly return YYYY-MM-DD if it matches, bypassing timezone modification
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed.slice(0, 10))) {
        return trimmed.slice(0, 10);
      }
    }
    
    try {
      if (typeof d === 'string' && d.includes('-') && d.split('-')[1]?.length === 3) {
        // Handle DD-Mon-YYYY (case insensitive)
        const parts = d.split('-');
        const monthStr = parts[1].charAt(0).toUpperCase() + parts[1].slice(1).toLowerCase();
        const months: any = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
        if (months[monthStr]) {
          return `${parts[2]}-${String(months[monthStr]).padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }
      
      const date = new Date(d);
      if (isNaN(date.getTime())) return d;
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    } catch {
      return d;
    }
  };

  const getAttendanceStatus = (day: number) => {
    const dayStr = `${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    // 1. Check if it's a holiday from our list
    const isHoliday = holidays.some(h => normalizeDate(h.Office_Holiday_Date) === dayStr);
    if (isHoliday) {
      const h = holidays.find(h => normalizeDate(h.Office_Holiday_Date) === dayStr);
      const hName = (h?.Holiday_Name || h?.Office_Holiday_Name || '').toLowerCase().replace(/[-_ ]/g, '');
      if (hName.includes('weekoff') || hName.includes('weekend')) return 'weekend';
      return 'holiday';
    }

    // 2. Check WFH
    const wfhForDay = wfhHistory.find(w => {
      if (w.status?.toLowerCase() !== 'approved') return false;
      const start = normalizeDate(w.from_date);
      const end = normalizeDate(w.to_date);
      return dayStr >= start && dayStr <= end;
    });
    if (wfhForDay) return 'wfh';

    // 3. Check if there's a log
    const log = monthLogs.find(l => normalizeDate(l.t_date) === dayStr);
    if (log && log.status) {
      return mapDbStatusToUi(log.status, log);
    }

    // 4. Check if there's an approved leave for this date
    const leaveForDay = leaveHistory.find(l => {
      if (l.status?.toLowerCase() !== 'approved') return false;
      const start = normalizeDate(l.from_date);
      const end = normalizeDate(l.to_date);
      return dayStr >= start && dayStr <= end;
    });
    if (leaveForDay) {
      const type = leaveForDay.leave_type?.toLowerCase() || '';
      if (type.includes('casual') || type === 'cl') return 'casualLeave';
      if (type.includes('sick') || type === 'sl') return 'sickLeave';
      if (type.includes('lop') || type.includes('loss')) return 'lop';
      return 'casualLeave';
    }

    return '';
  };

  const getDayDetails = (day: number) => {
    const dayStr = `${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dateObj = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), day);
    const dateTitle = `${day} ${months[selectedMonth.getMonth()]} ${selectedMonth.getFullYear()}`;
    const dayName = daysOfWeek[dateObj.getDay() === 0 ? 6 : dateObj.getDay() - 1];

    const formatDateForComparison = (d: string) => {
      if (!d) return '';
      if (typeof d === 'string') {
        const trimmed = d.trim();
        // Return YYYY-MM-DD ignoring timezone shift
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed.slice(0, 10))) {
          return trimmed.slice(0, 10);
        }
      }
      
      const parsed = new Date(d);
      if (isNaN(parsed.getTime())) return d;
      return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
    };

    const permForDay = permissionHistory.find(p => formatDateForComparison(p.date) === dayStr && p.status?.toLowerCase() === 'approved');
    const otForDay = otHistory.find(ot => formatDateForComparison(ot.ot_date) === dayStr && ot.status?.toLowerCase() === 'approved');

    let holidayName = '';
    const isHoliday = holidays.some(h => {
      if (normalizeDate(h.Office_Holiday_Date) === dayStr) {
        holidayName = h.Office_Holiday_Name || h.Holiday_Name || 'Holiday';
        return true;
      }
      return false;
    });
    
    const hNameNormalized = holidayName.toLowerCase().replace(/[-_ ]/g, '');
    const isWeekOffHoliday = isHoliday && (hNameNormalized.includes('weekoff') || hNameNormalized.includes('weekend'));

    const wfhForDay = wfhHistory.find(w => {
      if (w.status?.toLowerCase() !== 'approved') return false;
      const start = normalizeDate(w.from_date);
      const end = normalizeDate(w.to_date);
      return dayStr >= start && dayStr <= end;
    });

    const leaveForDay = leaveHistory.find(l => {
      if (l.status?.toLowerCase() !== 'approved') return false;
      const start = normalizeDate(l.from_date);
      const end = normalizeDate(l.to_date);
      return dayStr >= start && dayStr <= end;
    });


    const log = monthLogs.find(l => normalizeDate(l.t_date) === dayStr);

    let checkIn = log ? log.in_time || '--:--' : '--:--';
    let checkOut = log ? log.out_time || '--:--' : '--:--';
    let totalHours = log && log.Total_hours ? log.Total_hours.replace(':', 'h ') + 'm' : '0h 0m';
    let dbStatus = log ? log.status : '';

    let status = '';
    let message = 'No records found for this day';
    let reason = '';

    // Attendance overrides log status if it's explicitly tracked special days
    if (isWeekOffHoliday) {
      status = 'weekend';
      message = 'Weekend - ' + holidayName;
    } else if (isHoliday) {
      status = 'holiday';
      message = holidayName;
    } else if (wfhForDay) {
      status = 'wfh';
      message = 'Work From Home';
      reason = wfhForDay.reason || '';
    } else if (log && log.status) {
      status = mapDbStatusToUi(log.status, log);
      if (leaveForDay) {
         message = `${leaveForDay.leave_type} (${leaveForDay.status})`;
         reason = leaveForDay.reason;
      } else {
         message = '';
      }
    } else if (leaveForDay) {
      const type = leaveForDay.leave_type?.toLowerCase() || '';
      if (type.includes('casual') || type === 'cl') status = 'casualLeave';
      else if (type.includes('sick') || type === 'sl') status = 'sickLeave';
      else if (type.includes('lop') || type.includes('loss')) status = 'lop';
      else status = 'casualLeave';
      message = `${leaveForDay.leave_type} (${leaveForDay.status})`;
      reason = leaveForDay.reason;
    }

    return {
      date: dateTitle,
      dayOfWeek: dayName,
      status: status,
      dbStatus: dbStatus,
      checkIn: checkIn,
      checkOut: checkOut,
      totalHours: totalHours,
      permission: permForDay ? `${permForDay.total_hours} hrs` : 'None',
      overtime: otForDay ? `${otForDay.duration} hrs` : 'None',
      reason: reason,
      message: message,
      holidayName: holidayName
    };
  };

  const handleDayClick = (dayObj: any) => {
    // Only allow clicks on current month dates that are not in the future
    if (dayObj.isCurrentMonth && !dayObj.isFuture) {
      const details = getDayDetails(dayObj.day);
      setSelectedDayData(details);
      setDetailPopupVisible(true);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present': return '#10B981';      // Green
      case 'pending': return '#F59E0B';      // Amber
      case 'lessThan4': return '#F59E0B';    // Amber
      case 'absent': return '#F97316';       // Orange (Matches legend)
      case 'casualLeave': return '#EF4444';  // Red
      case 'sickLeave': return '#3B82F6';    // Blue
      case 'holiday': return '#8B5CF6';      // Purple
      case 'wfh': return '#aedb27';          // Lime
      case 'compOff': return '#1aa7bd';      // Teal
      case 'lop': return '#00ff0d';          // Neon Green
      case 'weekend': return '#64748B';      // Gray for weekend
      default: return '#94A3B8';
    }
  };

  const previousMonth = () => {
    setSelectedMonth(new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1));
  };

  const nextMonth = () => {
    setSelectedMonth(new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1));
  };

  const calendarDays = generateCalendarDays();

  // Pre-calculate stats from calendar days to include leaves and holidays accurately
  const currentMonthDays = calendarDays.filter(d => d.isCurrentMonth && !d.isFuture && d.status);
  
  const getDisplayValue = (statusType: string) => {
    const total = currentMonthDays.reduce((acc, curr) => {
      // Direct match
      if (curr.status === statusType) return acc + 1.0;
      
      // Match half days for respective full types
      if (statusType === 'casualLeave' && curr.status === 'halfDayCL') return acc + 0.5;
      if (statusType === 'sickLeave' && curr.status === 'halfDaySL') return acc + 0.5;
      if (statusType === 'lop' && curr.status === 'halfDayLOP') return acc + 0.5;
      
      return acc;
    }, 0);
    
    return total % 1 === 0 ? String(total).padStart(2, '0') : String(total);
  };

  const statsCards = [
    { id: 1, label: 'Present', value: getDisplayValue('present'), color: '#10B981', bgColor: '#10B981' },
    { id: 2, label: 'WFH', value: getDisplayValue('wfh'), color: '#aedb27', bgColor: '#aedb27' },
    { id: 3, label: 'Comp-off', value: getDisplayValue('compOff'), color: '#1aa7bd', bgColor: '#1aa7bd' },
    { id: 4, label: 'Absent', value: getDisplayValue('absent'), color: '#F97316', bgColor: '#F97316' },
    { id: 5, label: 'Casual', value: getDisplayValue('casualLeave'), color: '#EF4444', bgColor: '#EF4444' },
    { id: 6, label: 'Sick', value: getDisplayValue('sickLeave'), color: '#3B82F6', bgColor: '#3B82F6' },
    { id: 7, label: 'Holiday', value: getDisplayValue('holiday'), color: '#8B5CF6', bgColor: '#8B5CF6' },
    { id: 8, label: 'LOP', value: getDisplayValue('lop'), color: '#00ff0d', bgColor: '#00ff0d' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: appTheme?.bodyColor || '#F8FAFC' }]}>
      <StatusBar barStyle="dark-content" backgroundColor={appTheme?.bodyColor || '#F8FAFC'} />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Attendance</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Attendance Overview Title */}
        <View style={styles.overviewHeader}>
          <Text style={styles.overviewTitle}>Attendance Overview</Text>
        </View>

        {/* Legend / Tooltip - Above Calendar */}
        <View style={styles.legendContainer}>
          <View style={styles.legendRow}>
            {legendItems.map((item, index) => (
              <View key={index} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                <Text style={styles.legendText}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Calendar Section */}
        <View style={styles.calendarCard}>
          {/* Month Navigation with Year */}
          <View style={styles.monthNavigation}>
            <TouchableOpacity onPress={previousMonth} style={styles.navButton}>
              <Ionicons name="chevron-back" size={20} color="#64748B" />
            </TouchableOpacity>
            <View style={styles.monthYearContainer}>
              <Text style={styles.monthText}>{months[selectedMonth.getMonth()]}</Text>
              <Text style={styles.yearText}>{selectedMonth.getFullYear()}</Text>
            </View>
            <TouchableOpacity onPress={nextMonth} style={styles.navButton}>
              <Ionicons name="chevron-forward" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Days of Week */}
          <View style={styles.daysOfWeekRow}>
            {daysOfWeek.map((day, index) => (
              <View key={index} style={styles.dayOfWeekCell}>
                <Text style={styles.dayOfWeekText}>{day}</Text>
              </View>
            ))}
          </View>

          {/* Calendar Grid */}
          <View style={styles.calendarGrid}>
            {calendarDays.map((dayObj, index) => (
              <TouchableOpacity
                key={index}
                style={styles.calendarDay}
                onPress={() => handleDayClick(dayObj)}
                activeOpacity={dayObj.isFuture ? 1 : 0.7}
                disabled={dayObj.isFuture}
              >
                <Text style={[
                  styles.calendarDayText,
                  !dayObj.isCurrentMonth && styles.otherMonthDay,
                  dayObj.isFuture && styles.futureDayText
                ]}>
                  {dayObj.day}
                </Text>
                {dayObj.isCurrentMonth && dayObj.status && !dayObj.isFuture && (
                  <Text style={[styles.statusCodeText, { color: getStatusColor(dayObj.status) }]}>
                    {getStatusCode(dayObj.status)}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Statistics Boxes Section - 9 Boxes in 3 Rows */}
        <View style={styles.statsContainer}>
          {/* First Row - 3 boxes */}
          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: statsCards[0].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[0].label}</Text>
              <Text style={styles.statValue}>{statsCards[0].value}</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: statsCards[1].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[1].label}</Text>
              <Text style={styles.statValue}>{statsCards[1].value}</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: statsCards[2].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[2].label}</Text>
              <Text style={styles.statValue}>{statsCards[2].value}</Text>
            </View>
          </View>

          {/* Second Row - 3 boxes */}
          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: statsCards[3].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[3].label}</Text>
              <Text style={styles.statValue}>{statsCards[3].value}</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: statsCards[4].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[4].label}</Text>
              <Text style={styles.statValue}>{statsCards[4].value}</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: statsCards[5].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[5].label}</Text>
              <Text style={styles.statValue}>{statsCards[5].value}</Text>
            </View>
          </View>

          {/* Third Row - 3 boxes */}
          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: statsCards[6].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[6].label}</Text>
              <Text style={styles.statValue}>{statsCards[6].value}</Text>
            </View>

            <View style={[styles.statBox, { backgroundColor: statsCards[7].bgColor }]}>
              <Text style={styles.statLabel}>{statsCards[7].label}</Text>
              <Text style={styles.statValue}>{statsCards[7].value}</Text>
            </View>
            <View style={{ flex: 1, minWidth: '30%', maxWidth: '31%', aspectRatio: 1.1 }} />
          </View>
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Day Detail Popup */}
      <Modal
        visible={detailPopupVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailPopupVisible(false)}
      >
        <View style={styles.popupOverlay}>
          <View style={styles.popupContent}>
            {selectedDayData && (
              <>
                {/* Header */}
                <View style={styles.popupHeader}>
                  <View>
                    <Text style={styles.popupDate}>{selectedDayData.date}</Text>
                    <Text style={styles.popupDay}>{selectedDayData.dayOfWeek}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setDetailPopupVisible(false)}>
                    <Ionicons name="close-circle" size={32} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                {/* Status Badge */}
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(selectedDayData.status) }]}>
                  <Text style={styles.statusBadgeText}>
                    {getStatusLabel(selectedDayData.status)}
                  </Text>
                </View>

                {/* Attendance Details */}
                {selectedDayData.status !== 'weekend' && selectedDayData.status !== 'holiday' && selectedDayData.status !== 'publicHoliday' ? (
                  <View style={styles.detailsSection}>
                    {/* Only show Type if it's WFH or Leave */}
                    {(['casualLeave', 'sickLeave', 'lop', 'wfh', 'halfDayCL', 'halfDaySL', 'halfDayLOP'].includes(selectedDayData.status)) && (
                      <View style={styles.detailRow}>
                        <View style={styles.detailIconBox}>
                          <Ionicons name="calendar-outline" size={18} color={getStatusColor(selectedDayData.status)} />
                        </View>
                        <View style={styles.detailTextBox}>
                          <Text style={styles.detailLabel}>Type</Text>
                          <Text style={styles.detailValue}>{getStatusLabel(selectedDayData.status)}</Text>
                        </View>
                      </View>
                    )}

                    <View style={styles.detailRow}>
                      <View style={styles.detailIconBox}>
                        <Ionicons name="log-in-outline" size={18} color="#10B981" />
                      </View>
                      <View style={styles.detailTextBox}>
                        <Text style={styles.detailLabel}>Check In</Text>
                        <Text style={styles.detailValue}>{selectedDayData.checkIn}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailIconBox}>
                        <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                      </View>
                      <View style={styles.detailTextBox}>
                        <Text style={styles.detailLabel}>Check Out</Text>
                        <Text style={styles.detailValue}>{selectedDayData.checkOut}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailIconBox}>
                        <Ionicons name="time-outline" size={18} color="#3B82F6" />
                      </View>
                      <View style={styles.detailTextBox}>
                        <Text style={styles.detailLabel}>Total Hours</Text>
                        <Text style={styles.detailValue}>{selectedDayData.totalHours}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailIconBox}>
                        <Ionicons name="hourglass-outline" size={18} color="#F97316" />
                      </View>
                      <View style={styles.detailTextBox}>
                        <Text style={styles.detailLabel}>Permission</Text>
                        <Text style={styles.detailValue}>{selectedDayData.permission}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailIconBox}>
                        <Ionicons name="briefcase-outline" size={18} color="#8B5CF6" />
                      </View>
                      <View style={styles.detailTextBox}>
                        <Text style={styles.detailLabel}>Overtime (OT)</Text>
                        <Text style={styles.detailValue}>{selectedDayData.overtime}</Text>
                      </View>
                    </View>


                  </View>
                ) : (
                  <View style={styles.specialDaySection}>
                    <Ionicons
                      name={selectedDayData.status === 'weekend' ? 'sunny' : 'gift'}
                      size={48}
                      color={selectedDayData.status === 'weekend' ? '#8B5CF6' : '#EC4899'}
                    />
                    {selectedDayData.holidayName && (
                      <Text style={styles.specialDayTitle}>{selectedDayData.holidayName}</Text>
                    )}
                    <Text style={styles.specialDayMessage}>{selectedDayData.message}</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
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
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTitle: {
    fontSize: width * 0.05,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  overviewHeader: {
    paddingHorizontal: width * 0.05,
    marginBottom: height * 0.015,
  },
  overviewTitle: {
    fontSize: width * 0.042,
    fontWeight: '600',
    color: '#64748B',
  },
  legendContainer: {
    paddingHorizontal: width * 0.05,
    marginBottom: height * 0.010,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: width * 0.028,
    color: '#64748B',
    fontWeight: '500',
  },
  calendarCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: width * 0.05,
    borderRadius: 20,
    padding: width * 0.04,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: height * 0.02,
  },
  monthNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: height * 0.02,
  },
  navButton: {
    padding: 8,
  },
  monthYearContainer: {
    alignItems: 'center',
  },
  monthText: {
    fontSize: width * 0.045,
    fontWeight: '600',
    color: '#1F2937',
  },
  yearText: {
    fontSize: width * 0.035,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  daysOfWeekRow: {
    flexDirection: 'row',
    marginBottom: height * 0.015,
  },
  dayOfWeekCell: {
    flex: 1,
    alignItems: 'center',
  },
  dayOfWeekText: {
    fontSize: width * 0.032,
    color: '#94A3B8',
    fontWeight: '500',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDay: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  calendarDayText: {
    fontSize: width * 0.035,
    color: '#1F2937',
    fontWeight: '500',
  },
  otherMonthDay: {
    color: '#CBD5E1',
  },
  futureDayText: {
    color: '#E5E7EB',
    fontWeight: '400',
  },
  statusCodeText: {
    marginTop: 2,
    fontSize: width * 0.023,
    fontWeight: '700',
  },
  statsContainer: {
    paddingHorizontal: width * 0.05,
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  statBox: {
    flex: 1,
    minWidth: '30%',
    maxWidth: '31%',
    aspectRatio: 1.1,
    borderRadius: 16,
    padding: 12,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statLabel: {
    fontSize: width * 0.028,
    color: '#FFFFFF',
    fontWeight: '600',
    opacity: 0.95,
  },
  statValue: {
    fontSize: width * 0.09,
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginTop: 4,
  },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  popupContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    width: width * 0.90,
    maxHeight: height * 0.80,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  popupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  popupDate: {
    fontSize: width * 0.044,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  popupDay: {
    fontSize: width * 0.03,
    color: '#64748B',
    fontWeight: '500',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 12,
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontSize: width * 0.03,
    fontWeight: 'bold',
  },
  detailsSection: {
    gap: 3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    gap: 8,
  },
  detailIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailTextBox: {
    flex: 1,
  },
  detailLabel: {
    fontSize: width * 0.028,
    color: '#64748B',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: width * 0.036,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  leaveSection: {
    marginTop: 6,
  },
  leaveCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  leaveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#BFDBFE',
  },
  leaveType: {
    fontSize: width * 0.042,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  leaveDetailRow: {
    marginBottom: 8,
  },
  leaveDetailLabel: {
    fontSize: width * 0.028,
    color: '#64748B',
    marginBottom: 2,
  },
  leaveDetailValue: {
    fontSize: width * 0.034,
    fontWeight: '600',
    color: '#1F2937',
  },
  leaveStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  leaveStatusText: {
    fontSize: width * 0.03,
    fontWeight: 'bold',
    color: '#10B981',
  },
  specialDaySection: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  specialDayTitle: {
    fontSize: width * 0.042,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 10,
    marginBottom: 5,
  },
  specialDayMessage: {
    fontSize: width * 0.033,
    color: '#64748B',
    textAlign: 'center',
  },
});
