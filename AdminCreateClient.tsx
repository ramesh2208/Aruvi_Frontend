import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView,
    TextInput, KeyboardAvoidingView, Platform, Alert, ActivityIndicator, Switch
} from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '@/constants/Config';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';

// Initialize WebBrowser service
WebBrowser.maybeCompleteAuthSession();

interface Site {
    tempId: string;
    sub_client_name: string;
    sub_location: string;
    ship_to: string;
    currency: string;
    sub_short_code: string;
    sub_gst_p: string;
    sub_gst_no: string;
    sub_msme_no: string;
    sub_pan: string;
    sub_tds_p: string;
}

export default function AdminCreateClient() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    // Form State
    const [clientRefNo, setClientRefNo] = useState('');
    const [attachments, setAttachments] = useState<any[]>([]);

    const handlePickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'image/*'],
                copyToCacheDirectory: true,
                multiple: true
            });

            if (!result.canceled && result.assets) {
                const newAttachments = result.assets.map(asset => ({
                    uri: asset.uri,
                    name: asset.name,
                    type: asset.mimeType,
                    size: asset.size
                }));
                setAttachments(prev => [...prev, ...newAttachments]);
            }
        } catch (error) {
            console.error('Error picking document:', error);
            Alert.alert('Error', 'Failed to pick document');
        }
    };

    const handleDownloadAttachment = async (attachment: any) => {
        if (!attachment || !attachment.uri) return;
        
        try {
            const isPdf = attachment.type?.includes('pdf') || 
                         attachment.name?.toLowerCase().endsWith('.pdf') || 
                         attachment.uri.toLowerCase().endsWith('.pdf');
            
            if (isPdf) {
                // For PDF files, provide better download options
                Alert.alert(
                    'Download PDF',
                    'How would you like to download this PDF?',
                    [
                        { 
                            text: 'Download Directly', 
                            onPress: async () => {
                                try {
                                    // Try to open with share dialog for download
                                    await Sharing.shareAsync(attachment.uri, {
                                        dialogTitle: 'Download PDF',
                                        mimeType: 'application/pdf',
                                        UTI: 'com.adobe.pdf'
                                    });
                                } catch (error) {
                                    console.error('Direct download failed:', error);
                                    // Fallback to opening in browser
                                    await WebBrowser.openBrowserAsync(attachment.uri);
                                }
                            }
                        },
                        { 
                            text: 'Open in Browser', 
                            onPress: async () => {
                                try {
                                    await WebBrowser.openBrowserAsync(attachment.uri);
                                } catch (error) {
                                    console.error('Browser open failed:', error);
                                    Alert.alert('Error', 'Could not open PDF in browser');
                                }
                            }
                        },
                        { text: 'Cancel', style: 'cancel' }
                    ]
                );
            } else {
                // For non-PDF files, try to share/download
                try {
                    await Sharing.shareAsync(attachment.uri, {
                        dialogTitle: `Download ${attachment.name || 'File'}`,
                    });
                } catch (error) {
                    console.error('Download failed:', error);
                    Alert.alert('Error', 'Could not download file');
                }
            }
        } catch (error) {
            console.error('Download error:', error);
            Alert.alert('Error', 'Failed to download file');
        }
    };

    const removeAttachment = (index: number) => {
        setAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const fetchNextRef = async () => {
        try {
            const response = await fetch(`${API_URL}/admin/clients/next-ref`);
            if (response.ok) {
                const data = await response.json();
                setClientRefNo(data.next_ref);
            }
        } catch (error) {
            console.error("Failed to fetch next client reference:", error);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchNextRef();
            setClientName('');
            setCompanyName('');
            setMobileNo('');
            setEmailId('');
            setGstAvailable(false);
            setGst('');
            setMsmeAvailable(false);
            setMsme('');
            setPanNo('');
            setWebsite('');
            setShortCode('');
            setCurrency('INR');
            setAddress('');
            setSites([]);
        }, [])
    );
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

    // Sites State
    const [sites, setSites] = useState<Site[]>([]);

    const addSite = () => {
        const newSite: Site = {
            tempId: Date.now().toString(),
            sub_client_name: '',
            sub_location: '',
            ship_to: '',
            currency: 'INR',
            sub_short_code: '',
            sub_gst_p: '',
            sub_gst_no: '',
            sub_msme_no: '',
            sub_pan: '',
            sub_tds_p: '0'
        };
        setSites([...sites, newSite]);
    };

    const updateSite = (tempId: string, field: keyof Site, value: string) => {
        setSites(sites.map(s => s.tempId === tempId ? { ...s, [field]: value } : s));
    };

    const removeSite = (tempId: string) => {
        setSites(sites.filter(s => s.tempId !== tempId));
    };

    const confirmSubmit = () => {
        Alert.alert('Confirm', 'Are you sure you want to create this client?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: handleSubmit }
        ]);
    };

    const confirmDiscard = () => {
        Alert.alert('Confirm', 'Are you sure you want to discard this client?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: () => router.back() }
        ]);
    };

    const handleSubmit = async () => {
        if (!clientRefNo.trim() || !clientName.trim() || !companyName.trim()) {
            Alert.alert('Error', 'Please fill in mandatory fields (Ref No, Client Name, Company Name)');
            return;
        }

        if (panNo && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(panNo)) {
            Alert.alert('Validation Error', 'Invalid PAN format. Must be like XXXXX0000X (5 letters, 4 numbers, 1 letter)');
            return;
        }
        if (gstAvailable && gst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}[Z]{1}[A-Z0-9]{1}$/i.test(gst)) {
            Alert.alert('Validation Error', 'Invalid GST format. Must be 15 digits');
            return;
        }

        setLoading(true);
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
                status: 'Active',
                sites: sites.map(s => ({
                    sub_client_name: s.sub_client_name || clientName, // Use main name if sub name empty
                    client_ref_no: clientRefNo,
                    sub_gst_no: s.sub_gst_no || '',
                    sub_msme_no: s.sub_msme_no || '',
                    sub_pan: s.sub_pan || '',
                    sub_tds_p: parseInt(s.sub_tds_p) || 0,
                    sub_gst_p: s.sub_gst_p || '',
                    sub_short_code: s.sub_short_code || '',
                    sub_location: s.sub_location || '',
                    ship_to: s.ship_to || '',
                    currency: s.currency,
                    status: 'Active'
                }))
            };

            const response = await fetch(`${API_URL}/admin/create-client`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                Alert.alert('Success', 'Client created successfully', [
                    { text: 'OK', onPress: () => router.back() }
                ]);
            } else {
                const errorData = await response.json();
                Alert.alert('Error', errorData.detail || 'Failed to create client');
            }
        } catch (error) {
            console.error('Error creating client:', error);
            Alert.alert('Error', 'An unexpected error occurred');
        } finally {
            setLoading(false);
        }
    };

    const handlePanChange = (value: string) => {
        // Allow only uppercase letters and numbers, max 10 characters
        const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
        setPanNo(formatted);
    };

    const handleGstChange = (value: string) => {
        // Allow only uppercase letters and numbers, max 15 characters
        const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
        setGst(formatted);
    };

    const handleSitePanChange = (tempId: string, value: string) => {
        const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
        updateSite(tempId, 'sub_pan', formatted);
    };

    const handleSiteGstChange = (tempId: string, value: string) => {
        const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
        updateSite(tempId, 'sub_gst_no', formatted);
    };

    const renderInputField = (label: string, value: string, setValue: (v: string) => void, placeholder: string, mandatory = false, type: any = 'default', multiline = false, maxLength?: number) => (
        <View style={styles.inputGroup}>
            <Text style={styles.label}>{label} {mandatory && <Text style={{ color: '#EF4444' }}>*</Text>}</Text>
            <TextInput
                style={[styles.input, multiline && styles.textArea]}
                value={value}
                onChangeText={(v) => setValue(v.replace(/^\s+/, ''))}
                placeholder={placeholder}
                placeholderTextColor="#94A3B8"
                keyboardType={type}
                multiline={multiline}
                numberOfLines={multiline ? 4 : 1}
                maxLength={maxLength}
            />
        </View>
    );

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
                        <Text style={styles.headerTitle}>New Client</Text>
                        <View style={{ width: 40 }} />
                    </View>
                </LinearGradient>

                <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Basic Information</Text>

                        {renderInputField('Client Ref No', clientRefNo, setClientRefNo, 'e.g. CLI-2024-001', true)}
                        {renderInputField('Client Name', clientName, setClientName, 'Full name of the client', true)}
                        {renderInputField('Company Name', companyName, setCompanyName, 'Legal name of the company', true)}

                        <View style={styles.row}>
                            <View style={{ flex: 1, marginRight: 10 }}>
                                {renderInputField('Mobile No', mobileNo, setMobileNo, 'Primary contact', false, 'phone-pad')}
                            </View>
                            <View style={{ flex: 1.5 }}>
                                {renderInputField('Email ID', emailId, setEmailId, 'Business email', false, 'email-address')}
                            </View>
                        </View>

                        {renderInputField('Website', website, setWebsite, 'https://www.example.com', false, 'url')}
                    </View>

                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Legal & Financial</Text>

                        <View style={styles.switchGroup}>
                            <Text style={styles.label}>GST Available?</Text>
                            <Switch
                                value={gstAvailable}
                                onValueChange={setGstAvailable}
                                trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
                                thumbColor={gstAvailable ? "#3B82F6" : "#F4F4F5"}
                            />
                        </View>
                        {gstAvailable && (
                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>GST Number</Text>
                                <TextInput
                                    style={styles.input}
                                    value={gst}
                                    onChangeText={handleGstChange}
                                    placeholder="15 digit GSTIN"
                                    placeholderTextColor="#94A3B8"
                                    maxLength={15}
                                    autoCapitalize="characters"
                                />
                            </View>
                        )}

                        <View style={styles.switchGroup}>
                            <Text style={styles.label}>MSME Available?</Text>
                            <Switch
                                value={msmeAvailable}
                                onValueChange={setMsmeAvailable}
                                trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
                                thumbColor={msmeAvailable ? "#3B82F6" : "#F4F4F5"}
                            />
                        </View>
                        {msmeAvailable && renderInputField('MSME Number', msme, setMsme, 'Enter MSME Reg No')}

                        <View style={styles.row}>
                            <View style={{ flex: 1, marginRight: 10 }}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>PAN No</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={panNo}
                                        onChangeText={handlePanChange}
                                        placeholder="XXXXX0000X (5 letters, 4 numbers, 1 letter)"
                                        placeholderTextColor="#94A3B8"
                                        maxLength={10}
                                        autoCapitalize="characters"
                                    />
                                </View>
                            </View>
                            <View style={{ flex: 1 }}>
                                {renderInputField('Currency', currency, setCurrency, 'e.g. INR')}
                            </View>
                        </View>

                        {renderInputField('Short Code', shortCode, setShortCode, 'e.g. ACME')}
                        {renderInputField('Corporate Address', address, setAddress, 'Complete registered address', false, 'default', true)}
                    </View>

                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Attachments</Text>
                        
                        <TouchableOpacity onPress={handlePickDocument} style={styles.attachmentBtn}>
                            <Ionicons name="attach" size={20} color="#3B82F6" />
                            <Text style={styles.attachmentBtnText}>Add Attachment</Text>
                        </TouchableOpacity>

                        {attachments.map((attachment, index) => (
                            <View key={index} style={styles.attachmentItem}>
                                <View style={styles.attachmentInfo}>
                                    <Ionicons name="document-text" size={20} color="#64748B" />
                                    <Text style={styles.attachmentName} numberOfLines={1}>{attachment.name}</Text>
                                </View>
                                <View style={styles.attachmentActions}>
                                    <TouchableOpacity 
                                        onPress={() => handleDownloadAttachment(attachment)} 
                                        style={styles.downloadBtn}
                                    >
                                        <Ionicons name="download" size={16} color="#3B82F6" />
                                    </TouchableOpacity>
                                    <TouchableOpacity 
                                        onPress={() => removeAttachment(index)} 
                                        style={styles.removeBtn}
                                    >
                                        <Ionicons name="close" size={16} color="#EF4444" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}

                        {attachments.length === 0 && (
                            <Text style={styles.noAttachments}>No attachments added yet</Text>
                        )}
                    </View>

                    <View style={styles.card}>
                        <View style={styles.titleRow}>
                            <Text style={styles.cardTitle}>Client Sites</Text>
                            <TouchableOpacity onPress={addSite} style={styles.addSiteBtn}>
                                <Ionicons name="add-circle" size={24} color="#3B82F6" />
                                <Text style={styles.addSiteText}>Add Site</Text>
                            </TouchableOpacity>
                        </View>

                        {sites.map((site, index) => (
                            <View key={site.tempId} style={styles.siteItem}>
                                <View style={styles.siteHeader}>
                                    <Text style={styles.siteLabel}>Sub Client #{index + 1}</Text>
                                    <TouchableOpacity onPress={() => removeSite(site.tempId)}>
                                        <Ionicons name="trash-outline" size={20} color="#EF4444" />
                                    </TouchableOpacity>
                                </View>

                                {renderInputField('Sub Client Name', site.sub_client_name, (v) => updateSite(site.tempId, 'sub_client_name', v), 'e.g. Acme Bangalore Branch')}
                                {renderInputField('Location Name', site.sub_location, (v) => updateSite(site.tempId, 'sub_location', v), 'e.g. Bangalore Campus')}
                                {renderInputField('Ship To Address', site.ship_to, (v) => updateSite(site.tempId, 'ship_to', v), 'Detailed site address', false, 'default', true)}

                                <View style={styles.row}>
                                    <View style={{ flex: 1, marginRight: 10 }}>
                                        {renderInputField('GST %', site.sub_gst_p, (v) => updateSite(site.tempId, 'sub_gst_p', v), 'e.g. 18', false, 'numeric')}
                                    </View>
                                    <View style={{ flex: 1.5 }}>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>GST Number</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={site.sub_gst_no}
                                                onChangeText={(v) => handleSiteGstChange(site.tempId, v)}
                                                placeholder="15 digit GSTIN"
                                                placeholderTextColor="#94A3B8"
                                                maxLength={15}
                                                autoCapitalize="characters"
                                            />
                                        </View>
                                    </View>
                                </View>

                                <View style={styles.row}>
                                    <View style={{ flex: 1, marginRight: 10 }}>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>PAN No</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={site.sub_pan}
                                                onChangeText={(v) => handleSitePanChange(site.tempId, v)}
                                                placeholder="XXXXX0000X"
                                                placeholderTextColor="#94A3B8"
                                                maxLength={10}
                                                autoCapitalize="characters"
                                            />
                                        </View>
                                    </View>
                                    <View style={{ flex: 1.5 }}>
                                        {renderInputField('MSME No', site.sub_msme_no, (v) => updateSite(site.tempId, 'sub_msme_no', v), 'MSME No')}
                                    </View>
                                </View>

                                <View style={styles.row}>
                                    <View style={{ flex: 1, marginRight: 10 }}>
                                        {renderInputField('Short Code', site.sub_short_code, (v) => updateSite(site.tempId, 'sub_short_code', v), 'e.g. BLR')}
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        {renderInputField('TDS %', site.sub_tds_p, (v) => updateSite(site.tempId, 'sub_tds_p', v), 'e.g. 2', false, 'numeric')}
                                    </View>
                                </View>
                            </View>
                        ))}

                        {sites.length === 0 && (
                            <View style={styles.emptySites}>
                                <Text style={styles.emptySitesText}>No sites added yet. Click "Add Site" to include locations.</Text>
                            </View>
                        )}
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                        <TouchableOpacity
                            style={[styles.submitBtn, { flex: 1, marginRight: 10, backgroundColor: '#EF4444' }]}
                            onPress={confirmDiscard}
                            disabled={loading}
                        >
                            <Text style={styles.submitBtnText}>Discard</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.submitBtn, loading && styles.disabledBtn, { flex: 1.5 }]}
                            onPress={confirmSubmit}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#FFF" />
                            ) : (
                                <Text style={styles.submitBtnText}>Create Client</Text>
                            )}
                        </TouchableOpacity>
                    </View>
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
    headerGradient: {
        paddingTop: Platform.OS === 'ios' ? 10 : 40,
        paddingBottom: 20,
        paddingHorizontal: 20,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '800',
    },
    backButton: {
        padding: 5,
    },
    content: {
        flex: 1,
        padding: 16,
    },
    card: {
        backgroundColor: '#FFF',
        borderRadius: 20,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 3,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 20,
        letterSpacing: 0.3,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    inputGroup: {
        marginBottom: 16,
    },
    label: {
        fontSize: 14,
        fontWeight: '700',
        color: '#64748B',
        marginBottom: 8,
    },
    input: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        paddingHorizontal: 16,
        height: 50,
        fontSize: 16,
        color: '#1E293B',
    },
    textArea: {
        height: 100,
        paddingTop: 12,
        textAlignVertical: 'top',
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    switchGroup: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
        backgroundColor: '#F8FAFC',
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    addSiteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
    },
    addSiteText: {
        marginLeft: 6,
        fontSize: 14,
        fontWeight: '700',
        color: '#3B82F6',
    },
    siteItem: {
        backgroundColor: '#F8FAFC',
        borderRadius: 15,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    siteHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
        paddingBottom: 8,
    },
    siteLabel: {
        fontSize: 14,
        fontWeight: '800',
        color: '#334155',
    },
    emptySites: {
        padding: 20,
        alignItems: 'center',
        borderStyle: 'dashed',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 12,
    },
    emptySitesText: {
        color: '#94A3B8',
        fontSize: 13,
        textAlign: 'center',
    },
    submitBtn: {
        backgroundColor: '#3B82F6',
        borderRadius: 16,
        height: 56,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        shadowColor: '#3B82F6',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 5,
    },
    submitBtnText: {
        color: '#FFF',
        fontSize: 17,
        fontWeight: '800',
    },
    disabledBtn: {
        opacity: 0.7,
    },
    // Attachment styles
    attachmentBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F0F9FF',
        borderWidth: 2,
        borderColor: '#3B82F6',
        borderRadius: 12,
        padding: 12,
        marginBottom: 16,
    },
    attachmentBtnText: {
        color: '#3B82F6',
        fontSize: 14,
        fontWeight: '700',
        marginLeft: 8,
    },
    attachmentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 8,
        padding: 12,
        marginBottom: 8,
    },
    attachmentInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    attachmentName: {
        color: '#334155',
        fontSize: 13,
        fontWeight: '600',
        marginLeft: 8,
        flex: 1,
    },
    attachmentActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    downloadBtn: {
        backgroundColor: '#EFF6FF',
        borderRadius: 6,
        padding: 6,
        marginRight: 6,
    },
    removeBtn: {
        backgroundColor: '#FEF2F2',
        borderRadius: 6,
        padding: 6,
    },
    noAttachments: {
        color: '#94A3B8',
        fontSize: 13,
        textAlign: 'center',
        fontStyle: 'italic',
        marginTop: 8,
    }
});
