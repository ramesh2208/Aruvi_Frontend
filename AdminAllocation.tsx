import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
    Platform, ScrollView, TextInput, Animated, Easing
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '../constants/Config';
import PremiumLoader from '../components/PremiumLoader';

const INITIAL_DATA = [
    { id: '1', empId: 'ITS - 0002 - Sujeetha S', domain: 'Management', department: 'Leadership', role: 'Board Of Director', allocation: '100' },
    { id: '2', empId: 'ITS - 0005 - Dinesh S', domain: 'Oracle EBS', department: 'Technical', role: 'Senior Technical Consultant', allocation: '100' },
    { id: '3', empId: 'ITS - 0008 - Supriya A', domain: 'Oracle APEX', department: 'Technical', role: 'Senior Apex Developer', allocation: '0' },
    { id: '4', empId: 'ITS - 0012 - Deetcha S', domain: 'Executive', department: 'Strategy And Planning', role: 'Business Operation Manager', allocation: '100' },
    { id: '5', empId: 'ITS - 0016 - Deepa N', domain: 'Oracle APEX', department: 'Technical', role: 'APEX Developer', allocation: '100' },
    { id: '6', empId: 'ITS - 0017 - Jenish Joyson A', domain: 'Oracle EBS', department: 'Technical', role: 'Technical Consultant (TC)', allocation: '100' },
    { id: '7', empId: 'ITS - 0019 - Kavinkumar T', domain: 'PHP', department: 'Technical', role: 'Senior PHP Developer', allocation: '100' },
    { id: '8', empId: 'ITS - 0021 - Arjun G', domain: 'PHP', department: 'Technical', role: 'Associate PHP Developer', allocation: '100' },
    { id: '9', empId: 'ITS - 0023 - Karthik V', domain: 'Oracle EBS', department: 'Technical', role: 'Associate Technical Consultant', allocation: '70' }
];

