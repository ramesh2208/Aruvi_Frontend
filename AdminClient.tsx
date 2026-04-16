import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
    View, Text, TouchableOpacity, FlatList, StyleSheet, Platform,
    TextInput, SafeAreaView, Animated, Easing, ActivityIndicator, RefreshControl, Dimensions
} from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '@/constants/Config';
import { PanResponder } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';

const { width } = Dimensions.get('window');

interface Client {
    client_id: number;
    client_ref_no: string;
    client_name: string;
    company_name: string;
    mobile_no: string;
    country_code: string;
    email_id: string;
    gst_available: string;
    gst: string;
    msme_available: string;
    msme: string;
    pan_no: string;
    address: string;
    status: string;
    website: string;
    short_code: string;
    currency: string;
    gst_value: string;
    attribute_category: string;
    creation_date: string;
    last_update_date: string;
    created_by: string;
    last_updated_by: string;
    last_update_login: string;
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
}

const SwipeableItem = ({ item, index, onPressView, onPressEdit, canUpdate }: { item: Client, index: number, onPressView: (id: string) => void, onPressEdit: (id: string) => void, canUpdate: boolean }) => {
    const translateX = useRef(new Animated.Value(0)).current;

    const panResponder = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 10,
            onPanResponderMove: (_, gestureState) => {
                if (gestureState.dx < 0) {
                    translateX.setValue(gestureState.dx);
                }
            },
            onPanResponderRelease: (_, gestureState) => {
                if (gestureState.dx < -80) {
                    Animated.spring(translateX, {
                        toValue: -140, // Width of two buttons
                        useNativeDriver: true
                    }).start();
                } else {
                    Animated.spring(translateX, {
                        toValue: 0,
                        useNativeDriver: true
                    }).start();
                }
            }
        })
    ).current;

    return (
        <View style={styles.itemWrapper}>
            <View style={styles.actionButtonsContainer}>
                <TouchableOpacity
                    style={[styles.actionBtn, styles.viewActionBtn]}
                    onPress={() => {
                        onPressView(item.client_id.toString());
                        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
                    }}
                >
                    <Ionicons name="eye-outline" size={20} color="#FFF" />
                    <Text style={styles.actionBtnText}>View</Text>
                </TouchableOpacity>
                {canUpdate && (
                    <TouchableOpacity
                        style={[styles.actionBtn, styles.editActionBtn]}
                        onPress={() => {
                            onPressEdit(item.client_id.toString());
                            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
                        }}
                    >
                        <Ionicons name="create-outline" size={20} color="#FFF" />
                        <Text style={styles.actionBtnText}>Edit</Text>
                    </TouchableOpacity>
                )}
            </View>

            <Animated.View
                style={[styles.tableRow, { transform: [{ translateX }] }]}
                {...panResponder.panHandlers}
            >
                <Text style={[styles.cell, { flex: 0.5, color: '#64748B', fontWeight: 'bold' }]} numberOfLines={1}>{index + 1}</Text>
                <View style={{ flex: 2 }}>
                    <Text style={[styles.cellText, { fontWeight: '700', color: '#1E293B' }]} numberOfLines={2}>{item.client_name}</Text>
                </View>
                <View style={{ flex: 1.5 }}>
                    <Text style={styles.cellText} numberOfLines={2}>{item.company_name}</Text>
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.cellText} numberOfLines={1}>{item.client_ref_no}</Text>
                </View>

                <View style={{ flex: 1, alignItems: 'center' }}>
                    <TouchableOpacity
                        style={styles.viewBadge}
                        onPress={() => onPressView(item.client_id.toString())}
                    >
                        <Ionicons name="eye" size={14} color="#FFF" style={{ marginRight: 4 }} />
                        <Text style={styles.viewBadgeText}>VIEW</Text>
                    </TouchableOpacity>
                </View>
            </Animated.View>
        </View>
    );
};

