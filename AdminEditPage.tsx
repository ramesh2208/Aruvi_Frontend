import React, { useState, useRef, useEffect } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
    Platform, SafeAreaView, Animated, Easing, Alert, ActivityIndicator, Modal, FlatList
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../../constants/Config';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PremiumLoader from '../../components/PremiumLoader';

interface AssignedEmployee {
    id: string; role: string; domain: string; empId: string; alloted: string; allocation: string;
    lead: string; startDate: string; endDate: string; attachment: string; description: string;
}

export default function AdminEditPage() {
    const router = useRouter();
    const params = useLocalSearchParams<any>();
    const [submitting, setSubmitting] = useState(false);
    const [loading, setLoading] = useState(false);
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    const [activeTab, setActiveTab] = useState<'edit' | 'assign'>('edit');
    const [isAssigningNew, setIsAssigningNew] = useState(false);
    const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);

    // List States
    const [roles, setRoles] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [domains, setDomains] = useState<any[]>([]);
    const [employees, setEmployees] = useState<any[]>([]);

    const [projectRefNo, setProjectRefNo] = useState('');
    const [clientName, setClientName] = useState('');
    const [projectName, setProjectName] = useState('');
    const [projectType, setProjectType] = useState('');
    const [projectManager, setProjectManager] = useState('');
    const [teamSize, setTeamSize] = useState('');
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [budget, setBudget] = useState('');
    const [duration, setDuration] = useState('');
    const [projectPriority, setProjectPriority] = useState('Medium');
    const [status, setStatus] = useState('Open');
    const [description, setDescription] = useState('');
    const [domId, setDomId] = useState('1');
    const [files, setFiles] = useState('');

    const [assignedList, setAssignedList] = useState<any[]>([]);
    const [assignForm, setAssignForm] = useState({
        emp_id: '',
        role_id: 0,
        dom_id: 0,
        dpt_id: 0,
        lead_id: '',
        from_date: new Date(),
        to_date: new Date(),
        task_description: '',
        allocation_pct: '100'
    });

    const [initialState, setInitialState] = useState<any>(null);
    const [hasChanges, setHasChanges] = useState(false);

    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);
    const [showAssignFromPicker, setShowAssignFromPicker] = useState(false);
    const [showAssignToPicker, setShowAssignToPicker] = useState(false);

    const [pickerVisible, setPickerVisible] = useState(false);
    const [pickerType, setPickerType] = useState<'status' | 'priority' | 'role' | 'dept' | 'domain' | 'emp' | 'lead' | null>(null);

    const triggerAnimation = () => {
        fadeAnim.setValue(0); slideAnim.setValue(20);
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
            Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) })
        ]).start();
    };

    const parseDate = (dateStr: string) => {
        if (!dateStr) return null;
        try {
            const months: any = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
            const parts = dateStr.split('-');
            if (parts.length === 3) return new Date(parseInt(parts[2]), months[parts[1]], parseInt(parts[0]));
        } catch (e) { }
        return new Date(dateStr);
    };

    const formatDate = (date: Date | null) => {
        if (!date || isNaN(date.getTime())) return '';
        const day = date.getDate().toString().padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${day}-${months[date.getMonth()]}-${date.getFullYear()}`;
    };

    const loadProjectDetails = async () => {
        if (!params.pro_id) return;
        try {
            setLoading(true);
            const response = await fetch(`${API_URL}/admin/projects/${params.pro_id}`);
            const proj = await response.json();

            const projData = {
                project_ref_no: proj.project_ref_no || '',
                client_ref_no: proj.client_ref_no || '',
                project_name: proj.project_name || '',
                project_type: proj.project_type || '',
                project_manager: proj.project_manager || '',
                team_size: proj.team_size?.toString() || '',
                start_date: parseDate(proj.start_date),
                end_date: parseDate(proj.end_date),
                budget: proj.budget || '',
                duration: proj.duration || '',
                project_priority: proj.project_priority || 'Medium',
                status: proj.status || 'Open',
                description: proj.description || '',
                dom_id: proj.dom_id || '1',
                files: proj.files || ''
            };

            setProjectRefNo(projData.project_ref_no);
            setClientName(projData.client_ref_no);
            setProjectName(projData.project_name);
            setProjectType(projData.project_type);
            setProjectManager(projData.project_manager);
            setTeamSize(projData.team_size);
            setStartDate(projData.start_date);
            setEndDate(projData.end_date);
            setBudget(projData.budget);
            setDuration(projData.duration);
            setProjectPriority(projData.project_priority);
            setStatus(projData.status);
            setDescription(projData.description);
            setDomId(projData.dom_id);
            setFiles(projData.files);

            setInitialState(projData);
            setHasChanges(false);

            // Load allocations
            const allocRes = await fetch(`${API_URL}/admin/projects/${params.pro_id}/allocations`);
            const allocData = await allocRes.json();
            setAssignedList(Array.isArray(allocData) ? allocData : []);

        } catch (error) {
            console.error('Error loading project:', error);
            setAssignedList([]);
        } finally { setLoading(false); }
    };

    useEffect(() => { triggerAnimation(); loadProjectDetails(); }, []);

    useEffect(() => {
        if (startDate && endDate) {
            const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays >= 30) {
                const months = Math.floor(diffDays / 30);
                const remainingDays = diffDays % 30;
                setDuration(`${months} Month${months > 1 ? 's' : ''}${remainingDays > 0 ? ` ${remainingDays} Day${remainingDays > 1 ? 's' : ''}` : ''}`);
            } else {
                setDuration(`${diffDays} Day${diffDays > 1 ? 's' : ''}`);
            }
        }
    }, [startDate, endDate]);

    useEffect(() => {
        if (!initialState) return;
        const currentData = {
            project_ref_no: projectRefNo,
            client_ref_no: clientName,
            project_name: projectName,
            project_type: projectType,
            project_manager: projectManager,
            team_size: teamSize,
            start_date: startDate,
            end_date: endDate,
            budget: budget,
            duration: duration,
            project_priority: projectPriority,
            status: status,
            description: description,
            dom_id: domId,
            files: files
        };

        const changed = JSON.stringify(currentData) !== JSON.stringify(initialState);
        setHasChanges(changed);
    }, [projectRefNo, clientName, projectName, projectType, projectManager, teamSize, startDate, endDate, budget, duration, projectPriority, status, description, domId, files]);

    const fetchDropdowns = async () => {
        try {
            const [roleRes, empRes, deptRes, domRes] = await Promise.all([
                fetch(`${API_URL}/admin/roles`),
                fetch(`${API_URL}/admin/employees/brief`),
                fetch(`${API_URL}/admin/departments`),
                fetch(`${API_URL}/admin/domains`)
            ]);
            const rData = await roleRes.json();
            const eData = await empRes.json();
            const dData = await deptRes.json();
            const dmData = await domRes.json();
            setRoles(Array.isArray(rData) ? rData : []);
            setEmployees(Array.isArray(eData) ? eData : []);
            setDepartments(Array.isArray(dData) ? dData : []);
            setDomains(Array.isArray(dmData) ? dmData : []);
        } catch (e) {
            console.error('Error fetching dropdowns:', e);
        }
    };

    useEffect(() => {
        if (activeTab === 'assign' && roles.length === 0) {
            fetchDropdowns();
        }
    }, [activeTab]);

    // Check if assign form is valid
    const isAssignFormValid = () => {
        const empIdValid = assignForm.emp_id && assignForm.emp_id.trim() !== '';
        const roleIdValid = assignForm.role_id && assignForm.role_id !== 0;
        const dptIdValid = assignForm.dpt_id && assignForm.dpt_id !== 0;
        const domIdValid = assignForm.dom_id && assignForm.dom_id !== 0;
        const leadIdValid = assignForm.lead_id && assignForm.lead_id.trim() !== '';
        const allocPctValid = assignForm.allocation_pct && assignForm.allocation_pct.trim() !== '';
        const fromDateValid = assignForm.from_date && assignForm.from_date !== null;
        const toDateValid = assignForm.to_date && assignForm.to_date !== null;
        const allocPctNumber = !isNaN(parseFloat(assignForm.allocation_pct || '0'));
        const allocPctRange = parseFloat(assignForm.allocation_pct || '0') >= 0 && parseFloat(assignForm.allocation_pct || '0') <= 100;
        
        const isValid = empIdValid && roleIdValid && dptIdValid && domIdValid && 
                     leadIdValid && allocPctValid && fromDateValid && toDateValid && 
                     allocPctNumber && allocPctRange;
        
        // Debug logging - remove this in production
        console.log('Form Validation Debug:', {
            emp_id: assignForm.emp_id,
            emp_id_valid: empIdValid,
            role_id: assignForm.role_id,
            role_id_valid: roleIdValid,
            dpt_id: assignForm.dpt_id,
            dpt_id_valid: dptIdValid,
            dom_id: assignForm.dom_id,
            dom_id_valid: domIdValid,
            lead_id: assignForm.lead_id,
            lead_id_valid: leadIdValid,
            allocation_pct: assignForm.allocation_pct,
            allocation_pct_valid: allocPctValid,
            from_date: assignForm.from_date,
            from_date_valid: fromDateValid,
            to_date: assignForm.to_date,
            to_date_valid: toDateValid,
            allocation_pct_number: allocPctNumber,
            allocation_pct_range: allocPctRange,
            is_valid: isValid
        });
        
        return isValid;
    };

    const handleRoleSelect = (role: any) => {
        setAssignForm(prev => ({
            ...prev,
            role_id: role.role_id,
            // Only auto-update dept/domain if they exist on the role
            dpt_id: role.dpt_id || prev.dpt_id,
            dom_id: role.dom_id || prev.dom_id
        }));
        setPickerVisible(false);
    };

    const handleEmployeeSelect = (empId: string) => {
        const emp = employees.find(e => e.emp_id === empId);
        if (emp) {
            setAssignForm(prev => ({
                ...prev,
                emp_id: empId,
                // Auto-populate based on employee profile
                dpt_id: emp.dpt_id || prev.dpt_id,
                dom_id: emp.dom_id || prev.dom_id
            }));
        }
        setPickerVisible(false);
    };

    const toInitCap = (str: string) => {
        if (!str) return '';
        return str.toLowerCase().replace(/-/g, ' ').split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    };

    const handleUpdateProject = async () => {
        if (!projectRefNo || !projectName || !clientName || !projectManager || !teamSize || !startDate || !endDate || !budget) {
            Alert.alert('Validation', 'Please fill all required fields (*) ');
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            Alert.alert('Date range Error', 'Timeline must not go backwards! End date cannot be before start date.');
            return;
        }

        Alert.alert('Confirm Update', 'Are you sure you want to save these changes?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: proceedUpdate }
        ]);
    };

    const proceedUpdate = async () => {
        try {
            setSubmitting(true);
            const userId = await AsyncStorage.getItem('user_id') || 'Admin';
            const payload = {
                project_ref_no: projectRefNo, project_name: projectName, project_type: projectType || null,
                team_size: parseInt(teamSize) || 0, budget: budget, start_date: formatDate(startDate),
                end_date: formatDate(endDate), project_manager: projectManager, status: status,
                duration: duration, description: description || null, client_ref_no: clientName,
                dom_id: domId || '1', updated_by: userId, project_priority: projectPriority || null,
                attribute1: "", attribute2: "", attribute3: "", attribute4: "", attribute5: "",
                attribute6: "", attribute7: "", attribute8: "", attribute9: "", attribute10: "",
                attribute11: "", attribute12: "", attribute13: "", attribute14: "", attribute15: "",
                files: files || null,
            };
            const res = await fetch(`${API_URL}/admin/projects/${params.pro_id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('Update failed');
            Alert.alert('Success', 'Project updated!', [{ text: 'OK', onPress: () => router.back() }]);
        } catch (error: any) {
            Alert.alert('Error', error?.message || 'Update failed');
        } finally { setSubmitting(false); }
    };

    const openAssignForm = (data: any = null) => {
        if (roles.length === 0) fetchDropdowns(); // Ensure data exists
        if (data) {
            setAssignForm({
                emp_id: data.emp_id,
                role_id: data.role_id,
                dom_id: data.dom_id,
                dpt_id: data.dpt_id,
                lead_id: data.lead_id,
                from_date: parseDate(data.from_date) || new Date(),
                to_date: parseDate(data.to_date) || new Date(),
                task_description: data.task_description,
                allocation_pct: data.allocation_pct
            });
            setEditingAssignmentId(data.assign_id);
        }
        else {
            setAssignForm({
                emp_id: '', role_id: 0, dom_id: 0, dpt_id: 0, lead_id: '',
                from_date: new Date(), to_date: new Date(), task_description: '', allocation_pct: '100'
            });
            setEditingAssignmentId(null);
        }
        setIsAssigningNew(true);
        triggerAnimation();
    };

    const validateAssignForm = () => {
        const errors = [];
        
        // Check required fields
        if (!assignForm.emp_id.trim()) {
            errors.push('Employee is required');
        }
        if (!assignForm.role_id || assignForm.role_id === 0) {
            errors.push('Role is required');
        }
        if (!assignForm.dpt_id || assignForm.dpt_id === 0) {
            errors.push('Department is required');
        }
        if (!assignForm.dom_id || assignForm.dom_id === 0) {
            errors.push('Domain is required');
        }
        if (!assignForm.lead_id.trim()) {
            errors.push('Lead is required');
        }
        if (!assignForm.allocation_pct.trim()) {
            errors.push('Allocation % is required');
        }
        if (!assignForm.from_date) {
            errors.push('From Date is required');
        }
        if (!assignForm.to_date) {
            errors.push('To Date is required');
        }
        
        // Validate allocation percentage
        const allocPct = parseFloat(assignForm.allocation_pct);
        if (isNaN(allocPct) || allocPct < 0 || allocPct > 100) {
            errors.push('Allocation % must be between 0 and 100');
        }
        
        return errors;
    };

    const handleAssignEmployee = async () => {
        // Validate form before submission
        const errors = validateAssignForm();
        if (errors.length > 0) {
            Alert.alert('Validation Error', errors.join('\n'));
            return;
        }
        try {
            setSubmitting(true);
            const userId = await AsyncStorage.getItem('user_id') || 'Admin';
            const payload = {
                pro_id: parseInt(params.pro_id),
                emp_id: assignForm.emp_id,
                role_id: assignForm.role_id,
                dom_id: assignForm.dom_id,
                dpt_id: assignForm.dpt_id,
                lead_id: assignForm.lead_id,
                from_date: formatDate(assignForm.from_date),
                to_date: formatDate(assignForm.to_date),
                task_description: assignForm.task_description,
                allocation_pct: assignForm.allocation_pct,
                created_by: userId
            };

            const res = await fetch(`${API_URL}/admin/projects/${params.pro_id}/allocations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error('Assignment failed');
            Alert.alert('Success', 'Employee assigned!');
            setIsAssigningNew(false);
            loadProjectDetails(); // Refresh list
        } catch (e: any) {
            Alert.alert('Error', e.message);
        } finally {
            setSubmitting(false);
        }
    };

    const renderInput = (label: string, value: string, setValue: (v: string) => void, icon?: string, numeric?: boolean, editable: boolean = true, maxLength?: number) => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}</Text>
            <View style={[styles.inputContainer, !editable && { backgroundColor: '#F1F5F9' }]}>
                <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={(v) => setValue(v.replace(/^\s+/, ''))}
                    keyboardType={numeric ? 'numeric' : 'default'}
                    editable={editable}
                    maxLength={maxLength}
                />
                {icon && <Ionicons name={icon as any} size={14} color="#64748B" style={{ marginRight: 10 }} />}
            </View>
        </View>
    );

    const renderDateInput = (label: string, value: Date | null, onPress: () => void) => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}</Text>
            <TouchableOpacity style={styles.inputContainer} onPress={onPress}>
                <Text style={styles.input}>{formatDate(value) || 'Select date'}</Text>
                <Ionicons name="calendar-outline" size={14} color="#64748B" style={{ marginRight: 10 }} />
            </TouchableOpacity>
        </View>
    );

    const renderDropdown = (label: string, value: string, type: 'status' | 'priority' | 'role' | 'dept' | 'domain' | 'emp' | 'lead') => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}</Text>
            <TouchableOpacity style={styles.inputContainer} onPress={() => { setPickerType(type); setPickerVisible(true); }}>
                <Text style={styles.input}>{value || `Select ${label}`}</Text>
                <Ionicons name="chevron-down" size={14} color="#64748B" style={{ marginRight: 10 }} />
            </TouchableOpacity>
        </View>
    );

    const renderReadOnly = (label: string, value: string) => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}</Text>
            <View style={[styles.inputContainer, { backgroundColor: '#F1F5F9' }]}><Text style={[styles.input, { color: '#475569' }]}>{value || '—'}</Text></View>
        </View>
    );

    // Unified loading state handled by PremiumLoader

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />
            <LinearGradient colors={['#0F172A', '#1E293B']} style={styles.headerGradient}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}><Ionicons name="chevron-back" size={20} color="#FFF" /></TouchableOpacity>
                    <Text style={styles.headerTitle}>Project Setting</Text>
                    <View style={{ width: 30 }} />
                </View>
                <View style={styles.tabSwitcher}>
                    <TouchableOpacity style={[styles.tab, activeTab === 'edit' && styles.tabActive]} onPress={() => { setActiveTab('edit'); triggerAnimation(); }}><Text style={[styles.tabText, activeTab === 'edit' && styles.tabTextActive]}>Edit Project</Text></TouchableOpacity>
                    <TouchableOpacity style={[styles.tab, activeTab === 'assign' && styles.tabActiveAssign]} onPress={() => { setActiveTab('assign'); setIsAssigningNew(false); triggerAnimation(); }}><Text style={[styles.tabText, activeTab === 'assign' && styles.tabTextActiveAssign]}>Employees</Text></TouchableOpacity>
                </View>
            </LinearGradient>

            <Animated.View style={[styles.contentContainer, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    {activeTab === 'edit' ? (
                        <View style={styles.formCard}>
                            <View style={styles.grid}>{renderInput('Ref No', projectRefNo, setProjectRefNo, undefined, false, false)}{renderInput('Client Name', clientName, setClientName)}</View>
                            <View style={styles.grid}>{renderInput('Project Name', projectName, setProjectName, undefined, false, true, 100)}{renderDropdown('Status', status, 'status')}</View>
                            <View style={styles.separator} />
                            <View style={styles.grid}>{renderInput('Manager', projectManager, setProjectManager)}{renderInput('Team Size', teamSize, setTeamSize, undefined, true, true, 2)}</View>
                            <View style={styles.grid}>{renderDateInput('Start Date', startDate, () => setShowStartDatePicker(true))}{renderDateInput('End Date', endDate, () => setShowEndDatePicker(true))}</View>
                            <View style={styles.grid}>{renderInput('Duration', duration, setDuration, undefined, false, false)}{renderDropdown('Priority', projectPriority, 'priority')}</View>
                            <View style={styles.separator} />
                            <View style={styles.grid}>{renderInput('Budget', budget, setBudget, undefined, true)}{renderInput('Domain Name', domId, setDomId, undefined, true)}</View>
                            <View style={styles.fullWidthField}><Text style={styles.label}>Description</Text><TextInput style={styles.textArea} multiline value={description} onChangeText={(v) => setDescription(v.replace(/^\s+/, ''))} /></View>
                             <TouchableOpacity
                                 style={[styles.saveBtn, !hasChanges && { opacity: 0.6 }]}
                                 onPress={handleUpdateProject}
                                 disabled={submitting || !hasChanges}
                             >
                                 <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.saveBtnGradient}>
                                     {submitting ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
                                 </LinearGradient>
                             </TouchableOpacity>
                        </View>
                    ) : (
                        !isAssigningNew ? (
                            <View style={styles.formCard}>
                                <View style={styles.grid}>{renderReadOnly('Ref No', projectRefNo)}{renderReadOnly('Client', clientName)}</View>
                                <View style={styles.grid}>{renderReadOnly('Project', projectName)}{renderReadOnly('Status', status)}</View>
                                <View style={styles.separator} />
                                <View style={styles.grid}>{renderReadOnly('Manager', projectManager)}{renderReadOnly('Budget', budget)}</View>
                                <View style={styles.grid}>{renderReadOnly('Start', formatDate(startDate))}{renderReadOnly('End', formatDate(endDate))}</View>
                                <View style={styles.fullWidthField}><Text style={styles.label}>Description</Text><Text style={styles.readOnlyDesc}>{description || '—'}</Text></View>
                                <View style={styles.separator} />
                                <View style={{ alignItems: 'flex-end', marginBottom: 15 }}>
                                    <TouchableOpacity style={styles.assignBtn} onPress={() => openAssignForm()}><Ionicons name="add" size={16} color="#FFF" /><Text style={{ color: '#FFF', fontWeight: 'bold' }}> Assign Employee</Text></TouchableOpacity>
                                </View>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.table}>
                                    <View>
                                        <View style={styles.tableHeader}>
                                            <Text style={[styles.th, { width: 150 }]}>Employee</Text>
                                            <Text style={[styles.th, { width: 120 }]}>Role</Text>
                                            <Text style={[styles.th, { width: 120 }]}>Dept</Text>
                                            <Text style={[styles.th, { width: 120 }]}>Domain</Text>
                                            <Text style={[styles.th, { width: 80 }]}>Alloted</Text>
                                            <Text style={[styles.th, { width: 100 }]}>From</Text>
                                            <Text style={[styles.th, { width: 100 }]}>To</Text>
                                        </View>
                                        {(!Array.isArray(assignedList) || assignedList.length === 0) ? (
                                            <Text style={styles.emptyTable}>No employees assigned</Text>
                                        ) : (
                                            assignedList.map((emp, i) => (
                                                <View key={i} style={styles.tableRow}>
                                                    <Text style={[styles.td, { width: 150 }]}>{emp.emp_name}</Text>
                                                    <Text style={[styles.td, { width: 120 }]}>{emp.role_name}</Text>
                                                    <Text style={[styles.td, { width: 120 }]}>{emp.dept_name}</Text>
                                                    <Text style={[styles.td, { width: 120 }]}>{emp.dom_name}</Text>
                                                    <Text style={[styles.td, { width: 80 }]}>{emp.allocation_pct}%</Text>
                                                    <Text style={[styles.td, { width: 100 }]}>{emp.from_date}</Text>
                                                    <Text style={[styles.td, { width: 100 }]}>{emp.to_date}</Text>
                                                </View>
                                            ))
                                        )}
                                    </View>
                                </ScrollView>
                            </View>
                        ) : (
                            <View style={styles.formCard}>
                                <Text style={styles.sectionTitle}>Assign Employee</Text>
                                <View style={styles.grid}>
                                    {renderDropdown('Role *', roles.find(r => r.role_id === assignForm.role_id)?.role || '', 'role')}
                                    {renderDropdown('Employee *', employees.find(e => e.emp_id === assignForm.emp_id)?.name || '', 'emp')}
                                </View>
                                <View style={styles.grid}>
                                    {renderDropdown('Department *', departments.find(d => d.dpt_id === assignForm.dpt_id)?.department || '', 'dept')}
                                    {renderDropdown('Domain *', domains.find(d => d.dom_id === assignForm.dom_id)?.domain || '', 'domain')}
                                </View>
                                <View style={styles.grid}>
                                    {renderDropdown('Lead *', employees.find(e => e.emp_id === assignForm.lead_id)?.name || '', 'lead')}
                                    {renderInput('Alloted (%) *', assignForm.allocation_pct, (v) => setAssignForm({ ...assignForm, allocation_pct: v }), undefined, true)}
                                </View>
                                <View style={styles.grid}>
                                    {renderDateInput('From Date *', assignForm.from_date, () => setShowAssignFromPicker(true))}
                                    {renderDateInput('To Date *', assignForm.to_date, () => setShowAssignToPicker(true))}
                                </View>
                                <View style={styles.fullWidthField}>
                                    <Text style={styles.label}>Task Description *</Text>
                                    <TextInput
                                        style={styles.textArea}
                                        multiline
                                        value={assignForm.task_description}
                                        onChangeText={(v) => setAssignForm({ ...assignForm, task_description: v })}
                                    />
                                </View>
                                <TouchableOpacity 
                                    style={[styles.saveBtn, { marginTop: 20 }, !isAssignFormValid() && styles.disabledButton]} 
                                    onPress={handleAssignEmployee} 
                                    disabled={submitting || !isAssignFormValid()}
                                >
                                    <LinearGradient colors={isAssignFormValid() ? ['#10B981', '#059669'] : ['#9CA3AF', '#6B7280']} style={styles.saveBtnGradient}>
                                        {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Assign Employee</Text>}
                                    </LinearGradient>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => setIsAssigningNew(false)} style={{ marginTop: 15, alignItems: 'center' }}><Text style={{ color: '#64748B', fontWeight: 'bold' }}>Cancel</Text></TouchableOpacity>
                            </View>
                        )
                    )}
                </ScrollView>
            </Animated.View>

            {(showStartDatePicker || showEndDatePicker || showAssignFromPicker || showAssignToPicker) && (
                <DateTimePicker
                    value={(showStartDatePicker ? startDate : showEndDatePicker ? endDate : showAssignFromPicker ? assignForm.from_date : assignForm.to_date) || new Date()}
                    mode="date"
                    display="default"
                    minimumDate={showEndDatePicker ? (startDate || new Date()) : (showAssignToPicker ? assignForm.from_date : new Date())}
                    onChange={(e, d) => {
                        setShowStartDatePicker(false); setShowEndDatePicker(false); setShowAssignFromPicker(false); setShowAssignToPicker(false);
                        if (d) {
                            if (showStartDatePicker) setStartDate(d);
                            else if (showEndDatePicker) setEndDate(d);
                            else if (showAssignFromPicker) setAssignForm({ ...assignForm, from_date: d });
                            else setAssignForm({ ...assignForm, to_date: d });
                        }
                    }}
                />
            )}
            <PremiumLoader visible={loading || submitting} />
            <Modal visible={pickerVisible} transparent animationType="fade">
                <TouchableOpacity style={styles.modalOverlay} onPress={() => setPickerVisible(false)}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Select {pickerType}</Text>
                        <FlatList
                            data={(
                                pickerType === 'status' ? ['Open', 'In Progress', 'Closed'] :
                                    pickerType === 'priority' ? ['Low', 'Medium', 'High'] :
                                        pickerType === 'role' ? roles.map(r => ({ label: r.role, value: r })) :
                                            pickerType === 'dept' ? departments.map(d => ({ label: d.department, value: d.dpt_id })) :
                                                pickerType === 'domain' ? domains.map(d => ({ label: d.domain, value: d.dom_id })) :
                                                    (pickerType === 'emp' || pickerType === 'lead') ?
                                                        employees
                                                            .filter(e => {
                                                                if (pickerType === 'lead') return true;
                                                                if (!assignForm.role_id) return true;
                                                                // String comparison for safety
                                                                return String(e.role_id) === String(assignForm.role_id);
                                                            })
                                                            .map(e => ({ label: `${e.emp_id} - ${e.name}`, value: e.emp_id }))
                                                        : []
                            ) as any[]}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.optionItem}
                                    onPress={() => {
                                        if (pickerType === 'status') { setStatus(item as string); setPickerVisible(false); }
                                        else if (pickerType === 'priority') { setProjectPriority(item as string); setPickerVisible(false); }
                                        else if (pickerType === 'role') handleRoleSelect((item as any).value);
                                        else if (pickerType === 'dept') { setAssignForm({ ...assignForm, dpt_id: (item as any).value as number }); setPickerVisible(false); }
                                        else if (pickerType === 'domain') { setAssignForm({ ...assignForm, dom_id: (item as any).value as number }); setPickerVisible(false); }
                                        else if (pickerType === 'emp') handleEmployeeSelect((item as any).value);
                                        else if (pickerType === 'lead') { setAssignForm({ ...assignForm, lead_id: (item as any).value as string }); setPickerVisible(false); }
                                    }}
                                >
                                    <Text style={styles.optionText}>{typeof item === 'string' ? item : (item as any).label}</Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </TouchableOpacity>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0F172A' },
    loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    headerGradient: { paddingTop: Platform.OS === 'ios' ? 10 : 35, paddingBottom: 25, paddingHorizontal: 16 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
    backButton: { padding: 6, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 10 },
    headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
    tabSwitcher: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 3 },
    tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
    tabActive: { backgroundColor: '#F1F5F9' },
    tabActiveAssign: { backgroundColor: '#10B981' },
    tabText: { fontSize: 13, fontWeight: '700', color: '#CBD5E1' },
    tabTextActive: { color: '#0F172A' },
    tabTextActiveAssign: { color: '#FFFFFF' },
    contentContainer: { flex: 1, backgroundColor: '#F8FAFC', borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -15, overflow: 'hidden' },
    scrollContent: { paddingHorizontal: 16, paddingTop: 25, paddingBottom: 50 },
    formCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, elevation: 3 },
    grid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
    column: { flex: 1, marginHorizontal: 4 },
    label: { fontSize: 11, fontWeight: '700', color: '#64748B', marginBottom: 6 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 10, height: 42 },
    input: { flex: 1, paddingHorizontal: 12, fontSize: 13, color: '#0F172A', textAlignVertical: 'center', height: '100%', includeFontPadding: false },
    separator: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 10 },
    fullWidthField: { marginHorizontal: 4, marginTop: 4 },
    textArea: { height: 80, backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, padding: 12, fontSize: 13, color: '#0F172A', textAlignVertical: 'top' },
    readOnlyDesc: { padding: 12, backgroundColor: '#F1F5F9', borderRadius: 10, fontSize: 13, color: '#475569' },
    saveBtn: { marginTop: 10 },
    disabledButton: { opacity: 0.5 },
    saveBtnGradient: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    saveBtnText: { color: '#FFFFFF', fontWeight: '800' },
    assignBtn: { flexDirection: 'row', backgroundColor: '#4F46E5', padding: 8, borderRadius: 8, alignItems: 'center' },
    table: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
    tableHeader: { flexDirection: 'row', backgroundColor: '#F8FAFC', padding: 8 },
    th: { width: 80, fontSize: 11, fontWeight: 'bold', color: '#64748B' },
    tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    td: { width: 80, fontSize: 11, color: '#475569', textAlignVertical: 'center' },
    emptyTable: { textAlign: 'center', padding: 20, color: '#94A3B8' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { width: '90%', backgroundColor: '#FFF', borderRadius: 24, padding: 20, maxHeight: '70%', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 15 },
    modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 20, textAlign: 'center', color: '#1E293B', textTransform: 'capitalize' },
    optionItem: { paddingVertical: 14, paddingHorizontal: 16, backgroundColor: '#F8FAFC', borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
    optionText: { fontSize: 15, color: '#444', fontWeight: '600' },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1E293B', marginBottom: 15 }
});
