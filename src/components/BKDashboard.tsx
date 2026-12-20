import React, { useState, useEffect, useMemo } from 'react';
import { User, Student, ClassRoom, AttendanceRecord, BKNote, Teacher, BKLetterType } from '../types';
import { BKCounselingSection } from './BKCounselingSection';
import { BKLetterManagementSection } from './BKLetterManagementSection';
import { BK40DayMonitoringSection } from './BK40DayMonitoringSection';
import { TeacherClassAdminSection } from './TeacherClassAdminSection';
import { TeacherProfileModal } from './TeacherProfileModal';
import { DisciplineAnalysis } from './DisciplineAnalysis';
import { MainDashboardOverview } from './MainDashboardOverview';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { MonthlyAttendanceReport } from './MonthlyAttendanceReport';
import { MonthlyKBMReport } from './MonthlyKBMReport';
import { exportAttendanceToExcel } from '../utils/excelHelper';
import { getTodayWibDate, isTodayRecord } from '../utils/studentAuthHelper';
import {
  HeartHandshake, BookOpen, Key, Award, LayoutDashboard,
  QrCode, FileSpreadsheet, Barcode, Calendar, Download, RefreshCw,
  CheckCircle2, AlertTriangle, Users, Search, Clock, School, Mail, ScrollText
} from 'lucide-react';

interface BKDashboardProps {
  user: User;
  students: Student[];
  teachers?: Teacher[];
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  bkNotes: BKNote[];
  onRefreshData: () => void;
  externalActiveTab?: string;
  onTabChange?: (tab: 'dashboard' | 'discipline' | 'bk' | 'letters' | 'monitoring40' | 'teacherAdmin' | 'scan' | 'reports') => void;
  onUserUpdate?: (updatedUser: User) => void;
}

