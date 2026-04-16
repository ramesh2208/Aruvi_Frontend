import React, { useEffect, useState, useRef } from 'react';
import {
    View, Text, TouchableOpacity, FlatList, StyleSheet, Platform,
    TextInput, SafeAreaView, Animated, Easing, ActivityIndicator, ScrollView, Alert
} from 'react-native';

import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '../../constants/Config';
import { useCallback } from 'react';
import PremiumLoader from '../../components/PremiumLoader';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../contexts/AuthContext';


interface Project {
    pro_id: number;
    project_ref_no: string;
    project_name: string;
    project_type?: string;
    team_size: number;
    budget: string;
    start_date: string;
    end_date: string;
    project_manager: string;
    status: string;
    duration: string;
    description?: string;
    client_ref_no: string;
    project_priority?: string;
    dom_id?: string;
    files?: string;
    attribute1?: string;
    attribute2?: string;
    attribute3?: string;
    attribute4?: string;
    attribute5?: string;
    attribute6?: string;
    attribute7?: string;
    attribute8?: string;
    attribute9?: string;
    attribute10?: string;
    attribute11?: string;
    attribute12?: string;
    attribute13?: string;
    attribute14?: string;
    attribute15?: string;
    created_by?: string;
    last_updated_by?: string;
}

interface Client {
    client_id: number;
    client_ref_no: string;
    client_name: string;
    company_name: string;
}

const COLUMN_WIDTHS = {
    sno: 50,
    ref: 140,
    name: 200,
    type: 120,
    size: 80,
    budget: 120,
    dates: 120,
    manager: 150,
    status: 120,
    duration: 120,
    client: 120,
    desc: 250,
    attr: 150
};


