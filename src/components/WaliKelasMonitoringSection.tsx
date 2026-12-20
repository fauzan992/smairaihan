import React, { useState, useEffect, useMemo } from 'react';
import { User, Student, Teacher, ClassRoom, AttendanceRecord, WaliKelasReferral, BK40DayMonitoring, ReferralIssueCategory } from '../types';
import { apiService } from '../services/apiService';
import { getTodayWibDate } from '../utils/studentAuthHelper';
import {
  ShieldAlert, UserCheck, AlertTriangle, Clock, CheckCircle2,
  Send, Search, Filter, MessageCircle, Eye, Calendar, PlusCircle,
  HelpCircle, Sparkles, ArrowRight, UserX, FileText, Check, X, RefreshCw
} from 'lucide-react';

interface WaliKelasMonitoringSectionProps {
  user: User;
  students: Student[];
  teachers?: Teacher[];
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  onRefreshData?: () => void;
  onNavigateToBK?: () => void;
}

export const WaliKelasMonitoringSection: React.FC<WaliKelasMonitoringSectionProps> = ({
  user,
  students,
  teachers = [],
  classes,
  attendanceRecords,
  onRefreshData,
  onNavigateToBK
}) => {
  // Determine if user is homeroom teacher (wali kelas)
  // For Guru role: check if user.classId exists or if teacher is assigned to any class
  const teacherRecord = useMemo(() => {
    return teachers.find(t => t.id === user.id || (user.nip && t.nip === user.nip) || t.username === user.username);
  }, [teachers, user]);

  const assignedClassFromTeacher = teacherRecord?.assignedClassId
    ? classes.find(c => c.id === teacherRecord.assignedClassId)
    : classes.find(c => c.teacherId === user.id);

  const initialClassId = user.classId || assignedClassFromTeacher?.id || (user.role === 'admin' ? classes[0]?.id || '' : '');
  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId);

  const isWaliKelas = Boolean(
    user.role === 'admin' ||
    user.classId ||
    assignedClassFromTeacher ||
    classes.some(c => c.teacherId === user.id || c.teacherName === user.name)
  );

  const currentClass = useMemo(() => {
    return classes.find(c => c.id === selectedClassId) || classes[0];
  }, [classes, selectedClassId]);

  // Tab: 'problematic' | 'referrals'
  const [activeTab, setActiveTab] = useState<'problematic' | 'referrals'>('problematic');

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'KRITIS' | 'PERINGATAN' | 'DIRUJUK' | 'BELUM_DIRUJUK'>('ALL');

  // Referrals & 40-Day Monitorings state
  const [referrals, setReferrals] = useState<WaliKelasReferral[]>([]);
  const [monitorings, setMonitorings] = useState<BK40DayMonitoring[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Referral Modal State
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [selectedStudentForReferral, setSelectedStudentForReferral] = useState<Student | null>(null);
  const [referralCategory, setReferralCategory] = useState<ReferralIssueCategory>('Alpa / Bolos Berulang');
  const [referralNotes, setReferralNotes] = useState('');
  const [recommendedAction, setRecommendedAction] = useState('Mohon program pemantauan intensif 40 hari dan bimbingan konseling individual');
  const [submittingReferral, setSubmittingReferral] = useState(false);
  const [referralSuccessMsg, setReferralSuccessMsg] = useState('');

  // View 40-Day Monitoring Detail Modal State
  const [selectedMonitoringDetail, setSelectedMonitoringDetail] = useState<BK40DayMonitoring | null>(null);

  // Load Referrals & Monitorings
  const fetchWaliData = async () => {
    setLoadingData(true);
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
      console.error('Failed fetching wali data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchWaliData();
  }, []);

  // Filter students in the homeroom class
  const classStudents = useMemo(() => {
    if (!currentClass) return [];
    return students.filter(s =>
      s.classId === currentClass.id ||
      (s.className && s.className.trim().toLowerCase() === currentClass.name.trim().toLowerCase())
    ).sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
  }, [students, currentClass]);

  // Compute attendance stats per student
  const studentStatsMap = useMemo(() => {
    const map = new Map<string, {
      hadir: number;
      izin: number;
      sakit: number;
      alpa: number;
      totalRecords: number;
      percentage: number;
      alpaDates: string[];
      isProblematic: boolean;
      riskLevel: 'Kritis' | 'Peringatan' | 'Normal';
    }>();

    // Single O(N) index pass instead of O(students * 13k records)
    const recordsByStudentId = new Map<string, AttendanceRecord[]>();
    const keyToStudentId = new Map<string, string>();
    classStudents.forEach(st => {
      const sId = (st.id || '').trim();
      const sNisn = (st.nisn || '').trim();
      if (sId) keyToStudentId.set(sId, st.id);
      if (sNisn) keyToStudentId.set(sNisn, st.id);
      recordsByStudentId.set(st.id, []);
    });

    attendanceRecords.forEach(r => {
      const rId = (r.studentId || '').trim();
      const rNisn = (r.nisn || '').trim();
      const targetId = (rNisn && keyToStudentId.get(rNisn)) || (rId && keyToStudentId.get(rId));
      if (!targetId) return;
      recordsByStudentId.get(targetId)?.push(r);
    });

    classStudents.forEach(st => {
      const stRecords = recordsByStudentId.get(st.id) || [];
      let hadir = 0;
      let izin = 0;
      let sakit = 0;
      let alpa = 0;
      const alpaDates: string[] = [];

      for (let i = 0; i < stRecords.length; i++) {
        const rec = stRecords[i];
        if (rec.status === 'Hadir') hadir++;
        else if (rec.status === 'Izin') izin++;
        else if (rec.status === 'Sakit') sakit++;
        else if (rec.status === 'Alpa') {
          alpa++;
          alpaDates.push(rec.date);
        }
      }
      alpaDates.sort((a, b) => b.localeCompare(a));

      const totalRecords = stRecords.length;
      const percentage = totalRecords > 0 ? Math.round((hadir / totalRecords) * 100) : 100;

      let riskLevel: 'Kritis' | 'Peringatan' | 'Normal' = 'Normal';
      let isProblematic = false;

      if (alpa >= 3 || (totalRecords >= 5 && percentage < 75)) {
        riskLevel = 'Kritis';
        isProblematic = true;
      } else if (alpa >= 1 || (totalRecords >= 5 && percentage < 85) || (sakit + izin >= 5)) {
        riskLevel = 'Peringatan';
        isProblematic = true;
      }

      map.set(st.id, {
        hadir,
        izin,
        sakit,
        alpa,
        totalRecords,
        percentage,
        alpaDates,
        isProblematic,
        riskLevel
      });
    });

    return map;
  }, [classStudents, attendanceRecords]);

  // Problematic students in this homeroom
  const problematicStudents = useMemo(() => {
    return classStudents.filter(st => {
      const stats = studentStatsMap.get(st.id);
      return stats && stats.isProblematic;
    });
  }, [classStudents, studentStatsMap]);

  // Referrals belonging to this class
  const classReferrals = useMemo(() => {
    if (!currentClass) return [];
    return referrals.filter(r =>
      r.classId === currentClass.id ||
      (r.className && r.className.trim().toLowerCase() === currentClass.name.trim().toLowerCase())
    );
  }, [referrals, currentClass]);

  // Active 40-day monitorings for this class
  const classActiveMonitorings = useMemo(() => {
    if (!currentClass) return [];
    return monitorings.filter(m =>
      (m.classId === currentClass.id || (m.className && m.className.trim().toLowerCase() === currentClass.name.trim().toLowerCase())) &&
      m.status === 'Aktif'
    );
  }, [monitorings, currentClass]);

  // Filtered problematic students list
  const filteredProblematicStudents = useMemo(() => {
    return problematicStudents.filter(st => {
      const stats = studentStatsMap.get(st.id);
      if (!stats) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = st.name.toLowerCase().includes(q);
        const matchesNisn = st.nisn.includes(q);
        if (!matchesName && !matchesNisn) return false;
      }

      // Referral status for student
      const hasReferral = classReferrals.some(r => r.studentId === st.id || r.nisn === st.nisn);

      if (riskFilter === 'KRITIS' && stats.riskLevel !== 'Kritis') return false;
      if (riskFilter === 'PERINGATAN' && stats.riskLevel !== 'Peringatan') return false;
      if (riskFilter === 'DIRUJUK' && !hasReferral) return false;
      if (riskFilter === 'BELUM_DIRUJUK' && hasReferral) return false;

      return true;
    });
  }, [problematicStudents, studentStatsMap, searchQuery, riskFilter, classReferrals]);

  // Open modal to refer student to BK
  const handleOpenReferralModal = (st: Student) => {
    setSelectedStudentForReferral(st);
    const stats = studentStatsMap.get(st.id);
    if (stats && stats.alpa >= 3) {
      setReferralCategory('Alpa / Bolos Berulang');
    } else if (stats && stats.percentage < 80) {
      setReferralCategory('Kehadiran Kritis (<85%)');
    } else {
      setReferralCategory('Alpa / Bolos Berulang');
    }

    setReferralNotes(
      `Siswa memiliki akumulasi ${stats?.alpa || 0} hari Alpa dan persentase kehadiran ${stats?.percentage || 0}%. Sudah ditegur langsung oleh Wali Kelas. Mohon dilakukan pemantauan 40 hari dan bimbingan konseling oleh tim BK.`
    );
    setRecommendedAction('Mohon program pemantauan intensif 40 hari dan bimbingan konseling individual');
    setReferralSuccessMsg('');
    setIsReferralModalOpen(true);
  };

  // Submit referral to BK
  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForReferral || !currentClass) return;

    setSubmittingReferral(true);
    try {
      const stats = studentStatsMap.get(selectedStudentForReferral.id);

      const res = await apiService.sendWaliReferral({
        studentId: selectedStudentForReferral.id,
        studentName: selectedStudentForReferral.name,
        nisn: selectedStudentForReferral.nisn,
        classId: currentClass.id,
        className: currentClass.name,
        waliKelasId: user.id,
        waliKelasName: user.name,
        date: getTodayWibDate(),
        issueCategory: referralCategory,
        notes: referralNotes,
        attendanceSummary: {
          hadir: stats?.hadir || 0,
          izin: stats?.izin || 0,
          sakit: stats?.sakit || 0,
          alpa: stats?.alpa || 0,
          attendanceRate: stats?.percentage || 0,
          recentAlpaDates: stats?.alpaDates || []
        },
        recommendedAction,
        status: 'Menunggu Tindak Lanjut BK'
      });

      if (res.success && res.referral) {
        setReferralSuccessMsg('Rujukan siswa berhasil dikirimkan ke Guru Bimbingan Konseling (BK)!');
        await fetchWaliData();
        setTimeout(() => {
          setIsReferralModalOpen(false);
          setSelectedStudentForReferral(null);
          setReferralSuccessMsg('');
          if (onRefreshData) onRefreshData();
        }, 1200);
      } else {
        alert(res.error || 'Gagal mengirim rujukan.');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSubmittingReferral(false);
    }
  };

  // WhatsApp quick notification to parent
  const handleSendWhatsAppToParent = (st: Student) => {
    const cleanPhone = (st.parentPhone || '').replace(/\D/g, '');
    if (!cleanPhone) {
      alert(`Nomor WhatsApp orang tua ananda ${st.name} belum terdaftar.`);
      return;
    }
    const targetPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
    const stats = studentStatsMap.get(st.id);

    const message = `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYth. Bapak/Ibu Wali Murid dari *${st.name}* (Kelas ${currentClass?.name}),\n\nSaya *${user.name}*, selaku Wali Kelas di SMA Islam Ra'iyatul Husnan Wringin.\n\nKami ingin menyampaikan perkembangan presensi Ananda bahwa saat ini tercatat ada ketidakhadiran (${stats?.alpa || 0} hari Alpa, tingkat kehadiran ${stats?.percentage || 0}%).\n\nKami mohon koordinasi Bapak/Ibu demi kelancaran belajar Ananda. Untuk penanganan lebih lanjut, kami juga mengkoordinasikan hal ini dengan Guru Bimbingan Konseling (BK) sekolah.\n\nTerima kasih atas perhatian dan kerjasamanya.\nWassalamu'alaikum Wr. Wb.`;

    window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  // If user is not homeroom teacher and not admin
  if (!isWaliKelas) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 max-w-4xl mx-auto my-6 text-center space-y-4">
        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black text-slate-800">Menu Khusus Wali Kelas</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Akun Anda saat ini terdaftar sebagai <strong>Guru Mata Pelajaran</strong> dan belum ditetapkan sebagai <strong>Wali Kelas</strong> pada tahun ajaran aktif ini.
        </p>
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 max-w-lg mx-auto text-xs text-slate-500 text-left space-y-1">
          <p className="font-bold text-slate-700">Ketentuan Fitur Monitoring Wali Kelas:</p>
          <p>• Hanya dapat diakses oleh Guru yang menjabat sebagai Wali Kelas untuk kelas binaannya.</p>
          <p>• Wali kelas bertugas memantau kehadiran bermasalah dan merujuk siswa ke Guru BK untuk pemantauan 40 hari.</p>
          <p>• Hubungi Administrator Sekolah jika Anda ditugaskan sebagai Wali Kelas pada rombel tertentu.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Wali Kelas Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden border border-emerald-800">
        <div className="absolute right-0 top-0 w-80 h-80 bg-amber-400/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-wrap justify-between items-center gap-4 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold text-amber-300 uppercase tracking-widest bg-emerald-950/90 px-3 py-1 rounded-full border border-emerald-700/80 inline-flex items-center gap-1.5 shadow-2xs">
                <UserCheck className="w-3.5 h-3.5 text-amber-400" /> PORTAL MONITORING WALI KELAS
              </span>
              <span className="text-[10px] font-extrabold text-emerald-200 bg-emerald-800/80 px-2.5 py-0.5 rounded-full border border-emerald-600">
                ROMBEL: {currentClass?.name || 'Kelas Binaan'}
              </span>
            </div>

            <h2 className="text-2xl font-black mt-2 tracking-tight">
              Pemantauan Kehadiran Rombel {currentClass?.name}
            </h2>
            <p className="text-xs text-emerald-200/90 mt-1 font-medium">
              Wali Kelas: <strong className="text-amber-300">{user.name}</strong> • Sekolah: <span className="text-white font-bold">SMA Islam Ra'iyatul Husnan Wringin</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* If Admin or multi-class teacher, allow switching class */}
            {user.role === 'admin' && (
              <div className="flex items-center gap-2 bg-emerald-950/80 px-3 py-1.5 rounded-2xl border border-emerald-700 text-xs">
                <span className="text-emerald-300 text-[11px] font-bold">Pilih Rombel:</span>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="bg-emerald-900 text-white font-bold rounded-lg px-2 py-1 border border-emerald-600 focus:outline-hidden"
                >
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.studentCount} Siswa)</option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={fetchWaliData}
              disabled={loadingData}
              className="p-2.5 bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 rounded-2xl border border-emerald-600 transition-all cursor-pointer"
              title="Segarkan Data"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Top 4 Metrics Bento Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-emerald-800/70">
          <div className="bg-emerald-950/60 p-3.5 rounded-2xl border border-emerald-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/30 text-emerald-300 flex items-center justify-center font-black">
              {classStudents.length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-emerald-300/80">Total Siswa Rombel</p>
              <p className="text-sm font-black text-white">{classStudents.length} Siswa</p>
            </div>
          </div>

          <div className="bg-emerald-950/60 p-3.5 rounded-2xl border border-emerald-700/60 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${
              problematicStudents.length > 0 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-emerald-600/30 text-emerald-300'
            }`}>
              {problematicStudents.length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-rose-200/90">Siswa Bermasalah</p>
              <p className="text-sm font-black text-rose-300">{problematicStudents.length} Siswa</p>
            </div>
          </div>

          <div className="bg-emerald-950/60 p-3.5 rounded-2xl border border-emerald-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center font-black border border-amber-500/30">
              {classReferrals.length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-amber-200/90">Dirujuk ke BK</p>
              <p className="text-sm font-black text-amber-300">{classReferrals.length} Siswa</p>
            </div>
          </div>

          <div className="bg-emerald-950/60 p-3.5 rounded-2xl border border-emerald-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center font-black border border-teal-500/30">
              {classActiveMonitorings.length}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-teal-200/90">Monitoring 40 Hari</p>
              <p className="text-sm font-black text-teal-300">{classActiveMonitorings.length} Siswa</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200 bg-slate-50/80 p-2 overflow-x-auto gap-2">
          <button
            onClick={() => setActiveTab('problematic')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-2xl transition-all cursor-pointer ${
              activeTab === 'problematic'
                ? 'bg-amber-400 text-slate-950 shadow-sm border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Monitoring Siswa Bermasalah ({problematicStudents.length})
          </button>

          <button
            onClick={() => setActiveTab('referrals')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-2xl transition-all cursor-pointer ${
              activeTab === 'referrals'
                ? 'bg-amber-400 text-slate-950 shadow-sm border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Send className="w-4 h-4 text-emerald-800" />
            Riwayat Rujukan ke Bagian BK ({classReferrals.length})
          </button>
        </div>

        {/* TAB 1: MONITORING SISWA BERMASALAH */}
        {activeTab === 'problematic' && (
          <div className="p-6 space-y-5">
            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari siswa bermasalah (Nama / NISN)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setRiskFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 ${
                    riskFilter === 'ALL'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua ({problematicStudents.length})
                </button>
                <button
                  onClick={() => setRiskFilter('KRITIS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 ${
                    riskFilter === 'KRITIS'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  🔴 Kritis (Alpa ≥ 3)
                </button>
                <button
                  onClick={() => setRiskFilter('PERINGATAN')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 ${
                    riskFilter === 'PERINGATAN'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  🟡 Peringatan (Alpa 1-2)
                </button>
                <button
                  onClick={() => setRiskFilter('BELUM_DIRUJUK')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 ${
                    riskFilter === 'BELUM_DIRUJUK'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  Belum Dirujuk ke BK
                </button>
                <button
                  onClick={() => setRiskFilter('DIRUJUK')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 ${
                    riskFilter === 'DIRUJUK'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                  }`}
                >
                  Sudah di BK
                </button>
              </div>
            </div>

            {/* List Problematic Students */}
            {filteredProblematicStudents.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-10 text-center space-y-3">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  {problematicStudents.length === 0
                    ? `Alhamdulillah! Tidak ada siswa bermasalah kehadiran di kelas ${currentClass?.name}.`
                    : 'Tidak ada siswa yang sesuai dengan filter pencarian.'}
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Seluruh siswa aktif memiliki persentase kehadiran di atas batas minimal dan tidak memiliki akumulasi Alpa yang mengkhawatirkan.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredProblematicStudents.map(st => {
                  const stats = studentStatsMap.get(st.id);
                  const existingReferral = classReferrals.find(r => r.studentId === st.id || r.nisn === st.nisn);
                  const activeMonitoring = classActiveMonitorings.find(m => m.studentId === st.id || m.nisn === st.nisn);

                  return (
                    <div
                      key={st.id}
                      className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4"
                    >
                      {/* Top student details */}
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 font-black text-sm flex items-center justify-center border border-slate-200 shrink-0">
                              {st.name.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-extrabold text-slate-900 text-sm">{st.name}</h4>
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                  stats?.riskLevel === 'Kritis'
                                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                                    : 'bg-amber-50 text-amber-700 border-amber-300'
                                }`}>
                                  {stats?.riskLevel === 'Kritis' ? '🔴 Resiko Kritis' : '🟡 Perlu Perhatian'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                                NISN: <strong>{st.nisn}</strong> • Wali: {st.parentName || 'Orang Tua'}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Attendance Statistics Strip */}
                        <div className="grid grid-cols-4 gap-2 mt-4 bg-slate-50 p-3 rounded-xl border border-slate-200/70 text-center">
                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase">Hadir</p>
                            <p className="text-xs font-black text-emerald-700">{stats?.hadir || 0}</p>
                          </div>
                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase">Sakit/Izin</p>
                            <p className="text-xs font-black text-amber-700">{(stats?.sakit || 0) + (stats?.izin || 0)}</p>
                          </div>
                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase">Alpa (Absen)</p>
                            <p className="text-xs font-black text-rose-700 font-mono">{stats?.alpa || 0} Hari</p>
                          </div>
                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase">Tingkat</p>
                            <p className={`text-xs font-black ${
                              (stats?.percentage || 100) < 75 ? 'text-rose-600' : 'text-amber-600'
                            }`}>{stats?.percentage || 0}%</p>
                          </div>
                        </div>

                        {/* Recent Alpa Dates */}
                        {stats && stats.alpaDates && stats.alpaDates.length > 0 && (
                          <div className="mt-3 text-[11px] text-slate-600 bg-rose-50/60 p-2.5 rounded-xl border border-rose-200/60">
                            <span className="font-bold text-rose-800">Tanggal Alpa Terbaru: </span>
                            <span className="text-rose-700">{stats.alpaDates.slice(0, 3).join(', ')}</span>
                            {stats.alpaDates.length > 3 && (
                              <span className="text-rose-500 text-[10px]"> (+{stats.alpaDates.length - 3} lainnya)</span>
                            )}
                          </div>
                        )}

                        {/* Status with BK */}
                        <div className="mt-3">
                          {activeMonitoring ? (
                            <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-extrabold text-teal-900 inline-flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-teal-600 animate-spin" />
                                  Dalam Program Monitoring 40 Hari BK
                                </span>
                                <span className="text-[10px] font-black bg-teal-600 text-white px-2 py-0.5 rounded-full">
                                  HARI KE-{activeMonitoring.logs.length || 1} / 40
                                </span>
                              </div>
                              <p className="text-[11px] text-teal-800">
                                Konselor BK: <strong>{activeMonitoring.counselorName}</strong> ({activeMonitoring.startDate} s/d {activeMonitoring.endDate})
                              </p>
                              <button
                                onClick={() => setSelectedMonitoringDetail(activeMonitoring)}
                                className="text-[11px] font-bold text-teal-700 hover:text-teal-900 underline cursor-pointer inline-flex items-center gap-1 mt-1"
                              >
                                <Eye className="w-3 h-3" /> Lihat Jurnal Perkembangan Siswa Selama 40 Hari
                              </button>
                            </div>
                          ) : existingReferral ? (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-amber-900 inline-flex items-center gap-1.5">
                                  <Send className="w-3.5 h-3.5 text-amber-600" />
                                  Sudah Dirujuk ke BK
                                </span>
                                <span className="text-[10px] font-black bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                                  {existingReferral.status}
                                </span>
                              </div>
                              <p className="text-[11px] text-amber-800">
                                Dikirim pada: {existingReferral.date} • Masalah: {existingReferral.issueCategory}
                              </p>
                              {existingReferral.bkFeedbackNote && (
                                <p className="text-[11px] text-emerald-800 font-medium bg-emerald-50/80 p-1.5 rounded-lg border border-emerald-200">
                                  <strong>Respon BK:</strong> {existingReferral.bkFeedbackNote}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 italic bg-slate-50 p-2 rounded-xl border border-slate-200/60">
                              Belum dikirimkan ke bagian Bimbingan Konseling (BK).
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom Action Buttons */}
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                        {/* WhatsApp Parent Button */}
                        <button
                          onClick={() => handleSendWhatsAppToParent(st)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-xl border border-emerald-200 transition-all cursor-pointer"
                          title="Hubungi Orang Tua Siswa"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" /> WhatsApp Ortu
                        </button>

                        {/* Send Referral to BK Button */}
                        {!existingReferral && (
                          <button
                            onClick={() => handleOpenReferralModal(st)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-xs border border-amber-300 transition-all cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 text-slate-900" /> Kirim ke BK
                          </button>
                        )}

                        {existingReferral && !activeMonitoring && (
                          <button
                            onClick={() => handleOpenReferralModal(st)}
                            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition-all cursor-pointer"
                            title="Perbarui Catatan Rujukan ke BK"
                          >
                            Edit Rujukan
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

        {/* TAB 2: RIWAYAT RUJUKAN KE BAGIAN BK */}
        {activeTab === 'referrals' && (
          <div className="p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h4 className="font-extrabold text-slate-800 text-sm">
                  Daftar Siswa Rombel {currentClass?.name} yang Dirujuk ke BK
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seluruh berkas laporan siswa yang telah diteruskan oleh Wali Kelas ke bagian Bimbingan & Konseling
                </p>
              </div>
            </div>

            {classReferrals.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-600">Belum ada rujukan siswa yang dikirim ke BK untuk kelas ini.</p>
                <p className="text-[11px] text-slate-400">
                  Gunakan tombol "Kirim ke BK" pada tab Monitoring Siswa Bermasalah untuk merujuk siswa.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {classReferrals.map(ref => {
                  const linkedMonitoring = monitorings.find(m => m.id === ref.monitoringId || m.referralId === ref.id);

                  return (
                    <div
                      key={ref.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:border-slate-300 transition-all space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 font-black text-xs flex items-center justify-center">
                            {ref.studentName.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h5 className="font-extrabold text-slate-900 text-xs">{ref.studentName}</h5>
                              <span className="text-[10px] text-slate-500 font-mono">({ref.nisn})</span>
                              <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                                {ref.issueCategory}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              Dirujuk oleh: <strong>{ref.waliKelasName}</strong> • Tanggal: {ref.date}
                            </p>
                          </div>
                        </div>

                        <div>
                          <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${
                            ref.status === 'Dalam Monitoring 40 Hari'
                              ? 'bg-teal-50 text-teal-800 border-teal-300'
                              : ref.status === 'Selesai / Tuntas'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                          }`}>
                            {ref.status}
                          </span>
                        </div>
                      </div>

                      {/* Detail Notes & Attendance Summary */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div className="md:col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200/60 space-y-1">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Catatan Rujukan Wali Kelas:</p>
                          <p className="text-slate-700">{ref.notes}</p>
                          <p className="text-[10px] text-slate-500 mt-2">
                            <strong>Rekomendasi Tindak Lanjut:</strong> {ref.recommendedAction}
                          </p>
                        </div>

                        <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200/60 space-y-1">
                          <p className="text-[10px] font-bold text-emerald-800 uppercase">Rekap Saat Dirujuk:</p>
                          <p className="text-[11px] text-emerald-900">
                            • Alpa: <strong className="text-rose-600">{ref.attendanceSummary?.alpa || 0} Hari</strong>
                          </p>
                          <p className="text-[11px] text-emerald-900">
                            • Kehadiran: <strong>{ref.attendanceSummary?.attendanceRate || 0}%</strong>
                          </p>
                          <p className="text-[11px] text-emerald-900">
                            • Hadir: {ref.attendanceSummary?.hadir || 0} • Izin/Sakit: {(ref.attendanceSummary?.izin || 0) + (ref.attendanceSummary?.sakit || 0)}
                          </p>
                        </div>
                      </div>

                      {/* Feedback from BK & 40 Days Monitoring Link */}
                      {ref.bkFeedbackNote && (
                        <div className="bg-teal-50 p-3 rounded-xl border border-teal-200 text-xs flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <span className="font-bold text-teal-900">Umpan Balik dari Guru BK: </span>
                            <span className="text-teal-800">{ref.bkFeedbackNote}</span>
                          </div>
                          {linkedMonitoring && (
                            <button
                              onClick={() => setSelectedMonitoringDetail(linkedMonitoring)}
                              className="text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-teal-100 hover:bg-teal-200 px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer"
                            >
                              Buka Progres 40 Hari
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL 1: FORM RUJUKAN KE BK */}
      {isReferralModalOpen && selectedStudentForReferral && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  FORM RUJUKAN WALI KELAS KE BK
                </span>
                <h3 className="text-base font-black mt-0.5">
                  Rujuk Siswa: {selectedStudentForReferral.name}
                </h3>
              </div>
              <button
                onClick={() => setIsReferralModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReferral} className="p-6 space-y-4">
              {referralSuccessMsg ? (
                <div className="p-4 bg-emerald-50 text-emerald-800 rounded-2xl border border-emerald-200 flex items-center gap-3 text-xs font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  {referralSuccessMsg}
                </div>
              ) : (
                <>
                  {/* Student Summary Info */}
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-extrabold text-slate-800">{selectedStudentForReferral.name}</p>
                      <p className="text-[11px] text-slate-500">
                        NISN: {selectedStudentForReferral.nisn} • Kelas: {currentClass?.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Akumulasi Alpa</span>
                      <p className="text-xs font-black text-rose-600">
                        {studentStatsMap.get(selectedStudentForReferral.id)?.alpa || 0} Hari (Kehadiran: {studentStatsMap.get(selectedStudentForReferral.id)?.percentage || 0}%)
                      </p>
                    </div>
                  </div>

                  {/* Issue Category */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Kategori Permasalahan Kehadiran / Perilaku:
                    </label>
                    <select
                      value={referralCategory}
                      onChange={(e) => setReferralCategory(e.target.value as ReferralIssueCategory)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    >
                      <option value="Alpa / Bolos Berulang">Alpa / Bolos Berulang</option>
                      <option value="Kehadiran Kritis (<85%)">Kehadiran Kritis (&lt;85%)</option>
                      <option value="Terlambat Kronis">Terlambat Kronis / Jam Pertama</option>
                      <option value="Sering Sakit / Izin Tanpa Keterangan Valid">Sering Sakit / Izin Tanpa Keterangan Valid</option>
                      <option value="Kendala Disiplin KBM & Sikap">Kendala Disiplin KBM & Sikap</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Catatan Latar Belakang & Tindakan Awal Wali Kelas:
                    </label>
                    <textarea
                      rows={4}
                      value={referralNotes}
                      onChange={(e) => setReferralNotes(e.target.value)}
                      required
                      placeholder="Jelaskan kendala siswa, teguran yang sudah diberikan wali kelas, dan alasan siswa perlu ditangani oleh tim BK..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  {/* Recommended Action */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Usulan Tindak Lanjut ke Guru BK:
                    </label>
                    <input
                      type="text"
                      value={recommendedAction}
                      onChange={(e) => setRecommendedAction(e.target.value)}
                      placeholder="Contoh: Mohon dimasukkan ke program pemantauan 40 hari BK dan konseling berkala"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800">
                    💡 <strong>Info:</strong> Setelah dikirim, Guru Bimbingan Konseling (BK) akan menerima notifikasi rujukan ini dan dapat langsung mengaktifkan <strong>Program Monitoring Selama 40 Hari</strong> untuk ananda {selectedStudentForReferral.name}.
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsReferralModalOpen(false)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submittingReferral}
                      className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-md border border-amber-300 transition-all cursor-pointer"
                    >
                      <Send className="w-4 h-4 text-slate-950" />
                      {submittingReferral ? 'Mengirimkan...' : 'Kirim Rujukan ke Bagian BK'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: DETAIL JURNAL MONITORING 40 HARI SISWA */}
      {selectedMonitoringDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-teal-900 to-emerald-900 text-white p-5 flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-teal-300">
                  PROGRESS PEMANTAUAN 40 HARI OLEH BK
                </span>
                <h3 className="text-base font-black mt-0.5">
                  {selectedMonitoringDetail.studentName} ({selectedMonitoringDetail.className})
                </h3>
              </div>
              <button
                onClick={() => setSelectedMonitoringDetail(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {/* Monitoring Meta Strip */}
              <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-teal-950 font-extrabold">
                    Periode: {selectedMonitoringDetail.startDate} s/d {selectedMonitoringDetail.endDate}
                  </span>
                  <span className="bg-teal-700 text-white font-black text-[10px] px-2.5 py-0.5 rounded-full">
                    STATUS: {selectedMonitoringDetail.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-teal-800 text-[11px]">
                  Guru BK Pengampu: <strong>{selectedMonitoringDetail.counselorName}</strong> • Wali Kelas: <strong>{selectedMonitoringDetail.waliKelasName}</strong>
                </p>

                {/* Progress bar */}
                <div className="pt-2">
                  <div className="flex justify-between text-[11px] font-bold text-teal-900 mb-1">
                    <span>Hari ke-{selectedMonitoringDetail.logs.length} dari 40 Hari</span>
                    <span>{Math.round((selectedMonitoringDetail.logs.length / 40) * 100)}%</span>
                  </div>
                  <div className="w-full bg-teal-200 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-teal-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.round((selectedMonitoringDetail.logs.length / 40) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Target Goals */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <h5 className="font-extrabold text-slate-800 text-xs">Target Komitmen Selama 40 Hari:</h5>
                <ul className="space-y-1 text-xs text-slate-600">
                  {selectedMonitoringDetail.targetGoals.map((tg, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{tg}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Logs Timeline */}
              <div className="space-y-3">
                <h5 className="font-extrabold text-slate-800 text-xs flex items-center justify-between">
                  <span>Catatan Jurnal Perkembangan Siswa ({selectedMonitoringDetail.logs.length} Catatan):</span>
                </h5>

                {selectedMonitoringDetail.logs.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-4 bg-slate-50 rounded-xl text-center">
                    Belum ada log bimbingan harian yang dicatat oleh Guru BK.
                  </p>
                ) : (
                  <div className="space-y-2 border-l-2 border-teal-300 ml-3 pl-4">
                    {selectedMonitoringDetail.logs.map(log => (
                      <div key={log.id} className="relative bg-white border border-slate-200/90 rounded-xl p-3 text-xs space-y-1 shadow-2xs">
                        <div className="absolute -left-[23px] top-3.5 w-3 h-3 bg-teal-500 rounded-full border-2 border-white" />
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-black text-teal-800">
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
                        <p className="text-slate-700 text-xs mt-0.5">{log.note}</p>
                        <p className="text-[10px] text-slate-400">Kategori: {log.category} • Dicatat oleh: {log.counselorName}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                onClick={() => setSelectedMonitoringDetail(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
