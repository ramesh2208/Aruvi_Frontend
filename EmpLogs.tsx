import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { API_URL } from '@/constants/Config';
import { useAuth } from '@/contexts/AuthContext';

const { width, height } = Dimensions.get('window');

export default function AttendanceReportScreen() {
  const router = useRouter();
  const { userData, appTheme } = useAuth() as any;
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [detailsMonthIndex, setDetailsMonthIndex] = useState(new Date().getMonth());
  const [yearDropdownVisible, setYearDropdownVisible] = useState(false);
  const [monthDropdownVisible, setMonthDropdownVisible] = useState(false);
  const [monthLogs, setMonthLogs] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // State for Search
  const [searchQuery, setSearchQuery] = useState('');

  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [attendanceLogs, setAttendanceLogs] = useState<any[]>([]); // New state for calendar data
  const [permissionLogs, setPermissionLogs] = useState<any[]>([]); // New state for permission data
  const [otLogs, setOtLogs] = useState<any[]>([]); // New state for OT data
  const [selectedDayData, setSelectedDayData] = useState<any>(null);
  const [dayDetailVisible, setDayDetailVisible] = useState(false);

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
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
      case 'halfDayCL': return '0.5 Casual leave';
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

  const mapStatusToLeaveLabel = (dbStatus: string): string => {
    if (!dbStatus) return '';
    const s = dbStatus.trim().toUpperCase();
    if (s === 'CL' || s === 'CASUAL LEAVE') return 'Casual Leave';
    if (s === 'SL' || s === 'SICK LEAVE') return 'Sick Leave';
    if (s === '0.5CL' || s === '0.5/CL') return '0.5 Casual Leave';
    if (s === '0.5SL' || s === '0.5/SL') return '0.5 Sick Leave';
    if (s === 'LOP' || s === 'LOSS OF PAY') return 'LOP';
    if (s === '0.5LOP') return '0.5 LOP';
    if (s === 'WFH' || s === 'WORK FROM HOME') return 'WFH';
    if (s === 'CO' || s === 'COMP OFF') return 'Comp-off';
    return '';
  };

  const normalizeDate = (d: any) => {
    if (!d) return '';
    try {
      if (typeof d === 'string' && d.includes('-') && d.split('-')[1]?.length === 3) {
        const parts = d.split('-');
        const monthStr = parts[1].charAt(0).toUpperCase() + parts[1].slice(1).toLowerCase();
        const monthsMap: any = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
        if (monthsMap[monthStr]) {
          return `${parts[2]}-${String(monthsMap[monthStr]).padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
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
    const dayStr = `${selectedYear}-${String(detailsMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    // 1. Check holidays
    const isHoliday = holidays.some(h => normalizeDate(h.Office_Holiday_Date) === dayStr);
    if (isHoliday) return 'holiday';

    // 2. Check logs (from check_in table via attendance-month)
    const log = attendanceLogs.find(l => normalizeDate(l.t_date) === dayStr);
    const perm = monthPermissions?.find(p => (normalizeDate(p.date) === dayStr || normalizeDate(p.creation_date) === dayStr) && p.status === 'Approved');

    if (log) {
      return mapDbStatusToUi(log.status, log);
    }
    
    const date = new Date(selectedYear, detailsMonthIndex, day);
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) return 'weekend';

    if (perm) {
      return 'present'; // Showing present when they had approved permission but no explicit check-in/out
    }

    return null;
  };

  const getDaysInMonth = (month: number, year: number) => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // Monday is 0, Sunday is 6
    return { daysInMonth, startingDayOfWeek };
  };

  const generateCalendarDays = (month: number, year: number) => {
    const days = [];
    const { daysInMonth, startingDayOfWeek } = getDaysInMonth(month, year);
    const prevMonthDays = new Date(year, month, 0).getDate();

    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      days.push({ day: prevMonthDays - i, isCurrentMonth: false, isPrevMonth: true });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 1; i <= daysInMonth; i++) {
      const checkDate = new Date(year, month, i);
      const isFuture = checkDate > today;
      const status = isFuture ? null : getAttendanceStatus(i);
      days.push({
        day: i,
        isCurrentMonth: true,
        status,
        isFuture
      });
    }

    const remainingDays = 42 - days.length; // Ensure 6 rows (6 * 7 = 42 cells)
    for (let i = 1; i <= remainingDays; i++) {
      days.push({ day: i, isCurrentMonth: false, isNextMonth: true });
    }

    return days;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present': return '#10B981';
      case 'pending': return '#F59E0B'; // Orange/Amber
      case 'lessThan4': return '#F59E0B'; // Orange/Amber
      case 'absent': return '#F97316';
      case 'casualLeave': return '#EF4444';
      case 'halfDayCL': return '#EF4444'; // Red
      case 'halfDaySL': return '#3B82F6'; // Blue
      case 'halfDayLOP': return '#00ff0d'; // Green
      case 'sickLeave': return '#3B82F6';
      case 'holiday': return '#8B5CF6';
      case 'wfh': return '#aedb27';
      case 'compOff': return '#1aa7bd';
      case 'lop': return '#00ff0d';
      case 'weekend': return '#64748B';
      default: return '#94A3B8'; // For future dates or unknown
    }
  };

  const getDayDetails = (day: number) => {
    const dayStr = `${selectedYear}-${String(detailsMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const log = attendanceLogs.find(l => normalizeDate(l.t_date) === dayStr);
    const perm = monthPermissions?.find(p => (normalizeDate(p.date) === dayStr || normalizeDate(p.creation_date) === dayStr) && p.status === 'Approved');
    const dateObj = new Date(selectedYear, detailsMonthIndex, day);
    const dateTitle = `${day} ${monthNames[detailsMonthIndex]} ${selectedYear}`;
    const dayName = daysOfWeek[dateObj.getDay() === 0 ? 6 : dateObj.getDay() - 1]; // Adjust for Monday-start week

    const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
    const isHoliday = holidays.some(h => normalizeDate(h.Office_Holiday_Date) === dayStr);

    let statusUi = 'absent';
    if (isHoliday) statusUi = 'holiday';
    else if (isWeekend) statusUi = 'weekend';
    else if (log) statusUi = mapDbStatusToUi(log.status, log);
    
    // If they have an approved permission but no attendance log, or log is absent:
    if (perm && (!log || statusUi === 'absent')) {
      statusUi = 'present'; // Can consider them present if they have permission etc., or leave as is.
    }

    let checkInVal = log?.in_time || '--:--';
    let checkOutVal = log?.out_time || '--:--';
    let hoursVal = log?.Total_hours ? log.Total_hours.replace(':', 'h ') + 'm' : '0h 0m';

    if (perm) {
      // Append permission info
      hoursVal += ` (+ Permission: ${perm.f_time} to ${perm.t_time})`;
    }

    return {
      date: dateTitle,
      dayOfWeek: dayName,
      status: log ? mapDbStatusToUi(log.status, log) : statusUi,
      checkIn: checkInVal,
      checkOut: checkOutVal,
      totalHours: hoursVal,
      leaveTypeLabel: log ? mapStatusToLeaveLabel(log.status) : '',
    };
  };

  const handleDayClick = (dayObj: any) => {
    if (dayObj.isCurrentMonth && !dayObj.isFuture) {
      const details = getDayDetails(dayObj.day);
      setSelectedDayData(details);
      setDayDetailVisible(true);
    }
  };

  useEffect(() => {
    fetchAttendanceLogs();
    fetchHolidays();
  }, []);

  const fetchHolidays = async () => {
    try {
      const response = await fetch(`${API_URL}/holidays`);
      const data = await response.json();
      setHolidays(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching holidays:', error);
    }
  };

  const fetchAttendanceLogs = async () => {
    try {
      let url = `${API_URL}/admin/attendance-logs`;
      if (!userData?.is_global_admin) {
        url += `?manager_id=${userData?.user_id}`;
      }
      const response = await fetch(url);
      const data = await response.json();
      setEmployees(data);
    } catch (error) {
      console.error('Error fetching logs:', error);
      Alert.alert('Error', 'Failed to fetch attendance logs');
    } finally {
      setLoading(false);
    }
  };

  // Fetch month-wise details for the selected employee
  useEffect(() => {
    if (detailsVisible && selectedEmployee) { // Using detailsVisible as detailsModalVisible
      fetchMonthDetails();
    }
  }, [detailsVisible, selectedEmployee, detailsMonthIndex, selectedYear]);

  const [monthPermissions, setMonthPermissions] = useState<any[]>([]);
  const fetchMonthDetails = async () => {
    if (!detailsVisible || !selectedEmployee) return;
    setDetailsLoading(true);
    try {
      const m = detailsMonthIndex + 1;
      
      const [attRes, permRes, otRes] = await Promise.all([
        fetch(`${API_URL}/attendance-month/${selectedEmployee.empId}?month=${m}&year=${selectedYear}`),
        fetch(`${API_URL}/permission-history/${selectedEmployee.empId}`),
        fetch(`${API_URL}/ot-history/${selectedEmployee.empId}`)
      ]);
      
      const attData = attRes.ok ? await attRes.json() : [];
      const permData = permRes.ok ? await permRes.json() : [];
      const otData = otRes.ok ? await otRes.json() : [];

      setAttendanceLogs(Array.isArray(attData) ? attData : []);
      setMonthPermissions(Array.isArray(permData) ? permData : []);
      setOtLogs(Array.isArray(otData) ? otData : []);
    } catch (error) {
      console.error('Error fetching month details:', error);
    } finally {
      setDetailsLoading(false);
    }
  };

  // Filter Logic based on search query
  const filteredEmployees = employees.filter(employee => {
    const query = searchQuery.toLowerCase();
    return employee.name.toLowerCase().includes(query) ||
      employee.empId.toLowerCase().includes(query);
  });

  // Months array
  const months = [
    { id: 0, name: 'January', short: 'Jan' },
    { id: 1, name: 'February', short: 'Feb' },
    { id: 2, name: 'March', short: 'Mar' },
    { id: 3, name: 'April', short: 'Apr' },
    { id: 4, name: 'May', short: 'May' },
    { id: 5, name: 'June', short: 'Jun' },
    { id: 6, name: 'July', short: 'Jul' },
    { id: 7, name: 'August', short: 'Aug' },
    { id: 8, name: 'September', short: 'Sep' },
    { id: 9, name: 'October', short: 'Oct' },
    { id: 10, name: 'November', short: 'Nov' },
    { id: 11, name: 'December', short: 'Dec' }
  ];

  // Years array
  const years = Array.from({ length: 11 }, (_, i) => 2020 + i);

  // Generate attendance details for a month using real data
  const generateAttendanceDetails = (monthIndex: number) => {
    const daysInCurrentMonth = new Date(selectedYear, monthIndex + 1, 0).getDate();
    const details = [];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const normalizeDate = (d: any) => {
      if (!d) return '';
      try {
        if (typeof d === 'string' && d.includes('-') && d.split('-')[1]?.length === 3) {
          // Handle DD-Mon-YYYY
          const parts = d.split('-');
          const months: any = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
          return `${parts[2]}-${String(months[parts[1]] + 1).padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
        const date = new Date(d);
        if (isNaN(date.getTime())) return d;
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      } catch {
        return d;
      }
    };

    for (let day = 1; day <= daysInCurrentMonth; day++) {
      const date = new Date(selectedYear, monthIndex, day);
      const dayName = dayNames[date.getDay()];
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      const dayStr = `${selectedYear}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

      // Check Holiday log first
      const isHoliday = holidays.some(h => normalizeDate(h.Office_Holiday_Date) === dayStr);
      const log = monthLogs.find(l => normalizeDate(l.t_date) === dayStr);

      let status, checkIn, checkOut, totalHours;

      if (log) {
        if (log.status === 'P') {
          if (!log.out_time || log.out_time === '00:00:00' || log.out_time === '--:--') {
            status = 'Pending';
          } else {
            status = 'Present';
          }
        } else if (log.status === 'LT4') {
          status = 'less than 4 hours';
        } else if (log.status === 'CL') {
          status = 'Casual Leave';
        } else if (log.status === '0.5CL' || log.status === '0.5/CL') {
          status = '0.5 CL';
        } else if (log.status === '0.5LOP') {
          status = '0.5 LOP';
        } else if (log.status === 'SL') {
          status = 'Sick Leave';
        } else if (log.status === 'H') {
          status = 'Holiday';
        } else {
          status = log.status;
        }
        checkIn = log.in_time || '--:--';
        checkOut = log.out_time || '--:--';
        totalHours = log.Total_hours ? log.Total_hours.replace(':', 'h ') + 'm' : '00hr';
      } else if (isHoliday) {
        status = 'Holiday';
        checkIn = '--:--';
        checkOut = '--:--';
        totalHours = '00hr';
      } else {
        if (isWeekend) {
          status = 'Weekend';
          checkIn = '--:--';
          checkOut = '--:--';
          totalHours = '00hr';
        } else {
          // Check if it's a future date
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          if (date > today) {
            status = 'Scheduled';
          } else {
            status = 'Absent';
          }
          checkIn = '--:--';
          checkOut = '--:--';
          totalHours = '00hr';
        }
      }

      details.push({
        id: day,
        date: `${dayName} ${day} ${months[monthIndex].name} ${selectedYear}`,
        status,
        checkIn,
        checkOut,
        totalHours
      });
    }

    return details;
  };

  const handleEmployeeClick = (employee: any) => {
    setSelectedEmployee(employee);
    setDetailsVisible(true);
  };

  const handleBackFromDetails = () => {
    setDetailsVisible(false);
    setSelectedEmployee(null);
  };

  const getStatusBgColor = (status: string) => {
    const s = status.toLowerCase();
    switch (s) {
      case 'present': return '#D1FAE5';
      case 'absent': return '#FEE2E2';
      case 'casual leave': return '#DBEAFE';
      case 'sick leave': return '#FFEDD5';
      case 'weekend': return '#EDE9FE';
      default: return '#F3F4F6';
    }
  };

  const getInitials = (name: string) => {
    const names = name.split(' ');
    return names.map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const attendanceDetails = generateAttendanceDetails(detailsMonthIndex);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: appTheme?.bodyColor || '#F8FAFC' }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Header with Back Button */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Attendance Report</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Universal Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <Ionicons name="search" size={15} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or ID..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#CBD5E1" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Employee List - Scrollable */}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {filteredEmployees.length > 0 ? (
          filteredEmployees.map((employee) => (
            <TouchableOpacity
              key={employee.id}
              style={[
                styles.employeeCard,
                { borderLeftColor: getStatusColor(employee.status) } // NEW: Dynamic Left Border
              ]}
              onPress={() => handleEmployeeClick(employee)}
              activeOpacity={0.7}
            >
              {/* Profile Circle with Initials - Made smaller and moved left */}
              <View style={styles.profileCircle}>
                <Text style={styles.profileInitials}>{getInitials(employee.name)}</Text>
              </View>

              {/* Employee Details */}
              <View style={styles.employeeContent}>
                {/* Name and Status Row */}
                <View style={styles.nameRow}>
                  <Text style={styles.employeeName}>{employee.name}</Text>
                  <View style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusBgColor(employee.status) }
                  ]}>
                    <Text style={[
                      styles.statusBadgeText,
                      { color: getStatusColor(employee.status) }
                    ]}>
                      {employee.status === 'LT4' ? 'less than 4 hours' : employee.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.empId}>Emp ID: {employee.empId}</Text>

                {/* Time Details */}
                <View style={styles.timeDetailsContainer}>
                  <View style={styles.timeDetail}>
                    <Text style={styles.timeLabel}>In Time</Text>
                    <Text style={styles.timeValue}>{employee.inTime}</Text>
                  </View>

                  <View style={styles.timeDivider} />

                  <View style={styles.timeDetail}>
                    <Text style={styles.timeLabel}>Out Time</Text>
                    <Text style={styles.timeValue}>{employee.outTime}</Text>
                  </View>

                  <View style={styles.timeDivider} />

                  <View style={styles.timeDetail}>
                    <Text style={styles.timeLabel}>Total Hours</Text>
                    <Text style={styles.timeValue}>{employee.totalHours}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.noResultContainer}>
            <Ionicons name="person-outline" size={48} color="#CBD5E1" />
            <Text style={styles.noResultText}>No employees found</Text>
            <Text style={styles.noResultSubText}>Try searching with a different name or ID</Text>
          </View>
        )}
      </ScrollView>

      {/* Attendance Details Modal */}
      <Modal
        visible={detailsVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleBackFromDetails}
      >
        <SafeAreaView style={styles.detailsContainer}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

          {/* Details Header */}
          <View style={styles.detailsHeader}>
            <TouchableOpacity
              onPress={handleBackFromDetails}
              style={styles.backButtonDetails}
            >
              <Ionicons name="chevron-back" size={24} color="#1F2937" />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.detailsHeaderTitle}>
                {selectedEmployee?.name || 'Employee Details'}
              </Text>
              <Text style={styles.detailsHeaderSubtitle}>
                {selectedEmployee?.empId || ''}
              </Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          {/* Year and Month Dropdowns */}
          <View style={{ zIndex: 1000 }}>
            <View style={styles.filterContainer}>
              {/* Year Dropdown */}
              <View style={[styles.dropdownWrapper, { zIndex: yearDropdownVisible ? 2000 : 1000 }]}>
                <TouchableOpacity
                  style={styles.dropdownButton}
                  onPress={() => {
                    setYearDropdownVisible(!yearDropdownVisible);
                    setMonthDropdownVisible(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="calendar-outline" size={20} color="#8B5CF6" />
                  <Text style={styles.dropdownButtonText}>{selectedYear}</Text>
                  <Ionicons
                    name={yearDropdownVisible ? "chevron-up" : "chevron-down"}
                    size={18}
                    color="#64748B"
                  />
                </TouchableOpacity>

                {yearDropdownVisible && (
                  <View style={styles.dropdownMenu}>
                    <ScrollView
                      style={styles.dropdownScroll}
                      nestedScrollEnabled={true}
                      showsVerticalScrollIndicator={false}
                    >
                      {years.map((year) => (
                        <TouchableOpacity
                          key={year}
                          style={[
                            styles.dropdownItem,
                            selectedYear === year && styles.dropdownItemActive
                          ]}
                          onPress={() => {
                            setSelectedYear(year);
                            setYearDropdownVisible(false);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={[
                            styles.dropdownItemText,
                            selectedYear === year && styles.dropdownItemTextActive
                          ]}>
                            {year}
                          </Text>
                          {selectedYear === year && (
                            <Ionicons name="checkmark" size={20} color="#8B5CF6" />
                          )}
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Month Dropdown */}
              <View style={[styles.dropdownWrapper, { zIndex: monthDropdownVisible ? 2000 : 1000 }]}>
                <TouchableOpacity
                  style={styles.dropdownButton}
                  onPress={() => {
                    setMonthDropdownVisible(!monthDropdownVisible);
                    setYearDropdownVisible(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="calendar" size={20} color="#3B82F6" />
                  <Text style={styles.dropdownButtonText}>{months[detailsMonthIndex].name}</Text>
                  <Ionicons
                    name={monthDropdownVisible ? "chevron-up" : "chevron-down"}
                    size={18}
                    color="#64748B"
                  />
                </TouchableOpacity>

                {monthDropdownVisible && (
                  <View style={styles.dropdownMenu}>
                    <ScrollView
                      style={styles.dropdownScroll}
                      nestedScrollEnabled={true}
                      showsVerticalScrollIndicator={false}
                    >
                      {months.map((month) => (
                        <TouchableOpacity
                          key={month.id}
                          style={[
                            styles.dropdownItem,
                            detailsMonthIndex === month.id && styles.dropdownItemActive
                          ]}
                          onPress={() => {
                            setDetailsMonthIndex(month.id);
                            setMonthDropdownVisible(false);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={[
                            styles.dropdownItemText,
                            detailsMonthIndex === month.id && styles.dropdownItemTextActive
                          ]}>
                            {month.name}
                          </Text>
                          {detailsMonthIndex === month.id && (
                            <Ionicons name="checkmark" size={20} color="#3B82F6" />
                          )}
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Overlay for closing dropdowns */}
          {(yearDropdownVisible || monthDropdownVisible) && (
            <TouchableOpacity
              style={styles.dropdownOverlay}
              activeOpacity={1}
              onPress={() => {
                setYearDropdownVisible(false);
                setMonthDropdownVisible(false);
              }}
            />
          )}

          {/* Stats Legend */}
          <View style={styles.legendContainerInside}>
            <View style={styles.legendRowInside}>
              {legendItems.map((item, index) => (
                <View key={index} style={styles.legendItemInside}>
                  <View style={[styles.legendDotInside, { backgroundColor: item.color }]} />
                  <Text style={styles.legendTextInside}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Calendar or Loading */}
          {detailsLoading ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#8B5CF6" />
              <Text style={{ marginTop: 10, color: '#64748B' }}>Fetching records...</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={styles.calendarCardInModal}>
                <View style={styles.daysOfWeekRowInside}>
                  {daysOfWeek.map((day, index) => (
                    <View key={index} style={styles.dayOfWeekCellInside}>
                      <Text style={styles.dayOfWeekTextInside}>{day}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.calendarGridInside}>
                  {generateCalendarDays(detailsMonthIndex, selectedYear).map((dayObj, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.calendarDayInside}
                      onPress={() => handleDayClick(dayObj)}
                      activeOpacity={dayObj.isFuture ? 1 : 0.7}
                      disabled={dayObj.isFuture || !dayObj.isCurrentMonth}
                    >
                      <Text style={[
                        styles.calendarDayTextInside,
                        !dayObj.isCurrentMonth && styles.otherMonthDayInside,
                        dayObj.isFuture && styles.futureDayTextInside
                      ]}>
                        {dayObj.day}
                      </Text>
                      {dayObj.isCurrentMonth && dayObj.status && !dayObj.isFuture && (
                        <Text style={[styles.statusCodeTextInside, { color: getStatusColor(dayObj.status) }]}>
                          {getStatusCode(dayObj.status)}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>

      {/* Internal Day Detail Popup */}
      <Modal
        visible={dayDetailVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDayDetailVisible(false)}
      >
        <View style={styles.popupOverlayInside}>
          <View style={styles.popupContentInside}>
            {selectedDayData && (
              <>
                <View style={styles.popupHeaderInside}>
                  <View>
                    <Text style={styles.popupDateInside}>{selectedDayData.date}</Text>
                    <Text style={styles.popupDayInside}>{selectedDayData.dayOfWeek}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setDayDetailVisible(false)}>
                    <Ionicons name="close-circle" size={32} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                <View style={[styles.statusBadgeInside, { backgroundColor: getStatusColor(selectedDayData.status) }]}>
                  <Text style={styles.statusBadgeTextInside}>
                    {getStatusLabel(selectedDayData.status)}
                  </Text>
                </View>

                <View style={styles.detailsSectionInside}>
                  <View style={styles.detailRowInside}>
                    <View style={styles.detailIconBoxInside}><Ionicons name="log-in-outline" size={18} color="#10B981" /></View>
                    <View style={styles.detailTextBoxInside}>
                      <Text style={styles.detailLabelInside}>Check In</Text>
                      <Text style={styles.detailValueInside}>{selectedDayData.checkIn}</Text>
                    </View>
                  </View>
                  <View style={styles.detailRowInside}>
                    <View style={styles.detailIconBoxInside}><Ionicons name="log-out-outline" size={18} color="#EF4444" /></View>
                    <View style={styles.detailTextBoxInside}>
                      <Text style={styles.detailLabelInside}>Check Out</Text>
                      <Text style={styles.detailValueInside}>{selectedDayData.checkOut}</Text>
                    </View>
                  </View>
                  <View style={styles.detailRowInside}>
                    <View style={styles.detailIconBoxInside}><Ionicons name="time-outline" size={18} color="#3B82F6" /></View>
                    <View style={styles.detailTextBoxInside}>
                      <Text style={styles.detailLabelInside}>Total Hours</Text>
                      <Text style={styles.detailValueInside}>{selectedDayData.totalHours}</Text>
                    </View>
                  </View>
                  {selectedDayData.leaveTypeLabel ? (
                    <View style={styles.detailRowInside}>
                      <View style={styles.detailIconBoxInside}><Ionicons name="calendar-outline" size={18} color="#8B5CF6" /></View>
                      <View style={styles.detailTextBoxInside}>
                        <Text style={styles.detailLabelInside}>Leave Type</Text>
                        <Text style={styles.detailValueInside}>{selectedDayData.leaveTypeLabel}</Text>
                      </View>
                    </View>
                  ) : null}
                </View>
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
    fontSize: width * 0.05,
    fontWeight: 'bold',
    color: '#1F2937',
  },

  // Search Styles
  searchContainer: {
    paddingHorizontal: width * 0.05,
    paddingVertical: height * 0.015,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: width * 0.038,
    color: '#1F2937',
    padding: 0,
    height: 24,
  },
  noResultContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: height * 0.1,
  },
  noResultText: {
    fontSize: width * 0.045,
    fontWeight: 'bold',
    color: '#64748B',
    marginTop: 16,
  },
  noResultSubText: {
    fontSize: width * 0.032,
    color: '#94A3B8',
    marginTop: 4,
  },

  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: width * 0.05,
    paddingBottom: height * 0.1,
  },

  // Employee Card - MODIFIED FOR NEW DESIGN
  employeeCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 12, // Added horizontal padding
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
    // borderWidth: 1,
    // borderColor: '#F3F4F6',
    // NEW: Status Strip
    // borderLeftWidth: 5, 
    // borderLeftColor: '#10B981', // Default color, overridden dynamically
  },
  // Profile Circle - SMALLER & LEFT ALIGNED
  profileCircle: {
    width: 36, // Reduced from 45
    height: 36, // Reduced from 45
    borderRadius: 18, // Half of width
    backgroundColor: '#8B5CF6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10, // Reduced from 12 to move text closer
  },
  profileInitials: {
    fontSize: width * 0.035, // Reduced font size slightly
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  employeeContent: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  employeeName: {
    fontSize: width * 0.04,
    fontWeight: 'bold',
    color: '#1F2937',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: width * 0.026,
    fontWeight: '600',
  },
  empId: {
    fontSize: width * 0.03,
    color: '#64748B',
    marginBottom: 10,
  },
  timeDetailsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9', // Darker grey for contrast
    borderRadius: 8,
    padding: 8,
  },
  timeDetail: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#CBD5E1',
  },
  timeLabel: {
    fontSize: width * 0.028,
    color: '#64748B',
    marginBottom: 2,
    textAlign: 'center',
  },
  timeValue: {
    fontSize: width * 0.032,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
  },

  // Attendance Details Modal Styles
  detailsContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  detailsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: width * 0.05,
    paddingVertical: height * 0.02,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButtonDetails: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailsHeaderTitle: {
    fontSize: width * 0.045,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  detailsHeaderSubtitle: {
    fontSize: width * 0.032,
    color: '#64748B',
    marginTop: 2,
  },

  filterContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: width * 0.05,
    paddingVertical: height * 0.015,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    zIndex: 1000,
  },
  dropdownWrapper: {
    flex: 1,
    zIndex: 1000,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
    zIndex: 1001,
  },
  dropdownButtonText: {
    fontSize: width * 0.038,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  dropdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    zIndex: 500,
  },
  dropdownMenu: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 15,
    zIndex: 2500,
    maxHeight: height * 0.35,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dropdownScroll: {
    maxHeight: height * 0.35,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  dropdownItemActive: {
    backgroundColor: '#F5F3FF',
  },
  dropdownItemText: {
    fontSize: width * 0.038,
    color: '#4B5563',
    fontWeight: '500',
  },
  dropdownItemTextActive: {
    color: '#8B5CF6',
    fontWeight: '700',
  },

  detailsList: {
    flex: 1,
    paddingHorizontal: width * 0.05,
    paddingTop: height * 0.01,
    zIndex: 1,
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  dateStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  detailDate: {
    fontSize: width * 0.036,
    color: '#64748B',
    fontWeight: '500',
    flex: 1,
  },
  statusBadgeSmall: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusTextSmall: {
    fontSize: width * 0.028,
    fontWeight: 'bold',
  },
  timeDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
  },
  timeDetailBox: {
    flex: 1,
    alignItems: 'center',
  },
  timeDetailLabel: {
    fontSize: width * 0.03,
    color: '#94A3B8',
    marginBottom: 4,
  },
  // Legend for In-Modal Calendar
  legendContainerInside: {
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  legendRowInside: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  legendItemInside: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  legendDotInside: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendTextInside: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500' as const,
  },
  // Calendar Card in Modal
  calendarCardInModal: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 15,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    marginBottom: 20,
  },
  daysOfWeekRowInside: {
    flexDirection: 'row' as const,
    marginBottom: 10,
  },
  dayOfWeekCellInside: {
    flex: 1,
    alignItems: 'center' as const,
  },
  dayOfWeekTextInside: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600' as const,
  },
  calendarGridInside: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
  },
  calendarDayInside: {
    width: `${(100 / 7).toFixed(4)}%` as any,
    aspectRatio: 0.9,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingVertical: 5,
  },
  calendarDayTextInside: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '600' as const,
  },
  otherMonthDayInside: {
    color: '#CBD5E1',
    opacity: 0.3,
  },
  futureDayTextInside: {
    color: '#E2E8F0',
  },
  statusCodeTextInside: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '800' as const,
  },
  // Popup overlay for day detail
  popupOverlayInside: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: 20,
  },
  popupContentInside: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  popupHeaderInside: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    marginBottom: 20,
  },
  popupDateInside: {
    fontSize: 22,
    fontWeight: 'bold' as const,
    color: '#1F2937',
  },
  popupDayInside: {
    fontSize: 16,
    color: '#64748B',
    marginTop: 2,
  },
  statusBadgeInside: {
    alignSelf: 'flex-start' as const,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 24,
  },
  statusBadgeTextInside: {
    color: '#FFFFFF',
    fontWeight: 'bold' as const,
    fontSize: 14,
  },
  detailsSectionInside: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    gap: 16,
  },
  detailRowInside: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  detailIconBoxInside: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailTextBoxInside: {
    flex: 1,
  },
  detailLabelInside: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500' as const,
  },
  detailValueInside: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '600' as const,
    marginTop: 2,
  },
});
