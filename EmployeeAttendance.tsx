import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';

const { width, height } = Dimensions.get('window');

export default function EmployeeAttendanceScreen() {
  const router = useRouter();
  const { userData } = useAuth();

  const [activeTab, setActiveTab] = useState('report');
  const [loading, setLoading] = useState(false);
  const [attendanceData, setAttendanceData] = useState<any[]>([]);
  const [attendanceSummary, setAttendanceSummary] = useState<any>(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerType, setDatePickerType] = useState<'start' | 'end'>('start');

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const fetchAttendanceReport = async () => {
    if (!userData?.user_id || !startDate || !endDate) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/attendance-report/${userData.user_id}?start_date=${startDate}&end_date=${endDate}`);
      if (response.ok) {
        const data = await response.json();
        setAttendanceData(data.attendance_data || []);
      } else {
        Alert.alert('Error', 'Failed to fetch attendance report');
      }
    } catch (error) {
      console.error('Error fetching attendance report:', error);
      Alert.alert('Error', 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendanceSummary = async () => {
    if (!userData?.user_id) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/attendance-summary/${userData.user_id}?month=${selectedMonth}&year=${selectedYear}`);
      if (response.ok) {
        const data = await response.json();
        setAttendanceSummary(data);
      } else {
        Alert.alert('Error', 'Failed to fetch attendance summary');
      }
    } catch (error) {
      console.error('Error fetching attendance summary:', error);
      Alert.alert('Error', 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (activeTab === 'report') {
        fetchAttendanceReport();
      } else {
        fetchAttendanceSummary();
      }
    }, [activeTab, selectedMonth, selectedYear, startDate, endDate])
  );

  useEffect(() => {
    // Set default date range for report tab
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    
    setStartDate(firstDay.toISOString().split('T')[0]);
    setEndDate(lastDay.toISOString().split('T')[0]);
  }, []);

  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'P': return '#10B981';
      case 'A': return '#EF4444';
      case 'L': return '#F59E0B';
      case 'CL': return '#8B5CF6';
      case 'SL': return '#EC4899';
      default: return '#6B7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'P': return 'Present';
      case 'A': return 'Absent';
      case 'L': return 'Leave';
      case 'CL': return 'Casual Leave';
      case 'SL': return 'Sick Leave';
      default: return status || 'Unknown';
    }
  };

  const renderAttendanceReport = () => {
    return (
      <View style={styles.content}>
        <View style={styles.dateRangeContainer}>
          <View style={styles.dateInputContainer}>
            <Text style={styles.label}>Start Date</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => {
                setDatePickerType('start');
                setShowDatePicker(true);
              }}
            >
              <Text style={styles.dateText}>{startDate || 'Select start date'}</Text>
              <Ionicons name="calendar" size={20} color="#8B5CF6" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.dateInputContainer}>
            <Text style={styles.label}>End Date</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => {
                setDatePickerType('end');
                setShowDatePicker(true);
              }}
            >
              <Text style={styles.dateText}>{endDate || 'Select end date'}</Text>
              <Ionicons name="calendar" size={20} color="#8B5CF6" />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity 
          style={styles.fetchButton}
          onPress={fetchAttendanceReport}
          disabled={loading}
        >
          <Text style={styles.fetchButtonText}>
            {loading ? 'Fetching...' : 'Fetch Report'}
          </Text>
        </TouchableOpacity>

        <ScrollView style={styles.attendanceList}>
          {attendanceData.map((item, index) => (
            <View key={index} style={styles.attendanceItem}>
              <View style={styles.attendanceHeader}>
                <Text style={styles.attendanceDate}>{item.date}</Text>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
                  <Text style={styles.statusText}>{getStatusText(item.status)}</Text>
                </View>
              </View>
              
              <View style={styles.attendanceDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>In Time:</Text>
                  <Text style={styles.detailValue}>{item.min_in || item.in_time || '--:--'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Out Time:</Text>
                  <Text style={styles.detailValue}>{item.max_out || item.out_time || '--:--'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Duration:</Text>
                  <Text style={styles.detailValue}>{item.duration || '0Hr 0Min'}</Text>
                </View>
                {item.late_by && item.late_by !== '' && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Late By:</Text>
                    <Text style={styles.detailValue}>{item.late_by}</Text>
                  </View>
                )}
                {item.early_by && item.early_by !== '' && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Early By:</Text>
                    <Text style={styles.detailValue}>{item.early_by}</Text>
                  </View>
                )}
                {item.overtime && item.overtime !== '' && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Overtime:</Text>
                    <Text style={styles.detailValue}>{item.overtime}</Text>
                  </View>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderAttendanceSummary = () => {
    return (
      <View style={styles.content}>
        <View style={styles.monthYearSelector}>
          <View style={styles.selectorContainer}>
            <Text style={styles.label}>Month</Text>
            <TouchableOpacity style={styles.selector}>
              <Text style={styles.selectorText}>{months[selectedMonth - 1]}</Text>
              <Ionicons name="chevron-down" size={20} color="#8B5CF6" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.selectorContainer}>
            <Text style={styles.label}>Year</Text>
            <TouchableOpacity style={styles.selector}>
              <Text style={styles.selectorText}>{selectedYear}</Text>
              <Ionicons name="chevron-down" size={20} color="#8B5CF6" />
            </TouchableOpacity>
          </View>
        </View>

        {attendanceSummary && (
          <View style={styles.summaryContainer}>
            <View style={styles.summaryHeader}>
              <Text style={styles.summaryTitle}>Attendance Summary</Text>
              <Text style={styles.summaryPeriod}>
                {months[selectedMonth - 1]} {selectedYear}
              </Text>
            </View>

            <View style={styles.summaryStats}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{attendanceSummary.summary.total_days}</Text>
                <Text style={styles.statLabel}>Total Days</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: '#10B981' }]}>
                  {attendanceSummary.summary.present}
                </Text>
                <Text style={styles.statLabel}>Present</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: '#EF4444' }]}>
                  {attendanceSummary.summary.absent}
                </Text>
                <Text style={styles.statLabel}>Absent</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: '#F59E0B' }]}>
                  {attendanceSummary.summary.attendance_percentage}%
                </Text>
                <Text style={styles.statLabel}>Percentage</Text>
              </View>
            </View>

            <View style={styles.additionalStats}>
              <View style={styles.additionalStatItem}>
                <Ionicons name="time-outline" size={24} color="#8B5CF6" />
                <Text style={styles.additionalStatLabel}>Late Count</Text>
                <Text style={styles.additionalStatValue}>{attendanceSummary.summary.late}</Text>
              </View>
              <View style={styles.additionalStatItem}>
                <Ionicons name="log-out-outline" size={24} color="#8B5CF6" />
                <Text style={styles.additionalStatLabel}>Early Count</Text>
                <Text style={styles.additionalStatValue}>{attendanceSummary.summary.early}</Text>
              </View>
              <View style={styles.additionalStatItem}>
                <Ionicons name="time-outline" size={24} color="#8B5CF6" />
                <Text style={styles.additionalStatLabel}>Overtime Hours</Text>
                <Text style={styles.additionalStatValue}>{attendanceSummary.summary.total_overtime_hours}</Text>
              </View>
            </View>

            <View style={styles.dataSources}>
              <Text style={styles.dataSourcesTitle}>Data Sources</Text>
              <View style={styles.dataSourceItem}>
                <Text style={styles.dataSourceLabel}>Daily Reports:</Text>
                <Text style={styles.dataSourceValue}>
                  {attendanceSummary.data_sources.daily_attendance_reports} records
                </Text>
              </View>
              <View style={styles.dataSourceItem}>
                <Text style={styles.dataSourceLabel}>Check-in Records:</Text>
                <Text style={styles.dataSourceValue}>
                  {attendanceSummary.data_sources.checkin_records} records
                </Text>
              </View>
              <View style={styles.dataSourceItem}>
                <Text style={styles.dataSourceLabel}>BMS Records:</Text>
                <Text style={styles.dataSourceValue}>
                  {attendanceSummary.data_sources.bms_records} records
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Attendance</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'report' && styles.activeTab]}
          onPress={() => setActiveTab('report')}
        >
          <Text style={[styles.tabText, activeTab === 'report' && styles.activeTabText]}>
            Report
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'summary' && styles.activeTab]}
          onPress={() => setActiveTab('summary')}
        >
          <Text style={[styles.tabText, activeTab === 'summary' && styles.activeTabText]}>
            Summary
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <PremiumLoader visible={loading} />
      ) : (
        activeTab === 'report' ? renderAttendanceReport() : renderAttendanceSummary()
      )}

      {/* Simple Date Picker Modal */}
      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Date</Text>
            <TextInput
              style={styles.datePickerInput}
              value={datePickerType === 'start' ? startDate : endDate}
              onChangeText={(text) => {
                if (datePickerType === 'start') {
                  setStartDate(text);
                } else {
                  setEndDate(text);
                }
              }}
              placeholder="YYYY-MM-DD"
              keyboardType="numeric"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={styles.confirmButtonText}>OK</Text>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 15,
    paddingTop: 50,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 10,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#8B5CF6',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  activeTabText: {
    color: 'white',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  dateRangeContainer: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 20,
  },
  dateInputContainer: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dateText: {
    fontSize: 14,
    color: '#374151',
  },
  fetchButton: {
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 20,
  },
  fetchButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  attendanceList: {
    flex: 1,
  },
  attendanceItem: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  attendanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  attendanceDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  attendanceDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  monthYearSelector: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 20,
  },
  selectorContainer: {
    flex: 1,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectorText: {
    fontSize: 14,
    color: '#374151',
  },
  summaryContainer: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  summaryHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 5,
  },
  summaryPeriod: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  additionalStats: {
    gap: 15,
    marginBottom: 20,
  },
  additionalStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  additionalStatLabel: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
  },
  additionalStatValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  dataSources: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 15,
  },
  dataSourcesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  dataSourceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  dataSourceLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  dataSourceValue: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    width: width * 0.8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 15,
    textAlign: 'center',
  },
  datePickerInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#E5E7EB',
  },
  confirmButton: {
    backgroundColor: '#8B5CF6',
  },
  cancelButtonText: {
    color: '#374151',
    fontWeight: '600',
  },
  confirmButtonText: {
    color: 'white',
    fontWeight: '600',
  },
});
