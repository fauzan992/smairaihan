import React, { useState, useEffect } from 'react';
import { User, Student, Teacher, ClassRoom, AttendanceRecord, UserRole, BKNote } from './types';
import { apiService } from './services/apiService';
import { HeaderNavbar } from './components/HeaderNavbar';
import { Sidebar } from './components/Sidebar';
import { LoginModal } from './components/LoginModal';
import { AdminDashboard } from './components/AdminDashboard';
import { GuruDashboard } from './components/GuruDashboard';
import { WaliMuridDashboard } from './components/WaliMuridDashboard';
import { BKDashboard } from './components/BKDashboard';
import { getTodayWibDate } from './utils/studentAuthHelper';
import { Shield, GraduationCap, Heart, QrCode, CheckCircle2, RefreshCw } from 'lucide-react';

export type AppTabType = 'dashboard' | 'master' | 'discipline' | 'bk' | 'letters' | 'monitoring40' | 'teacherAdmin' | 'waliMonitoring' | 'scan' | 'reports' | 'import' | 'settings';

export default function App() {
  const [user, setUser] = useState<User | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [bkNotes, setBkNotes] = useState<BKNote[]>([]);
  const [loading, setLoading] = useState(true);

  // Left Sidebar State & Tab Controls
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTabType>('dashboard');
  const [masterSubTab, setMasterSubTab] = useState<'students' | 'teachers' | 'classes' | 'guardians' | 'subjects'>('students');

  // Guard activeTab based on user role when user changes
  useEffect(() => {
    if (user?.role === 'guru' && (activeTab === 'bk' || activeTab === 'letters' || activeTab === 'monitoring40' || activeTab === 'master' || activeTab === 'import' || activeTab === 'settings')) {
      setActiveTab('teacherAdmin');
    }
    if (user?.role === 'bk' && (activeTab === 'master' || activeTab === 'waliMonitoring' || activeTab === 'import' || activeTab === 'settings')) {
      setActiveTab('bk');
    }
  }, [user, activeTab]);

  const fullHistoryLoadedRef = React.useRef(false);
  const fullHistoryLoadingRef = React.useRef(false);
  const userRef = React.useRef<User | null>(null);
  userRef.current = user;

  const getDaysAgoYMD = (days: number): string => {
    const todayWib = getTodayWibDate();
    const [y, m, d] = todayWib.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - days);
    return dt.toISOString().slice(0, 10);
  };

  const mergeAttendanceRecords = (prev: AttendanceRecord[], incoming: AttendanceRecord[]): AttendanceRecord[] => {
    if (!incoming || incoming.length === 0) return prev;
    const map = new Map<string, AttendanceRecord>();
    for (const r of prev) {
      const cleanNisn = String(r.nisn || '').trim();
      if (!cleanNisn || !r.date) continue;
      map.set(`${r.date}_${cleanNisn}`, r);
    }
    for (const r of incoming) {
      const cleanNisn = String(r.nisn || '').trim();
      if (!cleanNisn || !r.date) continue;
      map.set(`${r.date}_${cleanNisn}`, r);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.time || '').localeCompare(a.time || '');
    });
  };

  // Load full attendance history strictly on demand (only when a staff tab needs multi-month history)
  const ensureFullAttendanceHistory = async (force: boolean = false) => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.role === 'wali') return;
    if (!force && (fullHistoryLoadedRef.current || fullHistoryLoadingRef.current)) return;

    fullHistoryLoadingRef.current = true;
    try {
      const att = await apiService.getAttendance({});
      if (userRef.current?.id === activeUser.id) {
        setAttendanceRecords(att.records || []);
        fullHistoryLoadedRef.current = true;
      }
    } catch (err) {
      console.error('Failed loading full attendance history', err);
    } finally {
      fullHistoryLoadingRef.current = false;
    }
  };

  // Fetch only the data needed for the current user role and screen
  const loadAppData = async (showLoadingSpinner: boolean = false, forceFullHistory: boolean = false) => {
    const activeUser = userRef.current;
    try {
      if (!activeUser) {
        // Before login: load ONLY school settings (logo & name)
        await apiService.getSettings();
        return;
      }

      if (showLoadingSpinner) setLoading(true);

      const masterPromise = apiService.getMasterData().then(master => {
        setStudents(master.students || []);
        setTeachers(master.teachers || []);
        setClasses(master.classes || []);
        if (showLoadingSpinner) setLoading(false);
        return master;
      });

      const isWali = activeUser.role === 'wali';
      const waliNisn = (activeUser.childNisn || activeUser.nisn || '').trim();

      let attPromise: Promise<any>;
      if (isWali && waliNisn) {
        // Wali Murid: pull ONLY their own child's attendance records
        attPromise = apiService.getAttendance({ nisn: waliNisn }).then(att => {
          setAttendanceRecords(att.records || []);
          return att;
        });
      } else if (forceFullHistory) {
        attPromise = apiService.getAttendance({}).then(att => {
          setAttendanceRecords(att.records || []);
          fullHistoryLoadedRef.current = true;
          return att;
        });
      } else if (fullHistoryLoadedRef.current) {
        // Already have full history in memory: refresh ONLY last 7 days and merge in-place
        const recentStart = getDaysAgoYMD(7);
        attPromise = apiService.getAttendance({ startDate: recentStart }).then(att => {
          setAttendanceRecords(prev => mergeAttendanceRecords(prev, att.records || []));
          return att;
        });
      } else {
        // Initial staff load: pull ONLY last 30 days (instant Dashboard & charts)
        const initialStart = getDaysAgoYMD(30);
        attPromise = apiService.getAttendance({ startDate: initialStart }).then(att => {
          setAttendanceRecords(prev => mergeAttendanceRecords(prev, att.records || []));
          return att;
        });
      }

      const bkPromise = isWali
        ? Promise.resolve(null)
        : apiService.getBKNotes().then(bkRes => {
            setBkNotes(bkRes.notes || []);
            return bkRes;
          });

      const settingsPromise = apiService.getSettings();

      await Promise.allSettled([masterPromise, attPromise, bkPromise, settingsPromise]);
    } catch (err) {
      console.error('Failed loading app data', err);
    } finally {
      if (showLoadingSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    apiService.pruneBloatedBrowserCache();
    // On app open before login, load ONLY lightweight school settings
    apiService.getSettings().finally(() => setLoading(false));

    // Midnight 12 AM auto-refresh watcher: when day rolls over at 00:00:00 WIB, refresh active data only
    let currentAppWib = getTodayWibDate();
    const midnightInterval = setInterval(() => {
      const freshWib = getTodayWibDate();
      if (freshWib !== currentAppWib) {
        console.log(`[App Midnight 12 AM Rollover] Hari berganti: ${currentAppWib} -> ${freshWib}. Memuat ulang data presensi.`);
        currentAppWib = freshWib;
        if (userRef.current) loadAppData(false);
      }
    }, 15000);

    const handleAttendanceUpdated = (e: Event) => {
      const rec = (e as CustomEvent<AttendanceRecord>).detail;
      if (!rec) return;
      const cleanNisn = String(rec.nisn || '').trim();
      if (!cleanNisn || !rec.date) return;
      setAttendanceRecords(prev => {
        const filtered = prev.filter(
          r => !((r.nisn || '').trim() === cleanNisn && r.date === rec.date)
        );
        return [rec, ...filtered];
      });
    };

    const handleDailyReset = (e: Event) => {
      const detailDate = (e as CustomEvent<{ date?: string }>).detail?.date || getTodayWibDate();
      setAttendanceRecords(prev => prev.filter(r => r.date !== detailDate));
    };

    window.addEventListener('app:attendance-updated', handleAttendanceUpdated);
    window.addEventListener('app:daily-reset', handleDailyReset);

    return () => {
      clearInterval(midnightInterval);
      window.removeEventListener('app:attendance-updated', handleAttendanceUpdated);
      window.removeEventListener('app:daily-reset', handleDailyReset);
    };
  }, []);

  // Load targeted data strictly after a user logs in
  useEffect(() => {
    if (!user) return;
    fullHistoryLoadedRef.current = false;
    loadAppData(true);
  }, [user?.id]);

  // Lazily load multi-month history ONLY when user opens a menu that actually needs it
  useEffect(() => {
    if (!user || user.role === 'wali') return;
    const needsFullHistory =
      activeTab === 'reports' ||
      activeTab === 'discipline' ||
      activeTab === 'bk' ||
      activeTab === 'letters' ||
      activeTab === 'monitoring40' ||
      activeTab === 'waliMonitoring' ||
      activeTab === 'teacherAdmin' ||
      activeTab === 'settings';
    if (needsFullHistory) {
      ensureFullAttendanceHistory(false);
    }
  }, [user?.id, activeTab]);

  const handleLogout = () => {
    fullHistoryLoadedRef.current = false;
    setUser(null);
    setStudents([]);
    setTeachers([]);
    setClasses([]);
    setAttendanceRecords([]);
    setBkNotes([]);
  };

  const handleQuickLogin = async (role: UserRole, usernameArg?: string) => {
    if (role === 'admin') {
      const res = await apiService.login('admin', 'admin', 'admin123');
      if (res.user) setUser(res.user);
    } else if (role === 'guru') {
      const uname = usernameArg || 'ahmad';
      const res = await apiService.login('guru', uname, 'guru123');
      if (res.user) setUser(res.user);
    } else if (role === 'bk') {
      const uname = usernameArg || 'rahma';
      const res = await apiService.login('bk', uname, 'guru123');
      if (res.user) setUser(res.user);
    } else if (role === 'wali') {
      const uname = usernameArg || '0061234501';
      const res = await apiService.login('wali', uname, '123');
      if (res.user) setUser(res.user);
    }
  };

  const handleResetData = async () => {
    if (confirm("Sinkronkan ulang seluruh data sekolah dari database?")) {
      await apiService.resetData();
      await loadAppData(true, true);
    }
  };

  const handleSidebarTabSelect = (
    tab: AppTabType,
    subTab?: 'students' | 'teachers' | 'classes' | 'guardians' | 'subjects'
  ) => {
    setActiveTab(tab);
    if (subTab) setMasterSubTab(subTab);
  };

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-800 font-sans flex flex-col antialiased selection:bg-emerald-500 selection:text-white">
      {/* Top Header */}
      <HeaderNavbar
        user={user}
        onLogout={handleLogout}
        onQuickLogin={handleQuickLogin}
        onResetData={handleResetData}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
      />

      {/* Main Content Area with Left Sidebar Container */}
      <div className="flex flex-1 relative min-h-0">
        {user && user.role !== 'wali' && (
          <Sidebar
            isOpen={isSidebarOpen}
            onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
            user={user}
            activeTab={activeTab}
            onSelectTab={handleSidebarTabSelect}
            masterSubTab={masterSubTab}
          />
        )}

        <main className="flex-1 w-full p-4 md:p-6 transition-all duration-300 overflow-y-auto">
          {!user ? (
            <LoginModal onLoginSuccess={(u) => setUser(u)} />
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-xs font-semibold text-slate-600">Memuat Data SMA Islam Ra'iyatul Husnan...</p>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto">
              {user.role === 'admin' && (
                <AdminDashboard
                  students={students}
                  teachers={teachers}
                  classes={classes}
                  attendanceRecords={attendanceRecords}
                  bkNotes={bkNotes}
                  onRefreshData={loadAppData}
                  externalActiveTab={activeTab}
                  externalMasterSubTab={masterSubTab}
                  onTabChange={(tab, sub) => {
                    setActiveTab(tab);
                    if (sub) setMasterSubTab(sub);
                  }}
                />
              )}

              {user.role === 'guru' && (
                <GuruDashboard
                  user={user}
                  students={students}
                  teachers={teachers}
                  classes={classes}
                  attendanceRecords={attendanceRecords}
                  bkNotes={bkNotes}
                  onRefreshData={loadAppData}
                  externalActiveTab={activeTab}
                  onUserUpdate={(updated) => setUser(updated)}
                />
              )}

              {user.role === 'bk' && (
                <BKDashboard
                  user={user}
                  students={students}
                  teachers={teachers}
                  classes={classes}
                  attendanceRecords={attendanceRecords}
                  bkNotes={bkNotes}
                  onRefreshData={loadAppData}
                  externalActiveTab={activeTab}
                  onTabChange={(tab) => setActiveTab(tab as any)}
                  onUserUpdate={(updated) => setUser(updated)}
                />
              )}

              {user.role === 'wali' && (
                <WaliMuridDashboard
                  user={user}
                  students={students}
                  attendanceRecords={attendanceRecords}
                  onRefreshData={loadAppData}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 text-xs py-4 border-t border-slate-800 text-center relative z-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>© {new Date().getFullYear()} <strong>SMA Islam Ra'iyatul Husnan</strong>. Sistem Absensi Digital QR Code NISN.</span>
          <span className="text-[11px] text-slate-500">Role Active: <strong className="text-amber-400 capitalize">{user ? user.role : 'Guest'}</strong></span>
        </div>
      </footer>
    </div>
  );
}

