import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    SafeAreaView,
    ScrollView,
    TouchableOpacity,
    StatusBar,
    Platform,
    ActivityIndicator,
    Dimensions,
    Alert,
    Modal,
    Image,
    Animated
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import { LinearGradient } from 'expo-linear-gradient'; // Make sure you have expo-linear-gradient installed

const { width, height } = Dimensions.get('window');

export default function ProfileScreen() {
    const router = useRouter();
    const { empId } = useLocalSearchParams<{ empId: string }>();
    const { userData: authUserData, logout } = useAuth();
    const authUser = authUserData as any;

    // The ID we actually want to fetch
    const targetUserId = empId || authUser?.user_id;
    // Are we looking at our own profile?
    const isOwnProfile = !empId || empId === authUser?.user_id;

    const [profileData, setProfileData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (targetUserId) {
            setLoading(true);
            fetch(`${API_URL}/employee-profile/${targetUserId}`)
                .then(res => res.json())
                .then(data => {
                    setProfileData(data);
                    setLoading(false);
                })
                .catch(err => {
                    console.error('Fetch profile error:', err);
                    setLoading(false);
                });
        }
    }, [targetUserId]);

    const { appTheme, updateAppTheme } = useAuth() as any;
    const [themeModalVisible, setThemeModalVisible] = useState(false);
    const [tempHeaderColor, setTempHeaderColor] = useState(appTheme?.headerColor || '#5B21B6');
    const [tempBodyColor, setTempBodyColor] = useState(appTheme?.bodyColor || '#F3F4F6');
    const [isThemeLoading, setIsThemeLoading] = useState(false);

    const HEADER_COLORS = ['#5B21B6', '#2563EB', '#059669', '#DC2626', '#1F2937'];
    const BODY_COLORS = ['#F3F4F6', '#F0F9FF', '#ECFDF5', '#FEF2F2', '#F8FAFC'];

    const handleApplyTheme = () => {
        if (updateAppTheme) {
            updateAppTheme({ headerColor: tempHeaderColor, bodyColor: tempBodyColor });
            setIsThemeLoading(true);
            setTimeout(() => {
                setIsThemeLoading(false);
                setThemeModalVisible(false);
                router.replace('/'); // We'll pop/replace to trigger a refresh of explore
                setTimeout(() => router.navigate('/(tabs)/explore'), 50);
            }, 1500);
        }
    };

    const handleLogout = () => {
        Alert.alert(
            'Logout',
            'Are you sure you want to logout?',
            [
                {
                    text: 'No',
                    style: 'cancel',
                },
                {
                    text: 'Yes',
                    onPress: async () => {
                        try {
                            await logout();
                            router.replace('/');
                        } catch (e) {
                            router.replace('/');
                        }
                    },
                },
            ],
            { cancelable: false }
        );
    };

    // Helper to render a row with icon
    const renderRow = (icon: any, label: string, value: string | undefined, color: string) => {
        if (!value) return null;
        return (
            <View style={styles.infoRow}>
                <View style={[styles.iconContainer, { backgroundColor: color + '15' }]}>
                    <Ionicons name={icon} size={20} color={color} />
                </View>
                <View style={styles.textContainer}>
                    <Text style={styles.label}>{label}</Text>
                    <Text style={styles.value}>{value}</Text>
                </View>
            </View>
        );
    };

    // Data loads smoothly in background, no blocking loading screen
    return (
        <SafeAreaView style={[styles.container, { backgroundColor: appTheme?.bodyColor || '#F3F4F6' }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="light-content" backgroundColor="#5B21B6" />

            {/* Unique Curved Header Background (Themed) */}
            <View style={styles.headerBackground}>
                <LinearGradient
                    colors={[appTheme?.headerColor || '#5B21B6', (appTheme?.headerColor || '#5B21B6') + 'CC']}
                    style={styles.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                />
            </View>

            {/* Minimal Header: Only Back Button */}
            <View style={styles.topNav}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
            </View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Profile Header Section */}
                <View style={styles.profileHeader}>
                    <View style={styles.avatarWrapper}>
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>
                                {profileData?.name?.charAt(0) || authUser?.name?.charAt(0) || 'U'}
                            </Text>
                        </View>
                        <View style={styles.statusDot} />
                    </View>
                    <Text style={styles.profileName}>{profileData?.name || authUser?.name || 'User'}</Text>
                </View>

                {/* Grouped Details Card - Professional Info */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Professional Information</Text>
                    {renderRow('briefcase-outline', 'Employee ID', profileData?.emp_id, '#F59E0B')}
                    {renderRow('code-working-outline', 'Domain', profileData?.domain, '#3B82F6')}
                    {renderRow('calendar-outline', 'Date of Joining', profileData?.doj, '#10B981')}
                </View>

                {/* Grouped Details Card - Contact Info */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Contact Information</Text>
                    {renderRow('call-outline', 'Phone', profileData?.mobile_number, '#EF4444')}
                    {renderRow('call-outline', 'Alternative Phone', profileData?.alternative_phone_number, '#EF4444')}
                    {renderRow('mail-outline', 'Personal Email', profileData?.mail, '#3B82F6')}
                    {renderRow('mail-unread-outline', 'Professional Email', profileData?.p_mail, '#3B82F6')}
                    {renderRow('location-outline', 'Permanent Address', profileData?.permanent_address, '#EC4899')}
                </View>

                {/* Grouped Details Card - Personal Details */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Personal Details</Text>
                    {renderRow('calendar-clear-outline', 'Date of Birth', profileData?.dob, '#F59E0B')}
                    {renderRow('hourglass-outline', 'Age', profileData?.age ? String(profileData.age) : 'N/A', '#6366F1')}
                    {renderRow('people-outline', 'Father\'s Name', profileData?.father_name, '#10B981')}
                    {renderRow('person-outline', 'Mother\'s Name', profileData?.mother_name, '#10B981')}
                </View>

                {/* Grouped Details Card - Documents */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Documents</Text>
                    {renderRow('card-outline', 'Aadhaar No', profileData?.aadhaar_no, '#F97316')}
                    {renderRow('document-text-outline', 'PAN No', profileData?.pan_no, '#14B8A6')}
                    {renderRow('book-outline', 'Passport No', profileData?.passport_no, '#64748B')}
                </View>

                {/* Theme Customization Card (Only for own profile) */}
                {isOwnProfile && (
                    <TouchableOpacity style={styles.themeCard} onPress={() => setThemeModalVisible(true)}>
                        <View style={styles.themeIconWrapper}>
                            <Ionicons name="color-palette-outline" size={24} color="#5B21B6" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.themeCardTitle}>App Theme</Text>
                            <Text style={styles.themeCardSub}>Customize colors manually</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                    </TouchableOpacity>
                )}

                {/* Logout Button (Only for own profile) */}
                {isOwnProfile && (
                    <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                        <Ionicons name="log-out-outline" size={22} color="#DC2626" style={{ marginRight: 10 }} />
                        <Text style={styles.logoutText}>Sign Out</Text>
                    </TouchableOpacity>
                )}

                <View style={{ height: 30 }} />
            </ScrollView>

            {/* Theme Modal */}
            <Modal visible={themeModalVisible} transparent animationType="slide" onRequestClose={() => setThemeModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.themeModalContent}>
                        <View style={styles.themeModalHeader}>
                            <Text style={styles.themeModalTitle}>Customize Theme</Text>
                            <TouchableOpacity onPress={() => setThemeModalVisible(false)}>
                                <Ionicons name="close-circle" size={26} color="#6B7280" />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.colorLabel}>Header Colors</Text>
                        <View style={styles.colorRow}>
                            {HEADER_COLORS.map(color => (
                                <TouchableOpacity
                                    key={`header-${color}`}
                                    style={[styles.colorCircle, { backgroundColor: color }, tempHeaderColor === color && styles.colorCircleActive]}
                                    onPress={() => setTempHeaderColor(color)}
                                >
                                    {tempHeaderColor === color && <Ionicons name="checkmark" size={20} color="#FFF" />}
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={styles.colorLabel}>Body Colors</Text>
                        <View style={styles.colorRow}>
                            {BODY_COLORS.map(color => (
                                <TouchableOpacity
                                    key={`body-${color}`}
                                    style={[styles.colorCircle, { backgroundColor: color }, tempBodyColor === color && styles.colorCircleActive]}
                                    onPress={() => setTempBodyColor(color)}
                                >
                                    {tempBodyColor === color && <Ionicons name="checkmark" size={20} color="#1F2937" />}
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={styles.themeModalFooter}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setThemeModalVisible(false)}>
                                <Text style={styles.cancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.applyBtn} onPress={handleApplyTheme}>
                                <Text style={styles.applyText}>Apply Theme</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Loading Theme Overlay */}
            {isThemeLoading && (
                <View style={styles.loadingThemeOverlay}>
                     <Image source={require('../assets/images/aruvi_mobile_app_icon.png')} style={{width: 100, height: 100, marginBottom: 20}} resizeMode="contain" />
                    <ActivityIndicator size="large" color={tempHeaderColor} />
                    <Text style={{color: '#FFFFFF', marginTop: 15, fontSize: 16, fontWeight: '600'}}>Applying Theme...</Text>
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F3F4F6',
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 15 : 0
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
    },
    // --- Header & Background ---
    headerBackground: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 320, // Increased height to move it higher and give more room
        zIndex: 0,
    },
    gradient: {
        flex: 1,
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
    },
    topNav: {
        position: 'absolute',
        top: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 20 : 60,
        left: 20,
        zIndex: 10,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        backdropFilter: 'blur(5px)',
    },
    // --- Scroll Content ---
    scrollView: {
        flex: 1,
        zIndex: 1, // Above background
    },
    scrollContent: {
        paddingTop: 80, // Reduced padding to move everything higher into the header background
        paddingHorizontal: 20,
        paddingBottom: 20,
    },
    // --- Profile Header ---
    profileHeader: {
        alignItems: 'center',
        marginBottom: 30,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: 15,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#FFFFFF',
        borderWidth: 4,
        borderColor: '#EDE9FE',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 5,
    },
    avatarText: {
        fontSize: 40,
        fontWeight: 'bold',
        color: '#5B21B6',
    },
    statusDot: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: '#10B981',
        borderWidth: 3,
        borderColor: '#FFFFFF',
    },
    profileName: {
        fontSize: 26,
        fontWeight: '700',
        color: '#1F2937',
        textAlign: 'center',
    },
    profileRole: {
        fontSize: 15,
        fontWeight: '500',
        color: '#6B7280',
        textAlign: 'center',
        marginTop: 4,
        backgroundColor: '#E5E7EB',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 20,
    },
    // --- Cards & List ---
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 20,
        marginBottom: 20,
        shadowColor: '#4B5563',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 3,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#374151',
        marginBottom: 15,
        marginLeft: 5,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6',
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    textContainer: {
        flex: 1,
    },
    label: {
        fontSize: 12,
        color: '#9CA3AF',
        fontWeight: '500',
    },
    value: {
        fontSize: 15,
        color: '#1F2937',
        fontWeight: '600',
        marginTop: 2,
    },
    // --- Logout ---
    logoutBtn: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        borderWidth: 1,
        borderColor: '#FECACA',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    logoutText: {
        color: '#DC2626',
        fontSize: 16,
        fontWeight: '700',
    },
    // --- Theme Card ---
    themeCard: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 20,
        alignItems: 'center',
        shadowColor: '#4B5563',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 3,
        marginBottom: 10,
    },
    themeIconWrapper: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#F5F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    themeCardTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#374151',
    },
    themeCardSub: {
        fontSize: 12,
        color: '#6B7280',
        marginTop: 2,
    },
    // --- Theme Modal ---
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    themeModalContent: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 25,
        paddingBottom: Platform.OS === 'ios' ? 40 : 25,
    },
    themeModalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    themeModalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1F2937',
    },
    colorLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#4B5563',
        marginBottom: 10,
        marginTop: 10,
    },
    colorRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    colorCircle: {
        width: 45,
        height: 45,
        borderRadius: 22.5,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'transparent',
    },
    colorCircleActive: {
        borderColor: '#9CA3AF',
        transform: [{ scale: 1.1 }],
    },
    themeModalFooter: {
        flexDirection: 'row',
        marginTop: 30,
        gap: 15,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: '#F3F4F6',
        alignItems: 'center',
    },
    cancelText: {
        color: '#4B5563',
        fontWeight: '600',
        fontSize: 15,
    },
    applyBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: '#10B981',
        alignItems: 'center',
    },
    applyText: {
        color: '#FFFFFF',
        fontWeight: '600',
        fontSize: 15,
    },
    loadingThemeOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        zIndex: 9999,
        justifyContent: 'center',
        alignItems: 'center',
    }
});
