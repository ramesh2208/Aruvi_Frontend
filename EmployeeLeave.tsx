import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity, ScrollView, Dimensions, Modal, TextInput, Alert, ActivityIndicator, Image, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';
import * as WebBrowser from 'expo-web-browser';

// Initialize WebBrowser service
WebBrowser.maybeCompleteAuthSession();

const { width, height } = Dimensions.get('window');

export default function EmployeeLeaveScreen() {
  const router = useRouter();
  const { tab, id } = useLocalSearchParams();
  const { userData, appTheme } = useAuth() as any;

  const [activeTab, setActiveTab] = useState('apply');
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [datePickerType, setDatePickerType] = useState<'from' | 'to' | 'halfDay'>('from');
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [leaveBalances, setLeaveBalances] = useState<any[]>([]);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [leaveStats, setLeaveStats] = useState({
    casualLeave: { total: 0, availed: 0 },
    sickLeave: { total: 0, availed: 0 },
    maternityPaternity: { total: 0, availed: 0 },
      });
  const [leaveTypeModalVisible, setLeaveTypeModalVisible] = useState(false);
  const [attachmentViewModalVisible, setAttachmentViewModalVisible] = useState(false);
  const [viewingAttachment, setViewingAttachment] = useState<any>(null);
  const [daysDropdownVisible, setDaysDropdownVisible] = useState(false);

  // Attachment state
  const [attachedFile, setAttachedFile] = useState<any>(null);

  // Calendar state
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  // Leave request form state
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'Casual Leave',
    fromDate: '',
    toDate: '',
    numberOfDays: 0,
    isHalfDay: false,
    halfDayDate: '',
    reason: '',
  });

  const formatDateString = (date: Date) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${date.getDate().toString().padStart(2, '0')}-${months[date.getMonth()]}-${date.getFullYear()}`;
  };

  const parseDate = (s: string) => {
    if (!s) return null;
    // Try YYYY-MM-DD
    if (s.includes('-') && s.split('-')[0].length === 4) {
      const parts = s.split('-');
      return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    }
    // Try DD/MM/YYYY
    if (s.includes('/')) {
      const parts = s.split('/');
      return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
    }
    // Try DD-MMM-YYYY
    const parts = s.split('-');
    if (parts.length !== 3) return new Date(s);
    const day = parseInt(parts[0]);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const monthIndex = months.indexOf(parts[1]);
    if (monthIndex === -1) return new Date(s);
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

  const isWeekend = (date: Date) => {
    const day = date.getDay();
    return day === 0 || day === 6;
  };

  const isDayDisabled = (day: number) => {
    const currentDate = new Date(currentYear, currentMonth, day);
    if (isHoliday(currentDate)) {
      return true;
    }
    if (datePickerType === 'halfDay' && leaveForm.fromDate && leaveForm.toDate) {
      const fromD = parseDate(leaveForm.fromDate);
      const toD = parseDate(leaveForm.toDate);
      if (fromD && toD) {
        if (currentDate < fromD || currentDate > toD) return true;
      }
    } else if (datePickerType === 'to' && leaveForm.fromDate) {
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
      
      const result = isHalfDay ? Math.max(0, count - 0.5) : count;
      return parseFloat(result.toFixed(1));
    } catch {
      return 0;
    }
  };

  // Generate days dropdown options
  const generateDaysOptions = (calculatedDays: number) => {
    const options: number[] = [];
    const fullDays = Math.floor(calculatedDays);
    
    // Add full days
    for (let i = 1; i <= fullDays; i++) {
      options.push(i);
    }
    
    // Add half day options if there's a decimal
    if (calculatedDays % 1 !== 0) {
      options.push(fullDays + 0.5);
    }
    
    return options;
  };

  // Handle from date change
  const openDatePicker = (type: 'from' | 'to' | 'halfDay') => {
    setDatePickerType(type);
    setDatePickerVisible(true);
  };

  const handleDateSelect = (day: number) => {
    const selectedDate = new Date(currentYear, currentMonth, day);
    const formattedDate = formatDateString(selectedDate);

    if (datePickerType === 'halfDay') {
      setLeaveForm({ ...leaveForm, halfDayDate: formattedDate });
      setDatePickerVisible(false);
      return;
    }

    if (datePickerType === 'from') {
      // Update from date
      const updatedForm = { ...leaveForm, fromDate: formattedDate, halfDayDate: '' };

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

      // Check for existing leave on selected date
      if (checkExistingLeaveOnDate(formattedDate)) {
        return;
      }

      setLeaveForm(updatedForm);
    } else {
      // Update to date
      const updatedForm = { ...leaveForm, toDate: formattedDate, halfDayDate: '' };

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

      // Check for existing leave on selected date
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
        },
      ]
    );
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

  const handleViewAttachment = async (attachment: any) => {
    if (!attachment || !attachment.uri) return;

    const isPdf = attachment.type?.includes('pdf') || attachment.name?.toLowerCase().endsWith('.pdf') || attachment.uri.toLowerCase().endsWith('.pdf');
    
    if (isPdf) {
      Alert.alert(
        'PDF Document',
        'How would you like to view this PDF?',
        [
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
          { 
            text: 'Download to Phone', 
            onPress: async () => {
              try {
                // Download file to local storage first
                const fileName = attachment.name || `document_${Date.now()}.pdf`;
                const fileUri = (FileSystem as any).documentDirectory + fileName;
                
                Alert.alert('Downloading', 'Please wait while the PDF is being downloaded...', [
                  { text: 'OK' }
                ]);
                
                const downloadResumable = FileSystem.createDownloadResumable(
                  attachment.uri,
                  fileUri,
                  {},
                  (downloadProgress) => {
                    const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
                    console.log('Download progress:', Math.round(progress * 100) + '%');
                  }
                );

                const result = await downloadResumable.downloadAsync();
                if (result) {
                  // Now share the downloaded file to save to Downloads folder
                  await Sharing.shareAsync(result.uri, {
                    dialogTitle: 'Save PDF to Downloads',
                    mimeType: 'application/pdf',
                    UTI: 'com.adobe.pdf'
                  });
                  Alert.alert('Success', 'PDF downloaded successfully! Please save it to your Downloads folder.');
                }
              } catch (error) {
                console.error('Download failed:', error);
                Alert.alert('Error', 'Could not download PDF file');
              }
            }
          },
          { 
            text: 'Preview in App', 
            onPress: () => {
              setViewingAttachment(attachment);
              setAttachmentViewModalVisible(true);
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
  };

  // Fetch data function
  const fetchData = async () => {
    if (!userData?.user_id) return;
    setLoading(true);
    try {
      const [statsRes, holidayRes] = await Promise.all([
        fetch(`${API_URL}/leave-stats/${userData.user_id}`),
        fetch(`${API_URL}/holiday-dates`)
      ]);
      const stats = await statsRes.json();
      const holidayData = await holidayRes.json();
      // Ensure holidayData is just an array of date strings
      setHolidays(Array.isArray(holidayData) ? holidayData : []);

      const historyRes = await fetch(`${API_URL}/leave-history/${userData.user_id}`);
      const history = await historyRes.json();
      setMyRequests(history.map((l: any) => ({ ...l, itemType: 'leave' })).sort((a: any, b: any) => b.l_id - a.l_id));

      // Calculate availed leaves frontend-side to exclude Rejected leaves
      const calculatedAvailed = {
        casualLeave: 0,
        sickLeave: 0,
        maternityPaternity: 0
      };

      history.forEach((req: any) => {
        if (req.status === 'Rejected') return;

        // Handle both possible key cases and ensure days is a number
        const type = req.leaveType || req.leave_type;
        const days = parseFloat(req.days) || 0;

        if (type === 'Casual Leave') {
          calculatedAvailed.casualLeave += days;
        } else if (type === 'Sick Leave') {
          calculatedAvailed.sickLeave += days;
        } else if (type === 'Maternity Leave' || type === 'Paternity Leave') {
          calculatedAvailed.maternityPaternity += days;
        }
      });

      setLeaveStats({
        casualLeave: { total: stats.casualLeave?.total || 0, availed: calculatedAvailed.casualLeave },
        sickLeave: { total: stats.sickLeave?.total || 0, availed: calculatedAvailed.sickLeave },
        maternityPaternity: { total: stats.maternityPaternity?.total || 0, availed: calculatedAvailed.maternityPaternity }
      });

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

  // Deep-linking: Automatically open detail modal if `id` is provided
  useEffect(() => {
    if (id && myRequests.length > 0) {
      const targetRequest = myRequests.find((req: any) => 
        req.l_id?.toString() === id.toString() || req.id?.toString() === id.toString()
      );
      if (targetRequest) {
        setSelectedRequest(targetRequest);
        setDetailModalVisible(true);
      }
    }
  }, [id, myRequests]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [userData])
  );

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

    if (leaveForm.isHalfDay && !leaveForm.halfDayDate) {
      Alert.alert('Error', 'Please select the specific date for your half day.');
      return;
    }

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

    // Check for overlapping dates
    const fromDateObj = parseDate(leaveForm.fromDate);
    const toDateObj = parseDate(leaveForm.toDate);

    if (fromDateObj && toDateObj) {
      const overlappingReq = myRequests.find((req: any) => {
        if (req.status === 'Rejected') return false;
        
        const reqFrom = parseDate(req.from_date || req.fromDate);
        const reqTo = parseDate(req.to_date || req.toDate);
        
        if (!reqFrom || !reqTo) return false;

        // Check if [fromDate, toDate] overlaps with [reqFrom, reqTo]
        return fromDateObj <= reqTo && toDateObj >= reqFrom;
      });

      if (overlappingReq) {
        const existingType = overlappingReq.leave_type || overlappingReq.leaveType || 'Leave';
        const existingStatus = overlappingReq.status || 'Pending';
        const existingFrom = overlappingReq.from_date || overlappingReq.fromDate || '';
        const existingTo = overlappingReq.to_date || overlappingReq.toDate || '';
        Alert.alert(
          'Leave Already Applied',
          `You already have a ${existingType} (${existingStatus}) from ${existingFrom} to ${existingTo}.\n\nPlease select different dates that do not overlap with your existing leave.`
        );
        return;
      }
    }

    setConfirmModalVisible(false);
    setLoading(true);

    try {
      console.log('--- Submitting Leave Request (EL) ---');
      const formData = new FormData();
      const currentEmpId = (userData?.user_id || '').trim();
      console.log('Emp ID:', currentEmpId);

      formData.append('emp_id', currentEmpId);
      formData.append('leave_type', leaveForm.leaveType);
      formData.append('from_date', leaveForm.fromDate);
      formData.append('to_date', leaveForm.toDate);
      formData.append('days', leaveForm.numberOfDays.toString());
      formData.append('is_half_day', leaveForm.isHalfDay ? '1' : '0');
      const finalReason = leaveForm.isHalfDay && leaveForm.halfDayDate 
        ? `${leaveForm.reason.trim()} (Half day on ${leaveForm.halfDayDate})`
        : leaveForm.reason.trim();
      formData.append('reason', finalReason);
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
        const result = await response.json();

        // Send notification to admin
        await fetch(`${API_URL}/send-leave-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emp_id: userData?.user_id || '',
            emp_name: (userData as any)?.name || 'Employee',
            leave_type: leaveForm.leaveType,
            from_date: leaveForm.fromDate,
            to_date: leaveForm.toDate,
            days: leaveForm.numberOfDays,
            is_half_day: leaveForm.isHalfDay,
            status: 'Pending'
          })
        });

        Alert.alert('Success', 'Leave request submitted successfully! Admin will be notified.');

        // Reset form
        setLeaveForm({
          leaveType: 'Casual Leave',
          fromDate: '',
          toDate: '',
          numberOfDays: 0,
          isHalfDay: false,
          halfDayDate: '',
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

  const handleRequestClick = (request: any) => {
    setSelectedRequest(request);
    setDetailModalVisible(true);
  };

  const getStatusColor = (status: any) => {
    switch (status) {
      case 'Pending': return '#F59E0B';
      case 'Approved': return '#10B981';
      case 'Rejected': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusBgColor = (status: any) => {
    switch (status) {
      case 'Pending': return '#FEF3C7';
      case 'Approved': return '#D1FAE5';
      case 'Rejected': return '#FEE2E2';
      default: return '#F3F4F6';
    }
  };

  const renderApplyForm = () => {
    const calculatedDays = calculateDays(leaveForm.fromDate, leaveForm.toDate, false);
    const daysOptions = generateDaysOptions(calculatedDays);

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

            {/* Half Day Specific Date Selector */}
            {leaveForm.isHalfDay && (
              <TouchableOpacity
                style={[styles.datePickerButton, { marginTop: 15, borderColor: '#EC4899', backgroundColor: '#FDF2F8' }]}
                onPress={() => openDatePicker('halfDay')}
              >
                <View style={styles.datePickerContent}>
                  <Text style={[styles.dateLabel, { color: '#BE185D' }]}>Half Day Date <Text style={{color: '#EF4444'}}>*</Text></Text>
                  <Text style={[styles.dateValue, !leaveForm.halfDayDate && { color: '#F472B6' }]}>
                    {leaveForm.halfDayDate || 'Select specific half day date'}
                  </Text>
                </View>
                <Ionicons name="calendar-outline" size={24} color="#EC4899" />
              </TouchableOpacity>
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

          {/* Attachment */}
                {(() => {
                  const isSickLeave = leaveForm.leaveType.toLowerCase().includes('sick');
                  const isCasualLeave = leaveForm.leaveType.toLowerCase().includes('casual');
                  const needsAttachment = isSickLeave && leaveForm.numberOfDays >= 2;

                  // Hide attachment field for Casual Leave completely
                  if (isCasualLeave) return null;

                  // Hide attachment field for Sick Leave if < 2 days
                  if (isSickLeave && leaveForm.numberOfDays < 2) return null;

                  const attachmentLabel = needsAttachment ? 'Required' : 'Not Required';
                  const labelColor = needsAttachment ? '#EF4444' : '#6B7280';

                  return (
                    <View style={styles.section}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Text style={styles.sectionTitle}>Attachment</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: labelColor }}>{attachmentLabel}</Text>
                      </View>

                      {!attachedFile ? (
                        <View style={styles.attachmentButtons}>
                          <TouchableOpacity
                            style={styles.changeImageButton}
                            onPress={handlePickImage}
                          >
                            <Ionicons name="image-outline" size={18} color="#8B5CF6" />
                            <Text style={styles.changeImageText}>Add Image</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.addDocumentButton}
                            onPress={handlePickDocument}
                          >
                            <Ionicons name="document-outline" size={18} color="#3B82F6" />
                            <Text style={styles.addDocumentText}>Add Document</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <>
                          <View style={styles.attachmentButtons}>
                            <TouchableOpacity
                              style={styles.viewButton}
                              onPress={() => handleViewAttachment(attachedFile)}
                            >
                              <Ionicons name="eye-outline" size={18} color="#10B981" />
                              <Text style={styles.viewButtonText}>View</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.removeButton}
                              onPress={handleRemoveAttachment}
                            >
                              <Ionicons name="trash-outline" size={18} color="#EF4444" />
                              <Text style={styles.removeText}>Remove</Text>
                            </TouchableOpacity>
                          </View>
                          <View style={styles.attachmentPreview}>
                            <Ionicons
                              name={attachedFile.type?.includes('image') ? 'image' : 'document-text'}
                              size={40}
                              color="#8B5CF6"
                            />
                            <Text style={styles.attachmentText} numberOfLines={1}>
                              {attachedFile.name}
                            </Text>
                            <Text style={styles.attachmentSize}>
                              {attachedFile.size ? `${(attachedFile.size / 1024).toFixed(2)} KB` : 'Size unknown'}
                            </Text>
                          </View>
                        </>
                      )}
                    </View>
                  );
                })()}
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
                          isHalfDay: isHalfDay,
                          halfDayDate: isHalfDay ? leaveForm.halfDayDate : ''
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
      </View>
    );
  };

  const renderHistory = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      {myRequests.map((request) => (
        <TouchableOpacity
          key={request.id}
          style={styles.requestCard}
          onPress={() => handleRequestClick(request)}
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
    </ScrollView>
  );

  const calculateLopPreview = () => {
    if (!leaveForm.leaveType.toLowerCase().includes('casual')) return { cl: leaveForm.numberOfDays, lop: 0 };
    let lop = 0;
    let cl = leaveForm.numberOfDays;
    
    // 1. Calculate monthly usage
    const fromD = parseDate(leaveForm.fromDate);
    if (!fromD) return { cl, lop };
    
    const requestMonth = fromD.getMonth();
    const requestYear = fromD.getFullYear();
    
    let monthUsage = 0;
    myRequests.forEach(req => {
       if (req.status === 'Rejected') return;
       const t = (req.leaveType || req.leave_type || '').toLowerCase();
       if (!t.includes('casual') && t !== 'cl') return;
       
       const reqFrom = parseDate(req.from_date || req.fromDate);
       if (reqFrom && reqFrom.getMonth() === requestMonth && reqFrom.getFullYear() === requestYear) {
         monthUsage += parseFloat(req.days) || 0;
       }
    });
    
    const monthlyAllowed = 3 - monthUsage;
    if (cl > monthlyAllowed && monthlyAllowed >= 0) {
       lop = cl - monthlyAllowed;
       cl = monthlyAllowed;
    } else if (monthlyAllowed < 0) {
       lop = cl;
       cl = 0;
    }
    
    // 2. Check total balance
    const availableTotal = leaveStats.casualLeave.total - leaveStats.casualLeave.availed;
    if (cl > availableTotal) {
      lop += (cl - availableTotal);
      cl = availableTotal;
    }
    
    return { cl: Math.max(0, parseFloat(cl.toFixed(1))), lop: Math.max(0, parseFloat(lop.toFixed(1))) };
  };

  const leaveBreakup = calculateLopPreview();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: appTheme?.bodyColor || '#F8FAFC' }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push('/explore')}
        >
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Leave Request</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'apply' && styles.tabActive]}
          onPress={() => setActiveTab('apply')}
        >
          <Text style={[styles.tabText, activeTab === 'apply' && styles.tabTextActive]}>
            Apply Leave
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.tabActive]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
            My Requests
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'apply' ? renderApplyForm() : renderHistory()}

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
                <Text style={styles.confirmModalValue}>{(leaveForm.fromDate || '').replace(/-20(\d{2})$/, '-$1')}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>To:</Text>
                <Text style={styles.confirmModalValue}>{(leaveForm.toDate || '').replace(/-20(\d{2})$/, '-$1')}</Text>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Days:</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.confirmModalValue}>
                    {leaveForm.numberOfDays} {Math.abs(leaveForm.numberOfDays) === 1 ? 'day' : 'days'} {leaveForm.isHalfDay ? '(Half Day)' : ''}
                  </Text>
                  {leaveForm.leaveType.toLowerCase().includes('casual') && leaveBreakup.lop > 0 && (
                    <View style={{ marginTop: 4, backgroundColor: '#F3F4F6', padding: 8, borderRadius: 8 }}>
                      <Text style={{ fontSize: 13, color: '#4B5563' }}>
                         <Text style={{ fontWeight: '700', color: '#8B5CF6' }}>Breakup: </Text>
                         {leaveBreakup.cl} {Math.abs(leaveBreakup.cl) === 1 ? 'day' : 'days'} (CL) &amp; {leaveBreakup.lop} {Math.abs(leaveBreakup.lop) === 1 ? 'day' : 'days'} (LOP)
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.confirmModalRow}>
                <Text style={styles.confirmModalLabel}>Reason:</Text>
                <Text style={styles.confirmModalValue}>{leaveForm.reason}</Text>
              </View>
              
              {/* Max Limit Note Moved Below Reason */}
              {leaveForm.leaveType.toLowerCase().includes('casual') && (
                <View style={{ marginTop: 10, padding: 10, backgroundColor: '#FDF2F8', borderRadius: 8, borderWidth: 1, borderColor: '#FBCFE8' }}>
                  <Text style={{ fontSize: 12, color: '#BE185D', fontWeight: '500' }}>
                    <Ionicons name="information-circle-outline" size={14} color="#BE185D" /> Maximum 3 days per month allowed for Casual Leave.
                  </Text>
                </View>
              )}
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
                          {selectedRequest.days || calculateDays(selectedRequest.from_date, selectedRequest.to_date)} {Math.abs(parseFloat(selectedRequest.days || calculateDays(selectedRequest.from_date, selectedRequest.to_date))) === 1 ? 'day' : 'days'}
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

      {/* Custom Calendar Picker Modal */}
      <Modal
        visible={datePickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDatePickerVisible(false)}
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
                const weekend = isWeekend(currentDate);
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
      </Modal>

      {/* Leave Type Selection Modal */}
      <Modal
        visible={leaveTypeModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLeaveTypeModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.leaveTypeModal}>
            <View style={styles.leaveTypeModalHeader}>
              <Text style={styles.leaveTypeModalTitle}>Select Leave Type</Text>
              <TouchableOpacity onPress={() => setLeaveTypeModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {leaveBalances.map((type: any) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.leaveTypeModalCard,
                    leaveForm.leaveType === type.name && styles.leaveTypeModalCardSelected
                  ]}
                  onPress={() => {
                    setLeaveForm({ ...leaveForm, leaveType: type.name });
                    setLeaveTypeModalVisible(false);
                  }}
                >
                  <View style={styles.leaveTypeModalLeft}>
                    <View style={[styles.leaveTypeModalIcon, { backgroundColor: type.color }]}>
                      <Ionicons name="calendar-outline" size={24} color="#FFFFFF" />
                    </View>
                    <View>
                      <Text style={styles.leaveTypeModalName}>{type.name}</Text>
                      <Text style={styles.leaveTypeModalDays}>{type.days}</Text>
                    </View>
                  </View>
                  {leaveForm.leaveType === type.name && (
                    <Ionicons name="checkmark-circle" size={24} color="#8B5CF6" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Attachment View Modal */}
      <Modal
        visible={attachmentViewModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachmentViewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.attachmentViewModal}>
            <View style={styles.attachmentViewHeader}>
              <Text style={styles.attachmentViewTitle}>Attachment Preview</Text>
              <TouchableOpacity onPress={() => setAttachmentViewModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {viewingAttachment && (
              <ScrollView style={styles.attachmentViewContent}>
                <View>
                  {viewingAttachment.type?.includes('image') ? (
                    <Image source={{ uri: viewingAttachment.uri }} style={styles.attachmentImage} resizeMode="contain" />
                  ) : (
                    <View style={styles.attachmentDocumentView}>
                      <Ionicons name="document-text" size={80} color="#8B5CF6" />
                      <Text style={styles.attachmentDocumentName}>{viewingAttachment.name}</Text>
                      <Text style={styles.attachmentDocumentType}>{viewingAttachment.type || 'Document'}</Text>
                      <TouchableOpacity 
                        style={[styles.submitButton, { marginTop: 20, paddingHorizontal: 30, backgroundColor: '#8B5CF6', paddingVertical: 12, borderRadius: 8, alignSelf: 'center' }]} 
                        onPress={() => handleDownloadAttachment(viewingAttachment)}
                      >
                        <Text style={{ color: 'white', fontWeight: 'bold' }}>Download / Open</Text>
                      </TouchableOpacity>
                      <Text style={styles.attachmentDocumentInfo}>Tap outside to close</Text>
                    </View>
                  )}
                </View>
              </ScrollView>
            )}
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

  leaveTypeSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  leaveTypeSelectorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaveTypeSelectorText: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '500',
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

  halfDayToggle: {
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
  halfDayToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  halfDayToggleText: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  halfDayToggleSwitch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D1D5DB',
    padding: 2,
    justifyContent: 'center',
  },
  halfDayToggleSwitchActive: {
    backgroundColor: '#8B5CF6',
  },
  halfDayToggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  halfDayToggleCircleActive: {
    alignSelf: 'flex-end',
  },

  numberOfDaysContainer: {
    marginTop: 4,
  },
  numberOfDaysBox: {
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

  // Leave Type Modal Styles
  leaveTypeModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    maxHeight: '70%',
  },
  leaveTypeModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  leaveTypeModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  leaveTypeModalCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  leaveTypeModalCardSelected: {
    borderColor: '#8B5CF6',
    backgroundColor: '#F5F3FF',
  },
  leaveTypeModalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaveTypeModalIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaveTypeModalName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  leaveTypeModalDays: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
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
});