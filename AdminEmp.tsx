import React, { useMemo, useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { API_URL } from '@/constants/Config';
import { useAuth } from '@/contexts/AuthContext';

type Employee = {
  id: string;
  name: string;
  phone: string;
  status: 'active' | 'inactive' | 'hiring' | 'Pending' | 'Approved';
  email: string;
  department: string;
  designation: string;
  doj: string;
  manager: string;
  location: string;
  shift: string;
  address: string;
};

const EMPLOYEES_SEED: Employee[] = [
  {
    id: 'EMP001',
    name: 'Elite dental clinic',
    phone: '01110088889',
    status: 'active',
    email: 'elite.dental@company.com',
    department: 'Healthcare',
    designation: 'Clinic Partner',
    doj: '2024-02-10',
    manager: 'Keerthana',
    location: 'Chennai',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '12, Anna Salai, Chennai',
  },
  {
    id: 'EMP002',
    name: 'Muhammad Irfan',
    phone: '9876543210',
    status: 'active',
    email: 'm.irfan@company.com',
    department: 'Engineering',
    designation: 'Mobile Developer',
    doj: '2023-11-06',
    manager: 'Ranjith Kumar',
    location: 'Coimbatore',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '45, Gandhi Nagar, Coimbatore',
  },
  {
    id: 'EMP003',
    name: 'Harilben',
    phone: '123456789128',
    status: 'inactive',
    email: 'harilben@company.com',
    department: 'HR',
    designation: 'HR Executive',
    doj: '2022-07-18',
    manager: 'Keerthana',
    location: 'Madurai',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '8, Lake View Rd, Madurai',
  },
  {
    id: 'EMP004',
    name: 'Mark Nicolau',
    phone: '9988776655',
    status: 'active',
    email: 'mark.nicolau@company.com',
    department: 'Finance',
    designation: 'Accountant',
    doj: '2024-03-01',
    manager: 'Muhammad Irfan',
    location: 'Bengaluru',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '77, MG Road, Bengaluru',
  },
  {
    id: 'EMP005',
    name: 'Ranjith Kumar',
    phone: '9000000001',
    status: 'hiring',
    email: 'ranjith.kumar@company.com',
    department: 'Engineering',
    designation: 'Team Lead',
    doj: '2021-01-12',
    manager: 'Admin',
    location: 'Chennai',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '21, OMR, Chennai',
  },
  {
    id: 'EMP006',
    name: 'Keerthana',
    phone: '9000000002',
    status: 'active',
    email: 'keerthana@company.com',
    department: 'Operations',
    designation: 'Operations Manager',
    doj: '2020-09-25',
    manager: 'Admin',
    location: 'Chennai',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '3, T Nagar, Chennai',
  },
  {
    id: 'EMP007',
    name: 'Jhafrin',
    phone: '9000000003',
    status: 'inactive',
    email: 'jhafrin@company.com',
    department: 'Support',
    designation: 'Support Associate',
    doj: '2023-05-08',
    manager: 'Keerthana',
    location: 'Trichy',
    shift: 'General (9:30 AM - 6:30 PM)',
    address: '9, Rockfort, Trichy',
  },
];

// Helper to generate consistent color from string
const stringToColor = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
};

