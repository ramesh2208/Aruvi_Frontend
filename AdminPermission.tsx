import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar,
  TouchableOpacity, ScrollView, Dimensions, Modal,
  TextInput, Alert, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/constants/Config';
import PremiumLoader from '@/components/PremiumLoader';

const { width, height } = Dimensions.get('window');

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const formatDateDMY = (d: Date) =>
  `${d.getDate().toString().padStart(2,'0')}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;

const parseDateString = (value: any): Date | null => {
  if (!value || typeof value !== 'string') return null;
  const t = value.trim();
  const m = t.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (m) {
    const mi = MONTHS.findIndex(mn => mn.toLowerCase() === m[2].toLowerCase());
    if (mi !== -1) return new Date(+m[3], mi, +m[1]);
  }
  const d = new Date(t);
  if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return null;
};

const formatTimeFull = (d: Date): string => {
  let h = d.getHours();
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')} ${ampm}`;
};

const formatTimeDisplay = (d: Date): string => {
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')} ${ampm}`;
};

const isValidTime = (h12: number, min: number, period: 'AM'|'PM') => {
  let h24 = h12;
  if (period === 'PM' && h12 !== 12) h24 += 12;
  else if (period === 'AM' && h12 === 12) h24 = 0;
  const total = h24 * 60 + min;
  return total >= 9*60+30 && total <= 19*60;
};

const calcDuration = (from: Date|null, to: Date|null) => {
  if (!from || !to) return { total: 0, approved: 0, lop: 0, minutes: 0 };
  const diffMins = (to.getTime() - from.getTime()) / 60000;
  if (diffMins <= 0) return { total: 0, approved: 0, lop: 0, minutes: 0 };
  let approved = 0, lop = 0;
  if (diffMins <= 60)       { approved = 1; lop = 0; }
  else if (diffMins <= 120) { approved = 2; lop = 0; }
  else                      { approved = 2; lop = (diffMins - 120) / 60; }
  return { total: diffMins / 60, approved, lop, minutes: diffMins };
};

