import React, { useMemo, useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { User, Student, ClassRoom, AttendanceRecord, Teacher, AttendanceStatus } from '../types';
import { apiService } from '../services/apiService';
import { getTodayWibDate, isTodayRecord, normalizeDateToYMD } from '../utils/studentAuthHelper';
import {
  Users, UserCheck, Clock, Calendar, AlertTriangle, CheckCircle2,
  XCircle, TrendingUp, BarChart3, Activity, ArrowUpRight, ArrowRight,
  Shield, School, FileSpreadsheet, Barcode, Sparkles, AlertCircle, Heart, Building2,
  RefreshCw, Search, Filter, ChevronRight, Check, UserX, Phone, MessageCircle,
  Download, ExternalLink, Send, CheckCheck
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';

interface MainDashboardOverviewProps {
  user: User;
  students: Student[];
  teachers: Teacher[];
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  onNavigateTab: (tab: 'dashboard' | 'master' | 'discipline' | 'bk' | 'teacherAdmin' | 'scan' | 'reports' | 'import' | 'settings', subTab?: 'students' | 'teachers' | 'classes' | 'guardians') => void;
  onRefreshData?: () => void;
  onOpenScanner?: () => void;
}

export const MainDashboardOverview: React.FC<MainDashboardOverviewProps> = ({
  user,
  students,
  teachers,
  classes,
  attendanceRecords,
  onNavigateTab,
  onRefreshData,
  onOpenScanner
}) => {
  const [chartViewMode, setChartViewMode] = useState<'trend' | 'classes' | 'donut'>('trend');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshedTime, setLastRefreshedTime] = useState<string>(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(new Date()).replace(/\./g, ':');
    } catch {
      return new Date().toLocaleTimeString('id-ID');
    }
  });

  // Filter attendance records to include valid students in master data (or any record with studentName)
  const validAttendanceRecords = useMemo(() => {
    if (!students || students.length === 0) return attendanceRecords;
    const validNisns = new Set(students.map(s => (s.nisn || '').trim()));
    const validIds = new Set(students.map(s => (s.id || '').trim()));
    const validNames = new Set(students.map(s => (s.name || '').trim().toLowerCase()));
    return attendanceRecords.filter(r =>
      validNisns.has((r.nisn || '').trim()) ||
      validIds.has((r.studentId || '').trim()) ||
      (r.studentName && validNames.has(r.studentName.trim().toLowerCase())) ||
      (r.studentName && r.studentName.trim().length > 0)
    );
  }, [attendanceRecords, students]);

  // Current Date string (YYYY-MM-DD) for Asia/Jakarta (WIB) with live state
  const [todayStr, setTodayStr] = useState<string>(() => getTodayWibDate());

  // Compute all available dates in the attendance dataset (sorted newest to oldest)
  const availableDates = useMemo(() => {
    const set = new Set<string>();
    validAttendanceRecords.forEach(r => {
      const norm = normalizeDateToYMD(r.date);
      if (norm) set.add(norm);
      else if (r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date.trim())) set.add(r.date.trim());
    });
    return Array.from(set).sort().reverse();
  }, [validAttendanceRecords]);

  // Today's records count
  const todayRecordsCount = useMemo(() => {
    return validAttendanceRecords.filter(r => isTodayRecord(r.date)).length;
  }, [validAttendanceRecords]);

  // Latest recorded date from history (if today has no records)
  const latestRecordedDate = useMemo(() => {
    return availableDates[0] || todayStr;
  }, [availableDates, todayStr]);

  const latestRecordsCount = useMemo(() => {
    return validAttendanceRecords.filter(r => {
      const norm = normalizeDateToYMD(r.date);
      return r.date === latestRecordedDate || norm === latestRecordedDate;
    }).length;
  }, [validAttendanceRecords, latestRecordedDate]);

  // Selected date state for the dashboard:
  // Strictly defaults to todayStr so every day begins with a clean slate of 0 attendance and all students listed in "Belum Absen"
  const [userPickedDate, setUserPickedDate] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => todayStr);

  // Midnight 12 AM Rollover Watcher (every 15 seconds) - automatically rolls date to new day at 00:00:00 WIB
  useEffect(() => {
    const midnightTimer = setInterval(() => {
      const currentWibDate = getTodayWibDate();
      if (currentWibDate !== todayStr) {
        console.log(`[Dashboard Midnight Rollover] Hari berganti: ${todayStr} -> ${currentWibDate}`);
        setTodayStr(currentWibDate);
        if (!userPickedDate) {
          setSelectedDate(currentWibDate);
        }
        if (onRefreshData) onRefreshData();
      }
    }, 15000);
    return () => clearInterval(midnightTimer);
  }, [todayStr, userPickedDate, onRefreshData]);

  // Listen for daily reset broadcast and attendance updates
  useEffect(() => {
    const handleDailyReset = () => {
      const freshToday = getTodayWibDate();
      setTodayStr(freshToday);
      if (!userPickedDate) {
        setSelectedDate(freshToday);
      }
      if (onRefreshData) onRefreshData();
    };

    const handleAttendanceUpdated = () => {
      // State is updated instantaneously in-place by App.tsx — no heavy full reload needed per scan
    };

    window.addEventListener('app:daily-reset', handleDailyReset);
    window.addEventListener('app:attendance-updated', handleAttendanceUpdated);

    return () => {
      window.removeEventListener('app:daily-reset', handleDailyReset);
      window.removeEventListener('app:attendance-updated', handleAttendanceUpdated);
    };
  }, [userPickedDate, onRefreshData]);

  // Gentle background polling every 60 seconds (only when tab is visible) to keep UI snappy
  useEffect(() => {
    if (!onRefreshData) return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      onRefreshData();
      try {
        setLastRefreshedTime(
          new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
          }).format(new Date()).replace(/\./g, ':')
        );
      } catch {}
    }, 60000);
    return () => clearInterval(interval);
  }, [onRefreshData]);

  const handleManualRefresh = async () => {
    if (!onRefreshData || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshData();
      setLastRefreshedTime(
        new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        }).format(new Date()).replace(/\./g, ':')
      );
    } finally {
      setTimeout(() => setIsRefreshing(false), 600);
    }
  };

  // Selected Date Records matching selectedDate
  const currentRecords = useMemo(() => {
    if (selectedDate === todayStr || isTodayRecord(selectedDate)) {
      return validAttendanceRecords.filter(r => isTodayRecord(r.date));
    }
    return validAttendanceRecords.filter(r => {
      const norm = normalizeDateToYMD(r.date);
      return r.date === selectedDate || norm === selectedDate;
    });
  }, [validAttendanceRecords, selectedDate, todayStr]);

  // Summary counts for current selected date
  const currentHadir = useMemo(() => currentRecords.filter(r => r.status === 'Hadir').length, [currentRecords]);
  const currentSakit = useMemo(() => currentRecords.filter(r => r.status === 'Sakit').length, [currentRecords]);
  const currentIzin = useMemo(() => currentRecords.filter(r => r.status === 'Izin').length, [currentRecords]);
  const currentAlpa = useMemo(() => currentRecords.filter(r => r.status === 'Alpa').length, [currentRecords]);

  const totalStudents = students.length || 1;
  const currentRecordedCount = currentRecords.length;
  const currentUnrecordedCount = Math.max(0, students.length - currentRecordedCount);
  const currentHadirPercentage = students.length > 0 ? Math.round((currentHadir / students.length) * 100) : 0;

  // Late students on selected date (arrived after 07:15)
  const currentLateStudents = useMemo(() => {
    return currentRecords.filter(r => {
      if (r.status !== 'Hadir' || !r.time || r.time === '-') return false;
      return r.time > '07:15:00' || (r.notes && r.notes.toLowerCase().includes('terlambat'));
    });
  }, [currentRecords]);

  const onTimeCount = Math.max(0, currentHadir - currentLateStudents.length);

  // Filters inside Activity Feed
  const [feedSearch, setFeedSearch] = useState('');
  const [feedClassFilter, setFeedClassFilter] = useState('all');
  const [feedStatusFilter, setFeedStatusFilter] = useState('all');

  // Filtered Activity Feed
  const filteredFeedRecords = useMemo(() => {
    return currentRecords.filter(rec => {
      // Search filter
      const q = feedSearch.trim().toLowerCase();
      const matchSearch = !q ||
        rec.studentName.toLowerCase().includes(q) ||
        rec.nisn.includes(q) ||
        (rec.notes && rec.notes.toLowerCase().includes(q));

      // Class filter
      const selectedClassObj = classes.find(c => c.id === feedClassFilter);
      const matchClass = feedClassFilter === 'all' ||
        rec.classId === feedClassFilter ||
        (selectedClassObj && rec.className && rec.className.trim().toLowerCase() === selectedClassObj.name.trim().toLowerCase());

      // Status filter
      let matchStatus = true;
      if (feedStatusFilter === 'terlambat') {
        matchStatus = rec.status === 'Hadir' && (rec.time > '07:15:00' || (rec.notes && rec.notes.toLowerCase().includes('terlambat')));
      } else if (feedStatusFilter !== 'all') {
        matchStatus = rec.status === feedStatusFilter;
      }

      return matchSearch && matchClass && matchStatus;
    }).sort((a, b) => {
      if (a.time === '-') return 1;
      if (b.time === '-') return -1;
      return b.time.localeCompare(a.time);
    });
  }, [currentRecords, feedSearch, feedClassFilter, feedStatusFilter, classes]);

  // Tab between Sudah Absen (recorded) and Belum Absen (unrecorded)
  const [rosterTab, setRosterTab] = useState<'recorded' | 'unrecorded'>('recorded');
  const [unrecordedSearch, setUnrecordedSearch] = useState('');
  const [unrecordedClassFilter, setUnrecordedClassFilter] = useState('all');
  const [isRecordingStudentId, setIsRecordingStudentId] = useState<string | null>(null);
  const [quickSuccessStudent, setQuickSuccessStudent] = useState<string | null>(null);

  // Set of student identifiers who HAVE attendance records on selectedDate
  const recordedStudentIdentifiers = useMemo(() => {
    const idSet = new Set<string>();
    const nisnSet = new Set<string>();
    const nameSet = new Set<string>();
    currentRecords.forEach(r => {
      if (r.studentId) idSet.add(r.studentId.trim());
      if (r.nisn) nisnSet.add(r.nisn.trim());
      if (r.studentName) nameSet.add(r.studentName.trim().toLowerCase());
    });
    return { idSet, nisnSet, nameSet };
  }, [currentRecords]);

  // Master students who have NOT recorded attendance on selectedDate
  const unrecordedStudents = useMemo(() => {
    return students.filter(s => {
      const sId = (s.id || '').trim();
      const sNisn = (s.nisn || '').trim();
      const sName = (s.name || '').trim().toLowerCase();
      const isRecorded =
        (sId && recordedStudentIdentifiers.idSet.has(sId)) ||
        (sNisn && recordedStudentIdentifiers.nisnSet.has(sNisn)) ||
        (sName && recordedStudentIdentifiers.nameSet.has(sName));
      return !isRecorded;
    });
  }, [students, recordedStudentIdentifiers]);

  // Filtered unrecorded students
  const filteredUnrecordedStudents = useMemo(() => {
    return unrecordedStudents.filter(s => {
      const q = unrecordedSearch.trim().toLowerCase();
      const matchSearch = !q ||
        s.name.toLowerCase().includes(q) ||
        s.nisn.includes(q) ||
        (s.parentName && s.parentName.toLowerCase().includes(q));

      const selectedClassObj = classes.find(c => c.id === unrecordedClassFilter);
      const matchClass = unrecordedClassFilter === 'all' ||
        s.classId === unrecordedClassFilter ||
        (selectedClassObj && s.className && s.className.trim().toLowerCase() === selectedClassObj.name.trim().toLowerCase());

      return matchSearch && matchClass;
    }).sort((a, b) => (a.className || '').localeCompare(b.className || '') || a.name.localeCompare(b.name));
  }, [unrecordedStudents, unrecordedSearch, unrecordedClassFilter, classes]);

  // Unrecorded students count per class
  const unrecordedCountByClass = useMemo(() => {
    const map = new Map<string, number>();
    unrecordedStudents.forEach(s => {
      const key = s.className || 'Tanpa Kelas';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [unrecordedStudents]);

  // Quick manual attendance recording directly from dashboard
  const handleQuickRecordAttendance = async (student: Student, status: AttendanceStatus) => {
    setIsRecordingStudentId(student.id);
    try {
      const res = await apiService.scanBarcode(
        student.nisn,
        status,
        `Presensi dicatat dari Dashboard Utama (${user.name || 'Admin'})`,
        user.name || 'Guru Piket',
        user.role || 'guru',
        { isManual: true, student }
      );
      if (res.success) {
        setQuickSuccessStudent(student.name);
        setTimeout(() => setQuickSuccessStudent(null), 3000);
        if (onRefreshData) onRefreshData();
      } else {
        alert(res.error || 'Gagal mencatat presensi');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan');
    } finally {
      setIsRecordingStudentId(null);
    }
  };

  // Export Unrecorded to Excel
  const handleExportUnrecordedExcel = () => {
    if (unrecordedStudents.length === 0) {
      alert('Tidak ada siswa yang belum absen pada tanggal ini.');
      return;
    }
    const exportData = unrecordedStudents.map((s, idx) => ({
      'No': idx + 1,
      'Nama Siswa': s.name,
      'NISN': s.nisn,
      'Kelas': s.className,
      'Jenis Kelamin': s.gender === 'L' ? 'Laki-laki' : 'Perempuan',
      'Nama Wali Murid': s.parentName || '-',
      'Nomor HP / WhatsApp Wali': s.parentPhone || '-',
      'Tanggal Pemantauan': selectedDate,
      'Status': 'Belum Melakukan Presensi'
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Siswa_Belum_Absen');
    XLSX.writeFile(wb, `Siswa_Belum_Absen_${selectedDate}.xlsx`);
  };

  // Helper WhatsApp generator
  const getWhatsAppUrl = (phone?: string, studentName?: string, className?: string) => {
    if (!phone || phone === '-' || phone.length < 5) return null;
    let clean = phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) {
      clean = '62' + clean.slice(1);
    }
    const text = encodeURIComponent(
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\n` +
      `Bapak/Ibu Orang Tua / Wali dari ananda *${studentName || 'Siswa'}* (Kelas ${className || '-'}), kami dari pihak sekolah *SMA Islam Ra'iyatul Husnan* mengonfirmasi perihal kehadiran ananda di sekolah hari ini (${selectedDate}) yang belum tercatat pada sistem presensi digital.\n\n` +
      `Mohon informasinya apakah ananda berhalangan hadir (Sakit/Izin/Lainnya). Terima kasih atas kerja samanya.\n\nWassalamu'alaikum Wr. Wb.`
    );
    return `https://wa.me/${clean}?text=${text}`;
  };

  // Calculate 30 Days Statistics Data for Charts (aligned with WIB date)
  const past30DaysData = useMemo(() => {
    const dayMap = new Map<string, { date: string; displayDate: string; Hadir: number; Sakit: number; Izin: number; Alpa: number; Total: number }>();

    // Generate date sequence for the last 30 days based on Asia/Jakarta
    const wibStr = getTodayWibDate();
    const [wYear, wMonth, wDay] = wibStr.split('-').map(Number);
    for (let i = 29; i >= 0; i--) {
      // Use noon UTC to avoid any daylight savings or timezone day-shift
      const d = new Date(Date.UTC(wYear, wMonth - 1, wDay - i, 12, 0, 0));
      const yStr = d.getUTCFullYear();
      const mStr = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dStr = String(d.getUTCDate()).padStart(2, '0');
      const dateKey = `${yStr}-${mStr}-${dStr}`;
      const displayDate = `${dStr}/${mStr}`;

      dayMap.set(dateKey, {
        date: dateKey,
        displayDate,
        Hadir: 0,
        Sakit: 0,
        Izin: 0,
        Alpa: 0,
        Total: 0
      });
    }

    // Populate counts from validAttendanceRecords
    validAttendanceRecords.forEach(rec => {
      let targetKey = normalizeDateToYMD(rec.date) || rec.date;
      if (!dayMap.has(targetKey) && isTodayRecord(rec.date)) {
        targetKey = wibStr;
      }
      if (dayMap.has(targetKey)) {
        const item = dayMap.get(targetKey)!;
        if (rec.status === 'Hadir') item.Hadir += 1;
        else if (rec.status === 'Sakit') item.Sakit += 1;
        else if (rec.status === 'Izin') item.Izin += 1;
        else if (rec.status === 'Alpa') item.Alpa += 1;
        item.Total += 1;
      }
    });

    return Array.from(dayMap.values());
  }, [validAttendanceRecords]);

  // Class Attendance Rate Comparison (BarChart data)
  const classAttendanceRates = useMemo(() => {
    return classes.map(c => {
      const classStudents = students.filter(s =>
        s.classId === c.id ||
        (s.className && c.name && s.className.trim().toLowerCase() === c.name.trim().toLowerCase())
      );
      const studentNisns = new Set(classStudents.map(s => (s.nisn || '').trim()));

      const classRecs = validAttendanceRecords.filter(r =>
        studentNisns.has((r.nisn || '').trim()) ||
        r.classId === c.id ||
        (r.className && c.name && r.className.trim().toLowerCase() === c.name.trim().toLowerCase())
      );
      const hadirCount = classRecs.filter(r => r.status === 'Hadir').length;
      const totalLogged = classRecs.length || 1;
      const rate = Math.round((hadirCount / totalLogged) * 100);

      return {
        className: c.name,
        persentase: rate,
        totalSiswa: classStudents.length,
        hadir: hadirCount,
        totalLog: classRecs.length
      };
    });
  }, [classes, students, validAttendanceRecords]);

  // 30 Days Status Distribution for Donut Chart
  const statusDistribution30Days = useMemo(() => {
    let sumH = 0, sumS = 0, sumI = 0, sumA = 0;
    past30DaysData.forEach(d => {
      sumH += d.Hadir;
      sumS += d.Sakit;
      sumI += d.Izin;
      sumA += d.Alpa;
    });

    return [
      { name: 'Hadir', value: sumH, color: '#10b981' }, // Emerald
      { name: 'Sakit', value: sumS, color: '#3b82f6' }, // Blue
      { name: 'Izin', value: sumI, color: '#f59e0b' },  // Amber
      { name: 'Alpa', value: sumA, color: '#f43f5e' },  // Rose
    ];
  }, [past30DaysData]);

  // Helper date formatter
  const formatIndonesianDate = (dateStr: string) => {
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      if (!y || !m || !d) return dateStr;
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const isViewingToday = selectedDate === todayStr;
  const isViewingLatest = selectedDate === latestRecordedDate && latestRecordedDate !== todayStr;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. Header Hero Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-850 text-white p-6 rounded-3xl shadow-xl border border-emerald-800/80 relative overflow-hidden">
        {/* Background Decorative Ripples */}
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute right-32 top-0 w-32 h-32 bg-amber-400/10 rounded-full blur-xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 bg-amber-400 text-slate-950 text-[11px] font-black rounded-full uppercase tracking-wider shadow-xs flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Dashboard Utama
              </span>
              <span className="text-emerald-300 text-xs font-semibold flex items-center gap-1.5 bg-emerald-900/80 px-3 py-1 rounded-full border border-emerald-700/60">
                <Calendar className="w-3.5 h-3.5 text-amber-300" /> {formatIndonesianDate(todayStr)} (WIB)
              </span>
              <span className="text-[11px] text-emerald-200/90 font-mono bg-emerald-950/60 px-2.5 py-0.5 rounded-lg border border-emerald-800/60 flex items-center gap-1">
                <Clock className="w-3 h-3 text-emerald-400" /> Sinkron: {lastRefreshedTime} WIB
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Selamat Datang, <span className="text-amber-300">{user.name}</span>!
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl font-medium">
              Sistem Informasi Presensi Digital Barcode NISN SMA Islam Ra'iyatul Husnan. Pantau statistik dan rekapan kehadiran siswa secara terpadu dan real-time.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto pt-2 lg:pt-0">
            {onRefreshData && (
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-800/90 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs border border-emerald-600/80 shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                title="Segarkan data presensi terbaru dari server"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-300 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Memuat...' : 'Segarkan Data'}</span>
              </button>
            )}

            <button
              onClick={() => onOpenScanner ? onOpenScanner() : onNavigateTab('scan')}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-2xl text-xs shadow-md transition-all active:scale-95 cursor-pointer border border-amber-300"
            >
              <Barcode className="w-4 h-4 text-emerald-950" />
              <span>Buka Scanner NISN</span>
            </button>

            {user.role === 'admin' && (
              <button
                onClick={() => onNavigateTab('settings')}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white font-extrabold rounded-2xl text-xs border border-emerald-600 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-amber-300" />
                <span>Pengaturan</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Tanggal Presensi & Filter Toolbar (SOLVES: Data belum terbaca / 0) */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold shrink-0 border border-emerald-100">
              <Calendar className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <span>Pantau Presensi Berdasarkan Tanggal</span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  {currentRecords.length} Siswa Terbaca
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">
                Pilih tanggal untuk melihat data siswa yang sudah melakukan scan barcode pada hari tersebut
              </p>
            </div>
          </div>

          {/* Quick Date Switcher Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto">
            {/* Shortcut: Hari Ini */}
            <button
              onClick={() => {
                setUserPickedDate(false);
                setSelectedDate(todayStr);
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                isViewingToday
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${todayRecordsCount > 0 ? 'bg-emerald-400' : 'bg-slate-400'}`} />
              <span>Hari Ini</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold ${isViewingToday ? 'bg-emerald-800 text-emerald-100' : 'bg-slate-200 text-slate-700'}`}>
                {todayRecordsCount}
              </span>
            </button>

            {/* Shortcut: Tanggal Terakhir Presensi (if different from today) */}
            {latestRecordedDate && latestRecordedDate !== todayStr && (
              <button
                onClick={() => {
                  setUserPickedDate(true);
                  setSelectedDate(latestRecordedDate);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  isViewingLatest
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Sesi Terakhir ({latestRecordedDate})</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold ${isViewingLatest ? 'bg-emerald-800 text-emerald-100' : 'bg-amber-200/80 text-amber-950'}`}>
                  {latestRecordsCount}
                </span>
              </button>
            )}

            {/* Custom Date Picker */}
            <div className="flex items-center gap-1 bg-slate-100 px-3 py-1 rounded-xl border border-slate-200 text-xs">
              <span className="text-[11px] font-bold text-slate-500">Pilih:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setUserPickedDate(true);
                    setSelectedDate(e.target.value);
                  }
                }}
                className="bg-transparent text-slate-800 font-bold text-xs focus:outline-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Dynamic Context Notice Banner */}
        {isViewingToday && todayRecordsCount === 0 ? (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-extrabold text-amber-950">
                  Belum Ada Presensi Barcode untuk Hari Ini ({formatIndonesianDate(todayStr)})
                </p>
                <p className="text-amber-800 text-[11px] mt-0.5">
                  Tersedia <strong>{latestRecordsCount} rekaman presensi siswa</strong> pada sesi tanggal <strong>{formatIndonesianDate(latestRecordedDate)}</strong>. Anda dapat melihat rekapan tersebut atau langsung memindai barcode siswa.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              {latestRecordedDate !== todayStr && (
                <button
                  onClick={() => setSelectedDate(latestRecordedDate)}
                  className="flex-1 sm:flex-none px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                >
                  <span>Lihat Sesi {latestRecordedDate}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => onOpenScanner ? onOpenScanner() : onNavigateTab('scan')}
                className="flex-1 sm:flex-none px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1"
              >
                <Barcode className="w-3.5 h-3.5" />
                <span>Scan Barcode</span>
              </button>
            </div>
          </div>
        ) : !isViewingToday ? (
          <div className="p-3 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-emerald-950 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Menampilkan rekapan presensi <strong>{formatIndonesianDate(selectedDate)}</strong>: <strong>{currentHadir} Hadir</strong>, <strong>{currentSakit} Sakit</strong>, <strong>{currentIzin} Izin</strong>, <strong>{currentAlpa} Alpa</strong> ({currentRecordedCount} siswa telah terekam).
              </span>
            </div>
            <button
              onClick={() => {
                setUserPickedDate(false);
                setSelectedDate(todayStr);
              }}
              className="px-3 py-1 bg-white hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-xl border border-emerald-200 transition-all cursor-pointer shrink-0"
            >
              Kembali ke Hari Ini
            </button>
          </div>
        ) : null}
      </div>

      {/* 3. Top KPI Summary Cards (Reflects Selected Date) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Siswa */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Total Siswa Terdaftar</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-slate-900">{students.length}</h3>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
              {classes.length} Rombel
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Master Data Siswa Aktif</span>
            <button
              onClick={() => onNavigateTab('master', 'students')}
              className="text-emerald-700 font-bold hover:underline cursor-pointer"
            >
              Kelola
            </button>
          </div>
        </div>

        {/* Card 2: Hadir (Selected Date) */}
        <div
          onClick={() => setRosterTab('recorded')}
          className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
          title="Klik untuk melihat daftar siswa yang sudah hadir"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
              <span>Hadir</span>
              <span className="text-[10px] font-bold text-slate-500 lowercase">({isViewingToday ? 'hari ini' : selectedDate})</span>
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 group-hover:bg-emerald-200 group-hover:scale-105 transition-all flex items-center justify-center font-bold">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-emerald-800">{currentHadir}</h3>
            <span className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
              currentHadirPercentage >= 85 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
            }`}>
              {currentHadirPercentage}% Kehadiran
            </span>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-[11px] text-slate-500 font-medium">
              {onTimeCount} Tepat Waktu • {currentLateStudents.length} Terlambat
            </p>
            <span className="text-[10px] font-bold text-emerald-700 group-hover:underline inline-flex items-center gap-0.5">
              <span>Buka Data</span>
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        {/* Card 3: Sakit & Izin */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-blue-800 uppercase tracking-wider flex items-center gap-1">
              <span>Sakit & Izin</span>
              <span className="text-[10px] font-bold text-slate-500 lowercase">({isViewingToday ? 'hari ini' : selectedDate})</span>
            </span>
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-slate-900">{currentSakit + currentIzin}</h3>
            <div className="flex gap-1">
              <span className="text-[11px] font-extrabold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md">
                {currentSakit} Sakit
              </span>
              <span className="text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                {currentIzin} Izin
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 font-medium mt-2">
            Surat dokter & keterangan izin orang tua
          </p>
        </div>

        {/* Card 4: Alpa / Belum Presensi */}
        <div
          onClick={() => setRosterTab('unrecorded')}
          className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-rose-300 transition-all cursor-pointer group"
          title="Klik untuk membuka daftar siswa yang belum absen"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-rose-800 uppercase tracking-wider flex items-center gap-1">
              <span>Alpa / Belum Absen</span>
              <span className="text-[10px] font-bold text-slate-500 lowercase">({isViewingToday ? 'hari ini' : selectedDate})</span>
            </span>
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-800 group-hover:bg-rose-200 group-hover:scale-105 transition-all flex items-center justify-center font-bold">
              <UserX className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <h3 className="text-2xl font-black text-rose-800">{currentAlpa + currentUnrecordedCount}</h3>
            <span className="text-[11px] font-extrabold text-rose-800 bg-rose-100 px-2 py-1 rounded-lg">
              {currentAlpa} Alpa • {currentUnrecordedCount} Belum
            </span>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-[11px] text-slate-500 font-medium">
              Siswa yang belum ada catatan presensi
            </p>
            <span className="text-[10px] font-bold text-rose-700 group-hover:underline inline-flex items-center gap-0.5">
              <span>Buka Daftar</span>
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </div>

      {/* 4. Detailed Attendance Record Roster / Activity Feed for Selected Date */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Student Attendance Roster on Selected Date */}
        <div className="lg:col-span-2 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
          {/* Header with Dual Tabs: Sudah Absen vs Belum Absen */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setRosterTab('recorded')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  rosterTab === 'recorded'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4 text-emerald-300" />
                <span>Sudah Absen</span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  rosterTab === 'recorded' ? 'bg-emerald-950 text-emerald-200' : 'bg-slate-200 text-slate-700'
                }`}>
                  {currentRecords.length}
                </span>
              </button>

              <button
                onClick={() => setRosterTab('unrecorded')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer relative ${
                  rosterTab === 'unrecorded'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200'
                }`}
              >
                <UserX className="w-4 h-4 text-rose-300" />
                <span>Daftar Siswa Belum Absen</span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  rosterTab === 'unrecorded'
                    ? 'bg-rose-950 text-rose-200'
                    : 'bg-rose-200 text-rose-900'
                }`}>
                  {unrecordedStudents.length} Siswa
                </span>
                {unrecordedStudents.length > 0 && rosterTab !== 'unrecorded' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 absolute -top-1 -right-1 animate-ping" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {rosterTab === 'unrecorded' ? (
                <button
                  onClick={handleExportUnrecordedExcel}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                  title="Unduh Data Siswa yang Belum Absen ke format Excel"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Ekspor Excel</span>
                </button>
              ) : null}

              <button
                onClick={() => onNavigateTab('reports')}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
              >
                <span>Laporan Rekap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Alert Notice on Recorded Tab if Unrecorded Students Exist */}
          {rosterTab === 'recorded' && unrecordedStudents.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl text-xs font-medium flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="truncate">
                  Terdapat <strong className="text-rose-700">{unrecordedStudents.length} siswa</strong> yang belum melakukan presensi pada tanggal {formatIndonesianDate(selectedDate)}.
                </span>
              </div>
              <button
                onClick={() => setRosterTab('unrecorded')}
                className="px-3 py-1 bg-rose-700 hover:bg-rose-800 text-white font-extrabold rounded-xl text-[11px] shrink-0 transition-all cursor-pointer shadow-2xs inline-flex items-center gap-1"
              >
                <span>Buka Siswa Belum Absen</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Quick Success Toast when Attendance is Manually Recorded */}
          {quickSuccessStudent && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 shadow-2xs animate-fadeIn">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Presensi ananda <strong>{quickSuccessStudent}</strong> berhasil dicatat dan diproses ke sistem!</span>
              </div>
              <button
                onClick={() => setQuickSuccessStudent(null)}
                className="text-emerald-700 hover:text-emerald-900 text-[11px] cursor-pointer font-extrabold px-2 py-0.5 rounded-lg hover:bg-emerald-100"
              >
                Tutup
              </button>
            </div>
          )}

          {/* ================= VIEW 1: DATA SISWA YANG SUDAH ABSEN ================= */}
          {rosterTab === 'recorded' && (
            <div className="space-y-3">
              {/* Search and Filters inside Feed */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari siswa atau NISN..."
                    value={feedSearch}
                    onChange={(e) => setFeedSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-emerald-600 transition-all"
                  />
                </div>

                <div>
                  <select
                    value={feedClassFilter}
                    onChange={(e) => setFeedClassFilter(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-emerald-600 transition-all cursor-pointer"
                  >
                    <option value="all">Semua Kelas ({classes.length})</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <select
                    value={feedStatusFilter}
                    onChange={(e) => setFeedStatusFilter(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-emerald-600 transition-all cursor-pointer"
                  >
                    <option value="all">Semua Status</option>
                    <option value="Hadir">Hadir ({currentHadir})</option>
                    <option value="terlambat">Terlambat ({currentLateStudents.length})</option>
                    <option value="Sakit">Sakit ({currentSakit})</option>
                    <option value="Izin">Izin ({currentIzin})</option>
                    <option value="Alpa">Alpa ({currentAlpa})</option>
                  </select>
                </div>
              </div>

              {/* Student Recorded List View */}
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {filteredFeedRecords.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500 space-y-2">
                    <p className="font-bold">Tidak ada data presensi yang sesuai dengan filter.</p>
                    {isViewingToday && todayRecordsCount === 0 && (
                      <div className="pt-2">
                        <button
                          onClick={() => {
                            setUserPickedDate(true);
                            setSelectedDate(latestRecordedDate);
                          }}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Buka Data Tanggal Terakhir ({latestRecordedDate})</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  filteredFeedRecords.map((rec) => {
                    const isLate = rec.status === 'Hadir' && (rec.time > '07:15:00' || (rec.notes && rec.notes.toLowerCase().includes('terlambat')));
                    return (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100/90 rounded-2xl border border-slate-100 hover:border-slate-200 transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-xl font-black flex items-center justify-center text-xs shrink-0 shadow-xs ${
                            rec.status === 'Hadir' ? 'bg-emerald-800 text-amber-300' :
                            rec.status === 'Sakit' ? 'bg-blue-700 text-white' :
                            rec.status === 'Izin' ? 'bg-amber-600 text-white' : 'bg-rose-700 text-white'
                          }`}>
                            {rec.studentName ? rec.studentName.charAt(0) : '?'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-900 truncate">{rec.studentName}</p>
                            <p className="text-[10px] text-slate-500 font-mono">
                              NISN: <span className="font-bold text-slate-700">{rec.nisn}</span> • <span className="font-semibold text-emerald-800">{rec.className || '-'}</span>
                              {rec.notes ? ` • ${rec.notes}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 text-right shrink-0">
                          <div>
                            <div className="flex items-center justify-end gap-1">
                              <span className={`inline-block px-2 py-0.5 rounded-full font-black text-[10px] ${
                                rec.status === 'Hadir' ? 'bg-emerald-100 text-emerald-800' :
                                rec.status === 'Sakit' ? 'bg-blue-100 text-blue-800' :
                                rec.status === 'Izin' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                              }`}>
                                {rec.status}
                              </span>
                              {isLate && (
                                <span className="inline-block px-1.5 py-0.5 rounded-md font-extrabold text-[9px] bg-amber-100 text-amber-800 border border-amber-200">
                                  Terlambat
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                              {rec.time && rec.time !== '-' ? `${rec.time} WIB` : 'Dispensasi/KBM'}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ================= VIEW 2: DAFTAR DATA SISWA YANG BELUM ABSEN ================= */}
          {rosterTab === 'unrecorded' && (
            <div className="space-y-3">
              {/* Info banner about unrecorded roster */}
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-950 rounded-2xl text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black flex items-center gap-1.5 text-rose-900">
                    <UserX className="w-4 h-4 text-rose-700" />
                    <span>Daftar Siswa Belum Absen — {formatIndonesianDate(selectedDate)}</span>
                  </span>
                  <span className="px-2.5 py-0.5 bg-rose-200 text-rose-900 rounded-full font-black text-[10px]">
                    {filteredUnrecordedStudents.length} dari {unrecordedStudents.length} Siswa
                  </span>
                </div>
                <p className="text-[11px] text-rose-800 font-medium leading-relaxed">
                  Menampilkan siswa yang belum memiliki catatan presensi masuk (Hadir/Sakit/Izin/Alpa) pada tanggal ini. Anda dapat langsung mengonfirmasi ke orang tua siswa via WhatsApp atau menandai presensi secara manual.
                </p>
              </div>

              {/* Class Pills Quick Filter */}
              {classes.length > 0 && unrecordedStudents.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5">
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">Filter Kelas:</span>
                  <button
                    onClick={() => setUnrecordedClassFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition-all cursor-pointer ${
                      unrecordedClassFilter === 'all'
                        ? 'bg-rose-700 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Semua ({unrecordedStudents.length})
                  </button>
                  {classes.map(c => {
                    const count = unrecordedCountByClass.get(c.name) || 0;
                    if (count === 0) return null;
                    return (
                      <button
                        key={c.id}
                        onClick={() => setUnrecordedClassFilter(c.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition-all cursor-pointer inline-flex items-center gap-1 ${
                          unrecordedClassFilter === c.id
                            ? 'bg-rose-700 text-white shadow-2xs'
                            : 'bg-rose-100/70 text-rose-900 hover:bg-rose-200/80 border border-rose-200'
                        }`}
                      >
                        <span>{c.name}</span>
                        <span className="font-black px-1.5 py-0.2 rounded-full bg-rose-200 text-rose-950 text-[9px]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Search and Filters inside Unrecorded View */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama siswa, NISN, atau wali..."
                    value={unrecordedSearch}
                    onChange={(e) => setUnrecordedSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-rose-600 transition-all"
                  />
                </div>

                <div>
                  <select
                    value={unrecordedClassFilter}
                    onChange={(e) => setUnrecordedClassFilter(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-rose-600 transition-all cursor-pointer"
                  >
                    <option value="all">Semua Rombel Kelas ({classes.length})</option>
                    {classes.map(c => {
                      const count = unrecordedCountByClass.get(c.name) || 0;
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name} {count > 0 ? `(${count} belum absen)` : '(Lengkap)'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Unrecorded Students List */}
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {unrecordedStudents.length === 0 ? (
                  <div className="p-8 text-center bg-emerald-50 rounded-2xl border border-dashed border-emerald-200 text-xs text-emerald-800 space-y-2">
                    <p className="text-sm font-black">🎉 Alhamdulillah! Seluruh Siswa Sudah Terdata Absensinya!</p>
                    <p className="text-slate-600 font-medium">
                      Tidak ada siswa yang belum absen pada {formatIndonesianDate(selectedDate)}.
                    </p>
                  </div>
                ) : filteredUnrecordedStudents.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                    <p className="font-bold">Tidak ada data siswa belum absen yang sesuai dengan kata kunci atau filter kelas.</p>
                  </div>
                ) : (
                  filteredUnrecordedStudents.map((st, idx) => {
                    const waUrl = getWhatsAppUrl(st.parentPhone, st.name, st.className);
                    const isRecordingThis = isRecordingStudentId === st.id;

                    return (
                      <div
                        key={st.id}
                        className="p-3 bg-white hover:bg-slate-50/90 rounded-2xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl font-black bg-rose-100 text-rose-800 border border-rose-200 flex items-center justify-center text-xs shrink-0 shadow-2xs">
                              {st.name ? st.name.charAt(0) : '?'}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
                                <p className="text-xs font-black text-slate-900 truncate">{st.name}</p>
                                <span className="text-[10px] font-extrabold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md">
                                  {st.className || 'Tanpa Kelas'}
                                </span>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                                  {st.gender === 'L' ? 'L' : 'P'}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                NISN: <span className="font-bold text-slate-700">{st.nisn}</span>
                                {st.parentName && (
                                  <> • Wali: <span className="font-semibold text-slate-700">{st.parentName}</span></>
                                )}
                                {st.parentPhone && (
                                  <> • HP: <span className="font-semibold text-slate-700">{st.parentPhone}</span></>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Actions: WA to Guardian & Quick Mark */}
                          <div className="flex items-center gap-1.5 flex-wrap self-end sm:self-auto shrink-0">
                            {/* WhatsApp Button */}
                            {waUrl ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                                title="Kirim pesan konfirmasi kehadiran ke WhatsApp Wali Murid"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Hubungi WA</span>
                              </a>
                            ) : (
                              <span className="text-[9px] text-slate-400 bg-slate-100 px-2 py-1 rounded-lg">
                                WA (-)
                              </span>
                            )}

                            {/* Quick Attendance Recording Dropdown / Buttons */}
                            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
                              <span className="text-[9px] font-bold text-slate-400 px-1 hidden md:inline">Catat:</span>
                              <button
                                disabled={isRecordingThis}
                                onClick={() => handleQuickRecordAttendance(st, 'Hadir')}
                                className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg text-[9px] font-black transition-all cursor-pointer disabled:opacity-50"
                                title="Tandai Hadir di Dashboard"
                              >
                                {isRecordingThis ? '...' : 'Hadir'}
                              </button>
                              <button
                                disabled={isRecordingThis}
                                onClick={() => handleQuickRecordAttendance(st, 'Sakit')}
                                className="px-2 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-lg text-[9px] font-black transition-all cursor-pointer disabled:opacity-50"
                                title="Tandai Sakit"
                              >
                                Sakit
                              </button>
                              <button
                                disabled={isRecordingThis}
                                onClick={() => handleQuickRecordAttendance(st, 'Izin')}
                                className="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-[9px] font-black transition-all cursor-pointer disabled:opacity-50"
                                title="Tandai Izin"
                              >
                                Izin
                              </button>
                              <button
                                disabled={isRecordingThis}
                                onClick={() => handleQuickRecordAttendance(st, 'Alpa')}
                                className="px-2 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg text-[9px] font-black transition-all cursor-pointer disabled:opacity-50"
                                title="Tandai Alpa"
                              >
                                Alpa
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (1 Col): Late Arrivals & Quick Rombel Breakdown */}
        <div className="space-y-6">
          {/* Box 1: Late Arrivals on Selected Date */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">Siswa Terlambat</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Masuk setelah jam 07:15 WIB</p>
                </div>
              </div>
              <span className="text-xs font-black px-2 py-0.5 bg-amber-100 text-amber-800 rounded-lg">
                {currentLateStudents.length} Siswa
              </span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {currentLateStudents.length === 0 ? (
                <div className="p-4 text-center bg-emerald-50/60 rounded-2xl border border-emerald-100 text-xs text-emerald-800 font-bold">
                  🎉 Luar biasa! Tidak ada siswa terlambat pada tanggal ini.
                </div>
              ) : (
                currentLateStudents.map(rec => (
                  <div key={rec.id} className="p-2.5 bg-amber-50/80 border border-amber-200/80 rounded-2xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-extrabold text-amber-950 truncate">{rec.studentName}</p>
                      <p className="text-[10px] text-amber-800 font-mono">{rec.className} • Jam: {rec.time}</p>
                    </div>
                    <span className="text-[10px] font-black text-amber-900 bg-amber-200 px-2 py-0.5 rounded-md">
                      Terlambat
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Box 2: Quick Rombel Attendance Status */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <School className="w-5 h-5 text-emerald-700" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">Rekap per Rombel Kelas</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Partisipasi siswa pada tanggal ini</p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {classes.map(c => {
                const classStudents = students.filter(s =>
                  s.classId === c.id ||
                  (s.className && c.name && s.className.trim().toLowerCase() === c.name.trim().toLowerCase())
                );
                const classNisns = new Set(classStudents.map(s => (s.nisn || '').trim()));
                const classAtt = currentRecords.filter(r =>
                  classNisns.has((r.nisn || '').trim()) ||
                  r.classId === c.id ||
                  (r.className && c.name && r.className.trim().toLowerCase() === c.name.trim().toLowerCase())
                );
                const classHadir = classAtt.filter(r => r.status === 'Hadir').length;
                const totalInClass = classStudents.length || 1;
                const pct = Math.round((classHadir / totalInClass) * 100);

                const unrecCount = Math.max(0, classStudents.length - classAtt.length);

                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      if (unrecCount > 0) {
                        setRosterTab('unrecorded');
                        setUnrecordedClassFilter(c.id);
                      }
                    }}
                    className={`p-2.5 rounded-xl border space-y-1 transition-all ${
                      unrecCount > 0
                        ? 'bg-slate-50 hover:bg-rose-50/50 border-slate-100 hover:border-rose-200 cursor-pointer'
                        : 'bg-slate-50 border-slate-100'
                    }`}
                    title={unrecCount > 0 ? `Klik untuk melihat ${unrecCount} siswa ${c.name} yang belum absen` : `${c.name} lengkap`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-slate-900">{c.name}</span>
                        {unrecCount > 0 && (
                          <span className="text-[9px] font-black px-1.5 py-0.2 bg-rose-100 text-rose-800 rounded-md">
                            {unrecCount} Belum
                          </span>
                        )}
                      </div>
                      <span className="font-bold text-emerald-700">{classHadir} / {classStudents.length} Hadir ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Visual Charts Section: 30-Day Attendance Statistics */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        {/* Chart Header Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-0.5">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-700" />
              <span>Statistik Kehadiran Siswa 30 Hari Terakhir</span>
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Grafik rekapitulasi tren kehadiran, ketidakhadiran, dan tingkat partisipasi per kelas.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl self-stretch sm:self-auto justify-center">
            <button
              onClick={() => setChartViewMode('trend')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                chartViewMode === 'trend'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tren 30 Hari
            </button>
            <button
              onClick={() => setChartViewMode('classes')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                chartViewMode === 'classes'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Kelas (%)
            </button>
            <button
              onClick={() => setChartViewMode('donut')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                chartViewMode === 'donut'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Komposisi
            </button>
          </div>
        </div>

        {/* View Mode 1: 30-Day Area Chart */}
        {chartViewMode === 'trend' && (
          <div className="space-y-3">
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={past30DaysData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorHadir" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="colorSakit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="colorIzin" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="colorAlpa" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="displayDate" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', borderColor: '#334155', color: '#fff', fontSize: '12px' }}
                    itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                    labelStyle={{ color: '#fbbf24', fontWeight: 'black', marginBottom: '4px' }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Area type="monotone" dataKey="Hadir" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorHadir)" />
                  <Area type="monotone" dataKey="Sakit" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorSakit)" />
                  <Area type="monotone" dataKey="Izin" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#colorIzin)" />
                  <Area type="monotone" dataKey="Alpa" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorAlpa)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 font-semibold border-t border-slate-100">
              <span>* Data dihimpun dari rekaman scan barcode NISN harian</span>
              <span className="text-emerald-800 font-extrabold">Total Record Terbaca: {validAttendanceRecords.length} Data</span>
            </div>
          </div>
        )}

        {/* View Mode 2: Per Class Attendance Rate (Bar Chart) */}
        {chartViewMode === 'classes' && (
          <div className="space-y-3">
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classAttendanceRates} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="className" tick={{ fontSize: 11, fill: '#334155', fontWeight: 'bold' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', borderColor: '#334155', color: '#fff', fontSize: '12px' }}
                    formatter={(value: any) => [`${value}%`, 'Tingkat Kehadiran']}
                  />
                  <Bar dataKey="persentase" fill="#047857" radius={[8, 8, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-slate-500 text-center font-medium">
              Persentase kehadiran rata-rata per rombel kelas terdaftar di SMA Islam Ra'iyatul Husnan.
            </p>
          </div>
        )}

        {/* View Mode 3: Status Distribution (Donut Chart) */}
        {chartViewMode === 'donut' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution30Days}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {statusDistribution30Days.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Rincian Status 30 Hari Terakhir
              </h4>
              {statusDistribution30Days.map(item => (
                <div key={item.name} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-xs font-bold text-slate-800">{item.name}</span>
                  </div>
                  <span className="text-xs font-black text-slate-900">{item.value} Record</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
