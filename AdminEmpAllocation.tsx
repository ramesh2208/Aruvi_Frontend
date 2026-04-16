import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
    Platform, ScrollView, TextInput, Animated, Easing, BackHandler, Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '../constants/Config';
import PremiumLoader from '../components/PremiumLoader';

const MOCK_PROJECTS = [
    { id: '1', projectName: 'Aruvi Mobile App v2', role: 'Frontend Expert', domain: 'React Native', lead: 'Sanjeev', allocation: '50', startDate: '01-Jan-2026', endDate: '30-Jun-2026', status: 'Active' },
    { id: '2', projectName: 'Oracle ERP Cloud', role: 'Technical Consultant', domain: 'Oracle EBS', lead: 'Ramya', allocation: '50', startDate: '15-Feb-2026', endDate: '15-Dec-2026', status: 'In Progress' },
    { id: '3', projectName: 'Customer Portal', role: 'APEX Dev', domain: 'Oracle APEX', lead: 'Venkat', allocation: '100', startDate: '01-Mar-2026', endDate: '31-Oct-2026', status: 'Active' }
];

export default function AdminEmpAllocation() {
    const router = useRouter();
    const params = useLocalSearchParams<{ empId: string, empDisplayName: string, role: string, domain: string, allocation: string }>();
    const { logout, userData, checkPermission, isGlobalAdmin } = useAuth();
    const isEmployee = userData?.role_type?.toLowerCase() === 'employee';

    const canAssignProject = isGlobalAdmin || checkPermission(15, 'create') || checkPermission(15, 'update');

    const namePart = params.empDisplayName ? params.empDisplayName.split('-').pop()?.trim() : 'Employee';
    const totalAlloc = params.allocation ? `${params.allocation}%` : '0%';

    const [searchQuery, setSearchQuery] = useState('');
    const [allProjects, setAllProjects] = useState<any[]>([]);
    const [filteredProjects, setFilteredProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // Form states for assigning new project
    const [formData, setFormData] = useState({
        project_name: '',
        role_name: '',
        dom_name: '',
        lead_id: '',
        allocation_pct: '',
        from_date: '',
        to_date: ''
    });

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(15)).current;

    const loadEmployeeAllocations = async () => {
        if (!params.empId) return;
        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/admin/employees/${params.empId}/allocations`);
            const data = await res.json();
            if (Array.isArray(data)) {
                setAllProjects(data);
                setFilteredProjects(data);
            }
        } catch (error) {
            console.error('Error loading employee projects:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadEmployeeAllocations();
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
            Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) })
        ]).start();
    }, [params.empId]);

    const handleLogout = async () => {
        try {
            await logout();
            router.replace('/');
        } catch (error) {
            router.replace('/');
        }
    };

    useEffect(() => {
        if (!isEmployee) return;
        const backAction = () => {
            Alert.alert('Hold on!', 'Are you sure you want to log out?', [
                { text: 'Cancel', onPress: () => null, style: 'cancel' },
                { text: 'YES', onPress: handleLogout }
            ]);
            return true;
        };
        const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
        return () => backHandler.remove();
    }, [isEmployee, logout]);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredProjects(allProjects);
            return;
        }
        const lowerQ = searchQuery.toLowerCase();
        const filtered = allProjects.filter(p =>
            (p.project_name || '').toLowerCase().includes(lowerQ) ||
            (p.role_name || '').toLowerCase().includes(lowerQ) ||
            (p.dom_name || '').toLowerCase().includes(lowerQ) ||
            (p.lead_id || '').toLowerCase().includes(lowerQ)
        );
        setFilteredProjects(filtered);
    }, [searchQuery, allProjects]);

    const toInitCap = (str: string) => {
        if (!str) return '';
        return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    };

    const validateForm = () => {
        const errors = [];
        
        if (!formData.project_name.trim()) {
            errors.push('Project Name is required');
        }
        if (!formData.role_name.trim()) {
            errors.push('Role is required');
        }
        if (!formData.dom_name.trim()) {
            errors.push('Domain is required');
        }
        if (!formData.lead_id.trim()) {
            errors.push('Lead is required');
        }
        if (!formData.allocation_pct.trim()) {
            errors.push('Allocation % is required');
        }
        const allocPct = parseFloat(formData.allocation_pct);
        if (isNaN(allocPct) || allocPct < 0 || allocPct > 100) {
            errors.push('Allocation % must be between 0 and 100');
        }
        if (!formData.from_date.trim()) {
            errors.push('From Date is required');
        }
        if (!formData.to_date.trim()) {
            errors.push('To Date is required');
        }
        
        return errors;
    };

    const handleSubmit = async () => {
        const errors = validateForm();
        if (errors.length > 0) {
            Alert.alert('Validation Error', errors.join('\n'));
            return;
        }

        if (!params.empId) {
            Alert.alert('Error', 'Employee ID is missing');
            return;
        }

        try {
            setLoading(true);
            const submitData = {
                emp_id: params.empId,
                project_name: formData.project_name.trim(),
                role_name: formData.role_name.trim(),
                dom_name: formData.dom_name.trim(),
                lead_id: formData.lead_id.trim(),
                allocation_pct: formData.allocation_pct.trim(),
                from_date: formData.from_date.trim(),
                to_date: formData.to_date.trim()
            };

            const response = await fetch(`${API_URL}/admin/assign-project`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(submitData)
            });

            if (response.ok) {
                Alert.alert('Success', 'Project assigned successfully!');
                // Reset form
                setFormData({
                    project_name: '',
                    role_name: '',
                    dom_name: '',
                    lead_id: '',
                    allocation_pct: '',
                    from_date: '',
                    to_date: ''
                });
                // Reload allocations
                loadEmployeeAllocations();
            } else {
                const errorData = await response.json().catch(() => ({}));
                Alert.alert('Error', errorData.detail || 'Failed to assign project');
            }
        } catch (error) {
            console.error('Assignment error:', error);
            Alert.alert('Error', 'Network error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />

            <LinearGradient colors={['#0F172A', '#1E293B', '#334155']} style={styles.headerGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <View style={styles.header}>
                    {isEmployee ? (
                        <TouchableOpacity onPress={handleLogout} style={styles.backButton}>
                            <Ionicons name="log-out-outline" size={20} color="#FFF" />
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Ionicons name="chevron-back" size={20} color="#FFF" />
                        </TouchableOpacity>
                    )}
                    <View style={styles.headerTextContainer}>
                        <Text style={styles.headerTitle} numberOfLines={1}>{toInitCap(namePart)}</Text>
                        <Text style={styles.headerSubtitle}>Total Allocation: {totalAlloc}</Text>
                    </View>
                </View>

                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={18} color="#94A3B8" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search projects, role, lead..."
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <Ionicons name="close-circle" size={18} color="#94A3B8" />
                        </TouchableOpacity>
                    )}
                </View>
            </LinearGradient>

            <View style={styles.contentContainer}>
                <Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

                    {/* Employee Quick Info Card */}
                    <View style={styles.infoCard}>
                        <View style={styles.infoRow}>
                            <View style={styles.iconContainer}>
                                <Ionicons name="id-card-outline" size={18} color="#6366F1" />
                            </View>
                            <Text style={styles.infoTextMain} numberOfLines={1}>{toInitCap(params.empDisplayName || '')}</Text>
                        </View>

                        <View style={styles.divider} />

                        <View style={styles.infoRow}>
                            <View style={[styles.iconContainer, { backgroundColor: '#ECFDF5' }]}>
                                <Ionicons name="business-outline" size={18} color="#10B981" />
                            </View>
                            <Text style={styles.infoTextSub} numberOfLines={1}>{toInitCap(params.domain || '')}</Text>
                        </View>
                    </View>

                    // Form for Assign New Project
                    {canAssignProject && (
                        <View style={styles.formCard}>
                            <Text style={styles.formTitle}>Assign New Project</Text>
                            
                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>Project Name *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.project_name}
                                    onChangeText={(text) => setFormData({...formData, project_name: text})}
                                    placeholder="Enter project name"
                                    placeholderTextColor="#94A3B8"
                                />
                            </View>

                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>Role *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.role_name}
                                    onChangeText={(text) => setFormData({...formData, role_name: text})}
                                    placeholder="Enter role on project"
                                    placeholderTextColor="#94A3B8"
                                />
                            </View>

                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>Domain *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.dom_name}
                                    onChangeText={(text) => setFormData({...formData, dom_name: text})}
                                    placeholder="Enter domain"
                                    placeholderTextColor="#94A3B8"
                                />
                            </View>

                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>Lead *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.lead_id}
                                    onChangeText={(text) => setFormData({...formData, lead_id: text})}
                                    placeholder="Enter lead name"
                                    placeholderTextColor="#94A3B8"
                                />
                            </View>

                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>Allocation % *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.allocation_pct}
                                    onChangeText={(text) => setFormData({...formData, allocation_pct: text})}
                                    placeholder="Enter allocation percentage (0-100)"
                                    placeholderTextColor="#94A3B8"
                                    keyboardType="numeric"
                                />
                            </View>

                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>From Date *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.from_date}
                                    onChangeText={(text) => setFormData({...formData, from_date: text})}
                                    placeholder="DD-MMM-YYYY"
                                    placeholderTextColor="#94A3B8"
                                />
                            </View>

                            <View style={styles.formRow}>
                                <Text style={styles.formLabel}>To Date *</Text>
                                <TextInput
                                    style={styles.formInput}
                                    value={formData.to_date}
                                    onChangeText={(text) => setFormData({...formData, to_date: text})}
                                    placeholder="DD-MMM-YYYY"
                                    placeholderTextColor="#94A3B8"
                                />
                            </View>

                            <TouchableOpacity 
                                style={styles.submitButton} 
                                onPress={handleSubmit}
                                disabled={loading}
                            >
                                <Text style={styles.submitButtonText}>
                                    {loading ? 'Assigning...' : 'Assign Project'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    <Text style={styles.sectionTitle}>Assigned Projects</Text>

                    {/* Horizontal Scroll Table For Projects */}
                    <View style={styles.tableCard}>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={styles.tableWrapper}>
                                <View style={styles.tableHeaderRow}>
                                    <Text style={[styles.th, { width: 40, textAlign: 'center' }]}>Sl.No</Text>
                                    <Text style={[styles.th, { width: 160 }]}>Project Name</Text>
                                    <Text style={[styles.th, { width: 140 }]}>Role on Project</Text>
                                    <Text style={[styles.th, { width: 110 }]}>Domain</Text>
                                    <Text style={[styles.th, { width: 90 }]}>Lead</Text>
                                    <Text style={[styles.th, { width: 80, textAlign: 'center' }]}>Alloc.(%)</Text>
                                    <Text style={[styles.th, { width: 110 }]}>Duration</Text>
                                </View>

                                <ScrollView showsVerticalScrollIndicator={false} style={styles.tableBody}>
                                    {filteredProjects.map((item, index) => (
                                        <View key={index} style={styles.tableRow}>
                                            <Text style={[styles.td, { width: 40, textAlign: 'center', fontWeight: '700' }]}>{index + 1}</Text>
                                            <Text style={[styles.td, { width: 160, color: '#1E293B', fontWeight: '700' }]} numberOfLines={2}>{toInitCap(item.project_name)}</Text>
                                            <Text style={[styles.td, { width: 140 }]} numberOfLines={1}>{toInitCap(item.role_name)}</Text>
                                            <Text style={[styles.td, { width: 110 }]} numberOfLines={1}>{toInitCap(item.dom_name)}</Text>
                                            <Text style={[styles.td, { width: 90 }]} numberOfLines={1}>{toInitCap(item.lead_id)}</Text>

                                            <View style={[styles.td, { width: 80, alignItems: 'center' }]}>
                                                <View style={styles.allocBadge}>
                                                    <Text style={styles.allocBadgeText}>{item.allocation_pct}</Text>
                                                </View>
                                            </View>

                                            <Text style={[styles.td, { width: 110, fontSize: 10 }]} numberOfLines={2}>{item.from_date} to {item.to_date}</Text>
                                        </View>
                                    ))}
                                    {filteredProjects.length === 0 && !loading && (
                                        <View style={styles.emptyState}>
                                            <Ionicons name="folder-open-outline" size={32} color="#CBD5E1" />
                                            <Text style={styles.emptyStateText}>No projects found.</Text>
                                        </View>
                                    )}
                                </ScrollView>
                            </View>
                        </ScrollView>
                    </View>

                </Animated.View>
            </View>
            <PremiumLoader visible={loading} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0F172A' },
    headerGradient: {
        paddingTop: Platform.OS === 'ios' ? 10 : 40,
        paddingBottom: 25,
        paddingHorizontal: 16
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16
    },
    backButton: {
        padding: 6,
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderRadius: 10,
        marginRight: 12
    },
    headerTextContainer: { flex: 1 },
    headerTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: 'bold', letterSpacing: 0.5 },
    headerSubtitle: { color: '#10B981', fontSize: 14, fontWeight: '700', marginTop: 4 }, // Green indicating total alloc

    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.1)',
        backdropFilter: 'blur(10px)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 44,
    },
    searchIcon: { marginRight: 8 },
    searchInput: { flex: 1, color: '#FFF', fontSize: 13, height: '100%', fontWeight: '500' },

    contentContainer: {
        flex: 1,
        backgroundColor: '#F8FAFC',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        overflow: 'hidden',
        marginTop: -15,
        paddingTop: 20,
        paddingHorizontal: 16
    },

    infoCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 20,
        shadowColor: '#475569',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 15,
        elevation: 4,
        marginBottom: 24
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    iconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#EEF2FF',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    infoTextMain: {
        fontSize: 17,
        color: '#1E293B',
        fontWeight: '700',
        flex: 1
    },
    infoTextSub: {
        fontSize: 17,
        color: '#059669',
        fontWeight: '700',
        flex: 1
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 16,
    },

    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#1E293B', marginBottom: 14, marginLeft: 4 },

    tableCard: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginBottom: 20,
        shadowColor: '#475569',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
        overflow: 'hidden'
    },
    tableWrapper: { width: 730, flex: 1 }, // Matches sum of columns (40+160+140+110+90+80+110)
    tableHeaderRow: {
        flexDirection: 'row',
        backgroundColor: '#F8FAFC',
        paddingVertical: 16,
        paddingHorizontal: 12,
        borderBottomWidth: 1.5,
        borderBottomColor: '#E2E8F0',
    },
    th: { fontSize: 13, fontWeight: '800', color: '#1E293B', paddingHorizontal: 8, textTransform: 'uppercase' },

    tableBody: { flex: 1 },
    tableRow: {
        flexDirection: 'row',
        paddingVertical: 18,
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        alignItems: 'center',
    },
    td: { fontSize: 15, color: '#334155', paddingHorizontal: 8, fontWeight: '600' },

    allocBadge: { backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
    allocBadgeText: { color: '#4F46E5', fontWeight: '800', fontSize: 11 },

    statusText: { fontWeight: '800', fontSize: 12 },

    emptyState: { padding: 40, alignItems: 'center' },
    emptyStateText: { color: '#94A3B8', fontSize: 14, marginTop: 12, fontWeight: '600' },

    // Form Styles
    formCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 20,
        marginBottom: 24,
        shadowColor: '#475569',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 15,
        elevation: 4,
    },
    formTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 20,
    },
    formRow: {
        marginBottom: 16,
    },
    formLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
        marginBottom: 8,
    },
    formInput: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 16,
        color: '#1F2937',
        fontWeight: '500',
    },
    submitButton: {
        backgroundColor: '#6366F1',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginTop: 8,
        shadowColor: '#6366F1',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    submitButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    }
});
