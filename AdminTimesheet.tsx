import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';

const { width } = Dimensions.get('window');

type RequestStatus = 'approved' | 'pending' | 'rejected';

type ProjectEntry = {
  id: string;
  projectType: string;
  projectName: string;
  activity: string;
  hours: string;
  remarks: string;
  reason: string;
};

type DayRequest = {
  date: number;
  status: RequestStatus;
  hours: string;
  type: string;
  checkIn?: string;
  checkOut?: string;
  projects: ProjectEntry[];
};

type Employee = {
  id: string;
  name: string;
  department: string;
  requests: number;
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const MONTH_COLORS = [
  { gradient: ['#60A5FA', '#2563EB'], bg: '#EFF6FF' }, // Jan
  { gradient: ['#F472B6', '#DB2777'], bg: '#FCE7F3' }, // Feb
  { gradient: ['#34D399', '#059669'], bg: '#D1FAE5' }, // Mar
  { gradient: ['#FBBF24', '#D97706'], bg: '#FEF3C7' }, // Apr
  { gradient: ['#A78BFA', '#7C3AED'], bg: '#F3E8FF' }, // May
  { gradient: ['#22D3EE', '#0891B2'], bg: '#CFFAFE' }, // Jun
  { gradient: ['#F87171', '#DC2626'], bg: '#FEE2E2' }, // Jul
  { gradient: ['#FB923C', '#EA580C'], bg: '#FFEDD5' }, // Aug
  { gradient: ['#2DD4BF', '#0D9488'], bg: '#CCFBF1' }, // Sep
  { gradient: ['#F59E0B', '#B45309'], bg: '#FEF3C7' }, // Oct
  { gradient: ['#818CF8', '#4F46E5'], bg: '#E0E7FF' }, // Nov
  { gradient: ['#38BDF8', '#0284C7'], bg: '#E0F2FE' }, // Dec
];

const ICONS = [
  'snow', 'heart', 'leaf', 'flower', 'rose',
  'partly-sunny', 'flame', 'sunny', 'git-branch',
  'nutrition', 'rainy', 'star'
];

const YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

// Sample data with projects
const SAMPLE_REQUESTS: Record<string, Record<string, DayRequest[]>> = {
  '2026': {
    '0': [ // January
      {
        date: 15,
        status: 'approved',
        hours: '8h',
        type: 'Full Day',
        checkIn: '09:00 AM',
        checkOut: '05:00 PM',
        projects: [
          {
            id: '1',
            projectType: 'Development',
            projectName: 'Mobile App',
            activity: 'UI Implementation',
            hours: '5',
            remarks: 'Completed login screen',
            reason: ''
          },
          {
            id: '2',
            projectType: 'Testing',
            projectName: 'Mobile App',
            activity: 'Bug Fixing',
            hours: '3',
            remarks: 'Fixed navigation issues',
            reason: ''
          }
        ]
      },
      {
        date: 20,
        status: 'pending',
        hours: '4h',
        type: 'Half Day',
        checkIn: '09:00 AM',
        checkOut: '01:00 PM',
        projects: [
          {
            id: '3',
            projectType: 'Meeting',
            projectName: 'Project Alpha',
            activity: 'Client Discussion',
            hours: '4',
            remarks: 'Requirement gathering',
            reason: ''
          }
        ]
      }
    ],
    '1': [ // February
      {
        date: 5,
        status: 'approved',
        hours: '8h',
        type: 'Full Day',
        checkIn: '09:00 AM',
        checkOut: '05:00 PM',
        projects: [
          {
            id: '4',
            projectType: 'Development',
            projectName: 'Web Portal',
            activity: 'Backend API',
            hours: '8',
            remarks: 'REST API development',
            reason: ''
          }
        ]
      }
    ]
  },
  '2025': {
    '11': [ // December
      {
        date: 10,
        status: 'approved',
        hours: '8h',
        type: 'Full Day',
        checkIn: '09:00 AM',
        checkOut: '05:00 PM',
        projects: [
          {
            id: '5',
            projectType: 'Development',
            projectName: 'Dashboard',
            activity: 'Frontend Development',
            hours: '6',
            remarks: 'Chart integration',
            reason: ''
          },
          {
            id: '6',
            projectType: 'Documentation',
            projectName: 'Dashboard',
            activity: 'Technical Docs',
            hours: '2',
            remarks: 'API documentation',
            reason: ''
          }
        ]
      }
    ]
  }
};

// Initial Employee month data (Constant used to initialize state)
const INITIAL_EMPLOYEE_DATA: Record<string, Record<string, Record<string, DayRequest[]>>> = {
  'EMP001': {
    '2026': {
      '0': [ // January 2026
        {
          date: 5,
          status: 'pending',
          hours: '8h',
          type: 'Full Day',
          checkIn: '09:00 AM',
          checkOut: '05:00 PM',
          projects: [
            {
              id: 'e1',
              projectType: 'Development',
              projectName: 'API Gateway',
              activity: 'Microservices',
              hours: '8',
              remarks: 'Service implementation',
              reason: ''
            }
          ]
        },
        {
          date: 10,
          status: 'pending',
          hours: '8h',
          type: 'Full Day',
          checkIn: '09:00 AM',
          checkOut: '05:00 PM',
          projects: [
            {
              id: 'e2',
              projectType: 'Testing',
              projectName: 'API Gateway',
              activity: 'Unit Testing',
              hours: '5',
              remarks: 'Test cases',
              reason: ''
            },
            {
              id: 'e3',
              projectType: 'Documentation',
              projectName: 'API Gateway',
              activity: 'Code Documentation',
              hours: '3',
              remarks: 'Comments and docs',
              reason: ''
            }
          ]
        },
        {
          date: 15,
          status: 'pending',
          hours: '6h',
          type: 'Half Day',
          checkIn: '09:00 AM',
          checkOut: '03:00 PM',
          projects: [
            {
              id: 'e4',
              projectType: 'Meeting',
              projectName: 'Sprint Planning',
              activity: 'Team Discussion',
              hours: '6',
              remarks: 'Sprint 5 planning',
              reason: ''
            }
          ]
        }
      ]
    }
  },
  'EMP002': {
    '2026': {
      '0': [ // January 2026
        {
          date: 8,
          status: 'pending',
          hours: '8h',
          type: 'Full Day',
          checkIn: '09:00 AM',
          checkOut: '05:00 PM',
          projects: [
            {
              id: 'k1',
              projectType: 'Operations',
              projectName: 'Infrastructure',
              activity: 'Server Setup',
              hours: '8',
              remarks: 'Production deployment',
              reason: ''
            }
          ]
        },
        {
          date: 12,
          status: 'pending',
          hours: '8h',
          type: 'Full Day',
          checkIn: '09:00 AM',
          checkOut: '05:00 PM',
          projects: [
            {
              id: 'k2',
              projectType: 'Monitoring',
              projectName: 'Infrastructure',
              activity: 'System Health Check',
              hours: '8',
              remarks: 'Performance monitoring',
              reason: ''
            }
          ]
        }
      ]
    }
  }
};

const SAMPLE_EMPLOYEES: Employee[] = [
  { id: 'EMP001', name: 'Muhammad Irfan', department: 'Engineering', requests: 3 },
  { id: 'EMP002', name: 'Keerthana', department: 'Operations', requests: 2 },
  { id: 'EMP003', name: 'Ranjith Kumar', department: 'Engineering', requests: 5 },
  { id: 'EMP004', name: 'Mark Nicolau', department: 'Finance', requests: 1 },
  { id: 'EMP005', name: 'Harilben', department: 'HR', requests: 4 },
];

const stringToColor = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
};

