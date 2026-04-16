import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView,
    TextInput, KeyboardAvoidingView, Platform, Alert, ActivityIndicator, Switch,
    Animated, Dimensions
} from 'react-native';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '@/constants/Config';

const { width } = Dimensions.get('window');

interface Site {
    sub_cl_id?: number;
    sub_client_name: string;
    sub_location: string;
    ship_to: string;
    currency: string;
    sub_short_code: string;
    sub_gst_p: string;
    sub_gst_no?: string;
    sub_msme_no?: string;
    sub_pan?: string;
    sub_tds_p?: number | string;
    status?: string;
}

export default function AdminViewClientEdit() {
    const router = useRouter();
    const { id, mode } = useLocalSearchParams();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [activeTab, setActiveTab] = useState(mode === 'edit' ? 'edit' : 'view');

    // Form State
    const [clientRefNo, setClientRefNo] = useState('');
    const [clientName, setClientName] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [mobileNo, setMobileNo] = useState('');
    const [emailId, setEmailId] = useState('');
    const [gstAvailable, setGstAvailable] = useState(false);
    const [gst, setGst] = useState('');
    const [msmeAvailable, setMsmeAvailable] = useState(false);
    const [msme, setMsme] = useState('');
    const [panNo, setPanNo] = useState('');
    const [website, setWebsite] = useState('');
    const [shortCode, setShortCode] = useState('');
    const [currency, setCurrency] = useState('INR');
    const [address, setAddress] = useState('');
    const [status, setStatus] = useState('Active');
    const [sites, setSites] = useState<Site[]>([]);

    useEffect(() => {
        fetchClientDetails();
    }, [id]);

    const fetchClientDetails = async () => {
        try {
            const response = await fetch(`${API_URL}/admin/clients/${id}`);
            if (response.ok) {
                const data = await response.json();
                setClientRefNo(data.client_ref_no);
                setClientName(data.client_name);
                setCompanyName(data.company_name);
                setMobileNo(data.mobile_no || '');
                setEmailId(data.email_id || '');
                setGstAvailable(data.gst_available === 'Yes');
                setGst(data.gst || '');
                setMsmeAvailable(data.msme_available === 'Yes');
                setMsme(data.msme || '');
                setPanNo(data.pan_no || '');
                setWebsite(data.website || '');
                setShortCode(data.short_code || '');
                setCurrency(data.currency || 'INR');
                setAddress(data.address || '');
                setStatus(data.status || 'Active');
                
                // Map backend sub-client fields to frontend site structure
                if (data.sites) {
                    setSites(data.sites.map((s: any) => ({
                        sub_cl_id: s.sub_cl_id,
                        sub_client_name: s.sub_client_name,
                        sub_location: s.sub_location,
                        ship_to: s.ship_to,
                        currency: s.currency,
                        sub_short_code: s.sub_short_code,
                        sub_gst_p: s.sub_gst_p,
                        sub_gst_no: s.sub_gst_no,
                        sub_msme_no: s.sub_msme_no,
                        sub_pan: s.sub_pan,
                        sub_tds_p: s.sub_tds_p,
                        status: s.status
                    })));
                } else {
                    setSites([]);
                }
            } else {
                // Dummy data fallback
                if (id === '1' || id === '2') {
                    // ... existing dummy logic ...
                    const dummy = id === '1' ? {
                        client_ref_no: 'CLI-2024-001',
                        client_name: 'Ramesh Kumar',
                        company_name: 'Aruvi Soft Solutions',
                        mobile_no: '9876543210',
                        email_id: 'ramesh@aruvi.soft',
                        gst_available: 'Yes',
                        gst: '33AAAAA0000A1Z5',
                        status: 'Active'
                    } : {
                        client_ref_no: 'CLI-2024-002',
                        client_name: 'Suresh Raina',
                        company_name: 'Global Tech Hub',
                        mobile_no: '9123456789',
                        email_id: 'suresh@globaltech.hub',
                        gst_available: 'Yes',
                        gst: '33BBBBB0000B1Z5',
                        status: 'Active'
                    };
                    setClientRefNo(dummy.client_ref_no);
                    setClientName(dummy.client_name);
                    setCompanyName(dummy.company_name);
                    setMobileNo(dummy.mobile_no);
                    setEmailId(dummy.email_id);
                    setGstAvailable(dummy.gst_available === 'Yes');
                    setGst(dummy.gst);
                    setStatus(dummy.status);
                } else {
                    Alert.alert('Error', 'Failed to fetch client details');
                    router.back();
                }
            }
        } catch (error) {
            console.error('Error fetching client details:', error);
        } finally {
            setLoading(false);
        }
    };

    const confirmUpdate = () => {
        Alert.alert('Confirm Update', 'Are you sure you want to update this client?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: handleUpdate }
        ]);
    };

    const confirmDiscard = () => {
        Alert.alert('Confirm', 'Are you sure you want to discard changes and go back?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: () => router.back() }
        ]);
    };

    const handleUpdate = async () => {
        if (!clientName.trim() || !companyName.trim()) {
            Alert.alert('Error', 'Client Name and Company Name are mandatory');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                client_ref_no: clientRefNo,
                client_name: clientName,
                company_name: companyName,
                mobile_no: mobileNo,
                gst_available: gstAvailable ? 'Yes' : 'No',
                gst: gstAvailable ? gst : '',
                website: website,
                email_id: emailId,
                msme_available: msmeAvailable ? 'Yes' : 'No',
                msme: msmeAvailable ? msme : '',
                pan_no: panNo,
                short_code: shortCode,
                currency: currency,
                address: address,
                status: status,
                sites: sites.map(s => ({
                    sub_client_name: s.sub_client_name || clientName,
                    client_ref_no: clientRefNo,
                    sub_gst_no: s.sub_gst_no || '',
                    sub_msme_no: s.sub_msme_no || '',
                    sub_pan: s.sub_pan || '',
                    sub_tds_p: parseInt(s.sub_tds_p as string) || 0,
                    sub_gst_p: s.sub_gst_p || '',
                    sub_short_code: s.sub_short_code || '',
                    sub_location: s.sub_location || '',
                    ship_to: s.ship_to || '',
                    currency: s.currency,
                    status: s.status || 'Active'
                }))
            };

            const response = await fetch(`${API_URL}/admin/update-client/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                Alert.alert('Success', 'Client updated successfully');
                setActiveTab('view');
                fetchClientDetails();
            } else {
                Alert.alert('Error', 'Failed to update client');
            }
        } catch (error) {
            console.error('Error updating client:', error);
            Alert.alert('Error', 'An unexpected error occurred');
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = () => {
        setStatus(status === 'Active' ? 'Inactive' : 'Active');
    };

    const renderField = (label: string, value: string, placeholder: string, fieldType: any = 'default', isMulti = false, editable = true, setValue?: (v: string) => void) => {
        const isEditing = activeTab === 'edit';

        return (
            <View style={styles.inputGroup}>
                <Text style={styles.label}>{label}</Text>
                {isEditing && editable ? (
                    <TextInput
                        style={[styles.input, isMulti && styles.textArea]}
                        value={value}
                        onChangeText={setValue}
                        placeholder={placeholder}
                        placeholderTextColor="#94A3B8"
                        keyboardType={fieldType}
                        multiline={isMulti}
                    />
                ) : (
                    <View style={[styles.displayField, isMulti && styles.displayArea]}>
                        <Text style={[styles.displayText, !value && { color: '#94A3B8', fontStyle: 'italic' }]}>
                            {value || 'Not specified'}
                        </Text>
                    </View>
                )}
            </View>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingScreen}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={styles.loadingText}>Loading Client Profile...</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>

                <LinearGradient
                    colors={['#0F172A', '#1E293B']}
                    style={styles.headerGradient}
                >
                    <View style={styles.header}>
                        <TouchableOpacity onPress={confirmDiscard} style={styles.backButton}>
                            <Ionicons name="arrow-back" size={24} color="#FFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>Client Details</Text>
                        <View style={{ width: 40 }} />
                    </View>

                    <View style={styles.headerProfile}>
                        <View style={styles.avatarContainer}>
                            <Ionicons name="business" size={width * 0.1} color="#3B82F6" />
                        </View>
                        <View style={styles.headerInfo}>
                            <Text style={styles.profileName} numberOfLines={1}>{clientName}</Text>
                            <Text style={styles.profileRef}>{clientRefNo}</Text>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: status === 'Active' ? '#DCFCE7' : '#F1F5F9' }]}>
                            <Text style={[styles.statusCell, { color: status === 'Active' ? '#166534' : '#475569' }]}>{status}</Text>
                        </View>
                    </View>

                    <View style={styles.tabSwitcher}>
                        <TouchableOpacity
                            style={[styles.tab, activeTab === 'view' && styles.activeTab]}
                            onPress={() => setActiveTab('view')}
                        >
                            <Ionicons name="eye-outline" size={18} color={activeTab === 'view' ? '#FFF' : '#94A3B8'} />
                            <Text style={[styles.tabText, activeTab === 'view' && styles.activeTabText]}>View Detail</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.tab, activeTab === 'edit' && styles.activeTab]}
                            onPress={() => setActiveTab('edit')}
                        >
                            <Ionicons name="create-outline" size={18} color={activeTab === 'edit' ? '#FFF' : '#94A3B8'} />
                            <Text style={[styles.tabText, activeTab === 'edit' && styles.activeTabText]}>Edit Detail</Text>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>

                <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 50 }}>
                    {activeTab === 'edit' ? (
                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Status Control</Text>
                            <View style={styles.switchGroup}>
                                <Text style={styles.label}>Profile Status: {status}</Text>
                                <Switch
                                    value={status === 'Active'}
                                    onValueChange={toggleStatus}
                                    trackColor={{ false: "#CBD5E1", true: "#10B981" }}
                                    thumbColor="#F4F4F5"
                                />
                            </View>
                        </View>
                    ) : null}

                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>General Details</Text>
                        {renderField('Reference number', clientRefNo, '', 'default', false, false)}
                        {renderField('Full Client Name', clientName, 'Enter client name', 'default', false, true, setClientName)}
                        {renderField('Company Legal Name', companyName, 'Enter company name', 'default', false, true, setCompanyName)}
                        {renderField('Mobile / Phone', mobileNo, 'Contact number', 'phone-pad', false, true, setMobileNo)}
                        {renderField('Professional Email', emailId, 'Email address', 'email-address', false, true, setEmailId)}
                        {renderField('Official Website', website, 'URL', 'url', false, true, setWebsite)}
                    </View>

                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Compliance & Finance</Text>
                        {activeTab === 'edit' ? (
                            <>
                                <View style={styles.switchGroup}>
                                    <Text style={styles.label}>GST Compliance?</Text>
                                    <Switch value={gstAvailable} onValueChange={setGstAvailable} />
                                </View>
                                {gstAvailable && renderField('GST Identification No', gst, 'GSTIN', 'default', false, true, setGst)}

                                <View style={styles.switchGroup}>
                                    <Text style={styles.label}>MSME Certification?</Text>
                                    <Switch value={msmeAvailable} onValueChange={setMsmeAvailable} />
                                </View>
                                {msmeAvailable && renderField('MSME Registration No', msme, 'MSME No', 'default', false, true, setMsme)}
                            </>
                        ) : (
                            <>
                                {gstAvailable && renderField('GST Number', gst, '', 'default', false, false)}
                                {msmeAvailable && renderField('MSME Number', msme, '', 'default', false, false)}
                            </>
                        )}
                        <View style={styles.row}>
                            <View style={{ flex: 1, marginRight: 10 }}>
                                {renderField('PAN Number', panNo, 'PAN', 'default', false, true, setPanNo)}
                            </View>
                            <View style={{ flex: 0.8 }}>
                                {renderField('Currency', currency, 'e.g. INR', 'default', false, true, setCurrency)}
                            </View>
                        </View>
                        {renderField('Short Code', shortCode, 'IDENTIFIER', 'default', false, true, setShortCode)}
                        {renderField('Office Address', address, 'Full business address', 'default', true, true, setAddress)}
                    </View>

                    <View style={styles.card}>
                        <View style={styles.titleRow}>
                            <Text style={styles.cardTitle}>Client Sites</Text>
                            {activeTab === 'edit' && (
                                <TouchableOpacity onPress={() => setSites([...sites, { sub_cl_id: 0, sub_client_name: '', sub_location: '', ship_to: '', currency: 'INR', sub_short_code: '', sub_gst_p: '', status: 'Active' }])} style={styles.addSiteBtn}>
                                    <Ionicons name="add-circle" size={20} color="#3B82F6" />
                                    <Text style={styles.addSiteText}>Add</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {sites.length > 0 ? (
                            sites.map((site, index) => (
                                <View key={index} style={styles.siteItem}>
                                    <View style={styles.siteHeader}>
                                        <Text style={styles.siteLabel}>Sub Client #{index + 1}</Text>
                                        {activeTab === 'edit' && (
                                            <TouchableOpacity onPress={() => setSites(sites.filter((_, i) => i !== index))}>
                                                <Ionicons name="trash-outline" size={18} color="#EF4444" />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                    
                                    {activeTab === 'edit' ? (
                                        <>
                                            {renderField('Sub Client Name', site.sub_client_name, 'Name', 'default', false, true, (v) => {
                                                const newSites = [...sites];
                                                newSites[index].sub_client_name = v;
                                                setSites(newSites);
                                            })}
                                            {renderField('Location', site.sub_location, 'Location Name', 'default', false, true, (v) => {
                                                const newSites = [...sites];
                                                newSites[index].sub_location = v;
                                                setSites(newSites);
                                            })}
                                            {renderField('Ship To', site.ship_to, 'Shipping Address', 'default', true, true, (v) => {
                                                const newSites = [...sites];
                                                newSites[index].ship_to = v;
                                                setSites(newSites);
                                            })}
                                            <View style={styles.row}>
                                                <View style={{ flex: 1, marginRight: 10 }}>
                                                    {renderField('GST %', site.sub_gst_p, '18', 'numeric', false, true, (v) => {
                                                        const newSites = [...sites];
                                                        newSites[index].sub_gst_p = v;
                                                        setSites(newSites);
                                                    })}
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    {renderField('Code', site.sub_short_code, 'BLR', 'default', false, true, (v) => {
                                                        const newSites = [...sites];
                                                        newSites[index].sub_short_code = v;
                                                        setSites(newSites);
                                                    })}
                                                </View>
                                            </View>
                                        </>
                                    ) : (
                                        <View style={styles.siteDisplay}>
                                            <Text style={[styles.siteInfoText, { color: '#3B82F6', marginBottom: 4 }]} numberOfLines={1}>{site.sub_client_name || 'N/A'}</Text>
                                            <View style={styles.siteInfoRow}>
                                                <Ionicons name="location-outline" size={16} color="#64748B" />
                                                <Text style={styles.siteInfoText}>{site.sub_location || 'N/A'}</Text>
                                            </View>
                                            <View style={styles.siteInfoRow}>
                                                <Ionicons name="map-outline" size={16} color="#64748B" />
                                                <Text style={[styles.siteInfoText, { fontSize: 13 }]} numberOfLines={2}>{site.ship_to || 'N/A'}</Text>
                                            </View>
                                            <View style={styles.siteDetailRow}>
                                                <View style={styles.miniBadge}>
                                                    <Text style={styles.miniBadgeText}>GST: {site.sub_gst_p}%</Text>
                                                </View>
                                                <View style={[styles.miniBadge, { backgroundColor: '#F1F5F9' }]}>
                                                    <Text style={[styles.miniBadgeText, { color: '#475569' }]}>Code: {site.sub_short_code}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    )}
                                </View>
                            ))
                        ) : (
                            <View style={styles.emptyContainer}>
                                <Text style={styles.emptyText}>No sub-clients found.</Text>
                            </View>
                        )}
                    </View>

                    {activeTab === 'edit' && (
                        <TouchableOpacity
                            style={styles.saveBtn}
                            onPress={confirmUpdate}
                            disabled={saving}
                        >
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={styles.saveBtnGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                {saving ? (
                                    <ActivityIndicator color="#FFF" />
                                ) : (
                                    <>
                                        <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
                                        <Text style={styles.saveBtnText}>Update Client Profile</Text>
                                    </>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    loadingScreen: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
    },
    loadingText: {
        marginTop: 15,
        fontSize: 15,
        color: '#64748B',
        fontWeight: '600',
    },
    headerGradient: {
        paddingTop: Platform.OS === 'ios' ? 10 : 40,
        paddingBottom: 20,
        paddingHorizontal: 20,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    backButton: {
        padding: 8,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 12,
    },
    headerProfile: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
        padding: 15,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        marginBottom: 20,
    },
    avatarContainer: {
        width: 50,
        height: 50,
        borderRadius: 15,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerInfo: {
        flex: 1,
        marginLeft: 15,
    },
    profileName: {
        fontSize: 18,
        fontWeight: '800',
        color: '#FFF',
    },
    profileRef: {
        fontSize: 13,
        color: '#94A3B8',
        fontWeight: '600',
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    statusCell: {
        fontSize: 10,
        fontWeight: '800',
        textTransform: 'uppercase',
    },
    tabSwitcher: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 15,
        padding: 4,
    },
    tab: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 12,
        gap: 8,
    },
    activeTab: {
        backgroundColor: '#3B82F6',
    },
    tabText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#94A3B8',
    },
    activeTabText: {
        color: '#FFF',
    },
    content: {
        flex: 1,
        padding: 16,
    },
    card: {
        backgroundColor: '#FFF',
        borderRadius: 24,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 3,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 15,
        borderLeftWidth: 4,
        borderLeftColor: '#3B82F6',
        paddingLeft: 10,
    },
    inputGroup: {
        marginBottom: 15,
    },
    label: {
        fontSize: 12,
        fontWeight: '700',
        color: '#64748B',
        marginBottom: 6,
        textTransform: 'uppercase',
    },
    input: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        paddingHorizontal: 15,
        height: 48,
        fontSize: 15,
        color: '#1E293B',
        fontWeight: '600',
    },
    displayField: {
        backgroundColor: '#F8FAFC',
        borderRadius: 12,
        paddingHorizontal: 15,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    displayText: {
        fontSize: 15,
        color: '#334155',
        fontWeight: '600',
    },
    textArea: {
        height: 80,
        paddingTop: 10,
    },
    displayArea: {
        minHeight: 60,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    switchGroup: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
        padding: 10,
        backgroundColor: '#F8FAFC',
        borderRadius: 12,
    },
    saveBtn: {
        marginTop: 10,
        marginBottom: 30,
        shadowColor: '#10B981',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    saveBtnGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 16,
        gap: 10,
    },
    saveBtnText: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: '800',
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    addSiteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    addSiteText: {
        marginLeft: 5,
        fontSize: 12,
        fontWeight: '700',
        color: '#3B82F6',
    },
    siteItem: {
        backgroundColor: '#F8FAFC',
        borderRadius: 16,
        padding: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    siteHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        paddingBottom: 5,
    },
    siteLabel: {
        fontSize: 13,
        fontWeight: '800',
        color: '#334155',
    },
    siteDisplay: {
        gap: 6,
    },
    siteInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    siteInfoText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1E293B',
    },
    siteDetailRow: {
        flexDirection: 'row',
        marginTop: 4,
        gap: 8,
    },
    miniBadge: {
        backgroundColor: '#E0F2FE',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    miniBadgeText: {
        fontSize: 11,
        fontWeight: '700',
        color: '#0369A1',
    },
    emptyContainer: {
        padding: 20,
        alignItems: 'center',
    },
    emptyText: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '600',
    }
});