export default function AdminEmployeeScreen() {
  const router = useRouter();
  const { userRole, checkPermission, userData } = useAuth() as any;
  const isGlobalAdmin = userData?.is_global_admin;
  const canUpdate = isGlobalAdmin || checkPermission(11, 'update');
  const [showFullList, setShowFullList] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [draftEmployee, setDraftEmployee] = useState<Employee | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const formatDate = (date: Date) => {
    return date.toISOString().split('T')[0]; // YYYY-MM-DD
  };


  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      let url = `${API_URL}/admin/employees`;
      if (!userData?.is_global_admin) {
        url += `?manager_id=${userData?.user_id}`;
      }
      const response = await fetch(url);
      const data = await response.json();
      setEmployees(data);
    } catch (error) {
      console.error('Error fetching employees:', error);
      Alert.alert('Error', 'Failed to fetch employee directory');
    } finally {
      setLoading(false);
    }
  };

  const totalEmployees = employees.length;
  const activeEmployees = employees.filter(e => e.status === 'active').length;
  const inactiveEmployees = employees.filter(e => e.status === 'inactive').length;
  const hiringEmployees = employees.filter(e => e.status === 'hiring').length;

  const filteredEmployees = useMemo(() => {
    if (!searchText.trim()) {
      return employees;
    }
    const term = searchText.toLowerCase();
    return employees.filter(e =>
      e.name.toLowerCase().includes(term) ||
      e.phone.toLowerCase().includes(term) ||
      e.id.toLowerCase().includes(term),
    );
  }, [employees, searchText]);

  const visibleEmployees = showFullList ? filteredEmployees : filteredEmployees.slice(0, 4);

  const openEmployeeDetails = (employee: Employee) => {
    // Navigate based on status
    if (employee.status === 'Pending') {
      // Navigate to admin explore page
      router.push('/(tabs)/explore');
    } else if (employee.status === 'Approved') {
      // Navigate to employee explore page
      router.push('/(tabs)/explore');
    } else {
      // Default navigation to ProfileScreen
      router.push({
        pathname: '/ProfileScreen',
        params: { empId: employee.id }
      });
    }
  };

  const closeEmployeeDetails = () => {
    setDetailsVisible(false);
    setSelectedEmployee(null);
    setIsEditing(false);
    setDraftEmployee(null);
  };

  const startEdit = () => {
    if (!selectedEmployee) return;
    setDraftEmployee({ ...selectedEmployee });
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setDraftEmployee(null);
  };

  const saveEdit = () => {
    if (!draftEmployee) return;
    setEmployees(prev => prev.map(e => (e.id === draftEmployee.id ? draftEmployee : e)));
    setSelectedEmployee(draftEmployee);
    setIsEditing(false);
  };

  const renderEmployeeItem = ({ item }: { item: Employee }) => (
    <TouchableOpacity
      style={styles.employeeCard}
      activeOpacity={0.75}
      onPress={() => openEmployeeDetails(item)}
    >
      <View style={[styles.employeeAvatar, { backgroundColor: stringToColor(item.name) + '20' }]}>
        <Text style={[styles.employeeAvatarText, { color: stringToColor(item.name) }]}>
          {item.name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.employeeInfo}>
        <Text style={styles.employeeName}>{item.name}</Text>
        <Text style={styles.employeePhone}>{item.phone}</Text>
      </View>
      <View style={[
        styles.employeeStatusBadge,
        item.status === 'active'
          ? styles.statusActiveBg
          : item.status === 'inactive'
            ? styles.statusInactiveBg
            : styles.statusHiringBg,
      ]}>
        <Text style={[
          styles.employeeStatusText,
          item.status === 'active'
            ? styles.statusActiveText
            : item.status === 'inactive'
              ? styles.statusInactiveText
              : styles.statusHiringText,
        ]}>
          {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#9CA3AF" style={{ marginLeft: 10 }} />
    </TouchableOpacity>
  );

  const StatCard = ({ title, count, color, borderColor }: any) => (
    <View style={[styles.statCard, { borderLeftColor: borderColor }]}>
      <Text style={[styles.statCount, { color: color }]}>{count}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' }}>
        <ActivityIndicator size="large" color="#8B5CF6" />
        <Text style={{ marginTop: 12, color: '#6B7280' }}>Loading directory...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Employee Directory</Text>
        <TouchableOpacity style={styles.iconButton} onPress={() => setSearchOpen(!searchOpen)}>
          <Ionicons name="search" size={22} color="#4B5563" />
        </TouchableOpacity>
      </View>

      {/* SEARCH BAR */}
      {searchOpen && (
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color="#9CA3AF" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, ID or phone..."
            placeholderTextColor="#9CA3AF"
            value={searchText}
            onChangeText={setSearchText}
            autoFocus
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <Ionicons name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* STATS SECTION */}
        {!showFullList && (
          <View style={styles.statsRow}>
            <StatCard title="Total" count={totalEmployees} color="#1F2937" borderColor="#1F2937" />
            <StatCard title="Active" count={activeEmployees} color="#059669" borderColor="#059669" />
            <StatCard title="Inactive" count={inactiveEmployees} color="#DC2626" borderColor="#DC2626" />
          </View>
        )}

        {/* LIST HEADER */}
        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>All Employees</Text>
            <Text style={styles.listSubtitle}>Manage your team members</Text>
          </View>
          {!showFullList && (
            <TouchableOpacity onPress={() => setShowFullList(true)}>
              <Text style={styles.seeAllText}>View All</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* EMPLOYEE LIST */}
        <View style={styles.listContainer}>
          {visibleEmployees.map((item) => (
            <View key={item.id}>
              {renderEmployeeItem({ item })}
            </View>
          ))}
        </View>

        {/* Bottom spacing for scroll */}
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Employee Details Popup */}
      <Modal
        visible={detailsVisible}
        transparent
        animationType="fade"
        onRequestClose={closeEmployeeDetails}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ width: '100%', maxWidth: 420 }}
          >
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <View style={[styles.modalAvatar, { backgroundColor: selectedEmployee ? stringToColor(selectedEmployee.name) + '20' : '#EEF2FF' }]}>
                    <Text style={[styles.modalAvatarText, { color: selectedEmployee ? stringToColor(selectedEmployee.name) : '#4F46E5' }]}>
                      {selectedEmployee?.name?.charAt(0)?.toUpperCase() ?? 'E'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalTitle} numberOfLines={1}>
                      {selectedEmployee?.name ?? 'Employee'}
                    </Text>
                    <Text style={styles.modalSubtitle}>
                      {selectedEmployee?.id ?? ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalHeaderActions}>
                  {canUpdate && (
                    !isEditing ? (
                      <TouchableOpacity style={styles.modalEditButton} onPress={startEdit}>
                        <Ionicons name="create-outline" size={18} color="#111827" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={styles.modalCancelButton} onPress={cancelEdit}>
                        <Ionicons name="close" size={18} color="#111827" />
                      </TouchableOpacity>
                    )
                  )}
                  <TouchableOpacity style={styles.modalCloseButton} onPress={closeEmployeeDetails}>
                    <Ionicons name="close" size={20} color="#111827" />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.modalDivider} />

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 }}>
                <View style={styles.detailTopBanner}>
                  <View style={styles.badgesRow}>
                    <View style={[styles.pill, styles.pillNeutral]}>
                      <Ionicons name="id-card-outline" size={14} color="#4B5563" />
                      <Text style={styles.pillText}>{selectedEmployee?.id ?? '—'}</Text>
                    </View>
                    <View style={[
                      styles.pill,
                      selectedEmployee?.status === 'active'
                        ? styles.pillGreen
                        : selectedEmployee?.status === 'inactive'
                          ? styles.pillRed
                          : styles.pillAmber,
                    ]}>
                      <Text style={styles.pillText}>
                        {(selectedEmployee?.status ?? '—').toString().toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.bannerHint}>
                    {isEditing ? 'Edit mode: update details and tap Save' : 'Tap the pencil to edit employee details'}
                  </Text>
                </View>

                <View style={styles.detailGrid}>
                  <DetailField label="Employee ID" value={(isEditing ? draftEmployee?.id : selectedEmployee?.id) ?? ''} editable={false} />
                  <DetailField
                    label="Status"
                    value={(isEditing ? draftEmployee?.status : selectedEmployee?.status) ?? ''}
                    editable={isEditing}
                    hint="active / inactive / hiring"
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, status: t as any } : p))}
                  />
                  <DetailField
                    label="Phone"
                    value={(isEditing ? draftEmployee?.phone : selectedEmployee?.phone) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, phone: t } : p))}
                  />
                  <DetailField
                    label="Email"
                    value={(isEditing ? draftEmployee?.email : selectedEmployee?.email) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, email: t } : p))}
                  />
                  <DetailField
                    label="Department"
                    value={(isEditing ? draftEmployee?.department : selectedEmployee?.department) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, department: t } : p))}
                  />
                  <DetailField
                    label="Designation"
                    value={(isEditing ? draftEmployee?.designation : selectedEmployee?.designation) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, designation: t } : p))}
                  />
                  <DetailField
                    label="Date of Joining"
                    value={(isEditing ? draftEmployee?.doj : selectedEmployee?.doj) ?? ''}
                    editable={isEditing}
                    isDate={true}
                    onPress={() => setShowDatePicker(true)}
                  />
                  {showDatePicker && isEditing && (
                    <DateTimePicker
                      value={draftEmployee?.doj ? new Date(draftEmployee.doj) : new Date()}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={(event, selectedDate) => {
                        setShowDatePicker(false);
                        if (selectedDate) {
                          setDraftEmployee(p => (p ? { ...p, doj: formatDate(selectedDate) } : p));
                        }
                      }}
                    />
                  )}
                  <DetailField
                    label="Manager"
                    value={(isEditing ? draftEmployee?.manager : selectedEmployee?.manager) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, manager: t } : p))}
                  />
                  <DetailField
                    label="Location"
                    value={(isEditing ? draftEmployee?.location : selectedEmployee?.location) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, location: t } : p))}
                  />
                  <DetailField
                    label="Shift"
                    value={(isEditing ? draftEmployee?.shift : selectedEmployee?.shift) ?? ''}
                    editable={isEditing}
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, shift: t } : p))}
                  />
                  <DetailField
                    label="Address"
                    value={(isEditing ? draftEmployee?.address : selectedEmployee?.address) ?? ''}
                    editable={isEditing}
                    full
                    multiline
                    onChange={(t) => setDraftEmployee(p => (p ? { ...p, address: t } : p))}
                  />
                </View>
              </ScrollView>

              <View style={styles.actionBar}>
                {canUpdate && (
                  !isEditing ? (
                    <TouchableOpacity style={styles.primaryButton} onPress={startEdit}>
                      <Ionicons name="create-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.primaryButtonText}>Edit</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.actionRow}>
                      <TouchableOpacity style={styles.secondaryButton} onPress={cancelEdit}>
                        <Text style={styles.secondaryButtonText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.primaryButton} onPress={saveEdit}>
                        <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                        <Text style={styles.primaryButtonText}>Save</Text>
                      </TouchableOpacity>
                    </View>
                  )
                )}
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DetailField({
  label,
  value,
  editable,
  onChange,
  full,
  hint,
  multiline,
  isDate,
  onPress,
}: {
  label: string;
  value: string;
  editable: boolean;
  onChange?: (t: string) => void;
  full?: boolean;
  hint?: string;
  multiline?: boolean;
  isDate?: boolean;
  onPress?: () => void;
}) {
  return (
    <View style={[styles.detailItem, full && styles.detailItemFull]}>
      <View style={styles.detailLabelRow}>
        <Text style={styles.detailLabel}>{label}</Text>
        {!!hint && <Text style={styles.detailHint}>{hint}</Text>}
      </View>
      {editable ? (
        isDate ? (
          <TouchableOpacity onPress={onPress} style={styles.detailInput}>
            <Text style={{ color: value ? '#1F2937' : '#9CA3AF' }}>{value || 'Select Date'}</Text>
          </TouchableOpacity>
        ) : (
          <TextInput
            value={value}
            onChangeText={onChange}
            style={[styles.detailInput, multiline && styles.detailInputMultiline]}
            placeholder="—"
            placeholderTextColor="#9CA3AF"
            multiline={!!multiline}
          />
        )
      ) : (
        <Text style={styles.detailValue} numberOfLines={full ? 3 : 1}>
          {value?.toString() || '—'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 15 : 0
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 8,
    paddingTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 0,
    paddingVertical: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.5,
  },
  iconButton: {
    padding: 8,
  },

  // Search Styles
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1F2937',
    height: 20,
  },

  // Stats Styles - Modern Cards
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
    alignItems: 'center',
  },
  statCount: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 5,
  },
  statTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // List Header Styles
  listHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 1,
  },
  listSubtitle: {
    fontSize: 13,
    color: '#6B7280',
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
    marginBottom: 2,
  },

  // Employee Card Styles
  listContainer: {
    paddingBottom: 10,
  },
  employeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 1,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  employeeAvatar: {
    width: 34,
    height: 34,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  employeeAvatarText: {
    fontSize: 20,
    fontWeight: '700',
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 2,
  },
  employeePhone: {
    fontSize: 13,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  employeeStatusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  employeeStatusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // Pastel Colors for Status
  statusActiveBg: { backgroundColor: '#D1FAE5' }, // Light Green
  statusActiveText: { color: '#047857' },

  statusInactiveBg: { backgroundColor: '#FEE2E2' }, // Light Red
  statusInactiveText: { color: '#B91C1C' },

  statusHiringBg: { backgroundColor: '#FEF3C7' }, // Light Amber
  statusHiringText: { color: '#B45309' },

  // Modal (Details Popup)
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 10,
  },
  modalAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAvatarText: {
    fontSize: 20,
    fontWeight: '800',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  modalSubtitle: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalEditButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTopBanner: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillNeutral: { backgroundColor: '#F9FAFB', borderColor: '#E5E7EB' },
  pillGreen: { backgroundColor: '#D1FAE5', borderColor: '#A7F3D0' },
  pillRed: { backgroundColor: '#FEE2E2', borderColor: '#FECACA' },
  pillAmber: { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' },
  pillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: 0.3,
  },
  bannerHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 14,
    gap: 10,
  },
  detailItem: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  detailItemFull: {
    width: '100%',
  },
  detailLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailHint: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  detailInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  detailInputMultiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#111827',
    paddingVertical: 12,
    borderRadius: 14,
    flex: 1,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  secondaryButtonText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '800',
  },
});