export default function AdminAllocationScreen() {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');
    const [allData, setAllData] = useState<any[]>([]);
    const [filteredData, setFilteredData] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(15)).current;

    const loadAllocations = async () => {
        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/admin/allocations`);
            const data = await res.json();

            if (Array.isArray(data)) {
                // Aggregate by employee
                const aggregated: any = {};
                data.forEach(item => {
                    const key = item.emp_id;
                    if (!aggregated[key]) {
                        aggregated[key] = {
                            id: item.emp_id,
                            empId: `${item.emp_id} - ${item.emp_name}`,
                            domain: item.dom_name,
                            department: item.dept_name,
                            role: item.role_name,
                            allocation: 0
                        };
                    }
                    aggregated[key].allocation += parseFloat(item.allocation_pct || '0');
                });

                const finalData = Object.values(aggregated).map((item: any) => ({
                    ...item,
                    allocation: item.allocation.toString()
                }));

                setAllData(finalData);
                setFilteredData(finalData);
            }
        } catch (error) {
            console.error('Error loading allocations:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAllocations();
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
            Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) })
        ]).start();
    }, []);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredData(allData);
            return;
        }
        const lowerQ = searchQuery.toLowerCase();
        const filtered = allData.filter(item =>
            item.empId.toLowerCase().includes(lowerQ) ||
            item.domain.toLowerCase().includes(lowerQ) ||
            item.department.toLowerCase().includes(lowerQ) ||
            item.role.toLowerCase().includes(lowerQ) ||
            item.allocation.toLowerCase().includes(lowerQ)
        );
        setFilteredData(filtered);
    }, [searchQuery, allData]);

    const handleRowClick = (item: any) => {
        router.push({
            pathname: '/AdminEmpAllocation',
            params: {
                empId: item.id, // Pass raw ID for fetching
                empDisplayName: item.empId, // Full string for display
                role: item.role,
                domain: item.domain,
                allocation: item.allocation
            }
        });
    };

    const toInitCap = (str: string) => {
        if (!str) return '';
        return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />

            {/* Premium Dark Header */}
            <LinearGradient colors={['#0F172A', '#1E293B', '#334155']} style={styles.headerGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={20} color="#FFF" />
                    </TouchableOpacity>
                    <View style={styles.headerTextContainer}>
                        <Text style={styles.headerTitle}>Allocation Details</Text>
                        <Text style={styles.headerSubtitle}>Manage Resource Allocation</Text>
                    </View>
                </View>

                {/* Universal Search Bar inside Header matching the theme */}
                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={18} color="#94A3B8" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search by ID, Name, Role, Domain..."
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

            {/* Content Area */}
            <View style={styles.contentContainer}>
                <Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
                    <View style={styles.card}>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={styles.tableWrapper}>
                                {/* Table Header */}
                                <View style={styles.tableHeaderRow}>
                                    <Text style={[styles.th, { width: 40, textAlign: 'center' }]}>Sl.No</Text>
                                    <Text style={[styles.th, { width: 170 }]}>Emp Id</Text>
                                    <Text style={[styles.th, { width: 110 }]}>Domain</Text>
                                    <Text style={[styles.th, { width: 120 }]}>Department</Text>
                                    <Text style={[styles.th, { width: 160 }]}>Role</Text>
                                    <Text style={[styles.th, { width: 80, textAlign: 'center' }]}>Alloc.(%)</Text>
                                </View>

                                {/* Table Body */}
                                <ScrollView showsVerticalScrollIndicator={false} style={styles.tableBody}>
                                    {filteredData.map((item, index) => {
                                        const allocNum = parseFloat(item.allocation) || 0;
                                        const isLow = allocNum < 100;
                                        return (
                                            <TouchableOpacity
                                                key={item.id}
                                                style={[styles.tableRow, isLow && styles.tableRowLow]}
                                                onPress={() => handleRowClick(item)}
                                                activeOpacity={0.7}
                                            >
                                                <Text style={[styles.td, { width: 40, textAlign: 'center', fontWeight: '700' }]}>{index + 1}</Text>
                                                <Text style={[styles.td, { width: 170, color: '#2563EB', fontWeight: '600' }]} numberOfLines={1}>{toInitCap(item.empId)}</Text>
                                                <Text style={[styles.td, { width: 110 }]} numberOfLines={1}>{toInitCap(item.domain)}</Text>
                                                <Text style={[styles.td, { width: 120 }]} numberOfLines={1}>{toInitCap(item.department)}</Text>
                                                <Text style={[styles.td, { width: 160 }]} numberOfLines={1}>{toInitCap(item.role)}</Text>
                                                <View style={[styles.td, { width: 80, alignItems: 'center' }]}>
                                                    <View style={[styles.badge, isLow ? styles.badgeLow : styles.badgeFull]}>
                                                        <Text style={[styles.badgeText, isLow ? styles.badgeTextLow : styles.badgeTextFull]}>
                                                            {item.allocation}
                                                        </Text>
                                                    </View>
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                    {filteredData.length === 0 && !loading && (
                                        <View style={styles.emptyState}>
                                            <Ionicons name="search-outline" size={32} color="#CBD5E1" />
                                            <Text style={styles.emptyStateText}>No employees found matching "{searchQuery}"</Text>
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
    headerTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: 'bold', letterSpacing: 0.5 },
    headerSubtitle: { color: '#94A3B8', fontSize: 13, fontWeight: '500', marginTop: 4 },

    // Search Container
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

    card: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 15,
        elevation: 3,
        marginBottom: 20,
        overflow: 'hidden'
    },
    tableWrapper: {
        width: 680,
        flex: 1
    },
    tableHeaderRow: {
        flexDirection: 'row',
        backgroundColor: '#F1F5F9', // Light gray like image
        paddingVertical: 14,
        paddingHorizontal: 8,
        borderBottomWidth: 1.5,
        borderBottomColor: '#E2E8F0',
    },
    th: {
        fontSize: 13,
        fontWeight: '800',
        color: '#1E293B',
        paddingHorizontal: 8,
    },
    tableBody: {
        flex: 1,
    },
    tableRow: {
        flexDirection: 'row',
        paddingVertical: 18, // Increased Padding
        paddingHorizontal: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        alignItems: 'center',
    },
    tableRowLow: {
        backgroundColor: '#FEE2E2', // Highlight rows with 0 allocation closely similar to gray in image but better UX
    },
    td: {
        fontSize: 14, // Larger Font
        color: '#334155',
        paddingHorizontal: 8,
        fontWeight: '600',
    },

    // Badges for allocation
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeFull: { backgroundColor: '#DEF7EC' },
    badgeTextFull: { color: '#03543F', fontWeight: '800', fontSize: 12 },
    badgeLow: { backgroundColor: '#FCE8E8' },
    badgeTextLow: { color: '#9B1C1C', fontWeight: '800', fontSize: 12 },
    badgeText: { fontSize: 12, fontWeight: '800' }, // Added missing base style

    emptyState: { padding: 40, alignItems: 'center' },
    emptyStateText: { color: '#94A3B8', fontSize: 13, marginTop: 10, fontWeight: '500' }
});