export default function AdminClient() {
    const router = useRouter();
    const { userRole, checkPermission, userData } = useAuth() as any;
    const isGlobalAdmin = userData?.is_global_admin;
    const canCreate = isGlobalAdmin || checkPermission(16, 'create');
    const canUpdate = isGlobalAdmin || checkPermission(16, 'update');

    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(false); // Start false for instant transition
    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [fetchError, setFetchError] = useState<string | null>(null);

    // Animation values
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;



    const fetchClients = async () => {
        try {
            // Check cache immediately for instant load
            const cached = await AsyncStorage.getItem('admin_clients_cache');
            if (cached && clients.length === 0) {
                setClients(JSON.parse(cached));
            }
            // Only show loader if no cache/data exists
            if (!clients.length && !cached) setLoading(true);

            console.log('Fetching clients from:', `${API_URL}/admin/clients`);
            setFetchError(null);
            const response = await fetch(`${API_URL}/admin/clients`);
            if (!response.ok) {
                console.error('Failed to fetch clients, status:', response.status);
                setFetchError(`Server returned status ${response.status}. The backend might have an error.`);
                if (!clients.length) setClients([]);
                return;
            }
            const data = await response.json();
            const parsedData = Array.isArray(data) ? data : [];
            setClients(parsedData);
            try {
                await AsyncStorage.setItem('admin_clients_cache', JSON.stringify(parsedData));
            } catch(e) {}
        } catch (error) {
            console.error('Error fetching clients:', error);
            setFetchError(`Network request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
            setClients([]);
        } finally {
            setLoading(false);
            setRefreshing(false);

            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 500,
                    useNativeDriver: true,
                    easing: Easing.out(Easing.cubic)
                }),
                Animated.timing(slideAnim, {
                    toValue: 0,
                    duration: 500,
                    useNativeDriver: true,
                    easing: Easing.out(Easing.cubic)
                })
            ]).start();
        }
    };

    useFocusEffect(
        useCallback(() => {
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

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchClients();
    }, []);

    const navigateToView = (id: string) => {
        router.push({
            pathname: '/AdminViewClientEdit' as any,
            params: { id }
        });
    };

    const navigateToEdit = (id: string) => {
        router.push({
            pathname: '/AdminViewClientEdit' as any,
            params: { id, mode: 'edit' }
        });
    };

    const filteredClients = clients.filter(c => {
        const query = (searchQuery || '').toLowerCase();
        const clientName = (c.client_name || '').toLowerCase();
        const companyName = (c.company_name || '').toLowerCase();
        const clientRef = (c.client_ref_no || '').toLowerCase();
        const gst_available = (c.gst_available || '').toLowerCase();
        const gst = (c.gst || '').toLowerCase();

        return clientName.includes(query) ||
            companyName.includes(query) ||
            clientRef.includes(query) ||
            gst_available.includes(query) ||
            gst.includes(query);
    });

    const renderHeader = () => (
        <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { flex: 0.5 }]}>S.No</Text>
            <Text style={[styles.headerCell, { flex: 1.2 }]}>Ref No</Text>
            <Text style={[styles.headerCell, { flex: 1.5 }]}>Client Name</Text>
            <Text style={[styles.headerCell, { flex: 1.5 }]}>Company</Text>
            <Text style={[styles.headerCell, { flex: 1, textAlign: 'center' }]}>Action</Text>
        </View>
    );

    const renderItem = ({ item, index }: { item: Client, index: number }) => (
        <SwipeableItem
            item={item}
            index={index}
            onPressView={navigateToView}
            onPressEdit={canUpdate ? navigateToEdit : () => {}}
            canUpdate={canUpdate}
        />
    );

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />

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
                        <Text style={styles.headerTitle}>Clients</Text>
                        <Text style={styles.headerSubtitle}>Manage your business partners</Text>
                    </View>

                    {canCreate && (
                        <TouchableOpacity
                            onPress={() => router.push('/AdminCreateClient')}
                            style={styles.createBtn}
                        >
                            <LinearGradient
                                colors={['#3B82F6', '#2563EB']}
                                style={styles.createBtnGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Ionicons name="add" size={18} color="#FFF" />
                                <Text style={styles.createText}>Create</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    )}
                </View>

                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={20} color="#94A3B8" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search clients, company or GST..."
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

            <Animated.View style={[
                styles.contentContainer,
                { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
            ]}>
                {loading && !refreshing ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color="#3B82F6" />
                        <Text style={styles.loadingText}>Loading clients...</Text>
                    </View>
                ) : fetchError ? (
                    <View style={styles.emptyContainer}>
                        <Ionicons name="warning-outline" size={64} color="#EF4444" />
                        <Text style={styles.emptyTitle}>Error Loading Data</Text>
                        <Text style={styles.emptySubtitle}>{fetchError}</Text>
                        <TouchableOpacity 
                            style={[styles.createBtnGradient, {marginTop: 20, backgroundColor: '#3B82F6'}]} 
                            onPress={onRefresh}
                        >
                            <Text style={styles.createText}>Retry</Text>
                        </TouchableOpacity>
                    </View>
                ) : filteredClients.length === 0 ? (
                    <View style={styles.emptyContainer}>
                        <Ionicons name="business-outline" size={64} color="#CBD5E1" />
                        <Text style={styles.emptyTitle}>No Clients Found</Text>
                        <Text style={styles.emptySubtitle}>Try adjusting your search or create a new client.</Text>
                    </View>
                ) : (
                    <FlatList
                        data={filteredClients}
                        keyExtractor={(item) => item.client_id.toString()}
                        ListHeaderComponent={renderHeader}
                        renderItem={renderItem}
                        contentContainerStyle={styles.listContainer}
                        showsVerticalScrollIndicator={false}
                        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />
                        }
                    />
                )}
            </Animated.View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#0F172A',
    },
    headerGradient: {
        paddingTop: Platform.OS === 'ios' ? 10 : 40,
        paddingBottom: 30,
        paddingHorizontal: 20,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    backButton: {
        padding: 8,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 12,
    },
    headerTextContainer: {
        flex: 1,
        marginLeft: 15,
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 24,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    headerSubtitle: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '500',
    },
    createBtn: {
        shadowColor: '#2563EB',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    createBtnGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
    },
    createText: {
        marginLeft: 4,
        fontSize: 15,
        fontWeight: '700',
        color: '#FFF',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderRadius: 15,
        paddingHorizontal: 15,
        height: 50,
    },
    searchIcon: {
        marginRight: 10,
    },
    searchInput: {
        flex: 1,
        height: '100%',
        fontSize: 16,
        color: '#FFFFFF',
    },
    clearSearchBtn: {
        padding: 5,
    },
    contentContainer: {
        flex: 1,
        backgroundColor: '#F8FAFC',
        marginTop: -20,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingTop: 10,
    },
    listContainer: {
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 40,
    },
    tableHeader: {
        flexDirection: 'row',
        backgroundColor: '#F1F5F9',
        paddingVertical: 14,
        paddingHorizontal: 12,
        borderRadius: 12,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    headerCell: {
        fontSize: 13,
        fontWeight: '800',
        color: '#1E293B',
    },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF',
        paddingVertical: 18,
        paddingHorizontal: 15,
        borderRadius: 16,
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 3,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    cell: {
        fontSize: 15,
        color: '#334155',
        paddingRight: 5,
        fontWeight: '600',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 15,
        fontSize: 16,
        color: '#64748B',
        fontWeight: '600',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 40,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: '#1E293B',
        marginTop: 20,
    },
    emptySubtitle: {
        fontSize: 15,
        color: '#64748B',
        textAlign: 'center',
        marginTop: 10,
        lineHeight: 22,
    },
    // New Styles for Swipeable
    itemWrapper: {
        position: 'relative',
        marginBottom: 10,
    },
    actionButtonsContainer: {
        position: 'absolute',
        right: 0,
        top: 0,
        bottom: 0,
        flexDirection: 'row',
        width: 140,
        borderRadius: 16,
        overflow: 'hidden',
    },
    actionBtn: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        height: '100%',
    },
    viewActionBtn: {
        backgroundColor: '#3B82F6',
    },
    editActionBtn: {
        backgroundColor: '#10B981',
    },
    actionBtnText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '800',
        marginTop: 4,
        textTransform: 'uppercase',
    },
    cellText: {
        fontSize: 14,
        color: '#334155',
        fontWeight: '600',
    },
    viewBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#3B82F6',
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 10,
    },
    viewBadgeText: {
        color: '#FFF',
        fontSize: 11,
        fontWeight: '800',
    }
});
