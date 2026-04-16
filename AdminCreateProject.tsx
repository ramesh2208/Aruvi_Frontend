import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
    Platform, SafeAreaView, Animated, Easing, Alert, ActivityIndicator, Modal, FlatList, Linking, Share
} from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../../constants/Config';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import * as Sharing from 'expo-sharing';
import PremiumLoader from '../../components/PremiumLoader';

// Initialize WebBrowser service
WebBrowser.maybeCompleteAuthSession();

export default function AdminCreateProject() {
    const router = useRouter();
    const [submitting, setSubmitting] = useState(false);

    const [projectRefNo, setProjectRefNo] = useState('');
    const [clientRefNo, setClientRefNo] = useState('');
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
    const [domName, setDomName] = useState('Select Domain');

    const [clients, setClients] = useState<any[]>([]);
    const [domains, setDomains] = useState<any[]>([]);
    const [selectedFile, setSelectedFile] = useState<any>(null);

    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);
    const [pickerVisible, setPickerVisible] = useState(false);
    const [pickerType, setPickerType] = useState<'status' | 'priority' | 'client' | 'domain' | 'type' | null>(null);

    const statusOptions = ['Open', 'In-Progress', 'Closed'];
    const priorityOptions = ['Low', 'Medium', 'High'];
    const typeOptions = ['Internal', 'External', 'POC'];

    // Animation values
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    const fetchNextRef = async () => {
        try {
            const response = await fetch(`${API_URL}/admin/projects/next-ref`);
            if (response.ok) {
                const data = await response.json();
                setProjectRefNo(data.next_ref);
            }
        } catch (error) {
            console.error('Error fetching next ref:', error);
        }
    };

    const fetchInitialData = async () => {
        try {
            const clientRes = await fetch(`${API_URL}/admin/clients`);
            if (clientRes.ok) {
                const data = await clientRes.json();
                setClients(data);
            }
            const domRes = await fetch(`${API_URL}/admin/domains`);
            if (domRes.ok) {
                const data = await domRes.json();
                setDomains(data);
            }
            fetchNextRef();
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    useFocusEffect(
        useCallback(() => {
            setProjectName('');
            setClientRefNo('');
            setClientName('');
            setProjectType('');
            setProjectManager('');
            setTeamSize('');
            setStartDate(null);
            setEndDate(null);
            setBudget('');
            setDuration('');
            setProjectPriority('Medium');
            setStatus('Open');
            setDescription('');
            setDomId('1');
            setDomName('Select Domain');
            setSelectedFile(null);
            fetchInitialData();
            
            Animated.parallel([
                Animated.timing(fadeAnim, { toValue: 1, duration: 500, delay: 50, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
                Animated.timing(slideAnim, { toValue: 0, duration: 500, delay: 50, useNativeDriver: true, easing: Easing.out(Easing.cubic) })
            ]).start();

            return () => {
                fadeAnim.setValue(0);
                slideAnim.setValue(20);
            };
        }, [])
    );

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
        } else {
            setDuration('');
        }
    }, [startDate, endDate]);

    const formatDate = (date: Date | null) => {
        if (!date) return '';
        const day = date.getDate().toString().padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${day}-${months[date.getMonth()]}-${date.getFullYear()}`;
    };

    const handleFilePick = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                if (asset.size && asset.size > 5 * 1024 * 1024) {
                    Alert.alert('File too large', 'Project attachments must be under 5MB.');
                    return;
                }
                setSelectedFile(asset);
            }
        } catch (err) {
            Alert.alert('Error', 'Failed to pick document');
        }
    };

    const handleViewFile = async () => {
        if (!selectedFile) return;
        
        try {
            const isPdf = selectedFile.name?.toLowerCase().endsWith('.pdf');
            
            if (isPdf) {
                // For PDF files, provide multiple options
                Alert.alert(
                    'PDF Document',
                    'How would you like to view this PDF?',
                    [
                        { 
                            text: 'Open in Browser', 
                            onPress: async () => {
                                try {
                                    await WebBrowser.openBrowserAsync(selectedFile.uri);
                                } catch (error) {
                                    console.error('Browser open failed:', error);
                                    Alert.alert('Error', 'Could not open PDF in browser');
                                }
                            }
                        },
                        { 
                            text: 'Download', 
                            onPress: async () => {
                                try {
                                    // For React Native, we can try to share/save the file
                                    if (Platform.OS === 'android') {
                                        await Sharing.shareAsync(selectedFile.uri, {
                                            dialogTitle: 'Download PDF',
                                            mimeType: 'application/pdf',
                                        });
                                    } else {
                                        // For iOS, open in Safari or other app
                                        await Linking.openURL(selectedFile.uri);
                                    }
                                } catch (error) {
                                    console.error('Download failed:', error);
                                    Alert.alert('Error', 'Could not download PDF');
                                }
                            }
                        },
                        { 
                            text: 'Preview', 
                            onPress: () => {
                                setViewingAttachment(selectedFile);
                                setAttachmentViewModalVisible(true);
                            }
                        },
                        { text: 'Cancel', style: 'cancel' }
                    ]
                );
            } else {
                // For non-PDF files, try to open with default app
                await Linking.openURL(selectedFile.uri);
            }
        } catch (error) {
            Alert.alert(
                'Cannot Open File',
                'Unable to open this file. Would you like to try downloading it instead?',
                [
                    { text: 'Cancel', style: 'cancel' },
                    { 
                        text: 'Download', 
                        onPress: async () => {
                            try {
                                await Sharing.shareAsync(selectedFile.uri, {
                                    dialogTitle: 'Download File',
                                });
                            } catch (downloadError) {
                                console.error('Download failed:', downloadError);
                                Alert.alert('Error', 'Could not download file');
                            }
                        }
                    }
                ]
            );
        }
    };

    const confirmCreate = () => {
        if (!projectRefNo || !projectName || !clientRefNo || !projectManager || !teamSize || !startDate || !endDate || !budget) {
            Alert.alert('Validation', 'Please fill all required fields (*) ');
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            Alert.alert('Date range Error', 'Timeline must not go backwards! End date cannot be before start date.');
            return;
        }

        Alert.alert('Confirm Request', 'Are you sure you want to create this project?', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: handleCreate }
        ]);
    };

    const confirmDiscard = () => {
        Alert.alert('Discard Request', 'Are you sure you want to discard this project? All entered information will be lost.', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: () => router.back() }
        ]);
    };

    const handleCreate = async () => {
        try {
            setSubmitting(true);
            const userId = await AsyncStorage.getItem('user_id') || 'Admin';
            const payload = {
                project_ref_no: projectRefNo,
                project_name: projectName,
                project_type: projectType || null,
                team_size: parseInt(teamSize) || 0,
                budget: budget,
                start_date: formatDate(startDate),
                end_date: formatDate(endDate),
                project_manager: projectManager,
                status: status,
                duration: duration,
                description: description || null,
                client_ref_no: clientRefNo,
                dom_id: domId || '1',
                created_by: userId,
                project_priority: projectPriority || null,
                attribute1: "", attribute2: "", attribute3: "", attribute4: "", attribute5: "",
                attribute6: "", attribute7: "", attribute8: "", attribute9: "", attribute10: "",
                attribute11: "", attribute12: "", attribute13: "", attribute14: "", attribute15: "",
                files: selectedFile ? selectedFile.name : null,
            };

            const response = await fetch(`${API_URL}/admin/projects`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!response.ok) throw new Error('Failed to create project');
            Alert.alert('Success', 'Project created successfully!', [{ text: 'OK', onPress: () => router.back() }]);
        } catch (error: any) {
            Alert.alert('Error', error?.message || 'Failed to create project.');
        } finally {
            setSubmitting(false);
        }
    };

    const renderCustomInput = (label: string, value: string, setValue: (val: string) => void, placeholder?: string, keyboardType: any = "default", required: boolean = false, editable: boolean = true, maxLength?: number) => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}{required && <Text style={{ color: '#EF4444' }}> *</Text>}</Text>
            <View style={[styles.inputContainer, !editable && { backgroundColor: '#F1F5F9' }]}>
                <TextInput
                    style={styles.input}
                    placeholder={placeholder}
                    placeholderTextColor="#94A3B8"
                    value={value}
                    onChangeText={(val) => {
                        const clean = val.replace(/^\s+/, '');
                        setValue(clean);
                    }}
                    keyboardType={keyboardType}
                    editable={editable}
                    maxLength={maxLength}
                />
            </View>
        </View>
    );

    const renderDateInput = (label: string, value: Date | null, onPress: () => void, required: boolean = false) => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}{required && <Text style={{ color: '#EF4444' }}> *</Text>}</Text>
            <TouchableOpacity style={styles.inputContainer} onPress={onPress}>
                <Text style={[styles.input, !value && { color: '#94A3B8' }]}>{value ? formatDate(value) : 'Select date'}</Text>
                <Ionicons name="calendar-outline" size={15} color="#64748B" style={styles.inputIcon} />
            </TouchableOpacity>
        </View>
    );

    const renderDropdownInput = (label: string, value: string, onPress: () => void, required: boolean = false) => (
        <View style={styles.column}>
            <Text style={styles.label}>{label}{required && <Text style={{ color: '#EF4444' }}> *</Text>}</Text>
            <TouchableOpacity style={styles.inputContainer} onPress={onPress}>
                <Text style={styles.input}>{value}</Text>
                <Ionicons name="chevron-down" size={15} color="#64748B" style={styles.inputIcon} />
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={styles.safeArea}>
            <Stack.Screen options={{ headerShown: false }} />
            <LinearGradient colors={['#0F172A', '#1E293B']} style={styles.headerGradient}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={confirmDiscard} style={styles.backButton}><Ionicons name="chevron-back" size={20} color="#FFF" /></TouchableOpacity>
                    <View><Text style={styles.headerTitle}>New Project</Text><Text style={styles.headerSubtitle}>Create & initialize workspace</Text></View>
                </View>
            </LinearGradient>
            <Animated.View style={[styles.contentContainer, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    <View style={styles.formCard}>
                        <View style={styles.sectionHeader}><Ionicons name="briefcase-outline" size={16} color="#3B82F6" /><Text style={styles.sectionTitle}> Project Details</Text></View>
                        <View style={styles.grid}>
                             {renderCustomInput('Ref. Number', projectRefNo, setProjectRefNo, 'Generating...', 'default', true, false)}
                             {renderDropdownInput('Client Name', clientName || 'Select Client', () => { setPickerType('client'); setPickerVisible(true); }, true)}
                        </View>
                        <View style={styles.grid}>
                             {renderCustomInput('Project Name', projectName, setProjectName, 'Enter name', 'default', true, true, 100)}
                             {renderDropdownInput('Project Type', projectType || 'Select Type', () => { setPickerType('type'); setPickerVisible(true); })}
                        </View>
                        <View style={styles.grid}>
                             {renderDropdownInput('Domain Name', domName, () => { setPickerType('domain'); setPickerVisible(true); }, true)}
                             {renderDropdownInput('Status', status, () => { setPickerType('status'); setPickerVisible(true); }, true)}
                        </View>
                        <View style={styles.separator} />
                        <View style={styles.sectionHeader}><Ionicons name="people-outline" size={16} color="#10B981" /><Text style={styles.sectionTitle}> Team & Timeline</Text></View>
                        <View style={styles.grid}>
                             {renderCustomInput('Manager', projectManager, setProjectManager, 'Project Manager', 'default', true)}
                             {renderCustomInput('Team Size', teamSize, setTeamSize, 'e.g. 05', 'numeric', true, true, 2)}
                        </View>
                        <View style={styles.grid}>
                             {renderDateInput('Start Date', startDate, () => setShowStartDatePicker(true), true)}
                             {renderDateInput('End Date', endDate, () => setShowEndDatePicker(true), true)}
                        </View>
                        <View style={styles.grid}>
                             {renderCustomInput('Duration', duration, setDuration, 'Auto-calculated', 'default', true, false)}
                             {renderDropdownInput('Priority', projectPriority, () => { setPickerType('priority'); setPickerVisible(true); })}
                        </View>
                        <View style={styles.separator} />
                        <View style={styles.sectionHeader}><Ionicons name="cash-outline" size={16} color="#F97316" /><Text style={styles.sectionTitle}> Financials</Text></View>
                        <View style={styles.grid}>{renderCustomInput('Budget', budget, setBudget, 'e.g. 50000', 'numeric', true)}<View style={styles.column} /></View>
                        <View style={styles.fullWidthField}>
                            <Text style={styles.label}>Attachments {selectedFile && <Text style={{ color: '#10B981' }}>(Selected)</Text>}</Text>
                            <View style={styles.fileActions}>
                                <TouchableOpacity style={styles.filePicker} onPress={handleFilePick}>
                                    <Ionicons name="cloud-upload-outline" size={20} color="#64748B" />
                                    <Text style={styles.filePickerText}>{selectedFile ? selectedFile.name : "Pick a document (Max 5MB)"}</Text>
                                    {selectedFile && <TouchableOpacity onPress={() => setSelectedFile(null)}><Ionicons name="close-circle" size={18} color="#EF4444" /></TouchableOpacity>}
                                </TouchableOpacity>
                                {selectedFile && (
                                    <TouchableOpacity style={styles.viewButton} onPress={handleViewFile}>
                                        <Ionicons name="eye-outline" size={20} color="#3B82F6" />
                                        <Text style={styles.viewButtonText}>View</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                        <View style={styles.fullWidthField}><Text style={styles.label}>Description</Text><View style={styles.textAreaContainer}><TextInput style={styles.textArea} multiline placeholder="Project description..." placeholderTextColor="#94A3B8" value={description} onChangeText={(v) => setDescription(v.replace(/^\s+/, ''))} /></View></View>
                    </View>
                </ScrollView>
                <View style={styles.bottomBar}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={confirmDiscard}><Text style={styles.cancelBtnText}>Discard</Text></TouchableOpacity>
                    <TouchableOpacity style={styles.assignSubmitBtn} onPress={confirmCreate}>
                        <LinearGradient colors={['#10B981', '#059669']} style={styles.assignSubmitBtnGradient}>
                            {submitting ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.assignSubmitBtnText}>Create Project</Text>}
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </Animated.View>
            <PremiumLoader visible={submitting} />
            {(showStartDatePicker || showEndDatePicker) && (
                <DateTimePicker
                    value={(showStartDatePicker ? startDate : endDate) || new Date()}
                    mode="date"
                    display="default"
                    minimumDate={showStartDatePicker ? new Date() : (startDate || new Date())}
                    onChange={(e, d) => {
                        setShowStartDatePicker(false);
                        setShowEndDatePicker(false);
                        if (d) {
                            if (showStartDatePicker) {
                                // Check if selected start date is not in the past
                                const today = new Date();
                                today.setHours(0, 0, 0, 0);
                                const selectedDate = new Date(d);
                                selectedDate.setHours(0, 0, 0, 0);
                                
                                if (selectedDate < today) {
                                    Alert.alert('Invalid Date', 'Start date cannot be in the past');
                                    return;
                                }
                                setStartDate(d);
                            } else {
                                // Check if end date is after start date
                                if (startDate && d < startDate) {
                                    Alert.alert('Invalid Date', 'End date must be after start date');
                                    return;
                                }
                                setEndDate(d);
                            }
                        }
                    }}
                />
            )}
            <Modal visible={pickerVisible} transparent animationType="fade">
                <TouchableOpacity style={styles.modalOverlay} onPress={() => setPickerVisible(false)}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Select {pickerType === 'client' ? 'Client' : pickerType === 'domain' ? 'Domain' : pickerType === 'type' ? 'Project Type' : pickerType}</Text>
                        <FlatList
                            data={
                                pickerType === 'status' ? statusOptions :
                                pickerType === 'priority' ? priorityOptions :
                                pickerType === 'type' ? typeOptions :
                                pickerType === 'client' ? clients :
                                domains
                            }
                            keyExtractor={(item, index) => pickerType === 'client' ? item.client_ref_no : pickerType === 'domain' ? item.dom_id.toString() : index.toString()}
                            renderItem={({ item }) => {
                                const label = pickerType === 'client' ? item.client_name : pickerType === 'domain' ? item.domain : item;
                                const isSelected = pickerType === 'client' ? clientRefNo === item.client_ref_no :
                                                   pickerType === 'domain' ? domId === item.dom_id.toString() :
                                                   (pickerType === 'status' ? status : pickerType === 'priority' ? projectPriority : projectType) === item;

                                return (
                                    <TouchableOpacity 
                                        style={styles.optionItem} 
                                        onPress={() => { 
                                            if (pickerType === 'status') setStatus(item); 
                                            else if (pickerType === 'priority') setProjectPriority(item);
                                            else if (pickerType === 'type') setProjectType(item);
                                            else if (pickerType === 'client') { setClientRefNo(item.client_ref_no); setClientName(item.client_name); }
                                            else if (pickerType === 'domain') { setDomId(item.dom_id.toString()); setDomName(item.domain); }
                                            setPickerVisible(false); 
                                        }}
                                    >
                                        <Text style={[styles.optionText, isSelected && { color: '#3B82F6', fontWeight: 'bold' }]}>{label}</Text>
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    </View>
                </TouchableOpacity>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0F172A' },
    headerGradient: { paddingTop: Platform.OS === 'ios' ? 10 : 35, paddingBottom: 25, paddingHorizontal: 16 },
    header: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
    backButton: { padding: 6, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 10, marginRight: 12 },
    headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
    headerSubtitle: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
    contentContainer: { flex: 1, backgroundColor: '#F8FAFC', marginTop: -15, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
    scrollContent: { paddingHorizontal: 16, paddingTop: 25, paddingBottom: 100 },
    formCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, elevation: 3 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
    sectionTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
    separator: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 18 },
    grid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
    column: { flex: 1, marginHorizontal: 4 },
    label: { fontSize: 11, fontWeight: '700', color: '#64748B', marginBottom: 6 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 10, height: 42 },
    input: { flex: 1, height: '100%', paddingHorizontal: 12, fontSize: 13, color: '#0F172A', textAlignVertical: 'center' },
    inputIcon: { marginRight: 10 },
    fullWidthField: { marginHorizontal: 4, marginTop: 4 },
    textAreaContainer: { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12 },
    textArea: { height: 80, paddingHorizontal: 12, paddingTop: 12, fontSize: 13, color: '#0F172A' },
    filePicker: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        borderWidth: 1.5,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 15,
        marginTop: 4,
        flex: 1
    },
    fileActions: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center'
    },
    viewButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EBF5FF',
        borderWidth: 1,
        borderColor: '#3B82F6',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 6
    },
    viewButtonText: {
        color: '#3B82F6',
        fontSize: 13,
        fontWeight: '600'
    },
    filePickerText: {
        flex: 1,
        marginLeft: 10,
        fontSize: 13,
        color: '#64748B'
    },
    bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: '#FFFFFF', padding: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
    cancelBtn: { flex: 0.8, paddingVertical: 12, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', marginRight: 10 },
    cancelBtnText: { color: '#475569', fontSize: 14, fontWeight: '800' },
    assignSubmitBtn: { flex: 1.2, borderRadius: 10 },
    assignSubmitBtnGradient: { paddingVertical: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    assignSubmitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
    modalContent: { width: '80%', backgroundColor: '#FFF', borderRadius: 20, padding: 20 },
    modalTitle: { fontSize: 18, fontWeight: '800', color: '#1E293B', marginBottom: 15, textAlign: 'center', textTransform: 'capitalize' },
    optionItem: { paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    optionText: { fontSize: 15, color: '#475569', textAlign: 'center' }
});
