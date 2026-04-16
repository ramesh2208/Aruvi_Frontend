import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';

const { width, height } = Dimensions.get('window');

export default function AdminAttendanceScreen() {
  const router = useRouter();
  const { userData } = useAuth();

  const [loading, setLoading] = useState(false);
  const [teamAttendance, setTeamAttendance] = useState<any[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [employeeDetails, setEmployeeDetails] = useState<any>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerType, setDatePickerType] = useState<'start' | 'end'>('start');
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);

  const fetchTeamAttendance = async () => {
    if (!userData?.user_id || !startDate || !endDate) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/team-attendance/${userData.user_id}?start_date=${startDate}&end_date=${endDate}`);
      if (response.ok) {
        const data = await response.json();
        setTeamAttendance(data.team_attendance || []);
      } else {
        Alert.alert('Error', 'Failed to fetch team attendance');
      }
    } catch (error) {
      console.error('Error fetching team attendance:', error);
      Alert.alert('Error', 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployeeDetails = async (empId: string) => {
    try {
      const response = await fetch(`${API_URL}/attendance-report/${empId}?start_date=${startDate}&end_date=${endDate}`);
      if (response.ok) {
        const data = await response.json();
        setEmployeeDetails(data);
      } else {
        Alert.alert('Error', 'Failed to fetch employee details');
      }
    } catch (error) {
      console.error('Error fetching employee details:', error);
      Alert.alert('Error', 'Network error');
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchTeamAttendance();
    }, [startDate, endDate])
  );

  useEffect(() => {
    // Set default date range
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    
    setStartDate(firstDay.toISOString().split('T')[0]);
    setEndDate(lastDay.toISOString().split('T')[0]);
  }, []);

  const getAttendanceColor = (percentage: number) => {
    if (percentage >= 90) return '#10B981';
    if (percentage >= 75) return '#F59E0B';
    return '#EF4444';
  };

  const handleEmployeePress = (employee: any) => {
    setSelectedEmployee(employee);
    setShowEmployeeModal(true);
    fetchEmployeeDetails(employee.emp_id);
  };

  const renderTeamOverview = () => {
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
          onPress={fetchTeamAttendance}
          disabled={loading}
        >
          <Text style={styles.fetchButtonText}>
            {loading ? 'Fetching...' : 'Fetch Team Attendance'}
          </Text>
        </TouchableOpacity>

        {/* Team Summary Cards */}
        <View style={styles.summaryCards}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryCardTitle}>Team Size</Text>
            <Text style={styles.summaryCardValue}>{teamAttendance.length}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryCardTitle}>Avg Attendance</Text>
            <Text style={styles.summaryCardValue}>
              {teamAttendance.length > 0 
                ? Math.round(teamAttendance.reduce((sum, emp) => sum + emp.attendance_percentage, 0) / teamAttendance.length)
                : 0}%
            </Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryCardTitle}>Low Performers</Text>
            <Text style={styles.summaryCardValue}>
              {teamAttendance.filter(emp => emp.attendance_percentage < 75).length}
            </Text>
          </View>
        </View>

        <ScrollView style={styles.employeeList}>
          {teamAttendance.map((employee, index) => (
            <TouchableOpacity 
              key={index} 
              style={styles.employeeItem}
              onPress={() => handleEmployeePress(employee)}
            >
              <View style={styles.employeeHeader}>
                <View style={styles.employeeInfo}>
                  <Text style={styles.employeeName}>{employee.name}</Text>
                  <Text style={styles.employeeId}>{employee.emp_id}</Text>
                  <Text style={styles.employeeDepartment}>{employee.department}</Text>
                </View>
                <View style={styles.attendancePercentage}>
                  <Text style={[
                    styles.percentageText, 
                    { color: getAttendanceColor(employee.attendance_percentage) }
                  ]}>
                    {employee.attendance_percentage}%
                  </Text>
                  <Ionicons 
                    name="chevron-forward" 
                    size={20} 
                    color="#6B7280" 
                  />
                </View>
              </View>
              
              <View style={styles.attendanceStats}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{employee.total_days}</Text>
                  <Text style={styles.statLabel}>Total Days</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: '#10B981' }]}>{employee.present}</Text>
                  <Text style={styles.statLabel}>Present</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: '#EF4444' }]}>{employee.absent}</Text>
                  <Text style={styles.statLabel}>Absent</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: '#F59E0B' }]}>{employee.total_days - employee.present - employee.absent}</Text>
                  <Text style={styles.statLabel}>Leave</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderEmployeeModal = () => {
    if (!employeeDetails) return null;

    return (
      <Modal
        visible={showEmployeeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEmployeeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.employeeModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Employee Attendance Details</Text>
              <TouchableOpacity onPress={() => setShowEmployeeModal(false)}>
                <Ionicons name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.employeeDetailHeader}>
                <Text style={styles.employeeDetailName}>{selectedEmployee?.name}</Text>
                <Text style={styles.employeeDetailId}>{selectedEmployee?.emp_id}</Text>
                <Text style={styles.employeeDetailDept}>{selectedEmployee?.department}</Text>
              </View>

              <View style={styles.attendanceSummary}>
                <Text style={styles.summaryTitle}>Summary</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Days:</Text>
                  <Text style={styles.summaryValue}>{employeeDetails.summary.total_days}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Present:</Text>
                  <Text style={[styles.summaryValue, { color: '#10B981' }]}>{employeeDetails.summary.present}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Absent:</Text>
                  <Text style={[styles.summaryValue, { color: '#EF4444' }]}>{employeeDetails.summary.absent}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Late:</Text>
                  <Text style={[styles.summaryValue, { color: '#F59E0B' }]}>{employeeDetails.summary.late}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Early:</Text>
                  <Text style={[styles.summaryValue, { color: '#F59E0B' }]}>{employeeDetails.summary.early}</Text>
                </View>
              </View>

              <View style={styles.recentAttendance}>
                <Text style={styles.recentTitle}>Recent Attendance</Text>
                {employeeDetails.attendance_data.slice(0, 10).map((record: any, index: number) => (
                  <View key={index} style={styles.attendanceRecord}>
                    <View style={styles.recordHeader}>
                      <Text style={styles.recordDate}>{record.date}</Text>
                      <View style={[
                        styles.recordStatus, 
                        { backgroundColor: record.status === 'P' ? '#10B981' : record.status === 'A' ? '#EF4444' : '#F59E0B' }
                      ]}>
                        <Text style={styles.recordStatusText}>
                          {record.status === 'P' ? 'Present' : record.status === 'A' ? 'Absent' : 'Leave'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.recordDetails}>
                      <Text style={styles.recordDetail}>In: {record.min_in || record.in_time || '--:--'}</Text>
                      <Text style={styles.recordDetail}>Out: {record.max_out || record.out_time || '--:--'}</Text>
                      <Text style={styles.recordDetail}>Duration: {record.duration || '0Hr 0Min'}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Team Attendance</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <PremiumLoader visible={loading} />
      ) : (
        renderTeamOverview()
      )}

      {renderEmployeeModal()}

      {/* Date Picker Modal */}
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
  summaryCards: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  summaryCardTitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 5,
  },
  summaryCardValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
  },
  employeeList: {
    flex: 1,
  },
  employeeItem: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  employeeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
  },
  employeeId: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  employeeDepartment: {
    fontSize: 12,
    color: '#6B7280',
  },
  attendancePercentage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  percentageText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  attendanceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: '#6B7280',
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
  employeeModalContent: {
    backgroundColor: 'white',
    borderRadius: 15,
    width: width * 0.9,
    maxHeight: height * 0.8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalBody: {
    flex: 1,
    padding: 20,
  },
  employeeDetailHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  employeeDetailName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 5,
  },
  employeeDetailId: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 2,
  },
  employeeDetailDept: {
    fontSize: 14,
    color: '#6B7280',
  },
  attendanceSummary: {
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  recentAttendance: {
    flex: 1,
  },
  recentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 10,
  },
  attendanceRecord: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recordDate: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  recordStatus: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  recordStatusText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  recordDetails: {
    gap: 2,
  },
  recordDetail: {
    fontSize: 12,
    color: '#6B7280',
  },
});
