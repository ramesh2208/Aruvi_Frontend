import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Platform } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { Paths, File } from 'expo-file-system/next';
import * as Sharing from 'expo-sharing';

// Initialize WebBrowser service
WebBrowser.maybeCompleteAuthSession();

import * as IntentLauncher from 'expo-intent-launcher';
const { width, height } = Dimensions.get('window');

export default function LeaveManagementScreen() {
  const router = useRouter();
  const { tab, l_id } = useLocalSearchParams();
  const { userData, checkPermission, isGlobalAdmin, appTheme } = useAuth();
  
  const canApply = isGlobalAdmin || checkPermission(2, 'create') || true; // Everyone can apply
  const canViewHistory = isGlobalAdmin || checkPermission(2, 'read') || true; // Everyone can view history
  const canApprove = isGlobalAdmin || checkPermission(13, 'view_global');

  const [activeTab, setActiveTab] = useState(tab === 'myApproval' ? 'myApproval' : (tab === 'history' ? 'history' : (canApprove ? 'myApproval' : 'apply')));
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [approvalDetailModal, setApprovalDetailModal] = useState(false);
  const [selectedApprovalItem, setSelectedApprovalItem] = useState<any>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [datePickerType, setDatePickerType] = useState<'from' | 'to'>('from');
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Custom Calendar State
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  const [attachmentViewModalVisible, setAttachmentViewModalVisible] = useState(false);
  const [viewingAttachment, setViewingAttachment] = useState<any>(null);
  const [daysDropdownVisible, setDaysDropdownVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');

  // Attachment state
  const [attachedFile, setAttachedFile] = useState<any>(null);

  // Data States
  const [leaveStats, setLeaveStats] = useState({
    casualLeave: { total: 0, availed: 0 },
    sickLeave: { total: 0, availed: 0 },
    maternityPaternity: { total: 0, availed: 0 },
  });
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);
  const [remarks, setRemarks] = useState('');
  const [leaveBalances, setLeaveBalances] = useState<any[]>([]);

  // Auto-open from notification
  useEffect(() => {
    if (l_id && approvalRequests.length > 0) {
      const found = approvalRequests.find(r =>
        (r.itemType === 'leave' && String(r.l_id) === String(l_id)) ||
        (r.itemType === 'permission' && String(r.p_id) === String(l_id))
      );
      if (found) {
        setSelectedApprovalItem(found);
        setRemarks(found.remarks || '');
        setApprovalDetailModal(true);
      }
    }
  }, [l_id, approvalRequests]);

  // Leave request form state
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'Casual Leave',
    fromDate: '',
    toDate: '',
    numberOfDays: 0,
    isHalfDay: false,
    reason: '',
  });

  const formatDateString = (date: Date) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate().toString().padStart(2, '0')}-${months[date.getMonth()]}-${date.getFullYear()}`;
  };

  const parseDate = (s: string) => {
    if (!s) return null;
    const parts = s.split('-');
    if (parts.length !== 3) return null;
    const day = parseInt(parts[0]);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const monthIndex = months.indexOf(parts[1]);
    if (monthIndex === -1) return null;
    const month = monthIndex % 12;
    const year = parseInt(parts[2]);
    return new Date(year, month, day);
  };

  const isHoliday = (date: Date) => {
    const dateKey = formatDateString(date);
    return Array.isArray(holidays) && holidays.some(h => {
      if (!h) return false;
      const hStr = String(h).trim();
      let hDate = parseDate(hStr);
      if (!hDate) {
        const iso = new Date(hStr);
        if (!isNaN(iso.getTime())) hDate = new Date(iso.getFullYear(), iso.getMonth(), iso.getDate());
      }
      if (!hDate) return false;
      return formatDateString(hDate) === dateKey;
    });
  };

  const isDayDisabled = (day: number) => {
    const currentDate = new Date(currentYear, currentMonth, day);
    if (isHoliday(currentDate)) {
      return true;
    }
    if (datePickerType === 'to' && leaveForm.fromDate) {
      const fromDateObj = parseDate(leaveForm.fromDate);
      if (fromDateObj && currentDate < fromDateObj) {
        return true;
      }
    }
    return false;
  };

  const calculateDays = (fromStr: string, toStr: string, isHalfDay: boolean = false) => {
    if (!fromStr || !toStr) return 0;
    try {
      const from = parseDate(fromStr);
      const to = parseDate(toStr);
      if (!from || !to) return 0;
      let count = 0;
      const cursor = new Date(from.getTime());
      while (cursor <= to) {
        const isHolidayDate = isHoliday(cursor);
        if (!isHolidayDate) count++;
        cursor.setDate(cursor.getDate() + 1);
      }
      
      // If it's a single day and half day is selected, it's 0.5
      // If multiple days are selected and half day is checked, we subtract 0.5
      const result = isHalfDay ? Math.max(0, count - 0.5) : count;
      return parseFloat(result.toFixed(1));
    } catch {
      return 0;
    }
  };

  const generateDaysOptions = (calculatedDays: number) => {
    const options: number[] = [];
    const fullDays = Math.floor(calculatedDays);
    options.push(fullDays);
    if (fullDays > 0) {
      options.push(fullDays - 0.5);
    }
    return options;
  };

  // Handle from date change
  const openDatePicker = (type: 'from' | 'to') => {
    setDatePickerType(type);
    setDatePickerVisible(true);
  };

  const handleDateSelect = (day: number) => {
    const selectedDate = new Date(currentYear, currentMonth, day);
    const formattedDate = formatDateString(selectedDate);

    if (datePickerType === 'from') {
      // Update from date
      const updatedForm = { ...leaveForm, fromDate: formattedDate };

      // Check if to date is before from date
      if (updatedForm.toDate) {
        const fromDateObj = parseDate(formattedDate);
        const toDateObj = parseDate(updatedForm.toDate);

        if (fromDateObj && toDateObj && toDateObj < fromDateObj) {
          // Reset to date if it's before from date
          updatedForm.toDate = '';
          updatedForm.numberOfDays = 0;
          Alert.alert('Invalid Date', 'To Date cannot be before From Date. Please select To Date again.');
        } else {
          updatedForm.numberOfDays = calculateDays(formattedDate, updatedForm.toDate, false);
          updatedForm.isHalfDay = false;
        }
      }

      // Check for existing leave on the selected date
      if (checkExistingLeaveOnDate(formattedDate)) {
        return;
      }

      setLeaveForm(updatedForm);
    } else {
      // Update to date
      const updatedForm = { ...leaveForm, toDate: formattedDate };

      // Check if to date is before from date
      if (updatedForm.fromDate) {
        const fromDateObj = parseDate(updatedForm.fromDate);
        const toDateObj = parseDate(formattedDate);

        if (fromDateObj && toDateObj && toDateObj < fromDateObj) {
          Alert.alert('Invalid Date', 'To Date cannot be before From Date. Please select a valid date.');
          setDatePickerVisible(false);
          return;
        } else {
          updatedForm.numberOfDays = calculateDays(updatedForm.fromDate, formattedDate, false);
          updatedForm.isHalfDay = false;
        }
      }

      // Check for existing leave on the selected date
      if (checkExistingLeaveOnDate(formattedDate)) {
        return;
      }

      setLeaveForm(updatedForm);
    }

    setDatePickerVisible(false);
  };

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (month: number, year: number) => {
    return new Date(year, month, 1).getDay();
  };

  const changeMonth = (direction: 'prev' | 'next') => {
    if (direction === 'prev') {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(currentYear - 1);
      } else {
        setCurrentMonth(currentMonth - 1);
      }
    } else {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(currentYear + 1);
      } else {
        setCurrentMonth(currentMonth + 1);
      }
    }
  };


  const fetchData = async () => {
    if (!userData?.user_id) return;
    setLoading(true);
    try {
      // Fetch leave stats
      const [statsRes, holidayRes] = await Promise.all([
        fetch(`${API_URL}/leave-stats/${userData.user_id}`),
        fetch(`${API_URL}/holiday-dates`)
      ]);
      const stats = await statsRes.json();
      const holidayData = await holidayRes.json();
      setHolidays(Array.isArray(holidayData) ? holidayData : []);

      setLeaveStats({
        casualLeave: { total: stats.casualLeave?.total || 0, availed: stats.casualLeave?.availed || 0 },
        sickLeave: { total: stats.sickLeave?.total || 0, availed: stats.sickLeave?.availed || 0 },
        maternityPaternity: { total: stats.maternityPaternity?.total || 0, availed: stats.maternityPaternity?.availed || 0 }
      });

      // Fetch history
      const historyRes = await fetch(`${API_URL}/leave-history/${userData.user_id}`);
      const history = await historyRes.json();
      setMyRequests(history.map((l: any) => ({ ...l, itemType: 'leave' })).sort((a: any, b: any) => b.l_id - a.l_id));

      setMyRequests(history.map((l: any) => ({ ...l, itemType: 'leave' })).sort((a: any, b: any) => b.l_id - a.l_id));

      // Fetch all leave history (Pending, Approved, Rejected)
      // If user is not Global Admin, filter by their ID (Manager view)
      let historyUrl = `${API_URL}/admin/all-leave-history`;
      if (!userData?.is_global_admin) {
        historyUrl += `?manager_id=${userData?.user_id}`;
      }

      const pendingLeavesRes = await fetch(historyUrl);
      const pendingLeaves = await pendingLeavesRes.json();
      setApprovalRequests(pendingLeaves.map((l: any) => ({ ...l, itemType: 'leave' })));

      // Define standard leave types - more robust gender check
      const genderStr = (userData as any).gender?.toLowerCase();
      const isFemale = genderStr === 'female' || genderStr === 'f';
      const isMale = genderStr === 'male' || genderStr === 'm';

      const types = [
        { id: 1, name: 'Casual Leave', code: 'CL', color: '#8B5CF6', days: `${stats.casualLeave?.total || 0} ${stats.casualLeave?.total === 1 ? 'Day' : 'Days'}` },
        { id: 2, name: 'Sick Leave', code: 'SL', color: '#EC4899', days: `${stats.sickLeave?.total || 0} ${stats.sickLeave?.total === 1 ? 'Day' : 'Days'}` },
      ];

      if (isFemale) {
        types.push({ id: 4, name: 'Maternity Leave', code: 'ML', color: '#3B82F6', days: `${stats.maternityPaternity?.total || 0} ${stats.maternityPaternity?.total === 1 ? 'Day' : 'Days'}` });
      } else if (isMale) {
        types.push({ id: 4, name: 'Paternity Leave', code: 'PL', color: '#3B82F6', days: `${stats.maternityPaternity?.total || 0} ${stats.maternityPaternity?.total === 1 ? 'Day' : 'Days'}` });
      } else {
        types.push({ id: 4, name: 'Maternity/Paternity Leave', code: 'MPL', color: '#3B82F6', days: `${stats.maternityPaternity?.total || 0} ${stats.maternityPaternity?.total === 1 ? 'Day' : 'Days'}` });
      }

      // Filter types to only show those with allocated days
      const filteredTypes = types.filter(t => {
        const days = parseInt(t.days);
        return !isNaN(days) && days > 0;
      });

      setLeaveBalances(filteredTypes);
      if (!leaveForm.leaveType && filteredTypes.length > 0) {
        setLeaveForm(prev => ({ ...prev, leaveType: filteredTypes[0].name }));
      }

    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [userData])
  );

  useEffect(() => {
    if (tab) {
      setActiveTab(tab as string);
    }
  }, [tab]);

  // Handle document/image attachment
  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        setAttachedFile({
          uri: file.uri,
          name: file.name,
          type: file.mimeType,
          size: file.size,
        });
        Alert.alert('Success', 'File attached successfully!');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick document');
    }
  };

  const handlePickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Please allow access to your photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const image = result.assets[0];
        setAttachedFile({
          uri: image.uri,
          name: `image_${Date.now()}.jpg`,
          type: 'image/jpeg',
          size: 0,
        });
        Alert.alert('Success', 'Image attached successfully!');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleRemoveAttachment = () => {
    Alert.alert(
      'Remove Attachment',
      'Are you sure you want to remove this attachment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => setAttachedFile(null)
        }
      ]
    );
  };

const handleViewAttachment = async (attachment: any) => {
  if (!attachment || !attachment.uri) return;

  const isPdf =
    attachment.type?.includes('pdf') ||
    attachment.name?.toLowerCase().endsWith('.pdf') ||
    attachment.uri.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    try {
      // Try multiple methods to open PDF
      let opened = false;
      
      // Method 1: Try WebBrowser first (works on both platforms)
      try {
        await WebBrowser.openBrowserAsync(attachment.uri);
        opened = true;
      } catch (webError) {
        console.log('WebBrowser failed, trying IntentLauncher:', webError);
      }
      
      // Method 2: Try IntentLauncher for Android
      if (!opened && Platform.OS === 'android') {
        try {
          await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
            data: attachment.uri,
            flags: 1,
            type: 'application/pdf',
          });
          opened = true;
        } catch (intentError) {
          console.log('IntentLauncher failed:', intentError);
        }
      }
      
      // Method 3: Try Sharing for iOS
      if (!opened && Platform.OS === 'ios') {
        try {
          await Sharing.shareAsync(attachment.uri, { mimeType: 'application/pdf' });
          opened = true;
        } catch (shareError) {
          console.log('Sharing failed:', shareError);
        }
      }
      
      // Method 4: Fallback to Linking
      if (!opened) {
        try {
          await Linking.openURL(attachment.uri);
          opened = true;
        } catch (linkError) {
          console.log('Linking failed:', linkError);
        }
      }
      
      // If all methods fail, show modal with download option
      if (!opened) {
        Alert.alert(
          'PDF Viewer',
          'Cannot open PDF directly. Would you like to download it or try viewing in the attachment preview?',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Download', 
              onPress: () => handleDownloadAttachment(attachment)
            },
            { 
              text: 'Preview in App', 
              onPress: () => {
                setViewingAttachment(attachment);
                setAttachmentViewModalVisible(true);
              }
            }
          ]
        );
      }
    } catch (error) {
      console.error('PDF open error:', error);
      Alert.alert(
        'PDF Error', 
        'Could not open PDF. You can preview it in the app or download it.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Preview', 
            onPress: () => {
              setViewingAttachment(attachment);
              setAttachmentViewModalVisible(true);
            }
          },
          { 
            text: 'Download', 
            onPress: () => handleDownloadAttachment(attachment)
          }
        ]
      );
    }
  } else {
    setViewingAttachment(attachment);
    setAttachmentViewModalVisible(true);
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

const checkExistingLeaveOnDate = (selectedDate: string) => {
    const selectedDateObj = parseDate(selectedDate);
    if (!selectedDateObj) return false;

    const existingLeave = myRequests.find((req: any) => {
      if (req.status === 'Rejected') return false;
      
      const reqFrom = parseDate(req.from_date || req.fromDate);
      const reqTo = parseDate(req.to_date || req.toDate);
      
      if (!reqFrom || !reqTo) return false;

      // Check if selected date falls within any existing leave range
      return selectedDateObj >= reqFrom && selectedDateObj <= reqTo;
    });

    if (existingLeave) {
      const existingType = existingLeave.leave_type || existingLeave.leaveType || 'Leave';
      const existingStatus = existingLeave.status || 'Pending';
      const existingFrom = existingLeave.from_date || existingLeave.fromDate || '';
      const existingTo = existingLeave.to_date || existingLeave.toDate || '';
      
      Alert.alert(
        'Leave Already Applied',
        `You have already applied for ${existingType} (${existingStatus}) from ${existingFrom} to ${existingTo}.\n\nPlease select a different date.`,
        [{ text: 'OK', onPress: () => setDatePickerVisible(false) }]
      );
      return true;
    }
    return false;
  };

  const handleSubmitRequest = async () => {
    if (loading) return;
    if (!leaveForm.fromDate || !leaveForm.toDate || !leaveForm.reason || leaveForm.reason.trim() === '') {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    const isOverlapping = (fromDate: string, toDate: string, currentRequests: any[]) => {
      const getDatesInRange = (start: string, end: string) => {
        const dates = [];
        let curr = new Date(start);
        const last = new Date(end);
        while (curr <= last) {
          dates.push(curr.toISOString().split('T')[0]);
          curr.setDate(curr.getDate() + 1);
        }
        return dates;
      };

      const newDates = getDatesInRange(fromDate, toDate);
      return currentRequests
        .filter(req => req.status !== 'Rejected')
        .some(req => {
          const existingDates = getDatesInRange(req.from_date || req.date, req.to_date || req.date);
          return newDates.some(date => existingDates.includes(date));
        });
    };

    if (isOverlapping(leaveForm.fromDate, leaveForm.toDate, myRequests)) {
      Alert.alert('Overlap Error', 'You have already applied for leave during these dates. Please check your leave history.');
      return;
    }

    if (leaveForm.numberOfDays <= 0) {
      Alert.alert('Error', 'Please select a valid number of days');
      return;
    }

    // Validation: Sick Leave more than 2 days requires attachment
    if (leaveForm.leaveType.toLowerCase().includes('sick') && leaveForm.numberOfDays >= 2 && !attachedFile) {
        Alert.alert('Attachment Required', 'A medical certificate is mandatory for Sick Leave requests of 2 days or more.');
        return;
    }

    // Validation: Sick Leave balance check
    if (leaveForm.leaveType.toLowerCase().includes('sick')) {
        const availableSickDays = leaveStats.sickLeave.total - leaveStats.sickLeave.availed;
        if (availableSickDays <= 0) {
            Alert.alert('No Sick Leave Balance', 'You have no sick leave balance available. Please check your leave balance or contact HR.');
            return;
        }
        if (leaveForm.numberOfDays > availableSickDays) {
            Alert.alert('Insufficient Balance', `You only have ${availableSickDays} sick leave days available. Requested: ${leaveForm.numberOfDays} days.`);
            return;
        }
    }

    setConfirmModalVisible(false);
    setLoading(true);

    try {
      console.log('--- Submitting Leave Request ---');
      const formData = new FormData();
      const currentEmpId = (userData?.user_id || '').trim();
      console.log('Emp ID:', currentEmpId);
      console.log('Leave Type:', leaveForm.leaveType);

      formData.append('emp_id', currentEmpId);
      formData.append('leave_type', leaveForm.leaveType);
      formData.append('from_date', leaveForm.fromDate);
      formData.append('to_date', leaveForm.toDate);
      formData.append('days', leaveForm.numberOfDays.toString());
      formData.append('is_half_day', leaveForm.isHalfDay ? '1' : '0');
      formData.append('reason', leaveForm.reason);
      formData.append('status', 'Pending');

      // Add attachment if exists
      if (attachedFile) {
        formData.append('attachments', {
          uri: attachedFile.uri,
          name: attachedFile.name,
          type: attachedFile.type,
        } as any);
      }

      const response = await fetch(`${API_URL}/apply-leave`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        // Send notification to admin
        try {
          await fetch(`${API_URL}/send-leave-notification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              emp_id: userData?.user_id || '',
              emp_name: (userData as any)?.name || 'Admin',
              leave_type: leaveForm.leaveType,
              from_date: leaveForm.fromDate,
              to_date: leaveForm.toDate,
              days: leaveForm.numberOfDays,
              is_half_day: leaveForm.isHalfDay,
              status: 'Pending'
            })
          });
        } catch (e) { console.log('Notification error ignored'); }

        Alert.alert('Success', 'Leave request submitted successfully!');

        // Reset form
        setLeaveForm({
          leaveType: 'Casual Leave',
          fromDate: '',
          toDate: '',
          numberOfDays: 0,
          isHalfDay: false,
          reason: '',
        });
        setAttachedFile(null);

        fetchData();
        setActiveTab('history');
      } else {
        const errorData = await response.json().catch(() => ({}));
        let errorMsg = 'Failed to submit leave request. Please check your inputs.';
        if (errorData.detail) {
          errorMsg = typeof errorData.detail === 'string' 
            ? errorData.detail 
            : JSON.stringify(errorData.detail);
        }
        Alert.alert('Error', errorMsg);
      }
    } catch (error) {
      console.error('Submit error:', error);
      Alert.alert('Error', 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleApprovalAction = async (action: 'Approved' | 'Rejected') => {
    if (loading) return;
    if (!selectedApprovalItem) return;

    if (!remarks || remarks.trim() === '') {
      Alert.alert('Required', `Please provide remarks before you ${action === 'Approved' ? 'approve' : 'reject'} the request.`);
      return;
    }

    setLoading(true);
    const isPermission = selectedApprovalItem.itemType === 'permission';
    const endpoint = isPermission ? '/admin/approve-permission' : '/admin/approve-leave';
    const payload = isPermission
      ? { p_id: selectedApprovalItem.p_id, admin_id: userData?.user_id, action, remarks }
      : { l_id: selectedApprovalItem.l_id, admin_id: userData?.user_id, action, remarks };

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        Alert.alert('Success', `${isPermission ? 'Permission' : 'Leave'} ${action.toLowerCase()} successfully`);
        setApprovalDetailModal(false);
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to process request');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending': return '#F59E0B';
      case 'Approved': return '#10B981';
      case 'Rejected': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusBgColor = (status: string) => {
    switch (status) {
      case 'Pending': return '#FEF3C7';
      case 'Approved': return '#D1FAE5';
      case 'Rejected': return '#FEE2E2';
      default: return '#F3F4F6';
    }
  };

  const renderApplyForm = () => {
    const calculatedDays = calculateDays(leaveForm.fromDate, leaveForm.toDate);
    const daysOptions = generateDaysOptions(calculatedDays);

    const isSickLeave = leaveForm.leaveType.toLowerCase().includes('sick');
    const isCasualLeave = leaveForm.leaveType.toLowerCase().includes('casual');
    const needsAttachment = isSickLeave && leaveForm.numberOfDays >= 2;
    const showAttachmentSection = !isCasualLeave && !(isSickLeave && leaveForm.numberOfDays < 2);

    return (
      <View style={{ flex: 1 }}>
        <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
          {/* Total Leave Balance */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Total Leave (Select to Apply)</Text>
            <View style={styles.leaveBalanceGrid}>
              {leaveStats.casualLeave.total > 0 && (
                <TouchableOpacity
                  style={[
                    styles.leaveBalanceItem,
                    leaveForm.leaveType === 'Casual Leave' && { borderColor: '#8B5CF6', borderWidth: 2, backgroundColor: '#F5F3FF' }
                  ]}
                  onPress={() => setLeaveForm({ ...leaveForm, leaveType: 'Casual Leave' })}
                >
                  <Text style={styles.leaveBalanceCount}>
                    {leaveStats.casualLeave.total - leaveStats.casualLeave.availed}/{leaveStats.casualLeave.total}
                  </Text>
                  <Text style={styles.leaveBalanceLabel}>Casual Leave</Text>
                </TouchableOpacity>
              )}

              {leaveStats.sickLeave.total > 0 && (
                <TouchableOpacity
                  style={[
                    styles.leaveBalanceItem,
                    leaveForm.leaveType === 'Sick Leave' && { borderColor: '#EC4899', borderWidth: 2, backgroundColor: '#FDF2F8' }
                  ]}
                  onPress={() => setLeaveForm({ ...leaveForm, leaveType: 'Sick Leave' })}
                >
                  <Text style={styles.leaveBalanceCount}>
                    {leaveStats.sickLeave.total - leaveStats.sickLeave.availed}/{leaveStats.sickLeave.total}
                  </Text>
                  <Text style={styles.leaveBalanceLabel}>Sick Leave</Text>
                </TouchableOpacity>
              )}

              {leaveStats.maternityPaternity.total > 0 && (
                <TouchableOpacity
                  style={[
                    styles.leaveBalanceItem,
                    (leaveForm.leaveType === 'Maternity Leave' || leaveForm.leaveType === 'Paternity Leave') && { borderColor: '#3B82F6', borderWidth: 2, backgroundColor: '#EFF6FF' }
                  ]}
                  onPress={() => setLeaveForm({ ...leaveForm, leaveType: (userData as any)?.gender?.toLowerCase() === 'female' ? 'Maternity Leave' : 'Paternity Leave' })}
                >
                  <Text style={styles.leaveBalanceCount}>
                    {leaveStats.maternityPaternity.total - leaveStats.maternityPaternity.availed}/{leaveStats.maternityPaternity.total}
                  </Text>
                  <Text style={styles.leaveBalanceLabel}>
                    {(() => {
                      const g = (userData as any)?.gender?.toLowerCase();
                      if (g === 'female' || g === 'f') return 'Maternity Leave';
                      if (g === 'male' || g === 'm') return 'Paternity Leave';
                      return 'Maternity/Paternity';
                    })()}
                  </Text>
                </TouchableOpacity>
              )}

              {leaveStats.casualLeave.total === 0 && leaveStats.sickLeave.total === 0 && leaveStats.maternityPaternity.total === 0 && (
                <View style={{ flex: 1, alignItems: 'center', padding: 20, backgroundColor: '#FEF2F2', borderRadius: 12 }}>
                  <Ionicons name="information-circle" size={24} color="#EF4444" />
                  <Text style={{ color: '#EF4444', fontWeight: 'bold', marginTop: 8 }}>No Leave Allocation Found</Text>
                  <Text style={{ color: '#666', fontSize: 12, textAlign: 'center', marginTop: 4 }}>You don't have any leave balances assigned to your account yet.</Text>
                </View>
              )}
            </View>
          </View>

          {/* Select Date */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Date <Text style={styles.required}>Required</Text></Text>

            {/* From Date */}
            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => openDatePicker('from')}
            >
              <View style={styles.datePickerContent}>
                <Text style={styles.dateLabel}>From Date</Text>
                <Text style={[styles.dateValue, !leaveForm.fromDate && { color: '#9CA3AF' }]}>
                  {leaveForm.fromDate || 'Select Date'}
                </Text>
              </View>
              <Ionicons name="calendar-outline" size={24} color="#8B5CF6" />
            </TouchableOpacity>

            {/* To Date */}
            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => openDatePicker('to')}
            >
              <View style={styles.datePickerContent}>
                <Text style={styles.dateLabel}>To Date</Text>
                <Text style={[styles.dateValue, !leaveForm.toDate && { color: '#9CA3AF' }]}>
                  {leaveForm.toDate || 'Select Date'}
                </Text>
              </View>
              <Ionicons name="calendar-outline" size={24} color="#8B5CF6" />
            </TouchableOpacity>

            {/* Number of Days Dropdown */}
            {leaveForm.fromDate && leaveForm.toDate && calculatedDays > 0 && (
              <View style={styles.numberOfDaysContainer}>
                <Text style={styles.dateLabel}>Number of Days</Text>
                <TouchableOpacity
                  style={styles.numberOfDaysDropdown}
                  onPress={() => setDaysDropdownVisible(true)}
                >
                  <Text style={styles.numberOfDaysValue}>
                    {leaveForm.numberOfDays} {Math.abs(leaveForm.numberOfDays) === 1 ? 'Day' : 'Days'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#8B5CF6" />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Reason */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Reason <Text style={styles.required}>Required</Text></Text>
            <TextInput
              style={styles.reasonInput}
              value={leaveForm.reason}
              onChangeText={(text) => setLeaveForm({ ...leaveForm, reason: text })}
              placeholder="Enter your reason for leave"
              multiline
              numberOfLines={4}
            />
          </View>

          {showAttachmentSection && (
            <View style={styles.section}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={styles.sectionTitle}>Attachment</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: needsAttachment ? '#EF4444' : '#6B7280' }}>
                  {needsAttachment ? 'Required' : 'Optional'}
                </Text>
              </View>

              {!attachedFile ? (
                <View style={styles.attachmentButtons}>
                  <TouchableOpacity style={styles.changeImageButton} onPress={handlePickImage} >
                    <Ionicons name="image-outline" size={18} color="#8B5CF6" />
                    <Text style={styles.changeImageText}>Add Image</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.addDocumentButton} onPress={handlePickDocument} >
                    <Ionicons name="document-outline" size={18} color="#3B82F6" />
                    <Text style={styles.addDocumentText}>Add Document</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <View style={styles.attachmentButtons}>
                    <TouchableOpacity style={styles.viewButton} onPress={() => handleViewAttachment(attachedFile)} >
                      <Ionicons name="eye-outline" size={18} color="#10B981" />
                      <Text style={styles.viewButtonText}>View</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.removeButton} onPress={handleRemoveAttachment} >
                      <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      <Text style={styles.removeText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.attachmentPreview}>
                    <Ionicons name={attachedFile.type?.includes('image') ? 'image' : 'document-text'} size={40} color="#8B5CF6" />
                    <Text style={styles.attachmentText} numberOfLines={1}>{attachedFile.name}</Text>
                    <Text style={styles.attachmentSize}>{attachedFile.size ? `${(attachedFile.size / 1024).toFixed(2)} KB` : 'Size unknown'}</Text>
                  </View>
                </>
              )}
            </View>
          )}
        </ScrollView>

        {/* Submit Button */}
        <View style={styles.submitButtonContainer}>
          <TouchableOpacity
            style={styles.submitButton}
            onPress={() => setConfirmModalVisible(true)}
          >
            <Text style={styles.submitButtonText}>Submit Request</Text>
          </TouchableOpacity>
        </View>

        {/* Days Dropdown Modal */}
        <Modal
          visible={daysDropdownVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setDaysDropdownVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setDaysDropdownVisible(false)}
          >
            <View style={styles.daysDropdownModal}>
              <View style={styles.daysDropdownHeader}>
                <Text style={styles.daysDropdownTitle}>Select Number of Days</Text>
                <TouchableOpacity onPress={() => setDaysDropdownVisible(false)}>
                  <Ionicons name="close-circle" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.daysDropdownList}>
                {daysOptions.map((days) => {
                  const isHalfDay = days % 1 !== 0;
                  return (
                    <TouchableOpacity
                      key={days}
                      style={[
                        styles.daysDropdownItem,
                        leaveForm.numberOfDays === days && styles.daysDropdownItemSelected
                      ]}
                      onPress={() => {
                        setLeaveForm({
                          ...leaveForm,
                          numberOfDays: days,
                          isHalfDay: isHalfDay
                        });
                        setDaysDropdownVisible(false);
                      }}
                    >
                      <Text style={[
                        styles.daysDropdownItemText,
                        leaveForm.numberOfDays === days && styles.daysDropdownItemTextSelected
                      ]}>
                        {days} {Math.abs(days) === 1 ? 'Day' : 'Days'} {isHalfDay ? '(Half Day)' : ''}
                      </Text>
                      {leaveForm.numberOfDays === days && (
                        <Ionicons name="checkmark-circle" size={24} color="#8B5CF6" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>
        <PremiumLoader visible={loading} />
      </View>
    );
  };

  const renderHistory = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      {myRequests.map((request) => (
        <TouchableOpacity
          key={request.l_id}
          style={styles.requestCard}
          onPress={() => {
            setSelectedRequest(request);
            setDetailModalVisible(true);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.requestHeader}>
            <Text style={styles.requestLeaveType}>{request.leaveType}</Text>
            <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
              <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>
                {request.status}
              </Text>
            </View>
          </View>

          <View style={styles.requestDetail}>
            <Ionicons name="calendar-outline" size={16} color="#6B7280" />
            <Text style={styles.requestValue}>
              {request.from_date} to {request.to_date}
            </Text>
          </View>

          <View style={styles.requestDetail}>
            <Ionicons name="time-outline" size={16} color="#6B7280" />
            <Text style={styles.requestValue}>
              {(() => { const d = parseFloat(request.days || calculateDays(request.from_date, request.to_date) || "0"); return `${Number.isInteger(d) ? d : d} ${Math.abs(d) === 1 ? 'Day' : 'Days'}`; })()}
            </Text>
          </View>

          <View style={styles.requestDetailReason}>
            <Ionicons name="document-text-outline" size={16} color="#6B7280" />
            <Text style={styles.requestReasonText} numberOfLines={2}>{request.reason}</Text>
          </View>

          <View style={styles.viewMoreContainer}>
            <Text style={styles.viewMoreText}>Tap to view details</Text>
            <Ionicons name="chevron-forward" size={16} color="#8B5CF6" />
          </View>
        </TouchableOpacity>
      ))}
      {myRequests.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="documents-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyStateText}>No leave history found</Text>
        </View>
      )}
    </ScrollView>
  );

  const renderMyApproval = () => {
    let filtered = approvalRequests;

    if (selectedFilter !== 'All') {
      filtered = filtered.filter(req => req.status === selectedFilter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(req =>
        (req.emp_name || '').toLowerCase().includes(query) ||
        (req.emp_id || '').toLowerCase().includes(query) ||
        (req.leave_type || '').toLowerCase().includes(query)
      );
    }

    return (
      <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, ID or type..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterContainer}>
          {['All', 'Pending', 'Approved', 'Rejected'].map((status) => (
            <TouchableOpacity
              key={status}
              style={[styles.filterButton, selectedFilter === status && styles.filterButtonActive]}
              onPress={() => setSelectedFilter(status)}
            >
              <Text style={[styles.filterText, selectedFilter === status && styles.filterTextActive]}>{status}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {filtered.map((request, idx) => {
          const isHighlighted = l_id && (
            (request.itemType === 'leave' && String(request.l_id) === String(l_id)) ||
            (request.itemType === 'permission' && String(request.p_id) === String(l_id))
          );
          return (
            <TouchableOpacity 
              key={request.itemType + (request.l_id || request.p_id) + idx} 
              style={[
                styles.approvalCard,
                isHighlighted && { borderWidth: 2, borderColor: '#8B5CF6', backgroundColor: '#F5F3FF' }
              ]} 
              onPress={() => {
                setSelectedApprovalItem(request);
                setRemarks(request.remarks || '');
                setApprovalDetailModal(true);
              }}
            >
            <View style={styles.approvalHeader}>
              <View>
                <Text style={styles.approvalEmployeeName}>{request.emp_name}</Text>
                <Text style={styles.approvalEmpId}>ID: {request.emp_id}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(request.status) }]}>
                <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>{request.status}</Text>
              </View>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Type:</Text>
              <Text style={styles.approvalValue}>{request.itemType === 'leave' ? request.leave_type : 'Permission'}</Text>
            </View>
            <View style={styles.approvalDetail}>
              <Text style={styles.approvalLabel}>Details:</Text>
              <Text style={styles.approvalValue}>
                {request.itemType === 'leave'
                  ? `${request.from_date} to ${request.to_date}`
                  : `${request.date} (${request.time})`
                }
              </Text>
            </View>
          </TouchableOpacity>
          );
        }) }
        {filtered.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>No requests found</Text>
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: appTheme.bodyColor || '#F3F4F6' }]}>
      <StatusBar barStyle="light-content" backgroundColor={appTheme.headerColor || '#8B5CF6'} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: appTheme.headerColor || '#8B5CF6' }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.push('/explore')}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>Leave Request</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        {canApply && (
          <TouchableOpacity style={[styles.tab, activeTab === 'apply' && { borderBottomColor: appTheme.headerColor || '#8B5CF6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('apply')}>
            <Text style={[styles.tabText, activeTab === 'apply' && { color: appTheme.headerColor || '#8B5CF6', fontWeight: 'bold' }]}>Apply Leave</Text>
          </TouchableOpacity>
        )}
        {canViewHistory && (
          <TouchableOpacity style={[styles.tab, activeTab === 'history' && { borderBottomColor: appTheme.headerColor || '#8B5CF6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('history')}>
            <Text style={[styles.tabText, activeTab === 'history' && { color: appTheme.headerColor || '#8B5CF6', fontWeight: 'bold' }]}>My Requests</Text>
          </TouchableOpacity>
        )}
        {canApprove && (
          <TouchableOpacity style={[styles.tab, activeTab === 'myApproval' && { borderBottomColor: appTheme.headerColor || '#8B5CF6', borderBottomWidth: 3 }]} onPress={() => setActiveTab('myApproval')}>
            <Text style={[styles.tabText, activeTab === 'myApproval' && { color: appTheme.headerColor || '#8B5CF6', fontWeight: 'bold' }]}>My Approval</Text>
          </TouchableOpacity>
        )}
      </View>


      {/* Content */}
      {activeTab === 'apply' ? renderApplyForm() : activeTab === 'history' ? renderHistory() : renderMyApproval()}

      {/* Confirmation Modal */}
      <Modal
        visible={confirmModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.confirmModalTitle}>Confirm Leave Request</Text>
            <Text style={styles.confirmModalText}>Are you sure you want to submit this leave request?</Text>

            <View style={styles.confirmModalDetails}>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Leave Type:</Text>
                <Text style={styles.confirmModalValue}>{leaveForm.leaveType}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>From:</Text>
                <Text style={styles.confirmModalValue}>{(leaveForm.fromDate || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>To:</Text>
                <Text style={styles.confirmModalValue}>{(leaveForm.toDate || '').replace(/-20(\d{2})$/, '-$1') || 'N/A'}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Days:</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.confirmModalValue}>{leaveForm.numberOfDays} {Math.abs(leaveForm.numberOfDays) === 1 ? 'Day' : 'Days'} {leaveForm.isHalfDay ? '(Half Day)' : ''}</Text>
                  {leaveForm.leaveType.toLowerCase().includes('casual') && leaveForm.numberOfDays > 3 && (
                    <View style={{ marginTop: 4, backgroundColor: '#F3F4F6', padding: 8, borderRadius: 8 }}>
                      <Text style={{ fontSize: 13, color: '#4B5563' }}>
                        <Text style={{ fontWeight: '700', color: '#8B5CF6' }}>Breakup:</Text> 3 Days (CL) / {leaveForm.numberOfDays - 3} {Math.abs(leaveForm.numberOfDays - 3) === 1 ? 'Day' : 'Days'} (LOP)
                      </Text>
                      <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2, fontStyle: 'italic' }}>
                        * Monthly limit for Casual Leave is 3 days.
                      </Text>
                    </View>
                  )}
                  {leaveForm.leaveType.toLowerCase().includes('casual') && leaveForm.numberOfDays <= 3 && (
                     <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>
                        * Maximum 3 days per month allowed for Casual Leave.
                     </Text>
                  )}
                </View>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Reason:</Text>
                <Text style={styles.confirmModalValue}>{leaveForm.reason}</Text>
              </View>
            </View>

            <View style={styles.confirmModalButtons}>
              <TouchableOpacity
                style={[styles.cancelButton, loading && { opacity: 0.5 }]}
                onPress={() => !loading && setConfirmModalVisible(false)}
                disabled={loading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, loading && { opacity: 0.7 }]}
                onPress={handleSubmitRequest}
                disabled={loading}
              >
                <Text style={styles.confirmButtonText}>{loading ? 'Submitting...' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Modal for Request */}
      <Modal
        visible={detailModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detailModal}>
            <View style={styles.detailModalHeader}>
              <Text style={styles.detailModalTitle}>Leave Request Details</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {selectedRequest && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.detailSection}>
                  <View style={styles.detailStatusContainer}>
                    <Text style={styles.detailLeaveType}>{selectedRequest.leaveType}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusBgColor(selectedRequest.status) }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(selectedRequest.status) }]}>
                        {selectedRequest.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailInfoBox}>
                    <View style={styles.detailRow}>
                      <Ionicons name="calendar-outline" size={20} color="#8B5CF6" />
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Duration</Text>
                        <Text style={styles.detailValue}>{selectedRequest.from_date} to {selectedRequest.to_date}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <Ionicons name="time-outline" size={20} color="#8B5CF6" />
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Number of Days</Text>
                        <Text style={styles.detailValue}>
                          {(() => {
                            const val = selectedRequest.days || calculateDays(selectedRequest.from_date, selectedRequest.to_date);
                            return `${val} ${Math.abs(Number(val)) === 1 ? 'Day' : 'Days'}`;
                          })()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <Ionicons name="document-text-outline" size={20} color="#8B5CF6" />
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Reason</Text>
                        <Text style={styles.detailValue}>{selectedRequest.reason}</Text>
                      </View>
                    </View>

                    {selectedRequest.remarks && (
                      <View style={styles.detailRow}>
                        <Ionicons name="chatbox-outline" size={20} color="#8B5CF6" />
                        <View style={styles.detailRowContent}>
                          <Text style={styles.detailLabel}>Remarks</Text>
                          <Text style={styles.detailValue}>{selectedRequest.remarks}</Text>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </ScrollView>
            )}

          </View>
        </View>
      </Modal>

      {/* Approval Detail Modal */}
      <Modal
        visible={approvalDetailModal}
        transparent
        animationType="slide"
        onRequestClose={() => setApprovalDetailModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.approvalModal}>
            <View style={styles.approvalModalHeader}>
                <Text style={styles.approvalModalTitle}>{selectedApprovalItem?.itemType === 'leave' ? 'Leave' : 'Permission'} Details</Text>
                {selectedApprovalItem?.itemType === 'leave' && (
                  <View style={{ backgroundColor: '#F3F4F6', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginLeft: 10 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#4B5563' }}>
                      Revision: {selectedApprovalItem.revision || '0'}/3
                    </Text>
                  </View>
                )}
                <TouchableOpacity onPress={() => setApprovalDetailModal(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.approvalModalContent} showsVerticalScrollIndicator={false}>
              {selectedApprovalItem && (
                <>
                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Employee Name</Text>
                    <TextInput
                      style={styles.editInput}
                      value={selectedApprovalItem.emp_name}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Employee ID</Text>
                    <TextInput
                      style={styles.editInput}
                      value={selectedApprovalItem.emp_id}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Type</Text>
                    <TextInput
                      style={styles.editInput}
                      value={selectedApprovalItem.itemType === 'leave' ? selectedApprovalItem.leave_type : 'Permission'}
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Details</Text>
                    <TextInput
                      style={styles.editInput}
                      value={selectedApprovalItem.itemType === 'leave'
                        ? `${selectedApprovalItem.from_date} to ${selectedApprovalItem.to_date} (${selectedApprovalItem.days} ${Math.abs(Number(selectedApprovalItem.days)) === 1 ? 'Day' : 'Days'})`
                        : `${selectedApprovalItem.date} (${selectedApprovalItem.time})`
                      }
                      editable={false}
                    />
                  </View>

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Reason</Text>
                    <TextInput
                      style={[styles.editInput, styles.editTextArea]}
                      value={selectedApprovalItem.reason}
                      editable={false}
                      multiline
                      numberOfLines={3}
                    />
                  </View>

                  {selectedApprovalItem.attachment_path && (
                    <View style={styles.editSection}>
                      <Text style={styles.editLabel}>Attachment</Text>
                      <TouchableOpacity
                        style={styles.viewAttachmentBtn}
                        onPress={() => handleViewAttachment({ uri: `${API_URL}/attachments/${selectedApprovalItem.attachment_path}`, name: 'Attachment', type: 'image/jpeg' })}
                      >
                        <Ionicons name="image-outline" size={18} color="#8B5CF6" />
                        <Text style={{ color: '#8B5CF6', fontWeight: '600' }}>View Proof</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.editSection}>
                    <Text style={styles.editLabel}>Remarks <Text style={styles.required}>*</Text></Text>
                    <TextInput
                      style={[styles.editInput, styles.editTextArea]}
                      value={remarks}
                      onChangeText={(text) => setRemarks(text)}
                      placeholder="Enter your remarks here..."
                      multiline
                      numberOfLines={4}
                      editable={selectedApprovalItem.status === 'Pending'}
                    />
                  </View>


              {(parseInt(selectedApprovalItem?.revision || '0') < 3) ? (
                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={[styles.rejectButton, loading && { opacity: 0.5 }]}
                    onPress={() => !loading && handleApprovalAction('Rejected')}
                    disabled={loading}
                  >
                    <Ionicons name="close-circle-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.rejectButtonText}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.approveButton, loading && { opacity: 0.5 }]}
                    onPress={() => !loading && handleApprovalAction('Approved')}
                    disabled={loading}
                  >
                    <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.approveButtonText}>Approve</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ backgroundColor: '#FEE2E2', marginTop: 20, padding: 15, borderRadius: 12 }}>
                  <Text style={{ color: '#991B1B', textAlign: 'center', fontWeight: 'bold' }}>
                    Maximum revision limit (3/3) reached. Action disabled.
                  </Text>
                </View>
              )}

              <View style={{ height: 20 }} />
                </>
              )}
            </ScrollView>
          </View >
        </View >
      </Modal >

      {/* Custom Calendar Picker Modal */}
      < Modal
        visible={datePickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDatePickerVisible(false)
        }
      >
        <View style={styles.modalOverlay}>
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={() => changeMonth('prev')}>
                <Ionicons name="chevron-back" size={24} color="#8B5CF6" />
              </TouchableOpacity>
              <Text style={styles.calendarMonthYear}>
                {['January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December'][currentMonth]} {currentYear}
              </Text>
              <TouchableOpacity onPress={() => changeMonth('next')}>
                <Ionicons name="chevron-forward" size={24} color="#8B5CF6" />
              </TouchableOpacity>
            </View>

            <View style={styles.calendarWeekDays}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <Text key={day} style={styles.weekDayText}>{day}</Text>
              ))}
            </View>

            <View style={styles.calendarDays}>
              {Array.from({ length: getFirstDayOfMonth(currentMonth, currentYear) }).map((_, index) => (
                <View key={`empty-${index}`} style={styles.emptyDay} />
              ))}

              {Array.from({ length: getDaysInMonth(currentMonth, currentYear) }).map((_, index) => {
                const day = index + 1;
                const disabled = isDayDisabled(day);

                const currentDate = new Date(currentYear, currentMonth, day);
                const holiday = isHoliday(currentDate);
                return (
                  <TouchableOpacity
                    key={day}
                    style={[
                      styles.dayButton,
                      disabled && styles.dayButtonDisabled,
                      holiday && { backgroundColor: '#E5E7EB' }
                    ]}
                    onPress={() => !disabled && handleDateSelect(day)}
                    disabled={disabled}
                  >
                    <Text style={[
                      styles.dayText,
                      disabled && styles.dayTextDisabled
                    ]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.calendarCloseButton}
              onPress={() => setDatePickerVisible(false)}
            >
              <Text style={styles.calendarCloseButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal >

      {/* Attachment View Modal */}
      < Modal visible={attachmentViewModalVisible} transparent animationType="fade" >
        <View style={styles.modalOverlay}>
          <View style={styles.attachmentViewModal}>
            <View style={styles.attachmentViewHeader}>
              <Text style={styles.attachmentViewTitle}>Attachment Preview</Text>
              <TouchableOpacity onPress={() => setAttachmentViewModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.attachmentViewContent}>
              {viewingAttachment && (
                <View>
                  {viewingAttachment.type?.includes('image') ? (
                    <Image source={{ uri: viewingAttachment.uri }} style={styles.attachmentImage} resizeMode="contain" />
                  ) : (
                    <View style={styles.attachmentDocumentView}>
                      <Ionicons name="document-text" size={80} color="#8B5CF6" />
                      <Text style={styles.attachmentDocumentName}>{viewingAttachment.name}</Text>
                      <Text style={styles.attachmentDocumentType}>{viewingAttachment.type || 'Document'}</Text>
                      <TouchableOpacity 
                        style={[styles.confirmButton, { marginTop: 20, paddingHorizontal: 30 }]} 
                        onPress={() => handleDownloadAttachment(viewingAttachment)}
                      >
                        <Text style={styles.confirmButtonText}>Download / Open</Text>
                      </TouchableOpacity>
                      <Text style={styles.attachmentDocumentInfo}>Tap outside to close</Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <PremiumLoader visible={loading} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: width * 0.05,
    paddingVertical: height * 0.02,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: width * 0.048,
    fontWeight: 'bold',
    color: '#1F2937',
  },

  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#8B5CF6',
  },
  tabText: {
    fontSize: width * 0.038,
    fontWeight: '500',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#8B5CF6',
    fontWeight: '600',
  },

  formContainer: {
    flex: 1,
    padding: width * 0.05,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: width * 0.04,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  required: {
    color: '#EF4444',
  },
  optional: {
    color: '#6B7280',
    fontWeight: '400',
  },

  leaveBalanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  leaveBalanceItem: {
    width: '47%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  leaveBalanceCount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  leaveBalanceLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },

  datePickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  datePickerContent: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  dateValue: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '500',
  },

  numberOfDaysContainer: {
    marginTop: 4,
  },
  numberOfDaysDropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  numberOfDaysValue: {
    fontSize: 16,
    color: '#8B5CF6',
    fontWeight: '600',
    textAlign: 'center',
  },

  reasonInput: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 14,
    color: '#1F2937',
    textAlignVertical: 'top',
    minHeight: 100,
  },

  attachmentButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  changeImageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5F3FF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  changeImageText: {
    fontSize: 14,
    color: '#8B5CF6',
    fontWeight: '600',
  },
  addDocumentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  addDocumentText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  viewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#D1FAE5',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  viewButtonText: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '600',
  },
  removeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  removeText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '600',
  },
  attachmentPreview: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    marginBottom: 12,
  },
  attachmentText: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
  },
  attachmentSize: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },

  submitButtonContainer: {
    padding: width * 0.05,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  submitButton: {
    backgroundColor: '#8B5CF6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  tabContent: {
    flex: 1,
    padding: width * 0.05,
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  requestLeaveType: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  requestDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  requestValue: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
  },
  requestDetailReason: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
    gap: 8,
  },
  requestReasonText: {
    flex: 1,
    fontSize: 14,
    color: '#6B7280',
  },
  viewMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  viewMoreText: {
    fontSize: 12,
    color: '#8B5CF6',
    fontWeight: '600',
    marginRight: 4,
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    marginTop: 16,
    fontSize: 16,
    color: '#9CA3AF',
  },

  approvalCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  approvalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  approvalEmployeeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  approvalEmpId: {
    fontSize: 12,
    color: '#6B7280',
  },
  approvalDetail: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  approvalLabel: {
    width: 60,
    fontSize: 13,
    color: '#6B7280',
  },
  approvalValue: {
    flex: 1,
    fontSize: 13,
    color: '#1F2937',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  confirmModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  confirmModalText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  confirmModalDetails: {
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  confirmModalRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  confirmModalLabel: {
    fontSize: 14,
    color: '#6B7280',
    width: 100,
  },
  confirmModalValue: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  confirmModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  confirmButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Detail Modal Styles
  detailModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 450,
    maxHeight: '80%',
  },
  detailModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  detailModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  detailSection: {
    marginBottom: 16,
  },
  detailStatusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  detailLeaveType: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  detailInfoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  detailRowContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '500',
  },
  closeDetailButton: {
    backgroundColor: '#8B5CF6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  closeDetailButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Calendar Modal Styles
  calendarModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  calendarMonthYear: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  calendarWeekDays: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  weekDayText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  calendarDays: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  emptyDay: {
    width: '14.28%',
    height: 48,
  },
  dayButton: {
    width: '14.28%',
    height: 48,
    marginVertical: 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  dayButtonDisabled: {
    backgroundColor: '#F9FAFB',
    opacity: 0.5,
  },
  dayText: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '600',
  },
  dayTextDisabled: {
    color: '#D1D5DB',
  },
  calendarCloseButton: {
    backgroundColor: '#F3F4F6',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  calendarCloseButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },

  // Attachment View Modal Styles
  attachmentViewModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 500,
    maxHeight: '80%',
  },
  attachmentViewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  attachmentViewTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  attachmentViewContent: {
    maxHeight: 400,
  },
  attachmentImage: {
    width: '100%',
    height: 400,
    borderRadius: 12,
  },
  attachmentDocumentView: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  attachmentDocumentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    textAlign: 'center',
  },
  attachmentDocumentType: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
  },
  attachmentDocumentInfo: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 16,
    fontStyle: 'italic',
  },

  // Days Dropdown Modal Styles
  daysDropdownModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '85%',
    maxWidth: 350,
    maxHeight: '60%',
  },
  daysDropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  daysDropdownTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  daysDropdownList: {
    maxHeight: 300,
  },
  daysDropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  daysDropdownItemSelected: {
    backgroundColor: '#F5F3FF',
    borderColor: '#8B5CF6',
  },
  daysDropdownItemText: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '500',
  },
  daysDropdownItemTextSelected: {
    color: '#8B5CF6',
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: '#1F2937',
    fontSize: 14,
  },
  filterContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  filterText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  approvalModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 0,
    width: '100%',
    maxWidth: 450,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  approvalModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  approvalModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  approvalModalContent: {
    padding: 20,
  },
  editSection: {
    marginBottom: 16,
  },
  editLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  editInput: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 14,
    color: '#1F2937',
  },
  editTextArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#EF4444',
  },
  rejectButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  approveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#10B981',
  },
  approveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  viewAttachmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5F3FF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
});