export default function AdminProList() {
    const router = useRouter();
    const { userRole, checkPermission, userData } = useAuth() as any;
    const isGlobalAdmin = userData?.is_global_admin;
    const canCreate = isGlobalAdmin || checkPermission(17, 'create');
    const canUpdate = isGlobalAdmin || checkPermission(17, 'update');

    const [projects, setProjects] = useState<Project[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(false); // Start as false to prevent immediate block
    const [searchQuery, setSearchQuery] = useState('');

    const toInitCap = (str: string) => {
        if (!str) return '';
        return str.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    };

    const getClientName = (clientRefNo: string) => {
        if (!clientRefNo) return '—';
        const client = clients.find(c => c.client_ref_no === clientRefNo);
        return client ? client.client_name : clientRefNo;
    };

    // Animation values
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    const fetchClients = async () => {
        try {
            const response = await fetch(`${API_URL}/admin/clients`);
            if (response.ok) {
                const data = await response.json();
                setClients(Array.isArray(data) ? data : []);
            }
        } catch (error) {
            console.error('Error fetching clients:', error);
        }
    };

    const fetchProjects = async () => {
        try {
            // Check cache immediately for instant load
            const cached = await AsyncStorage.getItem('admin_projects_cache');
            if (cached && projects.length === 0) {
                setProjects(JSON.parse(cached));
            }

            // Only show loader if we have no data at all
            if (!projects.length && !cached) setLoading(true);

            console.log('Fetching projects from:', `${API_URL}/admin/projects`);
            const response = await fetch(`${API_URL}/admin/projects`);
            if (!response.ok) {
                console.error('Failed to fetch projects, status:', response.status);
                Alert.alert('Error', `Server returned status ${response.status}`);
                return;
            }
            const data = await response.json();
            const parsedData = Array.isArray(data) ? data : [];
            setProjects(parsedData);
            await AsyncStorage.setItem('admin_projects_cache', JSON.stringify(parsedData));
        } catch (error: any) {
            console.error('Error fetching projects:', error);
            if (!projects.length) {
                Alert.alert('Connection Error', `Could not connect to ${API_URL}. Please ensure your backend is running.`);
            }
        } finally {
            setLoading(false);
        }
    };


    useFocusEffect(
        useCallback(() => {
            fetchProjects();
            fetchClients();
        }, [])
    );

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 500,
                delay: 50,
                useNativeDriver: true,
                easing: Easing.out(Easing.cubic)
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 500,
                delay: 50,
                useNativeDriver: true,
                easing: Easing.out(Easing.cubic)
            })
        ]).start();
    }, []);

    const filteredProjects = React.useMemo(() => {
        let list = [...(Array.isArray(projects) ? projects : [])];

        // Sort by most recent for better UX
        list.sort((a, b) => b.pro_id - a.pro_id);

        // Apply Search
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            list = list.filter(p =>
                (p.project_name || '').toLowerCase().includes(q) ||
                (p.project_ref_no || '').toLowerCase().includes(q) ||
                (p.client_ref_no || '').toLowerCase().includes(q) ||
                (p.status || '').toLowerCase().includes(q)
            );
        }

        return list;
    }, [projects, searchQuery]);

    const renderHeader = () => (
        <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.sno }]}>S.No</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.ref }]}>Ref. No</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.name }]}>Project Name</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.type }]}>Type</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.size, textAlign: 'center' }]}>Size</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.budget }]}>Budget</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.dates }]}>Start Date</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.dates }]}>End Date</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.manager }]}>Manager</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.duration }]}>Duration</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.client }]}>Client Name</Text>
            <Text style={[styles.headerCell, { width: COLUMN_WIDTHS.status, textAlign: 'center' }]}>Status</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'center' }]}>Action</Text>
        </View>
    );

    const renderItem = ({ item, index }: { item: Project, index: number }) => (
        <TouchableOpacity
            style={styles.tableRow}
            activeOpacity={0.7}
            onPress={() => {
                if (canUpdate) {
                    router.push({
                        pathname: '/AdminEditPage' as any,
                        params: {
                            pro_id: (item.pro_id || 0).toString(),
                            project_ref_no: item.project_ref_no || '',
                            project_name: item.project_name || '',
                            project_type: item.project_type || '',
                            client_ref_no: item.client_ref_no || '',
                            project_manager: item.project_manager || '',
                            team_size: (item.team_size || 0).toString(),
                            start_date: item.start_date || '',
                            end_date: item.end_date || '',
                            budget: item.budget || '',
                            duration: item.duration || '',
                            status: item.status || '',
                            description: item.description || '',
                            project_priority: item.project_priority || '',
                            dom_id: item.dom_id || '',
                            files: item.files || '',
                            attribute1: item.attribute1 || '',
                            attribute2: item.attribute2 || '',
                            attribute3: item.attribute3 || '',
                            attribute4: item.attribute4 || '',
                            attribute5: item.attribute5 || '',
                            attribute6: item.attribute6 || '',
                            attribute7: item.attribute7 || '',
                            attribute8: item.attribute8 || '',
                            attribute9: item.attribute9 || '',
                            attribute10: item.attribute10 || '',
                            attribute11: item.attribute11 || '',
                            attribute12: item.attribute12 || '',
                            attribute13: item.attribute13 || '',
                            attribute14: item.attribute14 || '',
                            attribute15: item.attribute15 || '',
                            created_by: item.created_by || '',
                        }
                    });
                } else {
                    Alert.alert('Permission Denied', 'You do not have permission to edit projects.');
                }
            }}
        >
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.sno, color: '#64748B' }]} numberOfLines={1}>{index + 1}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.ref, fontWeight: 'bold', color: '#1E293B' }]} numberOfLines={1}>{item.project_ref_no}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.name, color: '#334155' }]} numberOfLines={1}>{toInitCap(item.project_name) || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.type }]} numberOfLines={1}>{toInitCap(item.project_type || '') || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.size, textAlign: 'center' }]} numberOfLines={1}>{item.team_size || '0'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.budget }]} numberOfLines={1}>{item.budget || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.dates }]} numberOfLines={1}>{item.start_date || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.dates }]} numberOfLines={1}>{item.end_date || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.manager }]} numberOfLines={1}>{toInitCap(item.project_manager || '') || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.duration }]} numberOfLines={1}>{item.duration || '—'}</Text>
            <Text style={[styles.cell, { width: COLUMN_WIDTHS.client }]} numberOfLines={1}>{getClientName(item.client_ref_no) || '—'}</Text>

            <View style={{ width: COLUMN_WIDTHS.status, alignItems: 'center' }}>
                <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(item.status) }]}>
                    <Text style={[styles.statusCell, { color: getStatusTextColor(item.status) }]} numberOfLines={1}>
                        {toInitCap(item.status)}
                    </Text>
                </View>
            </View>

            <View style={{ width: 100, alignItems: 'center' }}>
                <View style={[styles.viewMoreBadge, !canUpdate && { borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' }]}>
                    <Text style={[styles.viewMoreText, !canUpdate && { color: '#94A3B8' }]}>{canUpdate ? 'View Edit' : 'View'}</Text>
                </View>
            </View>
        </TouchableOpacity>
    );



    const getStatusBgColor = (status: string) => {
        const s = (status || '').toLowerCase();
        if (s === 'open') return '#DCFCE7';
        if (s === 'in-progress' || s === 'inprogress' || s === 'active') return '#FEF9C3';
        if (s === 'closed') return '#FEE2E2';
        return '#F1F5F9';
    };

    const getStatusTextColor = (status: string) => {
        const s = (status || '').toLowerCase();
        if (s === 'open') return '#166534';
        if (s === 'in-progress' || s === 'inprogress' || s === 'active') return '#854D0E';
        if (s === 'closed') return '#991B1B';
        return '#475569';
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />

            {/* Compact Header Gradient */}
            <LinearGradient
                colors={['#0F172A', '#1E293B', '#334155']}
                style={styles.headerGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={22} color="#FFF" />
                    </TouchableOpacity>

                    <View style={styles.headerTextContainer}>
                        <Text style={styles.headerTitle}>All Projects</Text>
                    </View>

                    {canCreate && (
                        <TouchableOpacity
                            onPress={() => router.push('/AdminCreateProject')}
                            style={styles.createBtn}
                        >
                            <LinearGradient
                                colors={['#3B82F6', '#2563EB']}
                                style={styles.createBtnGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Ionicons name="add" size={16} color="#FFF" />
                                <Text style={styles.createText}>New</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Compact Search */}
                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={18} color="#94A3B8" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search projects..."
                        placeholderTextColor="#64748B"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                            <Ionicons name="close-circle" size={18} color="#94A3B8" />
                        </TouchableOpacity>
                    )}
                </View>
            </LinearGradient>

            {/* Content Body */}
            <Animated.View style={[
                styles.contentContainer,
                { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
            ]}>
                <ScrollView horizontal showsHorizontalScrollIndicator={true} directionalLockEnabled={false}>
                    <View>
                        <FlatList
                            data={filteredProjects}
                            keyExtractor={(item) => item.pro_id.toString()}
                            ListHeaderComponent={renderHeader}
                            renderItem={renderItem}
                            onRefresh={fetchProjects}
                            refreshing={loading}
                            contentContainerStyle={styles.listContainer}
                            stickyHeaderIndices={[0]}
                            showsVerticalScrollIndicator={false}
                            ListEmptyComponent={() => (
                                <View style={{ padding: 100, alignItems: 'center', width: 1000 }}>
                                    <Ionicons name="folder-open-outline" size={60} color="#CBD5E1" />
                                    <Text style={{ color: '#64748B', marginTop: 16, fontSize: 16 }}>No projects found</Text>
                                    <TouchableOpacity onPress={fetchProjects} style={{ marginTop: 24, paddingHorizontal: 30, paddingVertical: 12, backgroundColor: '#EFF6FF', borderRadius: 10 }}>
                                        <Text style={{ color: '#3B82F6', fontWeight: 'bold' }}>Reload Data</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        />
                    </View>
                </ScrollView>
            </Animated.View>
            <PremiumLoader visible={loading} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#0F172A',
    },
    headerGradient: {
        paddingTop: Platform.OS === 'ios' ? 10 : 30,
        paddingBottom: 25,
        paddingHorizontal: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    backButton: {
        padding: 6,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 10,
        marginRight: 10
    },
    headerTextContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: 'bold',
        letterSpacing: 0.5,
    },
    headerSubtitle: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '600',
    },

    createBtn: {
        shadowColor: '#2563EB',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 3,
    },
    createBtnGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
    },
    createText: {
        marginLeft: 4,
        fontSize: 14,
        fontWeight: '700',
        color: '#FFF',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 42,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        height: '100%',
        fontSize: 15,
        color: '#FFFFFF',
    },
    clearSearchBtn: {
        padding: 4,
    },
    contentContainer: {
        flex: 1,
        backgroundColor: '#F1F5F9', // Slightly darker for table background
        marginTop: -15,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    listContainer: {
        paddingTop: 10,
        paddingBottom: 40,
    },
    tableHeader: {
        flexDirection: 'row',
        backgroundColor: '#E2E8F0',
        paddingVertical: 14,
        paddingHorizontal: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#CBD5E1',
    },
    headerCell: {
        fontSize: 13,
        fontWeight: '900',
        color: '#334155',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF',
        paddingVertical: 14,
        paddingHorizontal: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
    },
    cell: {
        fontSize: 14,
        color: '#475569',
        paddingRight: 10,
        fontWeight: '500',
    },
    statusBadge: {
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: 20,
        minWidth: 80,
        alignItems: 'center',
    },
    statusCell: {
        fontSize: 11,
        fontWeight: 'bold',
    },
    viewMoreBadge: {
        backgroundColor: '#EFF6FF',
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#BFDBFE',
    },
    viewMoreText: {
        fontSize: 11,
        color: '#2563EB',
        fontWeight: 'bold',
    },
});