export const BKDashboard: React.FC<BKDashboardProps> = ({
  user,
  students,
  teachers = [],
  classes,
  attendanceRecords,
  bkNotes,
  onRefreshData,
  externalActiveTab,
  onTabChange,
  onUserUpdate
}) => {
  // Available tabs for BK Role
  type BKTabType = 'bk' | 'letters' | 'monitoring40' | 'discipline' | 'dashboard' | 'teacherAdmin' | 'scan' | 'reports';

  const [activeTab, setActiveTab] = useState<BKTabType>(() => {
    if (externalActiveTab && ['bk', 'letters', 'monitoring40', 'discipline', 'dashboard', 'teacherAdmin', 'scan', 'reports'].includes(externalActiveTab)) {
      return externalActiveTab as BKTabType;
    }
    return 'bk';
  });

  // Target student and type when navigating from counseling to letters
  const [letterTargetStudent, setLetterTargetStudent] = useState<Student | null>(null);
  const [letterTargetType, setLetterTargetType] = useState<BKLetterType | undefined>(undefined);

  // Keep activeTab in sync with externalActiveTab changes (e.g. from Left Sidebar)
  useEffect(() => {
    if (externalActiveTab && ['bk', 'letters', 'monitoring40', 'discipline', 'dashboard', 'teacherAdmin', 'scan', 'reports'].includes(externalActiveTab)) {
      setActiveTab(externalActiveTab as BKTabType);
    }
  }, [externalActiveTab]);

  const handleTabSelect = (tab: BKTabType) => {
    setActiveTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);

  // Reports Sub-tab state
  const [reportsSubTab, setReportsSubTab] = useState<'monthly' | 'kbm' | 'daily'>('monthly');
  const [selectedDailyClass, setSelectedDailyClass] = useState<string>('all');
  const [selectedDailyDate, setSelectedDailyDate] = useState<string>(() => getTodayWibDate());

  // Metrics for BK Top Bar
  const todayRecords = useMemo(() => {
    return attendanceRecords.filter(r => isTodayRecord(r.date));
  }, [attendanceRecords]);

  const todayPresent = useMemo(() => {
    return todayRecords.filter(r => r.status === 'Hadir').length;
  }, [todayRecords]);

  const highRiskStudentsCount = useMemo(() => {
    const alpaByKey = new Map<string, number>();
    const absentByKey = new Map<string, number>();
    const matchedStudentIds = new Set<string>();

    // Map every studentId & nisn to canonical student.id for single O(N) pass
    const studentKeyToId = new Map<string, string>();
    students.forEach(st => {
      const sId = (st.id || '').trim();
      const sNisn = (st.nisn || '').trim();
      if (sId) studentKeyToId.set(sId, sId);
      if (sNisn) studentKeyToId.set(sNisn, sId || sNisn);
    });

    attendanceRecords.forEach(r => {
      if (r.status === 'Hadir') return;
      const rId = (r.studentId || '').trim();
      const rNisn = (r.nisn || '').trim();
      const target = (rNisn && studentKeyToId.get(rNisn)) || (rId && studentKeyToId.get(rId));
      if (!target) return;
      matchedStudentIds.add(target);
      if (r.status === 'Alpa') {
        alpaByKey.set(target, (alpaByKey.get(target) || 0) + 1);
        absentByKey.set(target, (absentByKey.get(target) || 0) + 1);
      } else if (r.status === 'Sakit' || r.status === 'Izin') {
        absentByKey.set(target, (absentByKey.get(target) || 0) + 1);
      }
    });

    let count = 0;
    matchedStudentIds.forEach(id => {
      if ((alpaByKey.get(id) || 0) >= 3 || (absentByKey.get(id) || 0) >= 7) {
        count++;
      }
    });
    return count;
  }, [students, attendanceRecords]);

  // Handle Export Daily Attendance to Excel
  const handleExportDailyAttendance = () => {
    let filtered = attendanceRecords.filter(r => r.date === selectedDailyDate);
    if (selectedDailyClass !== 'all') {
      filtered = filtered.filter(r => r.classId === selectedDailyClass);
    }
    if (filtered.length === 0) {
      alert(`Tidak ada rekaman presensi pada tanggal ${selectedDailyDate}.`);
      return;
    }
    const targetClass = classes.find(c => c.id === selectedDailyClass);
    const classNameLabel = targetClass ? targetClass.name : 'Semua_Kelas';
    exportAttendanceToExcel(filtered, `Rekap_Presensi_Harian_${selectedDailyDate}`, classNameLabel);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* BK Welcome Header Banner */}
      <div className="bg-gradient-to-r from-teal-950 via-emerald-900 to-slate-900 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden border border-teal-800">
        <div className="absolute right-0 bottom-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-wrap justify-between items-center gap-4 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold text-teal-200 uppercase tracking-widest bg-teal-950/90 px-3 py-1 rounded-full border border-teal-700/60 inline-flex items-center gap-1.5 shadow-2xs">
                <HeartHandshake className="w-3.5 h-3.5 text-teal-400" /> PORTAL LAYANAN GURU BK & KONSELING
              </span>
              <span className="text-[10px] font-extrabold text-emerald-300 uppercase bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-700">
                AKSES AKTIF
              </span>
              {highRiskStudentsCount > 0 && (
                <span className="text-[10px] font-extrabold text-rose-200 bg-rose-950/90 px-2.5 py-0.5 rounded-full border border-rose-700/80 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-rose-400" /> {highRiskStudentsCount} Siswa Perlu Penanganan
                </span>
              )}
            </div>

            <h2 className="text-2xl font-black mt-2 tracking-tight">{user.name}</h2>
            <p className="text-xs text-teal-200/90 mt-1 font-medium">
              Lembaga: <strong className="text-amber-300">SMA Islam Ra'iyatul Husnan</strong> • Status: <span className="bg-teal-950 px-2 py-0.5 rounded border border-teal-700/80 font-bold text-teal-300">Sekolah Swasta / Yayasan</span> • Jabatan: <strong className="text-slate-950 bg-teal-300 font-black px-2.5 py-0.5 rounded-lg text-xs">Guru Bimbingan Konseling (BK)</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowProfileModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-2xl shadow-md transition-transform hover:scale-105 cursor-pointer border border-amber-300"
            >
              <Key className="w-4 h-4" /> Edit Akun & Ubah Password
            </button>
          </div>
        </div>

        {/* Navigation Tabs Bar inside BK Dashboard */}
        <div className="flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-teal-800/80 overflow-x-auto pb-1">
          <button
            onClick={() => handleTabSelect('bk')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'bk'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <HeartHandshake className="w-4 h-4" /> Layanan Bimbingan Konseling (BK)
          </button>

          <button
            onClick={() => handleTabSelect('letters')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'letters'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <ScrollText className="w-4 h-4" /> Manajemen Surat BK
            <span className="text-[9px] bg-teal-900/90 text-amber-300 px-2 py-0.5 rounded-full font-black border border-amber-400/40">
              3 Format
            </span>
          </button>

          {/* Fitur Monitoring 40 Hari Siswa Bermasalah Rujukan Wali Kelas */}
          <button
            onClick={() => handleTabSelect('monitoring40')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'monitoring40'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <Clock className="w-4 h-4 text-amber-300" /> Monitoring 40 Hari BK
            <span className="text-[9px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded-full font-black border border-emerald-500/40">
              Rujukan Wali Kelas
            </span>
          </button>

          <button
            onClick={() => handleTabSelect('discipline')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'discipline'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <Award className="w-4 h-4" /> Analisis Kedisiplinan Siswa
          </button>

          <button
            onClick={() => handleTabSelect('dashboard')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'dashboard'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" /> Dashboard Utama
          </button>

          <button
            onClick={() => handleTabSelect('teacherAdmin')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'teacherAdmin'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <BookOpen className="w-4 h-4" /> Administrasi Kelas & KBM
          </button>

          <button
            onClick={() => handleTabSelect('scan')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'scan'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <QrCode className="w-4 h-4" /> Scan QR Code NISN
          </button>

          <button
            onClick={() => handleTabSelect('reports')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeTab === 'reports'
                ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                : 'bg-teal-950/60 text-teal-200 hover:text-white hover:bg-teal-900/80'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" /> Rekapitulasi Laporan
          </button>
        </div>
      </div>

      {/* TAB 1: LAYANAN BIMBINGAN KONSELING (BK) */}
      {activeTab === 'bk' && (
        <BKCounselingSection
          user={user}
          students={students}
          classes={classes}
          attendanceRecords={attendanceRecords}
          bkNotes={bkNotes}
          onRefreshData={onRefreshData}
          onNavigateToLetters={(st, type) => {
            setLetterTargetStudent(st || null);
            setLetterTargetType(type);
            handleTabSelect('letters');
          }}
        />
      )}

      {/* TAB 1.5: MANAJEMEN PERSURATAN LAYANAN BK */}
      {activeTab === 'letters' && (
        <BKLetterManagementSection
          user={user}
          students={students}
          classes={classes}
          attendanceRecords={attendanceRecords}
          bkNotes={bkNotes}
          onRefreshData={onRefreshData}
          initialStudent={letterTargetStudent}
          initialLetterType={letterTargetType}
        />
      )}

      {/* TAB 1.7: FITUR MONITORING 40 HARI SISWA RUJUKAN WALI KELAS */}
      {activeTab === 'monitoring40' && (
        <BK40DayMonitoringSection
          user={user}
          classes={classes}
          students={students}
          attendanceRecords={attendanceRecords}
          onRefreshData={onRefreshData}
        />
      )}

      {/* TAB 2: ANALISIS KEDISIPLINAN SISWA */}
      {activeTab === 'discipline' && (
        <div className="space-y-4">
          <DisciplineAnalysis
            students={students}
            classes={classes}
            attendanceRecords={attendanceRecords}
          />
        </div>
      )}

      {/* TAB 3: DASHBOARD UTAMA */}
      {activeTab === 'dashboard' && (
        <MainDashboardOverview
          user={user}
          students={students}
          teachers={teachers}
          classes={classes}
          attendanceRecords={attendanceRecords}
          onNavigateTab={(tab) => {
            if (tab === 'discipline' || tab === 'bk' || tab === 'teacherAdmin' || tab === 'scan' || tab === 'reports' || tab === 'dashboard') {
              handleTabSelect(tab);
            }
          }}
          onRefreshData={onRefreshData}
          onOpenScanner={() => handleTabSelect('scan')}
        />
      )}

      {/* TAB 4: ADMINISTRASI KELAS & KBM */}
      {activeTab === 'teacherAdmin' && (
        <TeacherClassAdminSection
          user={user}
          students={students}
          teachers={teachers}
          classes={classes}
          attendanceRecords={attendanceRecords}
          onRefreshData={onRefreshData}
        />
      )}

      {/* TAB 5: SCAN QR CODE & BARCODE NISN */}
      {activeTab === 'scan' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-50 text-teal-800 border border-teal-200 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
                <QrCode className="w-3.5 h-3.5 text-teal-600" /> Presensi Gerbang & Kelas - Guru BK
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Pindai Barcode & QR Code NISN Siswa
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Arahkan kartu QR siswa ke kamera, gunakan scanner USB/Bluetooth, atau cari nama/NISN siswa secara manual.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowScannerModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-teal-800 hover:bg-teal-900 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                <Barcode className="w-4 h-4" /> Mode Layar Penuh
              </button>
            </div>
          </div>

          {/* Quick Attendance Summary Today */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
              <p className="text-[10px] font-extrabold uppercase text-slate-500">Total Siswa Aktif</p>
              <p className="text-2xl font-black text-slate-900 mt-0.5">{students.length}</p>
            </div>
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl">
              <p className="text-[10px] font-extrabold uppercase text-emerald-700">Hadir Hari Ini</p>
              <p className="text-2xl font-black text-emerald-950 mt-0.5">{todayPresent}</p>
            </div>
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl">
              <p className="text-[10px] font-extrabold uppercase text-amber-700">Sakit / Izin Hari Ini</p>
              <p className="text-2xl font-black text-amber-950 mt-0.5">
                {todayRecords.filter(r => r.status === 'Sakit' || r.status === 'Izin').length}
              </p>
            </div>
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl">
              <p className="text-[10px] font-extrabold uppercase text-rose-700">Alpa Hari Ini</p>
              <p className="text-2xl font-black text-rose-950 mt-0.5">
                {todayRecords.filter(r => r.status === 'Alpa').length}
              </p>
            </div>
          </div>

          {/* Inline Scanner */}
          <div className="max-w-2xl mx-auto">
            <BarcodeScannerModal
              isInline={true}
              onSuccessScan={onRefreshData}
              recordedByRole="piket"
              recordedByName={user.name ? `Guru BK (${user.name})` : 'Guru BK'}
              studentsList={students}
            />
          </div>
        </div>
      )}

      {/* TAB 6: REKAPITULASI LAPORAN */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          {/* Subtabs Navigation for Reports */}
          <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap gap-2">
            <button
              onClick={() => setReportsSubTab('monthly')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                reportsSubTab === 'monthly'
                  ? 'bg-teal-700 text-white shadow-sm font-extrabold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Rekapitulasi Presensi Bulanan</span>
            </button>

            <button
              onClick={() => setReportsSubTab('kbm')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                reportsSubTab === 'kbm'
                  ? 'bg-teal-700 text-white shadow-sm font-extrabold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Laporan Presensi KBM & Jurnal Mengajar</span>
            </button>

            <button
              onClick={() => setReportsSubTab('daily')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                reportsSubTab === 'daily'
                  ? 'bg-teal-700 text-white shadow-sm font-extrabold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Presensi Harian Excel</span>
            </button>
          </div>

          {/* Subtab Content */}
          {reportsSubTab === 'monthly' && (
            <MonthlyAttendanceReport
              students={students}
              classes={classes}
              attendanceRecords={attendanceRecords}
            />
          )}

          {reportsSubTab === 'kbm' && (
            <MonthlyKBMReport
              classes={classes}
              teachers={teachers}
            />
          )}

          {reportsSubTab === 'daily' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Download className="w-5 h-5 text-teal-700" /> Ekspor Presensi Harian (.xlsx)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unduh rekaman data kehadiran siswa harian dalam format Excel lengkap dengan jam masuk, kepulangan, dan catatan.
                </p>
              </div>

              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 max-w-xl space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pilih Tanggal Presensi</label>
                  <input
                    type="date"
                    value={selectedDailyDate}
                    onChange={(e) => setSelectedDailyDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pilih Filter Kelas</label>
                  <select
                    value={selectedDailyClass}
                    onChange={(e) => setSelectedDailyClass(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-bold"
                  >
                    <option value="all">Semua Kelas ({classes.length} Kelas)</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportDailyAttendance}
                  className="w-full py-3 bg-teal-800 hover:bg-teal-900 text-white rounded-xl font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-transform hover:scale-[1.01]"
                >
                  <Download className="w-4 h-4" /> Unduh Laporan Excel ({selectedDailyDate})
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Scanner Modal */}
      {showScannerModal && (
        <BarcodeScannerModal
          onClose={() => setShowScannerModal(false)}
          onSuccessScan={onRefreshData}
          recordedByRole="piket"
          recordedByName={user.name ? `Guru BK (${user.name})` : 'Guru BK'}
          studentsList={students}
        />
      )}

      {/* Teacher Profile Edit Modal */}
      {showProfileModal && (
        <TeacherProfileModal
          user={user}
          teachers={teachers}
          onClose={() => setShowProfileModal(false)}
          onSuccess={(updatedUser) => {
            setShowProfileModal(false);
            if (onUserUpdate) onUserUpdate(updatedUser);
            onRefreshData();
          }}
        />
      )}
    </div>
  );
};