const statusColor   = (s: string) => ({ Pending:'#F59E0B', Approved:'#10B981', Rejected:'#EF4444' }[s] || '#6B7280');
const statusBgColor = (s: string) => ({ Pending:'#FEF3C7', Approved:'#D1FAE5', Rejected:'#FEE2E2' }[s] || '#F3F4F6');

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────
export default function PermissionManagementScreen() {
  const router = useRouter();
  const { tab, p_id } = useLocalSearchParams();
  const { userData, checkPermission, isGlobalAdmin, appTheme }  = useAuth();

  const canApply = isGlobalAdmin || checkPermission(4, 'create') || true;
  const canViewHistory = isGlobalAdmin || checkPermission(4, 'read') || true;
  const canApprove = isGlobalAdmin || checkPermission(14, 'view_global');

  const [activeTab, setActiveTab] = useState(tab === 'myApproval' ? 'myApproval' : (tab === 'history' ? 'history' : (canApprove ? 'myApproval' : 'apply')));
  const [loading,        setLoading]        = useState(false);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');

  // ── Data ──────────────────────────────────────────────────
  const [balance,          setBalance]          = useState({ total:0, remaining:0 });
  const [myRequests,       setMyRequests]       = useState<any[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);
  const [holidays,         setHolidays]         = useState<any[]>([]);

  // ── Modals ────────────────────────────────────────────────
  const [calendarVisible,     setCalendarVisible]     = useState(false);
  const [showFromPicker,      setShowFromPicker]      = useState(false);
  const [showToPicker,        setShowToPicker]        = useState(false);
  const [confirmVisible,      setConfirmVisible]      = useState(false);
  const [histDetailVisible,   setHistDetailVisible]   = useState(false);
  const [approvalModalVisible,setApprovalModalVisible]= useState(false);
  const [selectedHistReq,     setSelectedHistReq]     = useState<any>(null);
  const [selectedApproval,    setSelectedApproval]    = useState<any>(null);

  // ── Form ──────────────────────────────────────────────────
  const [date,     setDate]     = useState('');
  const [fromTime, setFromTime] = useState<Date|null>(null);
  const [toTime,   setToTime]   = useState<Date|null>(null);
  const [reason,   setReason]   = useState('');
  const [remarks,  setRemarks]  = useState('');

  // ── Calendar ──────────────────────────────────────────────
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear,  setCalYear]  = useState(new Date().getFullYear());

  // ── Time picker ───────────────────────────────────────────
  const [selHour,   setSelHour]   = useState(9);
  const [selMin,    setSelMin]    = useState(30);
  const [selSec,    setSelSec]    = useState(0);
  const [selPeriod, setSelPeriod] = useState<'AM'|'PM'>('AM');

  // ─────────────────────────────────────────────────────────
  // Fetch
  // ─────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!userData?.user_id) return;
    setLoading(true);
    try {
      const uid = userData.user_id;

      const [statsRes, holidayRes, histRes] = await Promise.all([
        fetch(`${API_URL}/permission-stats/${uid}`),
        fetch(`${API_URL}/holiday-dates`),
        fetch(`${API_URL}/permission-history/${uid}`),
      ]);

      if (statsRes.ok) {
        const stats = await statsRes.json();
        setBalance({ total: parseFloat(stats.total??0), remaining: parseFloat(stats.remaining??0) });
      }

      const hd = holidayRes.ok ? await holidayRes.json() : [];
      setHolidays(Array.isArray(hd) ? hd : []);

      if (histRes.ok) {
        const hist = await histRes.json();
        setMyRequests(Array.isArray(hist) ? hist : []);
      }

      // Approval list
      const approvalUrl = userData.is_global_admin
        ? `${API_URL}/admin/all-permission-history`
        : `${API_URL}/admin/all-permission-history?manager_id=${uid}`;

      const approvalRes = await fetch(approvalUrl);
      if (approvalRes.ok) {
        const approvalData = await approvalRes.json();
        setApprovalRequests(Array.isArray(approvalData) ? approvalData : []);
      }
    } catch (err) {
      console.error('fetchData error:', err);
    } finally {
      setLoading(false);
    }
  }, [userData?.user_id, userData?.is_global_admin]);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  useEffect(() => {
    if (tab) {
      setActiveTab(tab as string);
      if (tab === 'myApproval') setSelectedFilter('Pending');
    }
  }, [tab]);

  // Auto-open approval modal from notification deep-link
  useEffect(() => {
    if (p_id && approvalRequests.length > 0) {
      const found = approvalRequests.find(r => String(r.p_id) === String(p_id));
      if (found) {
        setSelectedApproval(found);
        setRemarks(found.remarks || '');
        setApprovalModalVisible(true);
      }
    }
  }, [p_id, approvalRequests]);

  // ─────────────────────────────────────────────────────────
  // Calendar helpers
  // ─────────────────────────────────────────────────────────
  const isHoliday = (d: Date) => {
    const key = formatDateDMY(d);
    return holidays.some(h => {
      if (!h) return false;
      const hd = parseDateString(String(h).trim()) || new Date(String(h).trim());
      if (isNaN(hd.getTime())) return false;
      return formatDateDMY(new Date(hd.getFullYear(), hd.getMonth(), hd.getDate())) === key;
    });
  };

  const isDayDisabled = (day: number) => {
    const d     = new Date(calYear, calMonth, day);
    const today = new Date(); today.setHours(0,0,0,0);
    if (d < today)    return true;
    if (isHoliday(d)) return true;
    if (calMonth !== today.getMonth() || calYear !== today.getFullYear()) return true;
    return false;
  };

  const daysInMonth     = (m: number, y: number) => new Date(y, m+1, 0).getDate();
  const firstDayOfMonth = (m: number, y: number) => new Date(y, m, 1).getDay();

  const changeCalMonth = (dir: 'prev'|'next') => {
    const today = new Date();
    if (dir === 'prev') {
      if (calMonth === today.getMonth() && calYear === today.getFullYear()) return;
      if (calMonth === 0) { setCalMonth(11); setCalYear(y => y-1); }
      else setCalMonth(m => m-1);
    } else {
      if (calMonth === 11) { setCalMonth(0); setCalYear(y => y+1); }
      else setCalMonth(m => m+1);
    }
  };

  // ─────────────────────────────────────────────────────────
  // Time picker helpers
  // ─────────────────────────────────────────────────────────
  const openPicker = (isFrom: boolean) => {
    const src = isFrom ? fromTime : toTime;
    if (src) {
      const h = src.getHours();
      setSelHour(h % 12 || 12);
      setSelMin(src.getMinutes());
      setSelSec(src.getSeconds());
      setSelPeriod(h >= 12 ? 'PM' : 'AM');
    } else {
      setSelHour(isFrom ? 9 : 10); setSelMin(isFrom ? 30 : 30); setSelSec(0); setSelPeriod('AM');
    }
    if (isFrom) setShowFromPicker(true); else setShowToPicker(true);
  };

  const confirmPicker = (isFrom: boolean) => {
    if (!isValidTime(selHour, selMin, selPeriod)) {
      Alert.alert('Invalid Time', 'Permission time must be between 09:30 AM and 07:00 PM.');
      return;
    }
    let h24 = selHour;
    if (selPeriod === 'PM' && selHour !== 12) h24 += 12;
    if (selPeriod === 'AM' && selHour === 12) h24 = 0;
    const nd = new Date(); nd.setHours(h24, selMin, selSec, 0);

    if (!isFrom) {
      if (fromTime && nd <= fromTime) { Alert.alert('Invalid Time', 'To Time must be after From Time.'); return; }
      if (fromTime && (nd.getTime() - fromTime.getTime())/60000 > 210) {
        Alert.alert('Limit Reached', 'Maximum permission duration is 3 hours 30 minutes.'); return;
      }
      setToTime(nd); setShowToPicker(false);
    } else {
      setFromTime(nd); setShowFromPicker(false);
    }
  };

  const updateSel = (type:'hour'|'minute'|'second', dir:'up'|'down') => {
    if (type==='hour')   setSelHour(h => { let n=h+(dir==='up'?1:-1); if(n>12)n=1; if(n<1)n=12; return n; });
    if (type==='minute') setSelMin(m => { let n=m+(dir==='up'?1:-1); if(n>59)n=0; if(n<0)n=59; return n; });
    if (type==='second') setSelSec(s => { let n=s+(dir==='up'?1:-1); if(n>59)n=0; if(n<0)n=59; return n; });
  };

  // ─────────────────────────────────────────────────────────
  // Submit own permission
  // ─────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (loading) return;
    if (!date || !fromTime || !toTime || !reason.trim()) {
      Alert.alert('Incomplete', 'Please fill all required fields.'); return;
    }
    const dur = calcDuration(fromTime, toTime);
    if (dur.minutes <= 0) { Alert.alert('Error', 'To Time must be after From Time.'); return; }

    setLoading(true);
    try {
      const body = {
        emp_id:          userData?.user_id,
        date,
        f_time:          formatTimeFull(fromTime),
        t_time:          formatTimeFull(toTime),
        total_hours:     dur.total.toFixed(2),
        dis_total_hours: dur.lop.toFixed(2),
        reason,
        status:          'Pending',
      };

      console.log('Submitting permission:', JSON.stringify(body));

      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 60000);
      const res = await fetch(`${API_URL}/apply-permission`, {
        method: 'POST', headers: { 'Content-Type':'application/json' },
        body: JSON.stringify(body), signal: controller.signal,
      });
      clearTimeout(tid);
      const data = await res.json();

      if (res.ok) {
        Alert.alert('Success', `Permission submitted!\nRequest ID: ${data.p_id || 'N/A'}`);
        setConfirmVisible(false);
        setDate(''); setFromTime(null); setToTime(null); setReason('');
        fetchData(); setActiveTab('history');
      } else {
        setConfirmVisible(false);
        Alert.alert('Error', data.detail || 'Failed to submit.');
      }
    } catch (err: any) {
      setConfirmVisible(false);
      Alert.alert(err.name==='AbortError' ? 'Timeout' : 'Error',
        err.name==='AbortError' ? 'Request timed out.' : 'Network error.');
    } finally { setLoading(false); }
  };

  // ─────────────────────────────────────────────────────────
  // Approve / Reject
  // ─────────────────────────────────────────────────────────
  const handleApproveReject = async (action: 'Approved'|'Rejected') => {
    if (loading || !selectedApproval) return;

    if (!remarks || remarks.trim() === '') {
      Alert.alert('Required', `Please provide remarks before you ${action === 'Approved' ? 'approve' : 'reject'} the request.`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/approve-permission`, {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          p_id:     selectedApproval.p_id,
          admin_id: userData?.user_id,
          action,
          remarks,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', data.message || `Permission ${action.toLowerCase()} successfully!`);
        setApprovalModalVisible(false);
        setRemarks('');
        fetchData();
      } else {
        Alert.alert('Error', data.detail || 'Failed to update request.');
      }
    } catch (err) {
      Alert.alert('Error', 'Connection error. Please try again.');
    } finally { setLoading(false); }
  };

  // ─────────────────────────────────────────────────────────
  // Render: Time Picker
  // ─────────────────────────────────────────────────────────
  const renderTimePicker = (isFrom: boolean) => {
    const visible = isFrom ? showFromPicker : showToPicker;
    const close   = () => isFrom ? setShowFromPicker(false) : setShowToPicker(false);

    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
        <View style={s.tpOverlay}>
          <View style={s.tpSheet}>
            <View style={s.tpHeader}>
              <Text style={s.tpTitle}>{isFrom ? 'Select From Time' : 'Select To Time'}</Text>
              <TouchableOpacity onPress={close}><Ionicons name="close-circle" size={28} color="#6B7280" /></TouchableOpacity>
            </View>
            <View style={s.tpDisplay}>
              <Text style={s.tpDisplayTxt}>
                {selHour.toString().padStart(2,'0')}:{selMin.toString().padStart(2,'0')}:{selSec.toString().padStart(2,'0')} {selPeriod}
              </Text>
            </View>
            <View style={s.tpControls}>
              {([
                { type:'hour' as const,   label:'Hour' },
                { type:'minute' as const, label:'Min'  },
                { type:'second' as const, label:'Sec'  },
              ]).map(({ type, label }) => (
                <View key={type} style={s.tpCol}>
                  <Text style={s.tpColLabel}>{label}</Text>
                  <TouchableOpacity style={s.tpBtn} onPress={() => updateSel(type,'up')}>
                    <Ionicons name="chevron-up" size={24} color="#F97316" />
                  </TouchableOpacity>
                  <View style={s.tpValBox}>
                    <Text style={s.tpVal}>
                      {(type==='hour' ? selHour : type==='minute' ? selMin : selSec).toString().padStart(2,'0')}
                    </Text>
                  </View>
                  <TouchableOpacity style={s.tpBtn} onPress={() => updateSel(type,'down')}>
                    <Ionicons name="chevron-down" size={24} color="#F97316" />
                  </TouchableOpacity>
                </View>
              ))}
              <View style={s.tpCol}>
                <Text style={s.tpColLabel}>Period</Text>
                <View style={s.tpPeriod}>
                  {(['AM','PM'] as const).map(p => (
                    <TouchableOpacity key={p} style={[s.tpPeriodBtn, selPeriod===p && s.tpPeriodBtnSel]} onPress={() => setSelPeriod(p)}>
                      <Text style={[s.tpPeriodTxt, selPeriod===p && s.tpPeriodTxtSel]}>{p}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
            <TouchableOpacity style={s.tpConfirmBtn} onPress={() => confirmPicker(isFrom)}>
              <Text style={s.tpConfirmTxt}>Confirm Time</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  // ─────────────────────────────────────────────────────────
  // Render: Apply Tab
  // ─────────────────────────────────────────────────────────
  const dur = calcDuration(fromTime, toTime);
  const availed = balance.total - balance.remaining;

  const renderApply = () => (
    <View style={{ flex:1 }}>
      <ScrollView style={s.formScroll} showsVerticalScrollIndicator={false}>

        {/* Balance */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Permission Balance</Text>
          <View style={s.balanceRow}>
            {[
              { label:'Overall',   value:`${balance.total} hr`,               icon:'hourglass',      color:'#F97316' },
              { label:'Availed',   value:`${availed.toFixed(1)} hr`,          icon:'checkmark-done', color:'#10B981' },
              { label:'Available', value:`${balance.remaining.toFixed(1)} hr`,icon:'time',           color:'#3B82F6' },
            ].map(b => (
              <View key={b.label} style={s.balanceBox}>
                <Ionicons name={b.icon as any} size={24} color={b.color} />
                <Text style={s.balanceLabel}>{b.label}</Text>
                <Text style={s.balanceValue}>{b.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Date */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Permission Date <Text style={s.req}>*</Text></Text>
          <TouchableOpacity style={[s.inputBox, !date && s.inputBoxEmpty]} onPress={() => setCalendarVisible(true)}>
            <Ionicons name="calendar-outline" size={20} color={date?'#F97316':'#9CA3AF'} />
            <Text style={[s.inputTxt, !date && s.placeholder]}>{date || 'Select Permission Date'}</Text>
            <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Time */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Time Duration <Text style={s.req}>*</Text></Text>
          <View style={s.timeRow}>
            {[
              { label:'From Time', val:fromTime, open:()=>openPicker(true) },
              { label:'To Time',   val:toTime,   open:()=>openPicker(false) },
            ].map(({ label, val, open }) => (
              <View key={label} style={{ flex:1 }}>
                <Text style={s.timeLabel}>{label}</Text>
                <TouchableOpacity style={[s.inputBox, !val && s.inputBoxEmpty]} onPress={open}>
                  <Ionicons name="time-outline" size={20} color={val?'#F97316':'#9CA3AF'} />
                  <Text style={[s.inputTxt, !val && s.placeholder]}>{val ? formatTimeDisplay(val) : 'Select'}</Text>
                  <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>

        {/* Duration summary */}
        {dur.minutes > 0 && (
          <View style={s.section}>
            <View style={s.durCard}>
              <View style={s.durHeader}>
                <Ionicons name="timer-outline" size={18} color="#0369A1" />
                <Text style={s.durHeaderTxt}>Duration Summary</Text>
              </View>
              <View style={s.durRow}><Text style={s.durLabel}>Total Duration</Text><Text style={s.durVal}>{Math.floor(dur.total)}h {Math.round((dur.total%1)*60)}m</Text></View>
              <View style={s.durRow}><Text style={s.durLabel}>Approved Hours</Text><Text style={[s.durVal,{color:'#10B981'}]}>{dur.approved} hr</Text></View>
              {dur.lop > 0 && <View style={s.durRow}><Text style={s.durLabel}>LOP Hours</Text><Text style={[s.durVal,{color:'#EF4444'}]}>{Math.floor(dur.lop)}h {Math.round((dur.lop%1)*60)}m</Text></View>}
            </View>
          </View>
        )}

        {/* Reason */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Reason <Text style={s.req}>*</Text></Text>
          <TextInput
            style={s.reasonInput}
            value={reason}
            onChangeText={t => setReason(t)}
            placeholder="Enter reason for permission request..."
            placeholderTextColor="#9CA3AF"
            multiline numberOfLines={4} textAlignVertical="top"
          />
        </View>
      </ScrollView>

      <View style={s.submitContainer}>
        {availed >= 4 ? (
          <View style={s.limitBox}>
            <Ionicons name="alert-circle" size={20} color="#EF4444" />
            <Text style={s.limitTxt}>Monthly limit of 4 hours reached</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={s.submitBtn}
            onPress={() => {
              if (!date || !fromTime || !toTime || !reason.trim()) {
                Alert.alert('Incomplete', 'Please fill all required fields.'); return;
              }
              setConfirmVisible(true);
            }}
          >
            <Ionicons name="send" size={20} color="#FFF" />
            <Text style={s.submitTxt}>Submit Request</Text>
          </TouchableOpacity>
        )}
      </View>

      {renderTimePicker(true)}
      {renderTimePicker(false)}
    </View>
  );

  // ─────────────────────────────────────────────────────────
  // Render: History (own requests)
  // ─────────────────────────────────────────────────────────
  const renderHistory = () => (
    <ScrollView style={s.tabContent} showsVerticalScrollIndicator={false}>
      {myRequests.length === 0 && !loading && (
        <View style={s.empty}>
          <Ionicons name="calendar-outline" size={64} color="#D1D5DB" />
          <Text style={s.emptyTxt}>No permission requests yet</Text>
        </View>
      )}
      {myRequests.map(req => (
        <TouchableOpacity
          key={req.p_id}
          style={s.histCard}
          onPress={() => { setSelectedHistReq(req); setHistDetailVisible(true); }}
        >
          <View style={s.histHead}>
            <View style={s.histDateBox}>
              <Ionicons name="calendar-outline" size={14} color="#6B7280" />
              <Text style={s.histDate}>{req.date || '—'}</Text>
            </View>
            <View style={[s.badge, { backgroundColor: statusBgColor(req.status) }]}>
              <Text style={[s.badgeTxt, { color: statusColor(req.status) }]}>{req.status}</Text>
            </View>
          </View>
          <View style={s.histRow}>
            <Ionicons name="time-outline" size={16} color="#F97316" />
            <Text style={s.histVal}>{req.f_time} – {req.t_time}</Text>
          </View>
          <View style={s.histRow}>
            <Ionicons name="hourglass-outline" size={16} color="#F97316" />
            <Text style={s.histVal}>
              {parseFloat(req.total_hours||0).toFixed(1)} hr
              {parseFloat(req.dis_total_hours||0) > 0 ? ` (+${parseFloat(req.dis_total_hours).toFixed(1)} LOP)` : ''}
            </Text>
          </View>
          <Text style={s.histReason} numberOfLines={1}>📝 {req.reason}</Text>
          <View style={s.histFoot}>
            <Text style={s.tapHint}>Tap for details</Text>
            <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  // ─────────────────────────────────────────────────────────
  // Render: My Approval tab
  // ─────────────────────────────────────────────────────────
  const renderMyApproval = () => {
    const filtered = approvalRequests.filter(req => {
      const statusMatch  = selectedFilter === 'All' || req.status === selectedFilter;
      const searchMatch  = !searchQuery.trim() ||
        (req.emp_name||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (req.emp_id||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (req.reason||'').toLowerCase().includes(searchQuery.toLowerCase());
      return statusMatch && searchMatch;
    });

    return (
      <ScrollView style={s.tabContent} showsVerticalScrollIndicator={false}>
        {/* Search */}
        <View style={s.searchBox}>
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            style={s.searchInput}
            placeholder="Search by name, ID or reason..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll}>
          {['All','Pending','Approved','Rejected'].map(f => (
            <TouchableOpacity
              key={f}
              style={[s.filterBtn, selectedFilter===f && s.filterBtnActive]}
              onPress={() => setSelectedFilter(f)}
            >
              <Text style={[s.filterTxt, selectedFilter===f && s.filterTxtActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {filtered.length === 0 && !loading && (
          <View style={s.empty}>
            <Ionicons name="search-outline" size={64} color="#D1D5DB" />
            <Text style={s.emptyTxt}>No requests found</Text>
          </View>
        )}

        {filtered.map(req => {
          const highlighted = p_id && String(req.p_id) === String(p_id);
          return (
            <TouchableOpacity
              key={req.p_id}
              style={[s.approvalCard, highlighted && s.approvalCardHL]}
              onPress={() => {
                setSelectedApproval(req);
                setRemarks(req.remarks || '');
                setApprovalModalVisible(true);
              }}
            >
              <View style={s.approvalHead}>
                <View>
                  <Text style={s.approvalName}>{req.emp_name || 'Unknown'}</Text>
                  <Text style={s.approvalEmpId}>ID: {req.emp_id || 'N/A'}</Text>
                </View>
                <View style={[s.badge, { backgroundColor: statusBgColor(req.status) }]}>
                  <Text style={[s.badgeTxt, { color: statusColor(req.status) }]}>{req.status}</Text>
                </View>
              </View>
              {[
                { label:'Date',     val: req.date },
                { label:'Time',     val: `${req.f_time} – ${req.t_time}` },
                { label:'Duration', val: `${parseFloat(req.total_hours||0).toFixed(1)} hr${parseFloat(req.dis_total_hours||0)>0 ? ` (+${parseFloat(req.dis_total_hours).toFixed(1)} LOP)` : ''}` },
                { label:'Reason',   val: req.reason },
              ].map(r => (
                <View key={r.label} style={s.approvalDetail}>
                  <Text style={s.approvalLabel}>{r.label}:</Text>
                  <Text style={s.approvalVal} numberOfLines={r.label==='Reason'?2:1}>{r.val}</Text>
                </View>
              ))}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );
  };

  // ─────────────────────────────────────────────────────────
  // Main render
  // ─────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[s.container, { backgroundColor: appTheme.bodyColor || '#F3F4F6' }]}>
      <StatusBar barStyle="light-content" backgroundColor={appTheme.headerColor || '#F97316'} />

      {/* Header */}
      <View style={[s.header, { backgroundColor: appTheme.headerColor || '#F97316' }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.push('/explore')}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: '#FFFFFF' }]}>Permission Request</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={s.tabs}>
        {canApply && (
          <TouchableOpacity style={[s.tab, activeTab === 'apply' && { borderBottomColor: appTheme.headerColor || '#F97316', borderBottomWidth: 3 }]} onPress={() => setActiveTab('apply')}>
            <Text style={[s.tabTxt, activeTab === 'apply' && { color: appTheme.headerColor || '#F97316', fontWeight: 'bold' }]}>Apply Permission</Text>
          </TouchableOpacity>
        )}
        {canViewHistory && (
          <TouchableOpacity style={[s.tab, activeTab === 'history' && { borderBottomColor: appTheme.headerColor || '#F97316', borderBottomWidth: 3 }]} onPress={() => setActiveTab('history')}>
            <Text style={[s.tabTxt, activeTab === 'history' && { color: appTheme.headerColor || '#F97316', fontWeight: 'bold' }]}>My Requests</Text>
          </TouchableOpacity>
        )}
        {canApprove && (
          <TouchableOpacity style={[s.tab, activeTab === 'myApproval' && { borderBottomColor: appTheme.headerColor || '#F97316', borderBottomWidth: 3 }]} onPress={() => setActiveTab('myApproval')}>
            <Text style={[s.tabTxt, activeTab === 'myApproval' && { color: appTheme.headerColor || '#F97316', fontWeight: 'bold' }]}>My Approval</Text>
          </TouchableOpacity>
        )}
      </View>

      {activeTab==='apply'      && renderApply()}
      {activeTab==='history'    && renderHistory()}
      {activeTab==='myApproval' && renderMyApproval()}

      {/* ── Own History Detail Modal ── */}
      <Modal visible={histDetailVisible} transparent animationType="slide" onRequestClose={() => setHistDetailVisible(false)}>
        <View style={s.overlay}>
          <View style={s.detailCard}>
            <View style={s.detailHead}>
              <Text style={s.detailTitle}>Request Details</Text>
              <TouchableOpacity onPress={() => setHistDetailVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>
            {selectedHistReq && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ alignItems:'center', marginBottom:16 }}>
                  <View style={[s.badge,{ backgroundColor:statusBgColor(selectedHistReq.status) }]}>
                    <Text style={[s.badgeTxt,{ color:statusColor(selectedHistReq.status), fontSize:14, paddingHorizontal:16, paddingVertical:6 }]}>
                      {selectedHistReq.status}
                    </Text>
                  </View>
                </View>
                {[
                  { icon:'calendar',         label:'Date',          val: selectedHistReq.date },
                  { icon:'time',             label:'Time Slot',     val: `${selectedHistReq.f_time} – ${selectedHistReq.t_time}` },
                  { icon:'hourglass',        label:'Total Hours',   val: `${parseFloat(selectedHistReq.total_hours||0).toFixed(1)} hr` },
                  { icon:'checkmark-circle', label:'Approved',      val: `${parseFloat(selectedHistReq.permitted_hours||selectedHistReq.total_hours||0).toFixed(1)} hr` },
                  ...(parseFloat(selectedHistReq.dis_total_hours||0)>0 ? [{ icon:'alert-circle', label:'LOP Hours', val:`${parseFloat(selectedHistReq.dis_total_hours).toFixed(2)} hr` }]:[]),
                  { icon:'document-text',    label:'Reason',        val: selectedHistReq.reason },
                  ...(selectedHistReq.remarks ? [{ icon:'chatbox-ellipses', label:'Remarks', val:selectedHistReq.remarks }]:[]),
                ].map(r => (
                  <View key={r.label} style={s.detailRow}>
                    <View style={s.detailIconBox}><Ionicons name={r.icon as any} size={20} color="#F97316" /></View>
                    <View style={{ flex:1 }}>
                      <Text style={s.detailLabel}>{r.label}</Text>
                      <Text style={s.detailVal}>{r.val}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Approval Action Modal ── */}
      <Modal visible={approvalModalVisible} transparent animationType="slide" onRequestClose={() => setApprovalModalVisible(false)}>
        <View style={s.overlay}>
          <View style={s.approvalModal}>
            <View style={s.approvalModalHead}>
              <Text style={s.approvalModalTitle}>Permission Request</Text>
              <TouchableOpacity onPress={() => setApprovalModalVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>
            {selectedApproval && (
              <ScrollView style={{ padding:20 }} showsVerticalScrollIndicator={false}>
                {/* Status badge */}
                <View style={{ alignItems:'center', marginBottom:16 }}>
                  <View style={[s.badge,{ backgroundColor:statusBgColor(selectedApproval.status) }]}>
                    <Text style={[s.badgeTxt,{ color:statusColor(selectedApproval.status), fontSize:14, paddingHorizontal:16, paddingVertical:6 }]}>
                      {selectedApproval.status}
                    </Text>
                  </View>
                </View>

                {/* Info rows */}
                {[
                  { label:'Employee',  val:`${selectedApproval.emp_name} (${selectedApproval.emp_id})` },
                  { label:'Date',      val: selectedApproval.date },
                  { label:'Time',      val: `${selectedApproval.f_time} – ${selectedApproval.t_time}` },
                  { label:'Duration',  val: `${parseFloat(selectedApproval.total_hours||0).toFixed(1)} hr${parseFloat(selectedApproval.dis_total_hours||0)>0 ? ` (+${parseFloat(selectedApproval.dis_total_hours).toFixed(1)} LOP)`:''}`},
                  { label:'Reason',    val: selectedApproval.reason },
                ].map(r => (
                  <View key={r.label} style={s.editSection}>
                    <Text style={s.editLabel}>{r.label}</Text>
                    <View style={s.editValue}><Text style={s.editValueTxt}>{r.val}</Text></View>
                  </View>
                ))}

                {/* Remarks input */}
                <View style={s.editSection}>
                  <Text style={s.editLabel}>Remarks <Text style={s.req}>*</Text></Text>
                  <TextInput
                    style={[s.editInput, s.editTextarea]}
                    value={remarks}
                    onChangeText={t => setRemarks(t)}
                    placeholder="Enter your remarks..."
                    placeholderTextColor="#9CA3AF"
                    multiline numberOfLines={4}
                    textAlignVertical="top"
                    editable={selectedApproval.status === 'Pending'}
                  />
                </View>

                {/* Action buttons — only for Pending */}
                {selectedApproval.status === 'Pending' && (
                  <View style={s.actionRow}>
                    <TouchableOpacity
                      style={[s.rejectBtn, loading && { opacity:0.5 }]}
                      onPress={() => handleApproveReject('Rejected')}
                      disabled={loading}
                    >
                      <Ionicons name="close-circle-outline" size={20} color="#FFF" />
                      <Text style={s.rejectBtnTxt}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.approveBtn, loading && { opacity:0.5 }]}
                      onPress={() => handleApproveReject('Approved')}
                      disabled={loading}
                    >
                      <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
                      <Text style={s.approveBtnTxt}>Approve</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={{ height:20 }} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Confirm Modal ── */}
      <Modal visible={confirmVisible} transparent animationType="fade" onRequestClose={() => setConfirmVisible(false)}>
        <View style={s.overlay}>
          <View style={s.confirmCard}>
            <Ionicons name="alert-circle" size={48} color="#F97316" style={{ alignSelf:'center', marginBottom:12 }} />
            <Text style={s.confirmTitle}>Confirm Permission Request</Text>
            <View style={s.confirmDetails}>
              {[
                { label:'Date',      val: date },
                { label:'Time',      val: `${fromTime ? formatTimeDisplay(fromTime):''} – ${toTime ? formatTimeDisplay(toTime):''}` },
                { label:'Approved',  val:`${dur.approved} hr`, color:'#10B981' },
                ...(dur.lop > 0 ? [{ label:'LOP', val:`${Math.floor(dur.lop)}h ${Math.round((dur.lop%1)*60)}m`, color:'#EF4444' }]:[]),
                { label:'Reason',    val: reason },
              ].map(r => (
                <View key={r.label} style={s.confirmRow}>
                  <Text style={s.confirmLabel}>{r.label}:</Text>
                  <Text style={[s.confirmVal, (r as any).color ? { color:(r as any).color, fontWeight:'bold' }:{}]}>{r.val}</Text>
                </View>
              ))}
            </View>
            <View style={s.confirmBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setConfirmVisible(false)} disabled={loading}>
                <Text style={s.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.okBtn, loading && { opacity:0.7 }]} onPress={handleSubmit} disabled={loading}>
                <Ionicons name="checkmark" size={20} color="#FFF" />
                <Text style={s.okTxt}>{loading ? 'Submitting…' : 'Confirm'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Calendar Modal ── */}
      <Modal visible={calendarVisible} transparent animationType="slide" onRequestClose={() => setCalendarVisible(false)}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={() => setCalendarVisible(false)}>
          <View style={s.calCard}>
            <View style={s.calHead}>
              <TouchableOpacity onPress={() => changeCalMonth('prev')}><Ionicons name="chevron-back" size={24} color="#F97316" /></TouchableOpacity>
              <Text style={s.calMonth}>
                {['January','February','March','April','May','June','July','August','September','October','November','December'][calMonth]} {calYear}
              </Text>
              <TouchableOpacity onPress={() => changeCalMonth('next')}><Ionicons name="chevron-forward" size={24} color="#F97316" /></TouchableOpacity>
            </View>
            <View style={s.calWeekRow}>
              {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => <Text key={d} style={s.calWeekTxt}>{d}</Text>)}
            </View>
            <View style={s.calDays}>
              {Array.from({ length: firstDayOfMonth(calMonth, calYear) }).map((_,i) => <View key={`e${i}`} style={s.calEmpty} />)}
              {Array.from({ length: daysInMonth(calMonth, calYear) }).map((_,i) => {
                const day = i+1;
                const d   = new Date(calYear, calMonth, day);
                const dis = isDayDisabled(day);
                return (
                  <TouchableOpacity
                    key={day}
                    style={[s.calDay, dis && s.calDayDis, isHoliday(d) && { backgroundColor:'#E5E7EB' }]}
                    onPress={() => { if(dis)return; setDate(formatDateDMY(d)); setCalendarVisible(false); }}
                    disabled={dis}
                  >
                    <Text style={[s.calDayTxt, dis && s.calDayTxtDis]}>{day}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity style={s.calCancelBtn} onPress={() => setCalendarVisible(false)}>
              <Text style={s.calCancelTxt}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <PremiumLoader visible={loading} />
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container:    { flex:1, backgroundColor:'#F8FAFC', paddingTop: Platform.OS==='android'?(StatusBar.currentHeight||0)+15:0 },
  header:       { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingHorizontal:width*.05, paddingVertical:height*.02, backgroundColor:'#FFF', borderBottomWidth:1, borderBottomColor:'#F3F4F6' },
  backBtn:      { width:40, height:40, borderRadius:12, backgroundColor:'#F3F4F6', justifyContent:'center', alignItems:'center' },
  headerTitle:  { fontSize:width*.048, fontWeight:'bold', color:'#1F2937' },

  tabs:         { flexDirection:'row', backgroundColor:'#FFF', borderBottomWidth:1, borderBottomColor:'#E5E7EB' },
  tab:          { flex:1, paddingVertical:14, alignItems:'center', borderBottomWidth:2, borderBottomColor:'transparent' },
  tabActive:    { borderBottomColor:'#F97316' },
  tabTxt:       { fontSize:width*.036, fontWeight:'500', color:'#6B7280' },
  tabTxtActive: { color:'#F97316', fontWeight:'700' },

  formScroll:   { flex:1, padding:width*.05 },
  section:      { marginBottom:22 },
  sectionTitle: { fontSize:width*.042, fontWeight:'700', color:'#1F2937', marginBottom:10 },
  req:          { color:'#EF4444' },

  balanceRow:   { flexDirection:'row', gap:12 },
  balanceBox:   { flex:1, backgroundColor:'#FFF', padding:14, borderRadius:12, alignItems:'center', borderWidth:1, borderColor:'#E5E7EB' },
  balanceLabel: { fontSize:12, color:'#6B7280', marginTop:6, marginBottom:4 },
  balanceValue: { fontSize:14, fontWeight:'bold', color:'#1F2937' },

  inputBox:      { flexDirection:'row', alignItems:'center', backgroundColor:'#FFF', paddingHorizontal:14, height:50, borderRadius:12, borderWidth:1, borderColor:'#E5E7EB', gap:10 },
  inputBoxEmpty: { borderStyle:'dashed', backgroundColor:'#F9FAFB' },
  inputTxt:      { flex:1, fontSize:15, color:'#1F2937', fontWeight:'500' },
  placeholder:   { color:'#9CA3AF', fontWeight:'400' },
  timeRow:       { flexDirection:'row', gap:12 },
  timeLabel:     { fontSize:12, color:'#6B7280', fontWeight:'500', marginBottom:8 },

  durCard:       { backgroundColor:'#F0F9FF', borderRadius:14, padding:16, borderWidth:1, borderColor:'#BAE6FD' },
  durHeader:     { flexDirection:'row', alignItems:'center', gap:8, marginBottom:12, borderBottomWidth:1, borderBottomColor:'#E0F2FE', paddingBottom:10 },
  durHeaderTxt:  { fontSize:14, fontWeight:'bold', color:'#0369A1' },
  durRow:        { flexDirection:'row', justifyContent:'space-between', marginBottom:8 },
  durLabel:      { fontSize:13, color:'#475569' },
  durVal:        { fontSize:13, fontWeight:'600', color:'#0F172A' },

  reasonInput:   { backgroundColor:'#FFF', padding:14, borderRadius:12, borderWidth:1, borderColor:'#E5E7EB', fontSize:14, color:'#1F2937', minHeight:100, textAlignVertical:'top' },

  submitContainer:{ padding:width*.05, backgroundColor:'#FFF', borderTopWidth:1, borderTopColor:'#E5E7EB' },
  submitBtn:     { flexDirection:'row', backgroundColor:'#F97316', padding:16, borderRadius:12, alignItems:'center', justifyContent:'center', gap:10 },
  submitTxt:     { fontSize:16, fontWeight:'700', color:'#FFF' },
  limitBox:      { flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8, backgroundColor:'#FEE2E2', padding:12, borderRadius:10 },
  limitTxt:      { color:'#EF4444', fontWeight:'bold', fontSize:14 },

  tabContent:    { flex:1, padding:width*.05 },
  empty:         { alignItems:'center', paddingTop:80 },
  emptyTxt:      { fontSize:16, color:'#9CA3AF', marginTop:12 },

  histCard:      { backgroundColor:'#FFF', padding:16, borderRadius:16, marginBottom:12, borderWidth:1, borderColor:'#F1F5F9' },
  histHead:      { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:10 },
  histDateBox:   { flexDirection:'row', alignItems:'center', gap:6, backgroundColor:'#F8FAFC', paddingHorizontal:8, paddingVertical:4, borderRadius:8 },
  histDate:      { fontSize:13, fontWeight:'600', color:'#64748B' },
  badge:         { paddingHorizontal:12, paddingVertical:4, borderRadius:12 },
  badgeTxt:      { fontSize:12, fontWeight:'700' },
  histRow:       { flexDirection:'row', alignItems:'center', gap:8, marginBottom:6 },
  histVal:       { fontSize:14, color:'#334155', fontWeight:'500' },
  histReason:    { fontSize:12, color:'#64748B', marginTop:4 },
  histFoot:      { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginTop:10, paddingTop:8, borderTopWidth:1, borderTopColor:'#F1F5F9' },
  tapHint:       { fontSize:12, color:'#94A3B8' },

  searchBox:     { flexDirection:'row', alignItems:'center', backgroundColor:'#FFF', borderRadius:12, paddingHorizontal:14, marginBottom:14, borderWidth:1, borderColor:'#E5E7EB', height:48, gap:8 },
  searchInput:   { flex:1, height:'100%', color:'#1F2937', fontSize:14 },
  filterScroll:  { marginBottom:14, maxHeight:40 },
  filterBtn:     { paddingHorizontal:16, paddingVertical:8, borderRadius:20, backgroundColor:'#FFF', borderWidth:1, borderColor:'#E5E7EB', marginRight:8 },
  filterBtnActive:{ backgroundColor:'#F97316', borderColor:'#F97316' },
  filterTxt:     { fontSize:13, color:'#6B7280', fontWeight:'500' },
  filterTxtActive:{ color:'#FFF' },

  approvalCard:  { backgroundColor:'#FFF', padding:16, borderRadius:14, marginBottom:12, borderWidth:1, borderColor:'#E5E7EB' },
  approvalCardHL:{ borderWidth:2, borderColor:'#F97316', backgroundColor:'#FFF7ED' },
  approvalHead:  { flexDirection:'row', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 },
  approvalName:  { fontSize:16, fontWeight:'bold', color:'#1F2937' },
  approvalEmpId: { fontSize:12, color:'#6B7280', marginTop:2 },
  approvalDetail:{ flexDirection:'row', marginBottom:5 },
  approvalLabel: { width:80, fontSize:13, color:'#6B7280' },
  approvalVal:   { flex:1, fontSize:13, color:'#1F2937' },

  // Time Picker
  tpOverlay:     { flex:1, backgroundColor:'rgba(0,0,0,0.5)', justifyContent:'flex-end' },
  tpSheet:       { backgroundColor:'#FFF', borderTopLeftRadius:24, borderTopRightRadius:24, paddingBottom:Platform.OS==='ios'?34:20 },
  tpHeader:      { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingHorizontal:24, paddingVertical:20, borderBottomWidth:1, borderBottomColor:'#F3F4F6' },
  tpTitle:       { fontSize:20, fontWeight:'bold', color:'#1F2937' },
  tpDisplay:     { alignItems:'center', paddingVertical:24, backgroundColor:'#F8FAFC', marginHorizontal:24, marginTop:16, borderRadius:16 },
  tpDisplayTxt:  { fontSize:30, fontWeight:'bold', color:'#F97316', letterSpacing:1 },
  tpControls:    { flexDirection:'row', paddingHorizontal:24, paddingVertical:20, gap:12 },
  tpCol:         { flex:1, alignItems:'center' },
  tpColLabel:    { fontSize:13, fontWeight:'600', color:'#6B7280', marginBottom:10 },
  tpBtn:         { padding:8, backgroundColor:'#F3F4F6', borderRadius:8 },
  tpValBox:      { paddingVertical:12, paddingHorizontal:10, backgroundColor:'#FFF', borderWidth:1, borderColor:'#E5E7EB', borderRadius:8, marginVertical:8, width:'100%', alignItems:'center' },
  tpVal:         { fontSize:18, fontWeight:'bold', color:'#1F2937' },
  tpPeriod:      { gap:8, width:'100%' },
  tpPeriodBtn:   { paddingVertical:12, backgroundColor:'#F9FAFB', borderRadius:8, borderWidth:1, borderColor:'#E5E7EB', alignItems:'center' },
  tpPeriodBtnSel:{ backgroundColor:'#F97316', borderColor:'#F97316' },
  tpPeriodTxt:   { fontSize:14, fontWeight:'600', color:'#1F2937' },
  tpPeriodTxtSel:{ color:'#FFF' },
  tpConfirmBtn:  { backgroundColor:'#F97316', marginHorizontal:24, marginTop:8, paddingVertical:16, borderRadius:12, alignItems:'center' },
  tpConfirmTxt:  { fontSize:16, fontWeight:'600', color:'#FFF' },

  // Modals
  overlay:       { flex:1, backgroundColor:'rgba(0,0,0,0.55)', justifyContent:'center', alignItems:'center', padding:20 },
  confirmCard:   { backgroundColor:'#FFF', borderRadius:20, padding:24, width:'100%' },
  confirmTitle:  { fontSize:19, fontWeight:'bold', color:'#1F2937', textAlign:'center', marginBottom:16 },
  confirmDetails:{ backgroundColor:'#F8FAFC', borderRadius:12, padding:14, marginBottom:20 },
  confirmRow:    { flexDirection:'row', marginBottom:10, gap:8 },
  confirmLabel:  { fontSize:14, color:'#64748B', width:70 },
  confirmVal:    { flex:1, fontSize:14, color:'#1F2937', fontWeight:'500' },
  confirmBtns:   { flexDirection:'row', gap:12 },
  cancelBtn:     { flex:1, padding:14, borderRadius:12, backgroundColor:'#F1F5F9', alignItems:'center' },
  cancelTxt:     { fontSize:16, fontWeight:'600', color:'#64748B' },
  okBtn:         { flex:1, flexDirection:'row', gap:8, padding:14, borderRadius:12, backgroundColor:'#F97316', alignItems:'center', justifyContent:'center' },
  okTxt:         { fontSize:16, fontWeight:'600', color:'#FFF' },

  detailCard:    { backgroundColor:'#FFF', borderRadius:20, padding:20, width:'100%', maxHeight:'85%' },
  detailHead:    { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:14, paddingBottom:12, borderBottomWidth:1, borderBottomColor:'#E5E7EB' },
  detailTitle:   { fontSize:18, fontWeight:'bold', color:'#1F2937' },
  detailRow:     { flexDirection:'row', marginBottom:16 },
  detailIconBox: { width:40, height:40, borderRadius:10, backgroundColor:'#FFF7ED', alignItems:'center', justifyContent:'center', marginRight:12 },
  detailLabel:   { fontSize:12, color:'#64748B', marginBottom:4 },
  detailVal:     { fontSize:15, color:'#1F2937', fontWeight:'500' },
  closeDetailBtn:{ backgroundColor:'#F1F5F9', padding:14, borderRadius:12, alignItems:'center', marginTop:10 },
  closeDetailTxt:{ fontSize:16, fontWeight:'600', color:'#475569' },

  approvalModal:     { backgroundColor:'#FFF', borderRadius:20, width:'100%', maxHeight:'90%' },
  approvalModalHead: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingHorizontal:20, paddingVertical:16, borderBottomWidth:1, borderBottomColor:'#E5E7EB' },
  approvalModalTitle:{ fontSize:18, fontWeight:'bold', color:'#1F2937' },
  editSection:   { marginBottom:16 },
  editLabel:     { fontSize:14, fontWeight:'600', color:'#1F2937', marginBottom:8 },
  editValue:     { backgroundColor:'#F8FAFC', padding:12, borderRadius:10, borderWidth:1, borderColor:'#E5E7EB' },
  editValueTxt:  { fontSize:14, color:'#475569' },
  editInput:     { backgroundColor:'#F8FAFC', padding:12, borderRadius:10, borderWidth:1, borderColor:'#E5E7EB', fontSize:14, color:'#1F2937' },
  editTextarea:  { minHeight:80, textAlignVertical:'top' },
  actionRow:     { flexDirection:'row', gap:12, marginTop:20 },
  rejectBtn:     { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8, padding:16, borderRadius:12, backgroundColor:'#EF4444' },
  rejectBtnTxt:  { fontSize:16, fontWeight:'600', color:'#FFF' },
  approveBtn:    { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8, padding:16, borderRadius:12, backgroundColor:'#10B981' },
  approveBtnTxt: { fontSize:16, fontWeight:'600', color:'#FFF' },

  calCard:       { backgroundColor:'#FFF', borderRadius:20, padding:20, width:'92%', maxWidth:420 },
  calHead:       { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:16, paddingBottom:14, borderBottomWidth:1, borderBottomColor:'#E5E7EB' },
  calMonth:      { fontSize:17, fontWeight:'bold', color:'#1F2937' },
  calWeekRow:    { flexDirection:'row', marginBottom:8 },
  calWeekTxt:    { width:'13%', textAlign:'center', fontSize:12, fontWeight:'600', color:'#6B7280', margin:2 },
  calDays:       { flexDirection:'row', flexWrap:'wrap' },
  calEmpty:      { width:'13%', height:44, margin:2 },
  calDay:        { width:'13%', height:44, margin:2, justifyContent:'center', alignItems:'center', borderRadius:8, backgroundColor:'#F3F4F6' },
  calDayDis:     { opacity:0.35 },
  calDayTxt:     { fontSize:14, color:'#1F2937', fontWeight:'500' },
  calDayTxtDis:  { color:'#D1D5DB' },
  calCancelBtn:  { backgroundColor:'#F3F4F6', padding:14, borderRadius:12, alignItems:'center', marginTop:14 },
  calCancelTxt:  { fontSize:16, fontWeight:'600', color:'#1F2937' },
});