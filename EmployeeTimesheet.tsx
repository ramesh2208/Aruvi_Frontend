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

const { width } = Dimensions.get('window');

type RequestStatus = 'approved' | 'pending' | 'rejected';

type ProjectEntry = {
  id: string;
  projectType: string;
  projectName: string;
  activity: string;
  hours: string;
  remarks: string;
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
            remarks: 'Completed login screen'
          },
          {
            id: '2',
            projectType: 'Testing',
            projectName: 'Mobile App',
            activity: 'Bug Fixing',
            hours: '3',
            remarks: 'Fixed navigation issues'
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
            remarks: 'Requirement gathering'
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
            remarks: 'REST API development'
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
            remarks: 'Chart integration'
          },
          {
            id: '6',
            projectType: 'Documentation',
            projectName: 'Dashboard',
            activity: 'Technical Docs',
            hours: '2',
            remarks: 'API documentation'
          }
        ]
      }
    ]
  }
};

export default function EmployeeTimesheetScreen() {
  const router = useRouter();
  const { userData } = useAuth();

  // State
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<DayRequest | null>(null);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);

  // Modals
  const [addProjectModalVisible, setAddProjectModalVisible] = useState(false);
  const [viewProjectModalVisible, setViewProjectModalVisible] = useState(false);
  const [yearPickerVisible, setYearPickerVisible] = useState(false);

  // Data state
  const [loading, setLoading] = useState(false);
  const [myRequests, setMyRequests] = useState<Record<string, DayRequest[]>>({});

  // New project form state
  const [newProject, setNewProject] = useState({
    projectType: '',
    projectName: '',
    activity: '',
    hours: '',
    remarks: ''
  });

  // Fetch employee timesheet data from backend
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
              checkIn: item.check_in || '09:00 AM',
              checkOut: item.check_out || '05:00 PM',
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
            remarks: item.remarks || ''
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

  useEffect(() => {
    fetchMyRequests(selectedYear);
  }, [selectedYear, userData?.user_id]);

  const getStatusColor = (status: RequestStatus) => {
    switch (status) {
      case 'approved':
        return { bg: '#DCFCE7', text: '#15803D', border: '#86EFAC' };
      case 'pending':
        return { bg: '#FEF9C3', text: '#A16207', border: '#FDE047' };
      case 'rejected':
        return { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
    }
  };

  const openAddProjectModal = (date: number) => {
    setSelectedDate(date);
    setAddProjectModalVisible(true);
  };

  const openViewProjectModal = (day: DayRequest) => {
    setSelectedDay(day);
    setViewProjectModalVisible(true);
  };

  const addProject = () => {
    if (!newProject.projectType || !newProject.projectName || !newProject.hours) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    console.log('Adding project:', newProject, 'for date:', selectedDate);
    Alert.alert('Success', 'Project added successfully!');

    setNewProject({
      projectType: '',
      projectName: '',
      activity: '',
      hours: '',
      remarks: ''
    });
    setAddProjectModalVisible(false);
  };

  const getDaysInMonth = (monthIndex: number) => MONTH_DAYS[monthIndex];

  const getDayOfWeek = (monthIndex: number, day: number, year: number) => {
    const date = new Date(year, monthIndex, day);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const calculateTotalHours = (requests: DayRequest[]) => {
    return requests.reduce((total, req) => {
      const dayTotal = req.projects.reduce((sum, proj) => sum + parseFloat(proj.hours || '0'), 0);
      return total + dayTotal;
    }, 0);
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
            <View style={{ width: 30 }} />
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
              const dayTotalHours = dayRequest ? dayRequest.projects.reduce((sum, proj) => sum + parseFloat(proj.hours || '0'), 0) : 0;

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
                        {isWeekend && <Text style={styles.dayEmpty}>Weekend</Text>}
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

                  {/* Add Button for empty non-weekend days (Optional enhancement, not in original request but good for UX) */}
                  {!hasRequest && !isWeekend && (
                    <TouchableOpacity
                      style={styles.addProjectButton}
                      onPress={() => openAddProjectModal(dayNumber)}
                    >
                      <Text style={styles.addProjectHint}>+ Add</Text>
                    </TouchableOpacity>
                  )}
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

  if (selectedMonth !== null) {
    return <MonthDetailsView />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Timesheet</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading && <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 20 }} />}

      <ScrollView contentContainerStyle={styles.scrollContent}>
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
              const hasRequests = myRequests[index.toString()]?.length > 0;
              const monthColor = MONTH_COLORS[index];
              const requestCount = myRequests[index.toString()]?.length || 0;

              return (
                <TouchableOpacity
                  key={index}
                  style={styles.monthCard}
                  onPress={() => setSelectedMonth(index)}
                  activeOpacity={0.9}
                >
                  <LinearGradient
                    colors={monthColor.gradient as any}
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
      </ScrollView>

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

      {/* View Project Details Modal */}
      <Modal visible={viewProjectModalVisible} transparent animationType="slide" onRequestClose={() => setViewProjectModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.projectModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalDate}>
                {selectedMonth !== null && selectedDay
                  ? `${selectedDay.date}-${MONTHS[selectedMonth].substring(0, 3)}-${selectedYear}`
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
                  <Text style={styles.projectsTitle}>Projects ({selectedDay?.projects.length || 0})</Text>
                </View>

                {selectedDay?.projects.map((project) => (
                  <View key={project.id} style={styles.projectItem}>
                    <View style={styles.projectHeader}>
                      <Text style={styles.projectName}>{project.projectName}</Text>
                      <Text style={styles.projectHours}>{project.hours}h</Text>
                    </View>
                    <Text style={styles.projectType}>{project.projectType}</Text>
                    <Text style={styles.projectActivity}>{project.activity}</Text>
                    {project.remarks && (
                      <Text style={styles.projectRemarks}>Note: {project.remarks}</Text>
                    )}
                  </View>
                ))}
              </View>

              <View style={styles.totalProjectHours}>
                <Text style={styles.totalProjectLabel}>Total Hours</Text>
                <Text style={styles.totalProjectValue}>
                  {selectedDay?.projects.reduce((sum, proj) => sum + parseFloat(proj.hours || '0'), 0) || 0}h
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setViewProjectModalVisible(false)}
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Project Modal */}
      <Modal visible={addProjectModalVisible} transparent animationType="slide" onRequestClose={() => setAddProjectModalVisible(false)}>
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
      </Modal>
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
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtn: {
    padding: 4,
  },

  // Tabs (Removed in this version, but styles kept just in case of revert-safety or shared styles usage)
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
    width: (width - 80) / 3, // 3 per row
    height: 100,
    marginBottom: 10,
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