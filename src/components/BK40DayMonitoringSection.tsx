import React, { useState, useEffect, useMemo } from 'react';
import { User, Student, ClassRoom, AttendanceRecord, BKNote, WaliKelasReferral, BK40DayMonitoring, BKMonitoringLog, BKMonitoringStatus } from '../types';
import { apiService } from '../services/apiService';
import { getTodayWibDate } from '../utils/studentAuthHelper';
import {
  HeartHandshake, Clock, Calendar, CheckCircle2, AlertTriangle,
  PlusCircle, Search, Filter, Eye, Printer, FileText, Send,
  UserCheck, ShieldCheck, Check, X, RefreshCw, ChevronDown, ChevronRight,
  BookOpen, ArrowRight, MessageSquare, Award, ScrollText, AlertCircle
} from 'lucide-react';

interface BK40DayMonitoringSectionProps {
  user: User;
  students: Student[];
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  onRefreshData?: () => void;
  onNavigateToLetters?: (student: Student | null, letterType?: any) => void;
}

export const BK40DayMonitoringSection: React.FC<BK40DayMonitoringSectionProps> = ({
  user,
  students,
  classes,
  attendanceRecords,
  onRefreshData,
  onNavigateToLetters
}) => {
  // Main Subtabs: 'active' | 'inbox' | 'archive'
  const [subTab, setSubTab] = useState<'active' | 'inbox' | 'archive'>('active');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');

  // Referrals & Monitorings Data
  const [referrals, setReferrals] = useState<WaliKelasReferral[]>([]);
  const [monitorings, setMonitorings] = useState<BK40DayMonitoring[]>([]);
  const [loading, setLoading] = useState(false);

  // Modal 1: Activate 40-Day Monitoring Modal
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);
  const [targetReferral, setTargetReferral] = useState<WaliKelasReferral | null>(null);
  const [startDate, setStartDate] = useState(() => getTodayWibDate());
  const [counselorName, setCounselorName] = useState(() => user.name || 'Ibu Rahmawati, S.Psi');
  const [targetGoals, setTargetGoals] = useState<string[]>([
    'Hadir di madrasah sebelum pukul 07:00 WIB setiap hari sekolah',
    'Nol (0) Alpa selama masa kontrak pemantauan 40 hari',
    'Wajib lapor presensi pagi ke ruang BK setiap hari Senin & Kamis',
    'Mengikuti seluruh jam pelajaran KBM hingga waktu pulang 14:00 WIB'
  ]);
  const [newGoalInput, setNewGoalInput] = useState('');
  const [initialLogNote, setInitialLogNote] = useState('Penerimaan rujukan dari wali kelas dan pembukaan resmi program pemantauan 40 hari.');
  const [activating, setActivating] = useState(false);

  // Modal 2: Add Daily Log Modal
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [selectedMonitoringForLog, setSelectedMonitoringForLog] = useState<BK40DayMonitoring | null>(null);
  const [logDate, setLogDate] = useState(() => getTodayWibDate());
  const [logCategory, setLogCategory] = useState<BKMonitoringLog['category']>('Absensi / Presensi');
  const [logCondition, setLogCondition] = useState<BKMonitoringLog['studentCondition']>('Membaik');
  const [logNote, setLogNote] = useState('');
  const [addingLog, setAddingLog] = useState(false);

  // Modal 3: View Full Timeline & Logs Modal
  const [viewingMonitoringTimeline, setViewingMonitoringTimeline] = useState<BK40DayMonitoring | null>(null);

  // Modal 4: Complete/Evaluate Program Modal
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [selectedMonitoringToComplete, setSelectedMonitoringToComplete] = useState<BK40DayMonitoring | null>(null);
  const [completionStatus, setCompletionStatus] = useState<BKMonitoringStatus>('Berhasil / Lulus');
  const [finalEvaluationText, setFinalEvaluationText] = useState('');
  const [completing, setCompleting] = useState(false);

  // Fetch all referrals and 40-day monitorings
  const loadData = async () => {
    setLoading(true);
    try {
      const refRes = await apiService.getWaliReferrals();
      if (refRes.success && refRes.referrals) {
        setReferrals(refRes.referrals);
      }
      const monRes = await apiService.getBK40DayMonitorings();
      if (monRes.success && monRes.monitorings) {
        setMonitorings(monRes.monitorings);
      }
    } catch (err) {
      console.error('Failed to load BK 40-day monitoring data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Compute calculated end date for start date + 40 days
  const calculatedEndDate = useMemo(() => {
    try {
      const d = new Date(startDate);
      d.setDate(d.getDate() + 40);
      return d.toISOString().split('T')[0];
    } catch {
      return '';
    }
  }, [startDate]);

  // Pending referrals in inbox
  const inboxReferrals = useMemo(() => {
    return referrals.filter(r => r.status === 'Menunggu Tindak Lanjut BK');
  }, [referrals]);

  // Active monitorings
  const activeMonitorings = useMemo(() => {
    return monitorings.filter(m => m.status === 'Aktif');
  }, [monitorings]);

  // Completed monitorings
  const completedMonitorings = useMemo(() => {
    return monitorings.filter(m => m.status === 'Berhasil / Lulus' || m.status === 'Perlu Panggilan Ortu / SP');
  }, [monitorings]);

  // Filtered active monitorings
  const filteredActiveMonitorings = useMemo(() => {
    return activeMonitorings.filter(m => {
      if (classFilter !== 'all' && m.classId !== classFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = m.studentName.toLowerCase().includes(q);
        const matchNisn = m.nisn.includes(q);
        const matchClass = m.className.toLowerCase().includes(q);
        const matchWali = m.waliKelasName.toLowerCase().includes(q);
        if (!matchName && !matchNisn && !matchClass && !matchWali) return false;
      }
      return true;
    });
  }, [activeMonitorings, classFilter, searchQuery]);

  // Open modal to activate 40-day monitoring for a referral
  const handleOpenActivateModal = (ref: WaliKelasReferral) => {
    setTargetReferral(ref);
    setStartDate(getTodayWibDate());
    setCounselorName(user.name || 'Ibu Rahmawati, S.Psi');
    setTargetGoals([
      'Hadir di madrasah sebelum pukul 07:00 WIB setiap hari sekolah',
      'Nol (0) Alpa selama masa kontrak pemantauan 40 hari',
      'Wajib lapor presensi pagi ke ruang BK setiap hari Senin & Kamis',
      'Mengikuti seluruh jam pelajaran KBM hingga waktu pulang 14:00 WIB'
    ]);
    setInitialLogNote(`Penerimaan rujukan dari Wali Kelas ${ref.waliKelasName} dan pembukaan resmi program pemantauan 40 hari.`);
    setIsActivateModalOpen(true);
  };

  // Submit activating 40-day monitoring
  const handleActivateMonitoring = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetReferral) return;

    setActivating(true);
    try {
      const res = await apiService.startBK40DayMonitoring({
        referralId: targetReferral.id,
        studentId: targetReferral.studentId,
        studentName: targetReferral.studentName,
        nisn: targetReferral.nisn,
        classId: targetReferral.classId,
        className: targetReferral.className,
        waliKelasId: targetReferral.waliKelasId,
        waliKelasName: targetReferral.waliKelasName,
        counselorName,
        startDate,
        endDate: calculatedEndDate,
        totalDays: 40,
        targetGoals,
        logs: [
          {
            id: `log-${Date.now()}`,
            date: startDate,
            dayNumber: 1,
            counselorName,
            category: 'Konseling Tatap Muka',
            note: initialLogNote,
            studentCondition: 'Membaik',
            verifiedAttendance: 'Hadir'
          }
        ]
      });

      if (res.success) {
        setIsActivateModalOpen(false);
        setTargetReferral(null);
        await loadData();
        setSubTab('active');
        if (onRefreshData) onRefreshData();
      } else {
        alert(res.error || 'Gagal mengaktifkan program pemantauan.');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan sistem.');
    } finally {
      setActivating(false);
    }
  };

  // Open modal to add log entry
  const handleOpenLogModal = (mon: BK40DayMonitoring) => {
    setSelectedMonitoringForLog(mon);
    setLogDate(getTodayWibDate());
    setLogCategory('Absensi / Presensi');
    setLogCondition('Membaik');
    setLogNote('');
    setIsLogModalOpen(true);
  };

  // Submit add daily log
  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMonitoringForLog || !logNote.trim()) return;

    setAddingLog(true);
    try {
      const nextDayNumber = (selectedMonitoringForLog.logs.length || 0) + 1;
      const res = await apiService.addBKMonitoringLog(selectedMonitoringForLog.id, {
        date: logDate,
        dayNumber: nextDayNumber,
        counselorName: user.name || selectedMonitoringForLog.counselorName,
        category: logCategory,
        note: logNote,
        studentCondition: logCondition
      });

      if (res.success) {
        setIsLogModalOpen(false);
        setSelectedMonitoringForLog(null);
        setLogNote('');
        await loadData();
      } else {
        alert(res.error || 'Gagal menambahkan log.');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan sistem.');
    } finally {
      setAddingLog(false);
    }
  };

  // Open Complete Program Modal
  const handleOpenCompleteModal = (mon: BK40DayMonitoring) => {
    setSelectedMonitoringToComplete(mon);
    setCompletionStatus('Berhasil / Lulus');
    setFinalEvaluationText('Siswa menunjukkan peningkatan disiplin kehadiran yang signifikan selama masa pemantauan 40 hari. Target kehadiran tercapai dengan baik.');
    setIsCompleteModalOpen(true);
  };

  // Submit completion
  const handleCompleteProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMonitoringToComplete) return;

    setCompleting(true);
    try {
      const res = await apiService.updateBKMonitoringStatus(
        selectedMonitoringToComplete.id,
        completionStatus,
        finalEvaluationText
      );

      if (res.success) {
        setIsCompleteModalOpen(false);
        setSelectedMonitoringToComplete(null);
        await loadData();
      } else {
        alert(res.error || 'Gagal memperbarui status program.');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan sistem.');
    } finally {
      setCompleting(false);
    }
  };

  // Calculate live attendance for a student during their 40-day window
  const getAttendanceDuringMonitoring = (mon: BK40DayMonitoring) => {
    const sId = (mon.studentId || '').trim();
    const sNisn = (mon.nisn || '').trim();

    const filtered = attendanceRecords.filter(r => {
      const rId = (r.studentId || '').trim();
      const rNisn = (r.nisn || '').trim();
      const isMatch = (sId && rId === sId) || (sNisn && rNisn === sNisn);
      if (!isMatch) return false;
      return r.date >= mon.startDate && r.date <= mon.endDate;
    });

    const hadir = filtered.filter(r => r.status === 'Hadir').length;
    const sakit = filtered.filter(r => r.status === 'Sakit').length;
    const izin = filtered.filter(r => r.status === 'Izin').length;
    const alpa = filtered.filter(r => r.status === 'Alpa').length;

    return { hadir, sakit, izin, alpa, total: filtered.length };
  };

  // Calculate day progress
  const getProgressStats = (mon: BK40DayMonitoring) => {
    const start = new Date(mon.startDate).getTime();
    const now = new Date().getTime();
    const diffDays = Math.max(1, Math.min(40, Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1));
    const currentDay = Math.max(diffDays, mon.logs.length || 1);
    const percent = Math.min(100, Math.round((currentDay / 40) * 100));
    const remainingDays = Math.max(0, 40 - currentDay);

    return { currentDay, percent, remainingDays };
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-teal-950 via-emerald-950 to-slate-900 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden border border-teal-800">
        <div className="absolute right-0 top-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-wrap justify-between items-center gap-4 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold text-teal-300 uppercase tracking-widest bg-teal-950/90 px-3 py-1 rounded-full border border-teal-700/80 inline-flex items-center gap-1.5 shadow-2xs">
                <Clock className="w-3.5 h-3.5 text-teal-400" /> PROGRAM MONITORING & PEMBINAAN 40 HARI
              </span>
              <span className="text-[10px] font-extrabold text-amber-300 uppercase bg-amber-950/80 px-2.5 py-0.5 rounded-full border border-amber-700">
                KOLABORASI WALI KELAS & BK
              </span>
            </div>

            <h2 className="text-2xl font-black mt-2 tracking-tight">
              Sistem Pemantauan 40 Hari Siswa Rujukan
            </h2>
            <p className="text-xs text-teal-200/90 mt-1 font-medium">
              Layanan Bimbingan Konseling • Penanganan Terstruktur Kedisiplinan & Presensi Siswa SMA Islam Ra'iyatul Husnan
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="p-2.5 bg-teal-900/80 hover:bg-teal-800 text-teal-100 rounded-2xl border border-teal-700 transition-all cursor-pointer"
            title="Segarkan Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-teal-800/80">
          <div
            onClick={() => setSubTab('inbox')}
            className="bg-teal-950/60 p-3.5 rounded-2xl border border-teal-700/60 flex items-center gap-3 cursor-pointer hover:bg-teal-900/50 transition-all"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${
              inboxReferrals.length > 0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse' : 'bg-teal-800/40 text-teal-300'
            }`}>
              {inboxReferrals.length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-amber-200/90">Rujukan Masuk (Inbox)</p>
              <p className="text-sm font-black text-amber-300">{inboxReferrals.length} Siswa</p>
            </div>
          </div>

          <div
            onClick={() => setSubTab('active')}
            className="bg-teal-950/60 p-3.5 rounded-2xl border border-teal-700/60 flex items-center gap-3 cursor-pointer hover:bg-teal-900/50 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-600/30 text-teal-300 flex items-center justify-center font-black border border-teal-600/40">
              {activeMonitorings.length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-teal-200/90">Sedang Monitoring 40 Hari</p>
              <p className="text-sm font-black text-white">{activeMonitorings.length} Siswa</p>
            </div>
          </div>

          <div
            onClick={() => setSubTab('archive')}
            className="bg-teal-950/60 p-3.5 rounded-2xl border border-teal-700/60 flex items-center gap-3 cursor-pointer hover:bg-teal-900/50 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-600/30 text-emerald-300 flex items-center justify-center font-black border border-emerald-600/40">
              {completedMonitorings.filter(m => m.status === 'Berhasil / Lulus').length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-emerald-300/90">Lulus / Disiplin Membaik</p>
              <p className="text-sm font-black text-emerald-300">
                {completedMonitorings.filter(m => m.status === 'Berhasil / Lulus').length} Siswa
              </p>
            </div>
          </div>

          <div
            onClick={() => setSubTab('archive')}
            className="bg-teal-950/60 p-3.5 rounded-2xl border border-teal-700/60 flex items-center gap-3 cursor-pointer hover:bg-teal-900/50 transition-all"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center font-black border border-rose-500/40">
              {completedMonitorings.filter(m => m.status === 'Perlu Panggilan Ortu / SP').length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-rose-200/90">Perlu SP / Panggilan Ortu</p>
              <p className="text-sm font-black text-rose-300">
                {completedMonitorings.filter(m => m.status === 'Perlu Panggilan Ortu / SP').length} Siswa
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200 bg-slate-50/80 p-2 overflow-x-auto gap-2">
          <button
            onClick={() => setSubTab('active')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-2xl transition-all cursor-pointer ${
              subTab === 'active'
                ? 'bg-amber-400 text-slate-950 shadow-sm border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Clock className="w-4 h-4 text-emerald-800" />
            Pemantauan Aktif 40 Hari ({activeMonitorings.length})
          </button>

          <button
            onClick={() => setSubTab('inbox')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-2xl transition-all cursor-pointer ${
              subTab === 'inbox'
                ? 'bg-amber-400 text-slate-950 shadow-sm border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Send className="w-4 h-4 text-emerald-800" />
            Kotak Masuk Rujukan Wali Kelas ({inboxReferrals.length})
            {inboxReferrals.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping"></span>
            )}
          </button>

          <button
            onClick={() => setSubTab('archive')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-2xl transition-all cursor-pointer ${
              subTab === 'archive'
                ? 'bg-amber-400 text-slate-950 shadow-sm border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Award className="w-4 h-4 text-emerald-800" />
            Riwayat & Arsip Selesai ({completedMonitorings.length})
          </button>
        </div>

        {/* SUBTAB 1: PEMANTAUAN AKTIF 40 HARI */}
        {subTab === 'active' && (
          <div className="p-6 space-y-5">
            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari siswa dalam pemantauan (Nama / NISN / Rombel)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Kelas:</span>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-hidden"
                >
                  <option value="all">Semua Rombel</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* List Active 40-Day Cards */}
            {filteredActiveMonitorings.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-10 text-center space-y-3">
                <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-full flex items-center justify-center mx-auto">
                  <Clock className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  {activeMonitorings.length === 0
                    ? 'Saat ini belum ada siswa dalam program pemantauan 40 hari.'
                    : 'Tidak ada data siswa yang cocok dengan filter pencarian.'}
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {inboxReferrals.length > 0
                    ? `Terdapat ${inboxReferrals.length} rujukan siswa dari wali kelas di tab "Kotak Masuk" yang siap diaktifkan program pemantauan 40 harinya.`
                    : 'Siswa yang dikirim oleh Wali Kelas akan muncul di sini setelah program pemantauan 40 hari diaktifkan.'}
                </p>
                {inboxReferrals.length > 0 && (
                  <button
                    onClick={() => setSubTab('inbox')}
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5"
                  >
                    Buka Kotak Masuk Rujukan ({inboxReferrals.length})
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredActiveMonitorings.map(mon => {
                  const progress = getProgressStats(mon);
                  const att = getAttendanceDuringMonitoring(mon);
                  const studentObj = students.find(s => s.id === mon.studentId || s.nisn === mon.nisn);

                  return (
                    <div
                      key={mon.id}
                      className="bg-white rounded-3xl border border-teal-200/80 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4"
                    >
                      {/* Top student details */}
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-800 font-black text-sm flex items-center justify-center border border-teal-200 shrink-0 shadow-2xs">
                              {mon.studentName.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-extrabold text-slate-900 text-sm">{mon.studentName}</h4>
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300">
                                  {mon.className}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                                NISN: <strong>{mon.nisn}</strong> • Wali Kelas: <strong>{mon.waliKelasName}</strong>
                              </p>
                            </div>
                          </div>

                          <span className="text-[10px] font-black bg-teal-800 text-white px-2.5 py-1 rounded-full uppercase shrink-0">
                            HARI KE-{progress.currentDay} / 40
                          </span>
                        </div>

                        {/* 40-Day Progress Bar */}
                        <div className="mt-4 bg-teal-50/70 p-3.5 rounded-2xl border border-teal-200/70 space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-teal-950">
                              Periode: {mon.startDate} s/d {mon.endDate}
                            </span>
                            <span className="font-black text-teal-700">
                              Sisa {progress.remainingDays} Hari ({progress.percent}%)
                            </span>
                          </div>
                          <div className="w-full bg-teal-200/70 h-2.5 rounded-full overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-teal-500 to-emerald-600 h-full rounded-full transition-all duration-500"
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-teal-800 font-medium">
                            Konselor Pembimbing: <strong>{mon.counselorName}</strong>
                          </p>
                        </div>

                        {/* Live Attendance during this 40-Day Window */}
                        <div className="mt-3 bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[10px] font-black uppercase text-slate-400">
                              Presensi Selama Masa 40 Hari ({att.total} Hari Terdata)
                            </span>
                            {att.alpa > 0 ? (
                              <span className="text-[10px] font-black text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-rose-600" /> {att.alpa} Alpa Terdeteksi!
                              </span>
                            ) : (
                              <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Disiplin (0 Alpa)
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-4 gap-2 text-center text-xs pt-1">
                            <div className="bg-white p-1.5 rounded-xl border border-slate-200/70">
                              <span className="text-[9px] text-slate-400 uppercase font-bold">Hadir</span>
                              <p className="font-black text-emerald-700">{att.hadir}</p>
                            </div>
                            <div className="bg-white p-1.5 rounded-xl border border-slate-200/70">
                              <span className="text-[9px] text-slate-400 uppercase font-bold">Izin</span>
                              <p className="font-black text-amber-700">{att.izin}</p>
                            </div>
                            <div className="bg-white p-1.5 rounded-xl border border-slate-200/70">
                              <span className="text-[9px] text-slate-400 uppercase font-bold">Sakit</span>
                              <p className="font-black text-amber-700">{att.sakit}</p>
                            </div>
                            <div className="bg-white p-1.5 rounded-xl border border-slate-200/70">
                              <span className="text-[9px] text-slate-400 uppercase font-bold">Alpa</span>
                              <p className="font-black text-rose-700 font-mono">{att.alpa}</p>
                            </div>
                          </div>
                        </div>

                        {/* Recent Log Preview */}
                        <div className="mt-3 text-xs bg-teal-50/50 p-2.5 rounded-xl border border-teal-100 flex items-start justify-between gap-2">
                          <div>
                            <span className="font-extrabold text-teal-900">Log Terbaru: </span>
                            <span className="text-slate-700">
                              {mon.logs.length > 0 ? mon.logs[mon.logs.length - 1].note : 'Belum ada catatan log.'}
                            </span>
                            <span className="text-[10px] text-teal-600 block mt-0.5">
                              Total {mon.logs.length} catatan bimbingan tersimpan
                            </span>
                          </div>
                          <button
                            onClick={() => setViewingMonitoringTimeline(mon)}
                            className="text-[11px] font-bold text-teal-700 hover:text-teal-900 underline shrink-0 cursor-pointer"
                          >
                            Semua Jurnal
                          </button>
                        </div>
                      </div>

                      {/* Bottom Actions */}
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex items-center gap-2">
                          {/* Add Daily Log Button */}
                          <button
                            onClick={() => handleOpenLogModal(mon)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5" /> + Catat Jurnal Hari Ini
                          </button>

                          {/* Complete / Evaluate Program Button */}
                          <button
                            onClick={() => handleOpenCompleteModal(mon)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-xl border border-emerald-300 transition-all cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5 text-emerald-600" /> Selesaikan & Evaluasi
                          </button>
                        </div>

                        {/* If student violates during 40 days, link directly to BK Letter generation */}
                        {att.alpa > 0 && onNavigateToLetters && (
                          <button
                            onClick={() => onNavigateToLetters(studentObj || null, 'panggilan_ortu')}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-[11px] rounded-xl border border-rose-300 transition-all cursor-pointer"
                          >
                            <ScrollText className="w-3.5 h-3.5 text-rose-600" />
                            Terbitkan Surat Panggilan Orang Tua (Integrasi Surat BK)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 2: KOTAK MASUK RUJUKAN WALI KELAS (INBOX) */}
        {subTab === 'inbox' && (
          <div className="p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h4 className="font-extrabold text-slate-800 text-sm">
                  Kotak Masuk Rujukan Siswa dari Wali Kelas ({inboxReferrals.length})
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftar siswa bermasalah yang diajukan oleh guru wali kelas untuk ditindaklanjuti dengan Program Pemantauan 40 Hari oleh BK
                </p>
              </div>
            </div>

            {inboxReferrals.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-slate-700">Kotak Masuk Rujukan Bersih</p>
                <p className="text-[11px] text-slate-400">
                  Tidak ada permohonan rujukan siswa yang belum ditangani. Seluruh rujukan telah diaktifkan ke dalam program monitoring 40 hari.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {inboxReferrals.map(ref => (
                  <div
                    key={ref.id}
                    className="bg-white border-2 border-amber-200 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 font-black text-sm flex items-center justify-center">
                          {ref.studentName.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-black text-slate-900 text-sm">{ref.studentName}</h4>
                            <span className="text-[11px] font-bold text-slate-500 font-mono">({ref.nisn})</span>
                            <span className="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-300">
                              {ref.className}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Wali Kelas Pengirim: <strong>{ref.waliKelasName}</strong> • Tanggal Masuk: {ref.date}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full border border-rose-300">
                          {ref.issueCategory}
                        </span>
                      </div>
                    </div>

                    {/* Attendance breakdown at referral time */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="md:col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Catatan Latar Belakang Wali Kelas:</p>
                        <p className="text-slate-700 leading-relaxed">{ref.notes}</p>
                        <p className="text-[11px] text-slate-500 mt-2">
                          <strong>Usulan Wali Kelas:</strong> {ref.recommendedAction}
                        </p>
                      </div>

                      <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200/80 space-y-1">
                        <p className="text-[10px] font-bold text-amber-900 uppercase">Rekap Ketidakhadiran:</p>
                        <p className="text-xs text-amber-950">
                          • Alpa: <strong className="text-rose-600 font-mono">{ref.attendanceSummary?.alpa || 0} Hari</strong>
                        </p>
                        <p className="text-xs text-amber-950">
                          • Tingkat Kehadiran: <strong>{ref.attendanceSummary?.attendanceRate || 0}%</strong>
                        </p>
                        <p className="text-[11px] text-amber-800">
                          • Hadir: {ref.attendanceSummary?.hadir || 0} • Sakit/Izin: {(ref.attendanceSummary?.sakit || 0) + (ref.attendanceSummary?.izin || 0)}
                        </p>
                      </div>
                    </div>

                    {/* Action: Activate 40-Day Monitoring */}
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => handleOpenActivateModal(ref)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                      >
                        <Clock className="w-4 h-4 text-amber-300" />
                        Terima Rujukan & Mulai Monitoring 40 Hari
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 3: RIWAYAT & ARSIP SELESAI */}
        {subTab === 'archive' && (
          <div className="p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h4 className="font-extrabold text-slate-800 text-sm">
                  Arsip Siswa yang Telah Menyelesaikan Program 40 Hari ({completedMonitorings.length})
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dokumentasi riwayat evaluasi pembinaan dan perkembangan disiplin siswa
                </p>
              </div>
            </div>

            {completedMonitorings.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-600">Belum ada program monitoring yang selesai diarsipkan.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {completedMonitorings.map(mon => (
                  <div
                    key={mon.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="font-black text-slate-900 text-sm">{mon.studentName}</h5>
                          <span className="text-xs text-slate-500 font-mono">({mon.nisn})</span>
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                            {mon.className}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Wali Kelas: <strong>{mon.waliKelasName}</strong> • Konselor BK: <strong>{mon.counselorName}</strong> • Periode: {mon.startDate} s/d {mon.endDate}
                        </p>
                      </div>

                      <span className={`text-[10px] font-black px-3 py-1 rounded-full border ${
                        mon.status === 'Berhasil / Lulus'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-rose-50 text-rose-800 border-rose-300'
                      }`}>
                        {mon.status}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                      <p className="font-bold text-slate-700 uppercase text-[10px]">Evaluasi Akhir Bimbingan BK:</p>
                      <p className="text-slate-800">{mon.finalEvaluation || 'Tidak ada catatan evaluasi khusus.'}</p>
                    </div>

                    <div className="flex justify-between items-center text-xs pt-1">
                      <span className="text-slate-500 text-[11px]">
                        Total {mon.logs.length} Log Jurnal Pembinaan Tersimpan
                      </span>
                      <button
                        onClick={() => setViewingMonitoringTimeline(mon)}
                        className="text-teal-700 hover:text-teal-900 font-bold underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> Buka Lembar Jurnal Lengkap
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL 1: AKTIVASI PROGRAM 40 HARI */}
      {isActivateModalOpen && targetReferral && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-teal-900 to-emerald-900 text-white p-5 flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-teal-300">
                  AKTIVASI PEMANTAUAN 40 HARI BK
                </span>
                <h3 className="text-base font-black mt-0.5">
                  Siswa: {targetReferral.studentName} ({targetReferral.className})
                </h3>
              </div>
              <button
                onClick={() => setIsActivateModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleActivateMonitoring} className="p-6 overflow-y-auto space-y-4">
              {/* Student Summary */}
              <div className="bg-teal-50 border border-teal-200 rounded-2xl p-3.5 text-xs space-y-1">
                <p className="font-extrabold text-teal-950">{targetReferral.studentName} ({targetReferral.nisn})</p>
                <p className="text-teal-800 text-[11px]">
                  Rujukan dari Wali Kelas: <strong>{targetReferral.waliKelasName}</strong> ({targetReferral.issueCategory})
                </p>
                <p className="text-slate-600 text-[11px] italic bg-white/60 p-2 rounded-lg border border-teal-100">
                  "{targetReferral.notes}"
                </p>
              </div>

              {/* Start Date & End Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Mulai Pemantauan:
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Target Berakhir (40 Hari):
                  </label>
                  <input
                    type="date"
                    value={calculatedEndDate}
                    disabled
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Counselor Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Guru BK / Konselor Penanggung Jawab:
                </label>
                <input
                  type="text"
                  value={counselorName}
                  onChange={(e) => setCounselorName(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              {/* Target Goals List */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Target Capaian & Komitmen Disiplin Selama 40 Hari:
                </label>
                <div className="space-y-1.5 mb-2">
                  {targetGoals.map((g, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200 text-xs">
                      <span className="text-slate-700">{idx + 1}. {g}</span>
                      <button
                        type="button"
                        onClick={() => setTargetGoals(targetGoals.filter((_, i) => i !== idx))}
                        className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGoalInput}
                    onChange={(e) => setNewGoalInput(e.target.value)}
                    placeholder="Tambah target komitmen siswa..."
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newGoalInput.trim()) {
                        setTargetGoals([...targetGoals, newGoalInput.trim()]);
                        setNewGoalInput('');
                      }
                    }}
                    className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Tambah
                  </button>
                </div>
              </div>

              {/* Initial Log Note */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Pembukaan Hari ke-1:
                </label>
                <textarea
                  rows={2}
                  value={initialLogNote}
                  onChange={(e) => setInitialLogNote(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsActivateModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={activating}
                  className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                >
                  {activating ? 'Mengaktifkan...' : 'Aktivasi Pemantauan 40 Hari'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CATAT JURNAL HARIAN PEMANTAUAN */}
      {isLogModalOpen && selectedMonitoringForLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-teal-900 to-slate-900 text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-teal-300">
                  CATAT JURNAL PEMANTAUAN 40 HARI
                </span>
                <h3 className="text-base font-black mt-0.5">
                  {selectedMonitoringForLog.studentName} ({selectedMonitoringForLog.className})
                </h3>
              </div>
              <button
                onClick={() => setIsLogModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddLog} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tanggal Evaluasi:
                  </label>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kategori Evaluasi:
                  </label>
                  <select
                    value={logCategory}
                    onChange={(e) => setLogCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden"
                  >
                    <option value="Absensi / Presensi">Absensi / Presensi</option>
                    <option value="Konseling Tatap Muka">Konseling Tatap Muka</option>
                    <option value="Pemantauan Kelas">Pemantauan Kelas</option>
                    <option value="Komunikasi Ortu">Komunikasi Ortu</option>
                    <option value="Evaluasi Perilaku">Evaluasi Perilaku</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kondisi / Perkembangan Siswa Hari Ini:
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Sangat Baik', 'Membaik', 'Perlu Perhatian', 'Melanggar'] as const).map(cond => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => setLogCondition(cond)}
                      className={`p-2 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer text-center ${
                        logCondition === cond
                          ? cond === 'Sangat Baik'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : cond === 'Membaik'
                            ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                            : cond === 'Perlu Perhatian'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                            : 'bg-rose-600 text-white border-rose-600 shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cond}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Bimbingan / Pengamatan:
                </label>
                <textarea
                  rows={3}
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  required
                  placeholder="Contoh: Siswa hadir jam 06:50 WIB dan menyerahkan tugas KBM tepat waktu..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addingLog}
                  className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                >
                  {addingLog ? 'Menyimpan...' : 'Simpan Catatan Jurnal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: TIMELINE LENGKAP JURNAL 40 HARI */}
      {viewingMonitoringTimeline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-teal-900 to-slate-900 text-white p-5 flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-teal-300">
                  DOKUMENTASI JURNAL PEMANTAUAN 40 HARI
                </span>
                <h3 className="text-base font-black mt-0.5">
                  {viewingMonitoringTimeline.studentName} ({viewingMonitoringTimeline.className})
                </h3>
              </div>
              <button
                onClick={() => setViewingMonitoringTimeline(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 text-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-extrabold text-teal-950">
                    Periode: {viewingMonitoringTimeline.startDate} s/d {viewingMonitoringTimeline.endDate}
                  </span>
                  <span className="bg-teal-800 text-white font-black text-[10px] px-2.5 py-0.5 rounded-full">
                    {viewingMonitoringTimeline.status}
                  </span>
                </div>
                <p className="text-teal-800">
                  Wali Kelas: <strong>{viewingMonitoringTimeline.waliKelasName}</strong> • Konselor BK: <strong>{viewingMonitoringTimeline.counselorName}</strong>
                </p>
              </div>

              {/* Timeline Items */}
              <div className="space-y-3">
                <h5 className="font-extrabold text-slate-800 text-xs">
                  Riwayat Jurnal Harian ({viewingMonitoringTimeline.logs.length} Catatan):
                </h5>

                {viewingMonitoringTimeline.logs.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-6 bg-slate-50 rounded-xl text-center">
                    Belum ada log jurnal yang dicatat.
                  </p>
                ) : (
                  <div className="space-y-2.5 border-l-2 border-teal-400 ml-3 pl-4">
                    {viewingMonitoringTimeline.logs.map(log => (
                      <div key={log.id} className="relative bg-white border border-slate-200 rounded-xl p-3.5 text-xs space-y-1.5 shadow-2xs">
                        <div className="absolute -left-[23px] top-4 w-3 h-3 bg-teal-600 rounded-full border-2 border-white" />
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-black text-teal-900">
                            Hari ke-{log.dayNumber} • {log.date}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] ${
                            log.studentCondition === 'Sangat Baik'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.studentCondition === 'Membaik'
                              ? 'bg-teal-100 text-teal-800'
                              : log.studentCondition === 'Perlu Perhatian'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {log.studentCondition}
                          </span>
                        </div>
                        <p className="text-slate-800 text-xs">{log.note}</p>
                        <p className="text-[10px] text-slate-400">
                          Kategori: {log.category} • Dicatat oleh: {log.counselorName}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                onClick={() => setViewingMonitoringTimeline(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: EVALUASI & SELESAIKAN PROGRAM PEMANTAUAN */}
      {isCompleteModalOpen && selectedMonitoringToComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                  EVALUASI AKHIR PEMANTAUAN 40 HARI
                </span>
                <h3 className="text-base font-black mt-0.5">
                  {selectedMonitoringToComplete.studentName} ({selectedMonitoringToComplete.className})
                </h3>
              </div>
              <button
                onClick={() => setIsCompleteModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCompleteProgram} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Keputusan Hasil Pemantauan 40 Hari:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCompletionStatus('Berhasil / Lulus');
                      setFinalEvaluationText('Siswa menunjukkan perbaikan kedisiplinan yang memuaskan selama 40 hari. Target terpenuhi dan siswa dinyatakan lulus masa pemantauan.');
                    }}
                    className={`p-3 rounded-2xl border text-xs font-black text-left space-y-1 transition-all cursor-pointer ${
                      completionStatus === 'Berhasil / Lulus'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" /> Lulus Pemantauan
                    </div>
                    <p className="text-[10px] font-normal text-slate-500">
                      Disiplin membaik, target tercapai
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCompletionStatus('Perlu Panggilan Ortu / SP');
                      setFinalEvaluationText('Masih terjadi pelanggaran presensi selama masa 40 hari. BK merekomendasikan penerbitan Surat Panggilan Orang Tua dan tindakan pembinaan lanjutan.');
                    }}
                    className={`p-3 rounded-2xl border text-xs font-black text-left space-y-1 transition-all cursor-pointer ${
                      completionStatus === 'Perlu Panggilan Ortu / SP'
                        ? 'bg-rose-50 border-rose-500 text-rose-900 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-rose-700">
                      <AlertTriangle className="w-4 h-4" /> Perlu SP / Panggilan Ortu
                    </div>
                    <p className="text-[10px] font-normal text-slate-500">
                      Masih melanggar tata tertib
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Evaluasi Akhir Konselor BK:
                </label>
                <textarea
                  rows={4}
                  value={finalEvaluationText}
                  onChange={(e) => setFinalEvaluationText(e.target.value)}
                  required
                  placeholder="Tuliskan evaluasi komprehensif atas pencapaian siswa selama 40 hari..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600">
                Catatan ini akan otomatis terkirim dan terlihat oleh Wali Kelas (<strong>{selectedMonitoringToComplete.waliKelasName}</strong>) sebagai laporan pertanggungjawaban penanganan BK.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCompleteModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={completing}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                >
                  {completing ? 'Menyimpan...' : 'Simpan Evaluasi Akhir'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