export default function AdminTimesheetScreen() {
  const router = useRouter();
  const { userData, checkPermission, isGlobalAdmin } = useAuth();
  
  const canViewRequests = isGlobalAdmin || checkPermission(12, 'read') || checkPermission(3, 'read');
  const canApprove = isGlobalAdmin || checkPermission(12, 'update') || checkPermission(3, 'update');

  const [activeTab, setActiveTab] = useState<'requests' | 'approvals'>('requests');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [approvalYear, setApprovalYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [approvalMonth, setApprovalMonth] = useState<number>(new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState<DayRequest | null>(null);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [addProjectModalVisible, setAddProjectModalVisible] = useState(false);
  const [viewProjectModalVisible, setViewProjectModalVisible] = useState(false);
  const [yearPickerVisible, setYearPickerVisible] = useState(false);
  const [approvalYearPickerVisible, setApprovalYearPickerVisible] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [employeeDetailsVisible, setEmployeeDetailsVisible] = useState(false);
  const [optionsMenuVisible, setOptionsMenuVisible] = useState(false);

  const [loading, setLoading] = useState(false);
  const [myRequests, setMyRequests] = useState<Record<string, DayRequest[]>>({});
  const [approvalEmployees, setApprovalEmployees] = useState<Employee[]>([]);
  const [employeeMonthData, setEmployeeMonthData] = useState<Record<string, Record<string, Record<string, DayRequest[]>>>>({});

  const [remarks, setRemarks] = useState('');
  // New project form state
  const [newProject, setNewProject] = useState({
    projectType: '',
    projectName: '',
    activity: '',
    hours: '',
    remarks: ''
  });

  const fetchMyRequests = async (year: number) => {
    if (!userData?.user_id) return;
    setLoading(true);
    try {
      const resp = await fetch(`${API_URL}/timesheet-month/${userData.user_id}?year=${year}`);
      const data = await resp.json();

      const grouped: Record<string, DayRequest[]> = {};
      data.forEach((item: any) => {
        let mIndex = MONTHS.findIndex(m => item.month && item.month.includes(m));

        // Fallback 1: Handle YYYY-MM format (e.g., 2022-07)
        if (mIndex === -1 && item.month && item.month.includes('-')) {
          const parts = item.month.split('-');
          const mm = parseInt(parts[parts.length - 1]);
          if (!isNaN(mm)) mIndex = mm - 1;
        }

        // Fallback 2: Handle Date format (e.g., 01-Jul-2022)
        if (mIndex === -1 && item.date) {
          const parts = item.date.split('-');
          if (parts.length >= 2) {
            const monthShort = parts[1].toLowerCase(); // "jul"
            mIndex = MONTHS.findIndex(m => m.toLowerCase().startsWith(monthShort));
          }
        }

        if (mIndex !== -1) {
          const mStr = mIndex.toString();
          if (!grouped[mStr]) grouped[mStr] = [];

          let dayNum = 0;
          try {
            // Priority to DD-MMM-YYYY format split
            const parts = item.date.split('-');
            dayNum = parseInt(parts[0]);
            if (isNaN(dayNum)) dayNum = new Date(item.date).getDate();
          } catch (e) {
            dayNum = 0;
          }

          if (dayNum === 0 || isNaN(dayNum)) return;

          let existingDay = grouped[mStr].find(d => d.date === dayNum);
          if (!existingDay) {
            existingDay = {
              date: dayNum,
              status: item.status.toLowerCase() as RequestStatus,
              hours: item.total_hours,
              type: item.type,
              projects: []
            };
            grouped[mStr].push(existingDay);
          }
          existingDay.projects.push({
            id: item.t_id.toString(),
            projectType: 'General',
            projectName: item.project,
            activity: item.activity,
            hours: item.total_hours,
            remarks: item.remarks || '',
            reason: item.reason || ''
          });
        }
      });
      setMyRequests(grouped);
    } catch (e) {
      console.error('Fetch my requests error:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchApprovalEmployees = async (month: number, year: number) => {
    setLoading(true);
    try {
      const mName = MONTHS[month];
      const resp = await fetch(`${API_URL}/admin/timesheet-employees?month=${mName}&year=${year}`);
      const data = await resp.json();
      setApprovalEmployees(data);
    } catch (e) {
      console.error('Fetch approval employees error:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployeeMonthData = async (empId: string, month: number, year: number) => {
    try {
      const mName = MONTHS[month];
      const resp = await fetch(`${API_URL}/timesheet-month/${empId}?month=${mName}&year=${year}`);
      const data = await resp.json();

      const grouped: DayRequest[] = [];
      data.forEach((item: any) => {
        let dayNum = 0;
        try {
          const parts = item.date.split('-');
          dayNum = parseInt(parts[0]);
          if (isNaN(dayNum)) dayNum = new Date(item.date).getDate();
        } catch (e) {
          dayNum = 0;
        }

        if (dayNum === 0 || isNaN(dayNum)) return;

        let existingDay = grouped.find(d => d.date === dayNum);
        if (!existingDay) {
          existingDay = {
            date: dayNum,
            status: item.status.toLowerCase() as RequestStatus,
            hours: item.total_hours,
            type: item.type,
            projects: []
          };
          grouped.push(existingDay);
        }
        existingDay.projects.push({
          id: item.t_id.toString(),
          projectType: 'General',
          projectName: item.project,
          activity: item.activity,
          hours: item.total_hours,
          remarks: item.remarks || '',
          reason: item.reason || ''
        });
      });

      setEmployeeMonthData(prev => ({
        ...prev,
        [empId]: {
          ...(prev[empId] || {}),
          [year.toString()]: {
            ...((prev[empId]?.[year.toString()]) || {}),
            [month.toString()]: grouped
          }
        }
      }));
    } catch (e) {
      console.error('Fetch employee month data error:', e);
    }
  };

  useEffect(() => {
    if (activeTab === 'requests') {
      fetchMyRequests(selectedYear);
    } else {
      fetchApprovalEmployees(approvalMonth, approvalYear);
    }
  }, [activeTab, selectedYear, approvalMonth, approvalYear]);

  const getStatusColor = (status: RequestStatus) => {
    switch (status) {
      case 'approved':
        return { bg: '#DCFCE7', text: '#15803D', border: '#86EFAC' };
      case 'pending':
        return { bg: '#FEF9C3', text: '#A16207', border: '#FDE047' };
      case 'rejected':
        return { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
      default:
        return { bg: '#F3F4F6', text: '#6B7280', border: '#E5E7EB' };
    }
  };

  const openAddProjectModal = (date: number) => {
    setSelectedDate(date);
    setAddProjectModalVisible(true);
  };

  const openViewProjectModal = (day: DayRequest) => {
    setRemarks('');
    setSelectedDay(day);
    setViewProjectModalVisible(true);
  };

  // Bulk Actions
  const approveAll = () => {
    Alert.alert('Confirm', 'Approve all pending requests for this month?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve All',
        style: 'default',
        onPress: () => {
          Alert.alert('Info', 'Bulk approval logic would go here.');
          setOptionsMenuVisible(false);
        }
      }
    ]);
  };

  const rejectAll = () => {
    Alert.alert('Confirm', 'Reject all pending requests for this month?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject All',
        style: 'destructive',
        onPress: () => {
          setOptionsMenuVisible(false);
          Alert.alert('Info', 'Bulk rejection logic would go here.');
        }
      }
    ]);
  };

  const addProject = () => {
    if (!newProject.projectType || !newProject.projectName || !newProject.hours) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }
    Alert.alert('Success', 'Project added successfully!');
    setAddProjectModalVisible(false);
  };

  const approveRequest = async () => {
    if (loading) return;
    if (!selectedDay || !userData?.user_id) return;

    if (!remarks || remarks.trim() === '') {
      Alert.alert('Required', 'Please provide remarks before you approve the request.');
      return;
    }

    setLoading(true);
    try {
      for (const proj of selectedDay.projects) {
        await fetch(`${API_URL}/admin/timesheet/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            t_id: parseInt(proj.id),
            admin_id: userData.user_id,
            action: 'Approved',
            remarks: remarks
          })
        });
      }
      Alert.alert('Success', 'Request approved!');
      setRemarks('');
      setViewProjectModalVisible(false);
      if (selectedEmployee) fetchEmployeeMonthData(selectedEmployee.id, approvalMonth, approvalYear);
      fetchApprovalEmployees(approvalMonth, approvalYear);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to approve');
    } finally {
      setLoading(false);
    }
  };

  const rejectRequest = () => {
    if (!remarks || remarks.trim() === '') {
      Alert.alert('Required', 'Please provide remarks before you reject the request.');
      return;
    }

    Alert.alert('Confirm', 'Are you sure you want to reject this request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          if (loading) return;
          if (!selectedDay || !userData?.user_id) return;
          setLoading(true);
          try {
            for (const proj of selectedDay.projects) {
              await fetch(`${API_URL}/admin/timesheet/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  t_id: parseInt(proj.id),
                  admin_id: userData.user_id,
                  action: 'Rejected',
                  remarks: remarks
                })
              });
            }
            Alert.alert('Success', 'Request rejected');
            setRemarks('');
            setViewProjectModalVisible(false);
            if (selectedEmployee) fetchEmployeeMonthData(selectedEmployee.id, approvalMonth, approvalYear);
            fetchApprovalEmployees(approvalMonth, approvalYear);
          } catch (e) {
            console.error(e);
            Alert.alert('Error', 'Failed to reject');
          } finally {
            setLoading(false);
          }
        }
      }
    ]);
  };

  const previousMonth = () => {
    if (approvalMonth > 0) setApprovalMonth(approvalMonth - 1);
  };

  const nextMonth = () => {
    if (approvalMonth < 11) setApprovalMonth(approvalMonth + 1);
  };

  const getDaysInMonth = (monthIndex: number) => MONTH_DAYS[monthIndex];

  const getDayOfWeek = (monthIndex: number, day: number, year: number) => {
    const date = new Date(year, monthIndex, day);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const calculateTotalHours = (requests: DayRequest[]) => {
    const totalHrs = requests.reduce((total, req) => {
      const dayTotal = req.projects.reduce((sum, proj) => {
        const val = parseFloat(proj.hours || '0');
        return sum + (isNaN(val) ? 0 : val);
      }, 0);
      return total + dayTotal;
    }, 0);
    return Number(totalHrs.toFixed(1)).toString();
  };

  const openEmployeeDetails = (emp: Employee) => {
    setSelectedEmployee(emp);
    fetchEmployeeMonthData(emp.id, approvalMonth, approvalYear);
    setEmployeeDetailsVisible(true);
  };

  const renderModals = () => {
    return (
      <>
        {/* Year Picker Modal for My Requests */}
        <Modal visible={yearPickerVisible} transparent animationType="fade" onRequestClose={() => setYearPickerVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.yearPickerModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalDate}>Select Year</Text>
                <TouchableOpacity onPress={() => setYearPickerVisible(false)}>
                  <Ionicons name="close" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <View style={styles.yearList}>
                {YEARS.map((year) => (
                  <TouchableOpacity
                    key={year}
                    style={[styles.yearItem, selectedYear === year && styles.yearItemActive]}
                    onPress={() => {
                      setSelectedYear(year);
                      setYearPickerVisible(false);
                    }}
                  >
                    <Text style={[styles.yearItemText, selectedYear === year && styles.yearItemTextActive]}>
                      {year}
                    </Text>
                    {selectedYear === year && <Ionicons name="checkmark-circle" size={20} color="#3B82F6" />}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </Modal>

        {/* Year Picker Modal for My Approvals */}
        <Modal visible={approvalYearPickerVisible} transparent animationType="fade" onRequestClose={() => setApprovalYearPickerVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.yearPickerModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalDate}>Select Year</Text>
                <TouchableOpacity onPress={() => setApprovalYearPickerVisible(false)}>
                  <Ionicons name="close" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <View style={styles.yearList}>
                {YEARS.map((year) => (
                  <TouchableOpacity
                    key={year}
                    style={[styles.yearItem, approvalYear === year && styles.yearItemActive]}
                    onPress={() => {
                      setApprovalYear(year);
                      setApprovalYearPickerVisible(false);
                    }}
                  >
                    <Text style={[styles.yearItemText, approvalYear === year && styles.yearItemTextActive]}>
                      {year}
                    </Text>
                    {approvalYear === year && <Ionicons name="checkmark-circle" size={20} color="#3B82F6" />}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </Modal>

        {/* Options Menu (Approve All / Reject All) */}
        <Modal visible={optionsMenuVisible} transparent animationType="fade" onRequestClose={() => setOptionsMenuVisible(false)}>
          <TouchableOpacity
            style={styles.menuOverlay}
            activeOpacity={1}
            onPress={() => setOptionsMenuVisible(false)}
          >
            <View style={styles.menuContainer}>
              <TouchableOpacity style={styles.menuItem} onPress={approveAll}>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <Text style={styles.menuItemText}>Approve All</Text>
              </TouchableOpacity>
              <View style={styles.menuSeparator} />
              <TouchableOpacity style={styles.menuItem} onPress={rejectAll}>
                <Ionicons name="close-circle" size={20} color="#EF4444" />
                <Text style={[styles.menuItemText, { color: '#EF4444' }]}>Reject All</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* View Project Details Modal */}
        <Modal visible={viewProjectModalVisible} transparent animationType="slide" onRequestClose={() => setViewProjectModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.projectModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalDate}>
                  {selectedMonth !== null && selectedDay
                    ? `${selectedDay.date}-${MONTHS[selectedMonth].substring(0, 3)}-${selectedYear}`
                    : employeeDetailsVisible && selectedDay
                      ? `${selectedDay.date}-${MONTHS[approvalMonth].substring(0, 3)}-${approvalYear}`
                      : ''}
                </Text>
                <TouchableOpacity onPress={() => setViewProjectModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Status</Text>
                  <View style={[styles.modalStatus, { backgroundColor: selectedDay ? getStatusColor(selectedDay.status).bg : '#F3F4F6' }]}>
                    <Text style={[styles.modalStatusText, { color: selectedDay ? getStatusColor(selectedDay.status).text : '#6B7280' }]}>
                      {selectedDay?.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Type</Text>
                  <Text style={styles.modalVal}>{selectedDay?.type}</Text>
                </View>

                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Time</Text>
                  <Text style={styles.modalVal}>{selectedDay?.checkIn} - {selectedDay?.checkOut}</Text>
                </View>

                <View style={styles.projectsSection}>
                  <View style={styles.projectsHeader}>
                    <Text style={styles.projectsTitle}>Activities ({selectedDay?.projects.length || 0})</Text>
                  </View>

                  {selectedDay?.projects.map((project) => (
                    <View key={project.id} style={styles.projectItem}>
                      <View style={styles.projectHeader}>
                        <Text style={styles.projectName}>{project.projectName}</Text>
                        <Text style={styles.projectHours}>{project.hours} hrs</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Activity:</Text>
                        <Text style={styles.detailVal}>{project.activity}</Text>
                      </View>
                      {project.reason ? (
                        <View style={styles.detailItem}>
                          <Text style={styles.detailLabel}>Reason:</Text>
                          <Text style={styles.detailVal}>{project.reason}</Text>
                        </View>
                      ) : null}
                      {project.remarks ? (
                        <View style={styles.detailItem}>
                          <Text style={styles.detailLabel}>Remarks:</Text>
                          <Text style={styles.detailVal}>{project.remarks}</Text>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>

                <View style={styles.totalProjectHours}>
                  <Text style={styles.totalProjectLabel}>Total Hours</Text>
                  <Text style={styles.totalProjectValue}>
                    {Number(selectedDay?.projects.reduce((sum: number, proj: any) => {
                      const val = parseFloat(proj.hours || '0');
                      return sum + (isNaN(val) ? 0 : val);
                    }, 0).toFixed(1))}h
                  </Text>
                </View>

                {employeeDetailsVisible && selectedDay?.status === 'pending' && (
                  <View style={{ marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#F3F4F6' }}>
                    <Text style={[styles.modalLabel, { color: '#111827', marginBottom: 8 }]}>Remarks <Text style={styles.required}>*</Text></Text>
                    <TextInput
                      style={[styles.formInput, styles.formTextArea]}
                      placeholder="Add your remarks here..."
                      multiline
                      numberOfLines={3}
                      value={remarks}
                      onChangeText={setRemarks}
                    />
                  </View>
                )}
              </ScrollView>

              {employeeDetailsVisible && selectedDay?.status === 'pending' && (
                <View style={styles.formActions}>
                  <TouchableOpacity
                    style={[styles.rejectBtn, loading && { opacity: 0.5 }]}
                    onPress={rejectRequest}
                    disabled={loading}
                  >
                    <Ionicons name="close-circle" size={18} color="#FFFFFF" />
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.approveBtn, loading && { opacity: 0.5 }]}
                    onPress={approveRequest}
                    disabled={loading}
                  >
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                    <Text style={styles.approveBtnText}>Approve</Text>
                  </TouchableOpacity>
                </View>
              )}

              {(!employeeDetailsVisible || selectedDay?.status !== 'pending') && (
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setViewProjectModalVisible(false)}
                >
                  <Text style={styles.closeBtnText}>Close</Text>
                </TouchableOpacity>
              )}
            </View>
          </View >
        </Modal >

        {/* Add Project Modal */}
        < Modal visible={addProjectModalVisible} transparent animationType="slide" onRequestClose={() => setAddProjectModalVisible(false)
        }>
          <View style={styles.modalOverlay}>
            <View style={styles.projectModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalDate}>
                  Add Project - {selectedDate && selectedMonth !== null ? `${selectedDate}-${MONTHS[selectedMonth].substring(0, 3)}-${selectedYear}` : ''}
                </Text>
                <TouchableOpacity onPress={() => setAddProjectModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.formScroll}>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Project Type <Text style={styles.required}>*</Text></Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g., Development, Meeting, Testing"
                    value={newProject.projectType}
                    onChangeText={(text) => setNewProject({ ...newProject, projectType: text })}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Project Name <Text style={styles.required}>*</Text></Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g., Mobile App, API Gateway"
                    value={newProject.projectName}
                    onChangeText={(text) => setNewProject({ ...newProject, projectName: text })}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Activity</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g., UI Implementation, Bug Fixing"
                    value={newProject.activity}
                    onChangeText={(text) => setNewProject({ ...newProject, activity: text })}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Hours <Text style={styles.required}>*</Text></Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g., 5"
                    keyboardType="numeric"
                    value={newProject.hours}
                    onChangeText={(text) => setNewProject({ ...newProject, hours: text })}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Remarks</Text>
                  <TextInput
                    style={[styles.formInput, styles.formTextArea]}
                    placeholder="Additional notes or comments"
                    multiline
                    numberOfLines={4}
                    value={newProject.remarks}
                    onChangeText={(text) => setNewProject({ ...newProject, remarks: text })}
                  />
                </View>
              </ScrollView>

              <View style={styles.formActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => {
                    setNewProject({ projectType: '', projectName: '', activity: '', hours: '', remarks: '' });
                    setAddProjectModalVisible(false);
                  }}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.submitBtn} onPress={addProject}>
                  <Text style={styles.submitBtnText}>Add Project</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal >
      </>
    );
  };

  // Employee Details View
  const EmployeeDetailsView = () => {
    if (!selectedEmployee) return null;

    const employeeData = employeeMonthData[selectedEmployee.id]?.[approvalYear.toString()]?.[approvalMonth.toString()] || [];
    const totalHours = calculateTotalHours(employeeData);
    const monthColor = MONTH_COLORS[approvalMonth];

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={monthColor.gradient[0]} />

        <LinearGradient
          colors={monthColor.gradient as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.detailHeader}
        >
          <View style={styles.detailNav}>
            <TouchableOpacity
              onPress={() => {
                setViewProjectModalVisible(false);
                setEmployeeDetailsVisible(false);
              }}
              style={styles.iconBtn}
            >
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.detailTitle}>{selectedEmployee.name}</Text>
              <Text style={styles.detailSubTitle}>{MONTHS[approvalMonth]} {approvalYear}</Text>
            </View>
            <TouchableOpacity style={styles.iconBtn}>
              <Ionicons name="ellipsis-horizontal" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatVal}>{employeeData.length}</Text>
              <Text style={styles.miniStatLabel}>Days Worked</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatVal}>{totalHours}h</Text>
              <Text style={styles.miniStatLabel}>Total Hours</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatVal}>{employeeData.filter(r => r.status === 'pending').length}</Text>
              <Text style={styles.miniStatLabel}>Pending</Text>
            </View>
          </View>
        </LinearGradient>

        <ScrollView contentContainerStyle={styles.detailScroll}>
          <View style={styles.dayList}>
            {employeeData.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <Ionicons name="documents-outline" size={48} color="#D1D5DB" />
                <Text style={{ marginTop: 10, color: '#6B7280' }}>No timesheet records found.</Text>
              </View>
            ) : employeeData.map((dayData, index) => {
              const dayOfWeek = getDayOfWeek(approvalMonth, dayData.date, approvalYear);
              const dayTotalHours = dayData.projects.reduce((sum, proj) => {
                const val = parseFloat(proj.hours || '0');
                return sum + (isNaN(val) ? 0 : val);
              }, 0);

              return (
                <TouchableOpacity
                  key={index}
                  style={styles.dayCard}
                  onPress={() => openViewProjectModal(dayData)}
                >
                  <View style={styles.dayLeft}>
                    <View style={[styles.dayNumBox, { backgroundColor: monthColor.gradient[0] }]}>
                      <Text style={[styles.dayNum, { color: '#fff' }]}>{dayData.date}</Text>
                    </View>
                    <View style={styles.dayInfo}>
                      <Text style={styles.dayType}>{dayOfWeek}, {dayData.date}-{MONTHS[approvalMonth].substring(0, 3)}-{approvalYear}</Text>
                      <View style={styles.timeRow}>
                        <Ionicons name="time-outline" size={12} color="#9CA3AF" />
                        <Text style={styles.dayTime}>{dayTotalHours}h total</Text>
                      </View>
                      <Text style={styles.projectCount}>{dayData.projects.length} project(s)</Text>
                    </View>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: getStatusColor(dayData.status).bg }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(dayData.status).text }]}>
                      {dayData.status}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.totalHoursCard}>
            <View style={styles.totalHoursRow}>
              <Text style={styles.totalHoursLabel}>Total Hours for {MONTHS[approvalMonth]}</Text>
              <Text style={styles.totalHoursValue}>{totalHours} hours</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  };

  // Month Details View
  const MonthDetailsView = () => {
    if (selectedMonth === null) return null;

    const currentMonthRequests = myRequests[selectedMonth.toString()] || [];
    const monthColor = MONTH_COLORS[selectedMonth];
    const totalHours = calculateTotalHours(currentMonthRequests);

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={monthColor.gradient[0]} />

        <LinearGradient
          colors={monthColor.gradient as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.detailHeader}
        >
          <View style={styles.detailNav}>
            <TouchableOpacity
              onPress={() => {
                setAddProjectModalVisible(false);
                setViewProjectModalVisible(false);
                setSelectedMonth(null);
              }}
              style={styles.iconBtn}
            >
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.detailTitle}>{MONTHS[selectedMonth]}</Text>
              <Text style={styles.detailSubTitle}>{selectedYear}</Text>
            </View>
            <TouchableOpacity style={styles.iconBtn}>
              <Ionicons name="ellipsis-horizontal" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatVal}>{getDaysInMonth(selectedMonth)}</Text>
              <Text style={styles.miniStatLabel}>Days</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatVal}>{currentMonthRequests.length}</Text>
              <Text style={styles.miniStatLabel}>Working Days</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniStatVal}>{totalHours}h</Text>
              <Text style={styles.miniStatLabel}>Total Hours</Text>
            </View>
          </View>
        </LinearGradient>

        <ScrollView contentContainerStyle={styles.detailScroll}>
          <View style={styles.dayList}>
            {Array.from({ length: getDaysInMonth(selectedMonth) }, (_, i) => {
              const dayNumber = i + 1;
              const dayRequest = currentMonthRequests.find(r => r.date === dayNumber);
              const hasRequest = !!dayRequest;
              const dayOfWeek = getDayOfWeek(selectedMonth, dayNumber, selectedYear);
              const isWeekend = dayOfWeek === 'Sat' || dayOfWeek === 'Sun';
              const dayTotalHours = dayRequest ? dayRequest.projects.reduce((sum, proj) => {
                const val = parseFloat(proj.hours || '0');
                return sum + (isNaN(val) ? 0 : val);
              }, 0) : 0;

              return (
                <View
                  key={i}
                  style={[
                    styles.dayCard,
                    !hasRequest && styles.dayCardDisabled,
                    isWeekend && !hasRequest && styles.dayCardWeekend
                  ]}
                >
                  <View style={styles.dayLeft}>
                    <View style={[
                      styles.dayNumBox,
                      hasRequest && { backgroundColor: monthColor.gradient[0] }
                    ]}>
                      <Text style={[
                        styles.dayNum,
                        hasRequest && { color: '#fff' }
                      ]}>{dayNumber}</Text>
                    </View>
                    {hasRequest ? (
                      <TouchableOpacity
                        style={styles.dayInfo}
                        onPress={() => openViewProjectModal(dayRequest)}
                      >
                        <Text style={styles.dayType}>{dayOfWeek}, {dayNumber}-{MONTHS[selectedMonth].substring(0, 3)}-{selectedYear}</Text>
                        <View style={styles.timeRow}>
                          <Ionicons name="time-outline" size={12} color="#9CA3AF" />
                          <Text style={styles.dayTime}>{dayTotalHours}h total</Text>
                        </View>
                        <Text style={styles.projectCount}>{dayRequest.projects.length} project(s)</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.dayInfo}>
                        <Text style={styles.dayType}>{dayOfWeek}, {dayNumber}-{MONTHS[selectedMonth].substring(0, 3)}-{selectedYear}</Text>
                        {isWeekend ? <Text style={styles.dayEmpty}>Weekend</Text> : <Text style={styles.dayEmpty}>No entries</Text>}
                      </View>
                    )}
                  </View>

                  {hasRequest ? (
                    <View style={[
                      styles.statusPill,
                      { backgroundColor: getStatusColor(dayRequest.status).bg }
                    ]}>
                      <Text style={[
                        styles.statusText,
                        { color: getStatusColor(dayRequest.status).text }
                      ]}>{dayRequest.status}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={styles.totalHoursCard}>
            <View style={styles.totalHoursRow}>
              <Text style={styles.totalHoursLabel}>Total Hours for {MONTHS[selectedMonth]}</Text>
              <Text style={styles.totalHoursValue}>{totalHours} hours</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  };

  if (employeeDetailsVisible && selectedEmployee) {
    return (
      <View style={{ flex: 1 }}>
        <EmployeeDetailsView />
        {renderModals()}
      </View>
    );
  }

  if (selectedMonth !== null) {
    return (
      <View style={{ flex: 1 }}>
        <MonthDetailsView />
        {renderModals()}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Timesheet</Text>
        <TouchableOpacity style={styles.iconBtn}>
          <Ionicons name="notifications-outline" size={24} color="#1F2937" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {canViewRequests && (
          <TouchableOpacity
            style={[styles.tab, activeTab === 'requests' && styles.tabActive]}
            onPress={() => setActiveTab('requests')}
          >
            <Text style={[styles.tabText, activeTab === 'requests' && styles.tabTextActive]}>My Requests</Text>
          </TouchableOpacity>
        )}
        {canApprove && (
          <TouchableOpacity
            style={[styles.tab, activeTab === 'approvals' && styles.tabActive]}
            onPress={() => setActiveTab('approvals')}
          >
            <Text style={[styles.tabText, activeTab === 'approvals' && styles.tabTextActive]}>My Approvals</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading && <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />}

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {activeTab === 'requests' && (
          <View style={styles.requestSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{selectedYear} Overview</Text>
              <TouchableOpacity onPress={() => setYearPickerVisible(true)} style={styles.yearBadge}>
                <Text style={styles.yearBadgeText}>{selectedYear}</Text>
                <Ionicons name="chevron-down" size={14} color="#3B82F6" />
              </TouchableOpacity>
            </View>

            <View style={styles.monthGrid}>
              {MONTHS.map((month, index) => {
                const hasRequests = myRequests[index.toString()] && myRequests[index.toString()].length > 0;
                const monthColor = MONTH_COLORS[index];
                const requestCount = myRequests[index.toString()] ? myRequests[index.toString()].length : 0;

                return (
                  <TouchableOpacity
                    key={index}
                    style={styles.monthCard}
                    onPress={() => setSelectedMonth(index)}
                    activeOpacity={0.9}
                  >
                    <LinearGradient
                      colors={[monthColor.gradient[0], monthColor.gradient[1]] as any}
                      style={styles.cardInner}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    >
                      {hasRequests && (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>{requestCount}</Text>
                        </View>
                      )}
                      <Ionicons name={(ICONS[index] + '-outline') as any} size={28} color="#FFFFFF" />
                      <Text style={styles.cardTitle}>{month.substring(0, 3)}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {activeTab === 'approvals' && (
          <View style={styles.approvalSection}>
            <View style={styles.approvalHeader}>
              <TouchableOpacity onPress={() => setApprovalYearPickerVisible(true)} style={styles.yearBadge}>
                <Ionicons name="calendar-outline" size={16} color="#3B82F6" />
                <Text style={styles.yearBadgeText}>{approvalYear}</Text>
                <Ionicons name="chevron-down" size={14} color="#3B82F6" />
              </TouchableOpacity>

              {/* 3 Dots Menu Button */}
              <TouchableOpacity
                onPress={() => setOptionsMenuVisible(true)}
                style={styles.iconBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="ellipsis-horizontal" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <View style={styles.monthPicker}>
              <TouchableOpacity onPress={previousMonth} disabled={approvalMonth === 0} style={styles.arrowBtn}>
                <Ionicons name="chevron-back" size={20} color={approvalMonth === 0 ? '#D1D5DB' : '#3B82F6'} />
              </TouchableOpacity>
              <View style={styles.pickerContent}>
                <Ionicons name={(ICONS[approvalMonth] + '-outline') as any} size={20} color={MONTH_COLORS[approvalMonth].gradient[0]} />
                <Text style={styles.pickerText}>{MONTHS[approvalMonth]}</Text>
              </View>
              <TouchableOpacity onPress={nextMonth} disabled={approvalMonth === 11} style={styles.arrowBtn}>
                <Ionicons name="chevron-forward" size={20} color={approvalMonth === 11 ? '#D1D5DB' : '#3B82F6'} />
              </TouchableOpacity>
            </View>

            <Text style={styles.approvalTitle}>Employee Records</Text>

            <View style={styles.empList}>
              {approvalEmployees.length === 0 ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Ionicons name="people-outline" size={48} color="#D1D5DB" />
                  <Text style={{ marginTop: 10, color: '#6B7280' }}>No employees found for this month.</Text>
                </View>
              ) : approvalEmployees.map((emp) => (
                <TouchableOpacity key={emp.id} style={styles.empCard} onPress={() => openEmployeeDetails(emp)}>
                  <View style={styles.empLeft}>
                    <View style={[styles.empAvatar, { backgroundColor: stringToColor(emp.name) + '20' }]}>
                      <Text style={[styles.empAvatarText, { color: stringToColor(emp.name) }]}>
                        {emp.name.charAt(0)}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.empName}>{emp.name}</Text>
                      <Text style={styles.empDept}>{emp.department}</Text>
                    </View>
                  </View>
                  <View style={styles.reqCount}>
                    <Text style={styles.reqCountText}>
                      {emp.requests}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {renderModals()}
      <PremiumLoader visible={loading} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 15 : 0
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  iconBtn: {
    padding: 4,
  },

  // Tabs
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#EFF6FF',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 30,
  },

  // Request Section
  requestSection: {},
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  yearBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  yearBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
  },

  // Month Grid
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 20,
  },
  monthCard: {
    width: (width - 40) / 4,
    height: 88,
  },
  cardInner: {
    flex: 1,
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    color: '#111827',
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Month Details
  detailHeader: {
    paddingTop: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  detailNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  detailSubTitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  miniStat: {
    alignItems: 'center',
  },
  miniStatVal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  miniStatLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    textTransform: 'uppercase',
  },
  detailScroll: {
    padding: 16,
  },
  dayList: {
    gap: 10,
  },
  dayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dayCardDisabled: {
    backgroundColor: '#F9FAFB',
    opacity: 0.7,
  },
  dayCardWeekend: {
    backgroundColor: '#F3F4F6',
  },
  dayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  dayNumBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 16,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  dayInfo: {
    gap: 4,
    flex: 1,
  },
  dayType: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dayTime: {
    fontSize: 11,
    color: '#6B7280',
  },
  projectCount: {
    fontSize: 10,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  addProjectButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  addProjectHint: {
    fontSize: 10,
    color: '#3B82F6',
    fontWeight: '600',
  },
  dayEmpty: {
    fontSize: 12,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },

  // Total Hours Card
  totalHoursCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  totalHoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalHoursLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  totalHoursValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#3B82F6',
  },

  // Approval Section
  approvalSection: {},
  approvalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  approvalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  empList: {
    gap: 12,
  },
  empCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  empLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  empAvatar: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empAvatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  empName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  empDept: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  reqCount: {
    backgroundColor: '#FEF3C7',
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reqCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  projectModal: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  yearPickerModal: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalDate: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },
  modalBody: {
    maxHeight: 500,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  modalVal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  modalStatus: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalStatusText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },

  // Menu Modal (Options)
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 20,
  },
  menuContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 12,
  },
  menuItemText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  menuSeparator: {
    height: 1,
    backgroundColor: '#F3F4F6',
  },

  // Projects in Modal
  projectsSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  projectsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  projectsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  projectItem: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
  },
  projectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  projectName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  projectHours: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3B82F6',
  },
  projectType: {
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 3,
  },
  projectActivity: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 4,
  },
  projectRemarks: {
    fontSize: 11,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  detailItem: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 8,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    width: 60,
  },
  detailVal: {
    fontSize: 13,
    color: '#374151',
    flex: 1,
  },
  totalProjectHours: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
  },
  totalProjectLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
  },
  totalProjectValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3B82F6',
  },

  // Form Styles
  formScroll: {
    maxHeight: 400,
  },
  formGroup: {
    marginBottom: 16,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  formInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: '#111827',
  },
  formTextArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '600',
  },
  submitBtn: {
    flex: 1,
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  closeBtn: {
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  approveBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  rejectBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // Year Picker
  yearList: {
    gap: 8,
  },
  yearItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  yearItemActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6',
  },
  yearItemText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  yearItemTextActive: {
    color: '#3B82F6',
  },
  required: {
    color: '#EF4444',
  },
});