import express from 'express';
import path from 'path';
import zlib from 'zlib';
import { INITIAL_CLASSES, INITIAL_TEACHERS, INITIAL_STUDENTS, generateInitialAttendance, INITIAL_BK_NOTES, INITIAL_WALI_REFERRALS, INITIAL_BK_40_MONITORING } from './src/data/mockDatabase';
import { ClassRoom, Teacher, Student, AttendanceRecord, User, SchoolSettings, HolidayConfig, BKNote, BKLetterRecord, UserRole, WaliKelasReferral, BK40DayMonitoring, BKMonitoringLog, BKMonitoringStatus } from './src/types';
import {
  getCurrentSheetsConfig,
  setCurrentSheetsConfig,
  initGoogleSpreadsheet,
  pushAllToSpreadsheet,
  pullAllFromSpreadsheet,
  appendAttendanceToSpreadsheet
} from './src/services/sheetsServer';
import {
  loadSupabaseConfig,
  saveSupabaseConfig,
  saveLocalDBBackup,
  readLocalDBBackup,
  testSupabaseConnection,
  pushAllToSupabase,
  pullAllFromSupabase,
  uploadStudentPhotoToSupabase,
  deleteTeacherFromSupabase,
  deleteClassFromSupabase,
  deleteStudentFromSupabase,
  upsertStudentToSupabase,
  upsertAttendanceToSupabase,
  upsertClassToSupabase,
  upsertTeacherToSupabase,
  upsertSettingsToSupabase,
  getSupabaseClient,
  decodeStudentFromSupabaseRow,
  fetchAllAttendanceFromSupabase,
  pullSettingsFromSupabase,
  pullMasterDataFromSupabase,
  SUPABASE_SQL_SCHEMA
} from './src/services/supabaseService';
import { syncClassesAndStudentsData, findMatchingClass, inferGradeLevel, normalizeGradeLevel, isMockDemoStudent, isMockDemoAttendanceRecord, MOCK_DEMO_BK_NOTE_IDS, MOCK_DEMO_BK_LETTER_IDS, MOCK_DEMO_WALI_REFERRAL_IDS, MOCK_DEMO_BK_40_IDS } from './src/utils/dataSync';
import { normalizeDateToYMD, isStudentNameMatch, isStudentBirthDateMatch } from './src/utils/studentAuthHelper';

const bootSupabaseCfg = loadSupabaseConfig();
const hasBootSupabase = Boolean(bootSupabaseCfg.url && bootSupabaseCfg.anonKey);
const savedBackup = readLocalDBBackup();
const useEmptyRealStoreInit = Boolean(savedBackup || hasBootSupabase);

// In-memory data store for the application
let classesDB: ClassRoom[] = useEmptyRealStoreInit ? [] : [...INITIAL_CLASSES];
let teachersDB: Teacher[] = useEmptyRealStoreInit ? [] : [...INITIAL_TEACHERS];
let studentsDB: Student[] = useEmptyRealStoreInit ? [] : [...INITIAL_STUDENTS];
let attendanceDB: AttendanceRecord[] = useEmptyRealStoreInit ? [] : generateInitialAttendance();
let bkNotesDB: BKNote[] = useEmptyRealStoreInit ? [] : [...INITIAL_BK_NOTES];
let waliReferralsDB: WaliKelasReferral[] = useEmptyRealStoreInit ? [] : [...INITIAL_WALI_REFERRALS];
let bk40DayMonitoringDB: BK40DayMonitoring[] = useEmptyRealStoreInit ? [] : [...INITIAL_BK_40_MONITORING];
let bkLettersDB: BKLetterRecord[] = [];
let schoolSettingsDB: SchoolSettings = {
  namaSekolah: "SMA ISLAM RA'IYATUL HUSNAN",
  subNamaSekolah: "WRINGIN BONDOWOSO",
  npsn: "20521620",
  nss: "302052202010",
  akreditasi: "B",
  alamat: "Jl. Raya Wringin No. 45",
  desaKelurahan: "Wringin",
  kecamatan: "Wringin",
  kabupatenKota: "Bondowoso",
  provinsi: "Jawa Timur",
  kodePos: "68252",
  telepon: "(0332) 421xxx / 081234567890",
  email: "smaislam.raiyatulhusnan@gmail.sch.id",
  website: "www.smaislam-raiyatulhusnan.sch.id",
  logoUrl: "/school-logo.png",
  namaKepalaSekolah: "SAIFURRAHMAN, SH",
  nipKepalaSekolah: "",
  naunganYayasan: "Yayasan Ra'iyatul Husnan Wringin",

  jamMasuk: '07:00',
  batasTerlambat: '07:15',
  jamPulang: '14:00',
  batasPulang: '16:00',
  hariLiburRutin: [0, 6], // 0 = Minggu, 6 = Sabtu
  hariLiburKhusus: [
    { id: 'hol-1', date: '2026-08-17', name: 'HUT Kemerdekaan RI ke-81', isNational: true },
    { id: 'hol-2', date: '2026-05-01', name: 'Hari Buruh Nasional', isNational: true },
    { id: 'hol-3', date: '2026-06-01', name: 'Hari Lahir Pancasila', isNational: true },
    { id: 'hol-4', date: '2026-12-25', name: 'Hari Raya Natal & Libur Semester', isNational: true }
  ],
  allowAbsenLibur: true
};

// Track recently written attendance records in memory to guarantee read-after-write consistency
const recentLocalAttendanceWrites = new Map<string, { record: AttendanceRecord; updatedAt: number }>();

// Load local persistent backup if exists
if (savedBackup) {
  if (Array.isArray(savedBackup.classes)) classesDB = savedBackup.classes;
  if (Array.isArray(savedBackup.teachers)) teachersDB = savedBackup.teachers;
  if (Array.isArray(savedBackup.students)) {
    const hasRealSt = savedBackup.students.some(s => !isMockDemoStudent(s));
    studentsDB = hasRealSt
      ? savedBackup.students.filter(s => !isMockDemoStudent(s))
      : savedBackup.students;
  }
  if (Array.isArray(savedBackup.attendance)) {
    const hasRealSt = studentsDB.some(s => !isMockDemoStudent(s));
    attendanceDB = (hasRealSt || hasBootSupabase)
      ? savedBackup.attendance.filter(a => !isMockDemoAttendanceRecord(a))
      : savedBackup.attendance;
  }
  if (Array.isArray(savedBackup.bkNotes)) {
    bkNotesDB = savedBackup.bkNotes.filter(n => !MOCK_DEMO_BK_NOTE_IDS.has(n.id));
  }
  if (Array.isArray(savedBackup.bkLetters)) {
    bkLettersDB = savedBackup.bkLetters.filter(l => !MOCK_DEMO_BK_LETTER_IDS.has(l.id));
  }
  if (Array.isArray(savedBackup.waliReferrals)) {
    waliReferralsDB = savedBackup.waliReferrals.filter(r => !MOCK_DEMO_WALI_REFERRAL_IDS.has(r.id));
  }
  if (Array.isArray(savedBackup.bk40DayMonitoring)) {
    bk40DayMonitoringDB = savedBackup.bk40DayMonitoring.filter(m => !MOCK_DEMO_BK_40_IDS.has(m.id));
  }
  if (savedBackup.settings) {
    schoolSettingsDB = {
      ...schoolSettingsDB,
      ...savedBackup.settings,
      allowAbsenLibur: savedBackup.settings.allowAbsenLibur !== undefined ? savedBackup.settings.allowAbsenLibur : true
    };
    if (!schoolSettingsDB.namaKepalaSekolah || schoolSettingsDB.namaKepalaSekolah === "Ust. Ahmad Fausan, S.Pd") {
      schoolSettingsDB.namaKepalaSekolah = "SAIFURRAHMAN, SH";
    }
    if (schoolSettingsDB.nipKepalaSekolah === "198504122010011002") {
      schoolSettingsDB.nipKepalaSekolah = "";
    }
  }
}

// Track hydration and recent mutations so mock seed data NEVER overwrites Supabase or fresh edits
const isBackupAttendanceTruncated = Boolean(
  hasBootSupabase && savedBackup && Array.isArray(savedBackup.attendance) && savedBackup.attendance.length <= 1000
);
let hasHydratedFromCloudOrBackup = Boolean(savedBackup) && !isBackupAttendanceTruncated;
let hydrationInFlight: Promise<void> | null = null;
let lastLocalMasterMutationAt = 0;
let lastCloudMasterPullAt = 0;
let lastCloudSettingsPullAt = 0;
let lastFullAttendanceSyncAt = 0;
let lastIncrementalAttendanceSyncAt = 0;
let fullAttendanceSyncInFlight: Promise<any[]> | null = null;
let incrementalAttendanceSyncInFlight: Promise<void> | null = null;
let masterPullInFlight: Promise<void> | null = null;

// Initial auto-sync of class, student, and teacher relations
const initialSynced = syncClassesAndStudentsData(classesDB, studentsDB, teachersDB);
classesDB = initialSynced.classes;
studentsDB = initialSynced.students;
teachersDB = initialSynced.teachers;

// Helper to clean attendance records: keep all records that have student information
const cleanOrphanAttendance = () => {
  const hasRealSt = studentsDB.some(s => !isMockDemoStudent(s));
  attendanceDB = attendanceDB.filter(a => {
    if ((hasRealSt || hasBootSupabase) && isMockDemoAttendanceRecord(a)) return false;
    return Boolean(
      (a.nisn && String(a.nisn).trim()) ||
      (a.studentId && String(a.studentId).trim()) ||
      (a.studentName && String(a.studentName).trim())
    );
  });
};

cleanOrphanAttendance();

if (!savedBackup && !hasBootSupabase) {
  // Only persist initial mock data locally when Supabase is NOT configured
  saveLocalDBBackup({
    classes: classesDB,
    teachers: teachersDB,
    students: studentsDB,
    attendance: attendanceDB,
    bkNotes: bkNotesDB,
    bkLetters: bkLettersDB,
    waliReferrals: waliReferralsDB,
    bk40DayMonitoring: bk40DayMonitoringDB,
    settings: schoolSettingsDB
  });
}

const ensureServerHydrated = async (force = false) => {
  if (hasHydratedFromCloudOrBackup && !force) return;
  if (hydrationInFlight) return hydrationInFlight;
  hydrationInFlight = (async () => {
    try {
      const cfg = loadSupabaseConfig();
      if (cfg.url && cfg.anonKey && cfg.status === 'connected') {
        const initSync = await pullAllFromSupabase();
        if (initSync && initSync.success && initSync.data) {
          if (initSync.data.classes.length > 0) classesDB = initSync.data.classes;
          if (initSync.data.teachers.length > 0) teachersDB = initSync.data.teachers;
          if (initSync.data.students.length > 0) studentsDB = initSync.data.students;
          if (initSync.data.attendance.length > 0) attendanceDB = initSync.data.attendance;
          if (initSync.data.settings) schoolSettingsDB = { ...schoolSettingsDB, ...initSync.data.settings };
          const synced = syncClassesAndStudentsData(classesDB, studentsDB, teachersDB);
          classesDB = synced.classes;
          studentsDB = synced.students;
          teachersDB = synced.teachers;
          cleanOrphanAttendance();
          hasHydratedFromCloudOrBackup = true;
          lastCloudMasterPullAt = Date.now();
          lastFullAttendanceSyncAt = Date.now();
          lastIncrementalAttendanceSyncAt = Date.now();
          console.log(`[Supabase Hydrate] Loaded ${studentsDB.length} students, ${classesDB.length} classes, ${teachersDB.length} teachers, ${attendanceDB.length} attendance records from Supabase.`);
          return;
        }
      }
    } catch (err) {
      console.warn('[Supabase Hydrate] Warning during hydration:', err);
    } finally {
      hydrationInFlight = null;
    }
    hasHydratedFromCloudOrBackup = true;
  })();
  return hydrationInFlight;
};

// Helper to save local DB backup safely (Supabase writes are handled surgically by individual endpoints)
const persistData = (_skipSupabasePush = false) => {
  const synced = syncClassesAndStudentsData(classesDB, studentsDB, teachersDB);
  classesDB = synced.classes;
  studentsDB = synced.students;
  teachersDB = synced.teachers;

  cleanOrphanAttendance();

  if (!hasHydratedFromCloudOrBackup) {
    console.warn('[persistData] Skipping backup because server store is not hydrated yet.');
    return;
  }

  saveLocalDBBackup({
    classes: classesDB,
    teachers: teachersDB,
    students: studentsDB,
    attendance: attendanceDB,
    bkNotes: bkNotesDB,
    bkLetters: bkLettersDB,
    waliReferrals: waliReferralsDB,
    bk40DayMonitoring: bk40DayMonitoringDB,
    settings: schoolSettingsDB
  });
};

// Debounced background backup writer so rapid barcode scans never block on 5MB synchronous disk writes
let persistTimer: ReturnType<typeof setTimeout> | null = null;
const schedulePersistData = (delayMs = 1500) => {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      persistData();
    } catch (e) {
      console.warn('[schedulePersistData] Warning:', e);
    }
  }, delayMs);
};

// Fast non-blocking Supabase upsert with 1 automatic retry so scans return instantly without losing data
const queueAttendanceUpsertToSupabase = (recordOrList: AttendanceRecord | AttendanceRecord[]) => {
  setImmediate(async () => {
    try {
      const res = await upsertAttendanceToSupabase(recordOrList);
      if (!res?.success) {
        setTimeout(() => {
          upsertAttendanceToSupabase(recordOrList).catch(err => {
            console.warn('[Supabase Retry Warning on Scan]:', err);
          });
        }, 1500);
      }
    } catch (sbErr) {
      console.warn('[Supabase Sync Warning on Scan, retrying once]:', sbErr);
      setTimeout(() => {
        upsertAttendanceToSupabase(recordOrList).catch(err => {
          console.warn('[Supabase Retry Warning on Scan]:', err);
        });
      }, 1500);
    }
  });
};

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Prevent caching for all API responses, gzip large JSON payloads (~25x smaller), and ensure server store is hydrated
app.use('/api', async (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip')) {
    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      try {
        const jsonStr = JSON.stringify(body);
        if (jsonStr.length < 10240) {
          return originalJson(body);
        }
        zlib.gzip(Buffer.from(jsonStr), (err, compressed) => {
          if (res.headersSent) return;
          if (err) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            return res.send(jsonStr);
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Length', String(compressed.length));
          return res.send(compressed);
        });
        return res;
      } catch {
        return originalJson(body);
      }
    };
  }

  if (!req.path.startsWith('/supabase') && req.path !== '/reset-data') {
    await ensureServerHydrated();
  }
  next();
});

async function startServer() {

  // Helper for current date in YYYY-MM-DD (Asia/Jakarta / WIB)
  const getTodayStr = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
      const d = new Date();
      return d.toISOString().split('T')[0];
    }
  };

  // Helper for current time in HH:mm:ss (Asia/Jakarta / WIB)
  const getTimeStr = () => {
    try {
      return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date()).replace(/\./g, ':');
    } catch {
      const d = new Date();
      return d.toTimeString().split(' ')[0];
    }
  };

  // Helper: Check if date is a holiday (routine or custom)
  const checkIsHoliday = (dateStr: string) => {
    const d = new Date(dateStr);
    const dayOfWeek = d.getDay(); // 0 = Minggu, 6 = Sabtu
    const isRoutine = schoolSettingsDB.hariLiburRutin.includes(dayOfWeek);
    const customHoliday = schoolSettingsDB.hariLiburKhusus.find(h => h.date === dateStr);

    if (customHoliday) {
      return { isHoliday: true, name: customHoliday.name };
    }
    if (isRoutine) {
      const daysName = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      return { isHoliday: true, name: `Libur Rutin (${daysName[dayOfWeek]})` };
    }
    return { isHoliday: false, name: '' };
  };

  // Helper: Check if scan time is late
  const checkIsLate = (timeStr: string) => {
    if (!schoolSettingsDB.batasTerlambat) return false;
    const currentHHMM = timeStr.substring(0, 5);
    return currentHHMM > schoolSettingsDB.batasTerlambat;
  };

  // Helper: Check if checkout time is early dismissal
  const checkIsEarlyDismissal = (timeStr: string) => {
    if (!schoolSettingsDB.jamPulang) return false;
    const currentHHMM = timeStr.substring(0, 5);
    return currentHHMM < schoolSettingsDB.jamPulang;
  };

  // ==================== MIDNIGHT 12 MALAM AUTO-RESET SCHEDULER (00:00:00 WIB) ====================
  let lastCheckedDate = getTodayStr();

  const runMidnightRolloverCheck = () => {
    try {
      const currentDate = getTodayStr();
      if (currentDate !== lastCheckedDate) {
        console.log(`[Auto-Reset 12 Malam WIB] Tanggal berganti: ${lastCheckedDate} -> ${currentDate}. Pencatatan kehadiran harian di-reset untuk hari baru.`);
        // Clear live scan transient write locks
        recentLocalAttendanceWrites.clear();
        lastCheckedDate = currentDate;
        // Persist local clean backup only without pushing master classes/teachers
        if (hasHydratedFromCloudOrBackup) {
          persistData(true);
        }
      }
    } catch (e) {
      console.error('[Auto-Reset 12 Malam WIB Error]:', e);
    }
  };

  // Run midnight check every 15 seconds to ensure instant rollover at 00:00:00 WIB
  setInterval(runMidnightRolloverCheck, 15000);

  // ==================== API ROUTES ====================

  // Settings Endpoints (lightweight pull with 60s TTL — NEVER downloads attendance!)
  app.get('/api/settings', async (req, res) => {
    const cfg = loadSupabaseConfig();
    if (
      cfg.url &&
      cfg.anonKey &&
      cfg.status === 'connected' &&
      Date.now() - lastCloudSettingsPullAt > 60000
    ) {
      try {
        const pulled = await pullSettingsFromSupabase();
        if (pulled.success && pulled.settings) {
          schoolSettingsDB = { ...schoolSettingsDB, ...pulled.settings };
          lastCloudSettingsPullAt = Date.now();
        }
      } catch (e) {
        console.warn('Error syncing settings from Supabase on GET /api/settings:', e);
      }
    }
    res.json({ success: true, settings: schoolSettingsDB });
  });

  app.post('/api/settings', async (req, res) => {
    const {
      namaSekolah,
      subNamaSekolah,
      npsn,
      nss,
      akreditasi,
      alamat,
      desaKelurahan,
      kecamatan,
      kabupatenKota,
      provinsi,
      kodePos,
      telepon,
      email,
      website,
      logoUrl,
      namaKepalaSekolah,
      nipKepalaSekolah,
      naunganYayasan,
      jamMasuk,
      batasTerlambat,
      jamPulang,
      batasPulang,
      hariLiburRutin,
      hariLiburKhusus,
      allowAbsenLibur
    } = req.body;

    schoolSettingsDB = {
      namaSekolah: namaSekolah !== undefined ? namaSekolah : (schoolSettingsDB.namaSekolah || "SMA ISLAM RA'IYATUL HUSNAN"),
      subNamaSekolah: subNamaSekolah !== undefined ? subNamaSekolah : (schoolSettingsDB.subNamaSekolah || "WRINGIN BONDOWOSO"),
      npsn: npsn !== undefined ? npsn : schoolSettingsDB.npsn,
      nss: nss !== undefined ? nss : schoolSettingsDB.nss,
      akreditasi: akreditasi !== undefined ? akreditasi : schoolSettingsDB.akreditasi,
      alamat: alamat !== undefined ? alamat : schoolSettingsDB.alamat,
      desaKelurahan: desaKelurahan !== undefined ? desaKelurahan : schoolSettingsDB.desaKelurahan,
      kecamatan: kecamatan !== undefined ? kecamatan : schoolSettingsDB.kecamatan,
      kabupatenKota: kabupatenKota !== undefined ? kabupatenKota : schoolSettingsDB.kabupatenKota,
      provinsi: provinsi !== undefined ? provinsi : schoolSettingsDB.provinsi,
      kodePos: kodePos !== undefined ? kodePos : schoolSettingsDB.kodePos,
      telepon: telepon !== undefined ? telepon : schoolSettingsDB.telepon,
      email: email !== undefined ? email : schoolSettingsDB.email,
      website: website !== undefined ? website : schoolSettingsDB.website,
      logoUrl: logoUrl !== undefined ? logoUrl : schoolSettingsDB.logoUrl,
      namaKepalaSekolah: namaKepalaSekolah !== undefined ? namaKepalaSekolah : schoolSettingsDB.namaKepalaSekolah,
      nipKepalaSekolah: nipKepalaSekolah !== undefined ? nipKepalaSekolah : schoolSettingsDB.nipKepalaSekolah,
      naunganYayasan: naunganYayasan !== undefined ? naunganYayasan : schoolSettingsDB.naunganYayasan,

      jamMasuk: jamMasuk || schoolSettingsDB.jamMasuk,
      batasTerlambat: batasTerlambat || schoolSettingsDB.batasTerlambat,
      jamPulang: jamPulang || schoolSettingsDB.jamPulang,
      batasPulang: batasPulang || schoolSettingsDB.batasPulang,
      hariLiburRutin: Array.isArray(hariLiburRutin) ? hariLiburRutin : schoolSettingsDB.hariLiburRutin,
      hariLiburKhusus: Array.isArray(hariLiburKhusus) ? hariLiburKhusus : schoolSettingsDB.hariLiburKhusus,
      allowAbsenLibur: typeof allowAbsenLibur === 'boolean' ? allowAbsenLibur : schoolSettingsDB.allowAbsenLibur
    };

    persistData(true);
    await upsertSettingsToSupabase(schoolSettingsDB);
    res.json({ success: true, settings: schoolSettingsDB, message: 'Pengaturan identitas & presensi sekolah berhasil disimpan!' });
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', school: "SMA Islam Ra'iyatul Husnan" });
  });

  // Login authentication
  app.post('/api/auth/login', (req, res) => {
    const { role, username, password } = req.body;

    if (!username) {
      return res.status(400).json({ error: 'Username/NIP/NISN wajib diisi.' });
    }

    const trimmedUsername = username.trim();
    const trimmedPassword = (password || '').trim();

    if (role === 'wali') {
      const cleanInput = trimmedUsername.replace(/\D/g, '');
      
      // 1. Try finding by NISN
      let student = studentsDB.find(s => s.nisn === trimmedUsername);

      // 2. Try finding by Parent Phone (if input is numeric and length >= 8)
      if (!student && cleanInput.length >= 8) {
        student = studentsDB.find(s => {
          const sPhoneClean = (s.parentPhone || '').replace(/\D/g, '');
          if (!sPhoneClean) return false;
          return sPhoneClean === cleanInput || 
                 sPhoneClean.endsWith(cleanInput) || 
                 cleanInput.endsWith(sPhoneClean) ||
                 (cleanInput.startsWith('0') && sPhoneClean === '62' + cleanInput.slice(1)) ||
                 (cleanInput.startsWith('62') && sPhoneClean === '0' + cleanInput.slice(2));
        });
      }

      // 3. Fallback: check persistent backup ONLY if in-memory studentsDB is empty (avoids blocking 5MB JSON parse)
      if (!student && studentsDB.length === 0) {
        const backup = readLocalDBBackup();
        if (backup && backup.students) {
          student = backup.students.find(s => s.nisn === trimmedUsername || ((s.parentPhone || '').replace(/\D/g, '') === cleanInput && cleanInput.length >= 8));
          if (student && !studentsDB.some(s => s.id === student!.id)) {
            studentsDB.push(student);
          }
        }
      }

      if (student) {
        const waliUser: User = {
          id: `wali-${student.id}`,
          username: student.nisn,
          name: student.parentName || `Wali dari ${student.name}`,
          role: 'wali',
          nisn: student.nisn,
          childNisn: student.nisn,
          childName: student.name,
          className: student.className
        };
        return res.json({ success: true, user: waliUser, student });
      } else {
        return res.status(404).json({ 
          error: `Data Siswa / Nomor HP Wali tidak ditemukan. Pastikan NISN atau No. WhatsApp sudah benar dan terdaftar di sekolah.` 
        });
      }
    }

    // Auto-detect Staff Role (Admin / Guru / BK) based on Username & Password
    const lowerUname = trimmedUsername.toLowerCase();

    // 1. Check Default Admin Account
    if ((lowerUname === 'admin' || lowerUname === 'admin@smaislam.sch.id' || lowerUname === '123456') && (trimmedPassword === 'admin123' || trimmedPassword === '123456' || trimmedPassword === '123')) {
      const adminUser: User = {
        id: 'admin-1',
        username: 'admin',
        name: 'Administrator Utama',
        role: 'admin'
      };
      return res.json({ success: true, user: adminUser });
    }

    // 2. Check Teacher in DB (Guru / BK / Admin Teacher)
    const teacher = teachersDB.find(
      t => (t.username.toLowerCase() === lowerUname || t.nip === trimmedUsername)
    );

    if (teacher) {
      const validPass = (teacher.password && trimmedPassword === teacher.password) ||
                        trimmedPassword === 'guru123' || 
                        trimmedPassword === 'admin123' || 
                        trimmedPassword === 'bk123' ||
                        trimmedPassword === '123' || 
                        trimmedPassword === teacher.nip || 
                        trimmedPassword === teacher.nip.slice(-6);

      if (validPass) {
        const teacherRole: UserRole = (teacher.role as UserRole) || 'guru';
        const userObj: User = {
          id: teacher.id,
          username: teacher.username,
          name: teacher.name,
          role: teacherRole,
          nip: teacher.nip,
          classId: teacher.assignedClassId,
          className: teacher.assignedClassName
        };
        return res.json({ success: true, user: userObj });
      } else {
        return res.status(401).json({ error: 'Password yang Anda masukkan salah.' });
      }
    }

    // 3. Check BK alias (prefer real BK teacher registered in teachersDB)
    if (lowerUname === 'bk') {
      const realBk = teachersDB.find(t => t.role === 'bk' || (t.subject && t.subject.toLowerCase().includes('bk')));
      if (realBk) {
        const validPass = (realBk.password && trimmedPassword === realBk.password) ||
                          trimmedPassword === 'bk123' ||
                          trimmedPassword === 'guru123' ||
                          trimmedPassword === 'admin123' ||
                          trimmedPassword === '123' ||
                          trimmedPassword === realBk.nip ||
                          trimmedPassword === realBk.nip.slice(-6);
        if (validPass) {
          return res.json({
            success: true,
            user: {
              id: realBk.id,
              username: realBk.username,
              name: realBk.name,
              role: 'bk',
              nip: realBk.nip
            }
          });
        }
        return res.status(401).json({ error: 'Password Guru BK salah.' });
      }
    }

    if (!hasBootSupabase && teachersDB.length === 0 && (lowerUname === 'bk' || lowerUname === 'rahma') && (trimmedPassword === 'bk123' || trimmedPassword === 'guru123' || trimmedPassword === 'admin123' || trimmedPassword === '123')) {
      const defaultBkUser: User = {
        id: 'tch-bk',
        username: 'rahma',
        name: 'Guru BK',
        role: 'bk',
        nip: ''
      };
      return res.json({ success: true, user: defaultBkUser });
    }

    return res.status(401).json({ error: 'Username/NIP atau password yang Anda masukkan salah.' });
  });

  // Secure Wali Murid Verification Endpoint (Verification by Student Name & Birth Date)
  app.post('/api/auth/wali/verify', async (req, res) => {
    const { studentName, birthDate, parentPhone } = req.body;

    if (!studentName || (!birthDate && !parentPhone)) {
      return res.status(400).json({ error: 'Nama Lengkap Siswa dan Tanggal Lahir wajib diisi.' });
    }

    const cleanInputPhone = parentPhone ? String(parentPhone).replace(/\D/g, '') : '';

    const performMatch = (studentsList: Student[]): Student | undefined => {
      return studentsList.find(s => {
        // Name matching using flexible helper
        const nameMatches = isStudentNameMatch(s.name, studentName);
        if (!nameMatches) return false;

        // Birth date matching
        if (birthDate) {
          if (isStudentBirthDateMatch(s.birthDate, birthDate)) {
            return true;
          }
        }

        // Optional phone fallback if provided
        if (cleanInputPhone && cleanInputPhone.length >= 4) {
          const sPhoneClean = (s.parentPhone || '').replace(/\D/g, '');
          if (sPhoneClean) {
            const phoneMatches = sPhoneClean === cleanInputPhone ||
                                 sPhoneClean.endsWith(cleanInputPhone) ||
                                 cleanInputPhone.endsWith(sPhoneClean) ||
                                 (cleanInputPhone.startsWith('0') && sPhoneClean === '62' + cleanInputPhone.slice(1)) ||
                                 (cleanInputPhone.startsWith('62') && sPhoneClean === '0' + cleanInputPhone.slice(2));
            if (phoneMatches) return true;
          }
        }

        return false;
      });
    };

    // 1. Search in current in-memory studentsDB
    let matched = performMatch(studentsDB);

    // 2. If not found and memory is empty, check local file backup (avoids blocking 5MB JSON parse on normal requests)
    if (!matched && studentsDB.length === 0) {
      const backup = readLocalDBBackup();
      if (backup && backup.students && backup.students.length > 0) {
        matched = performMatch(backup.students);
        if (matched && !studentsDB.some(s => s.id === matched!.id)) {
          studentsDB.push(matched);
        }
      }
    }

    // 3. If still not found, perform a targeted Supabase lookup instead of pulling all students
    if (!matched) {
      try {
        const supabase = getSupabaseClient();
        if (supabase) {
          const nameTokens = String(studentName)
            .trim()
            .split(/\s+/)
            .map(t => t.replace(/[^a-zA-Z0-9]/g, ''))
            .filter(t => t.length >= 3)
            .sort((a, b) => b.length - a.length);
          const query = studentsDB.length === 0 || nameTokens.length === 0
            ? supabase.from('students').select('*').limit(500)
            : supabase.from('students').select('*').ilike('name', `%${nameTokens[0]}%`).limit(30);
          const { data: supaStudents } = await query;
          if (supaStudents && supaStudents.length > 0) {
            const mappedSupa: Student[] = supaStudents.map((s: any) => decodeStudentFromSupabaseRow(s));
            matched = performMatch(mappedSupa);
            if (matched && !studentsDB.some(s => s.id === matched!.id)) {
              studentsDB.push(matched);
            }
          }
        }
      } catch (err) {
        console.warn('Supabase verify lookup fallback error:', err);
      }
    }

    if (matched) {
      const waliUser: User = {
        id: `wali-${matched.id}`,
        username: matched.nisn,
        name: matched.parentName || `Wali dari ${matched.name}`,
        role: 'wali',
        nisn: matched.nisn,
        childNisn: matched.nisn,
        childName: matched.name,
        className: matched.className
      };
      return res.json({
        success: true,
        user: waliUser,
        studentInfo: {
          name: matched.name,
          className: matched.className,
          nisn: matched.nisn
        },
        message: 'Verifikasi identitas wali murid berhasil!'
      });
    }

    return res.status(404).json({
      error: 'Data tidak cocok. Pastikan Nama Lengkap Siswa dan Tanggal Lahir sesuai dengan data yang terdaftar di sekolah.'
    });
  });

  // Shared lightweight master data refresher (classes, teachers, students ONLY — never downloads 13k attendance rows)
  const refreshMasterDataFromCloudIfNeeded = async (force = false) => {
    const cfg = loadSupabaseConfig();
    const timeSinceLocalMutation = Date.now() - lastLocalMasterMutationAt;
    const timeSinceLastPull = Date.now() - lastCloudMasterPullAt;
    const shouldPullFromCloud = Boolean(
      cfg.url && cfg.anonKey && cfg.status === 'connected' &&
      (force || (timeSinceLocalMutation > 30000 && (Boolean(process.env.VERCEL) || timeSinceLastPull > 60000)))
    );
    if (!shouldPullFromCloud) return;
    if (masterPullInFlight) return masterPullInFlight;
    masterPullInFlight = (async () => {
      try {
        const pulled = await pullMasterDataFromSupabase(teachersDB, studentsDB);
        if (pulled.success && pulled.data) {
          if (pulled.data.classes && pulled.data.classes.length > 0) classesDB = pulled.data.classes;
          if (pulled.data.teachers && pulled.data.teachers.length > 0) teachersDB = pulled.data.teachers;
          if (pulled.data.students && pulled.data.students.length > 0) studentsDB = pulled.data.students;
          lastCloudMasterPullAt = Date.now();
        }
      } catch (e) {
        console.warn('Error syncing master data from Supabase:', e);
      } finally {
        masterPullInFlight = null;
      }
    })();
    return masterPullInFlight;
  };

  // Get master data
  app.get('/api/master/data', async (req, res) => {
    await ensureServerHydrated();
    await refreshMasterDataFromCloudIfNeeded();

    const synced = syncClassesAndStudentsData(classesDB, studentsDB, teachersDB);
    classesDB = synced.classes;
    studentsDB = synced.students;
    teachersDB = synced.teachers;

    res.json({
      classes: classesDB,
      teachers: teachersDB,
      students: studentsDB
    });
  });

  // Student CRUD
  app.get('/api/master/students', async (req, res) => {
    await ensureServerHydrated();
    await refreshMasterDataFromCloudIfNeeded();
    res.json(studentsDB);
  });

  app.post('/api/master/students', (req, res) => {
    const { nisn, name, gender, classId, birthDate, address, parentName, parentPhone, photoUrl, academicYear } = req.body;

    if (!nisn || !name || !classId) {
      return res.status(400).json({ error: 'NISN, Nama, dan Kelas wajib diisi.' });
    }

    const trimmedNisn = String(nisn).trim();
    if (studentsDB.some(s => s.nisn === trimmedNisn)) {
      return res.status(400).json({ error: `Siswa dengan NISN ${trimmedNisn} sudah ada!` });
    }

    const cleanBirthDate = birthDate ? (normalizeDateToYMD(birthDate) || String(birthDate).trim()) : undefined;
    const selectedClass = classesDB.find(c => c.id === classId);
    const newStudent: Student = {
      id: `std-${Date.now()}`,
      nisn: trimmedNisn,
      name: String(name).trim(),
      gender: gender || 'L',
      classId,
      className: selectedClass?.name || 'Unassigned',
      birthDate: cleanBirthDate,
      address: address ? String(address).trim() : undefined,
      academicYear: academicYear ? String(academicYear).trim() : '2024/2025',
      parentName: parentName ? String(parentName).trim() : 'Wali Siswa',
      parentPhone: parentPhone ? String(parentPhone).trim() : '-',
      photoUrl: photoUrl || '',
      defaultPassword: '123'
    };

    studentsDB.push(newStudent);

    // Update student count in class
    if (selectedClass) {
      selectedClass.studentCount = studentsDB.filter(s => s.classId === classId).length;
    }

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);

    // Sync to Supabase if connected
    upsertStudentToSupabase(newStudent).catch(e => console.error('Error syncing new student to Supabase:', e));

    res.json({ success: true, student: newStudent, message: 'Data siswa berhasil ditambahkan!' });
  });

  app.put('/api/master/students/:id', async (req, res) => {
    const { id } = req.params;
    let index = studentsDB.findIndex(s => s.id === id);

    if (index === -1 && req.body.nisn) {
      index = studentsDB.findIndex(s => s.nisn === String(req.body.nisn).trim());
    }

    if (index === -1) {
      // Pull fresh master data from Supabase if server memory was clean/restarted
      await refreshMasterDataFromCloudIfNeeded(true);
      index = studentsDB.findIndex(s => s.id === id || (req.body.nisn && s.nisn === String(req.body.nisn).trim()));
    }

    if (index === -1) {
      // Check backup
      const backup = readLocalDBBackup();
      if (backup && backup.students) {
        const found = backup.students.find(s => s.id === id || (req.body.nisn && s.nisn === String(req.body.nisn).trim()));
        if (found) {
          studentsDB.push(found);
          index = studentsDB.length - 1;
        }
      }
    }

    if (index === -1) {
      return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
    }

    const { nisn, name, gender, classId, className, birthDate, address, parentName, parentPhone, photoUrl, academicYear } = req.body;
    
    // Robustly resolve the destination class by ID or Name
    const targetClassName = className ? String(className).trim() : '';
    let selectedClass = classesDB.find(c => c.id === classId);
    if (!selectedClass && targetClassName) {
      selectedClass = classesDB.find(c => c.name.trim().toLowerCase() === targetClassName.toLowerCase());
    }
    if (!selectedClass && (targetClassName || classId)) {
      selectedClass = findMatchingClass(targetClassName, classId, classesDB);
    }
    if (!selectedClass && targetClassName) {
      const gradeLevel = inferGradeLevel(targetClassName);
      selectedClass = {
        id: classId || `cls-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: targetClassName,
        gradeLevel: gradeLevel,
        studentCount: 0
      };
      classesDB.push(selectedClass);
    }

    const finalClassId = selectedClass ? selectedClass.id : (classId || studentsDB[index].classId);
    const finalClassName = selectedClass ? selectedClass.name : (targetClassName || studentsDB[index].className);

    // Handle birthDate: if explicitly passed as empty string or null, clear it; if valid date, normalize it
    let cleanBirthDate: string | undefined = studentsDB[index].birthDate;
    if (birthDate !== undefined) {
      if (!birthDate || String(birthDate).trim() === '') {
        cleanBirthDate = undefined;
      } else {
        cleanBirthDate = normalizeDateToYMD(birthDate) || String(birthDate).trim();
      }
    }

    studentsDB[index] = {
      ...studentsDB[index],
      nisn: nisn ? String(nisn).trim() : studentsDB[index].nisn,
      name: name ? String(name).trim() : studentsDB[index].name,
      gender: gender || studentsDB[index].gender,
      classId: finalClassId,
      className: finalClassName,
      birthDate: cleanBirthDate,
      address: address !== undefined ? (address ? String(address).trim() : undefined) : studentsDB[index].address,
      academicYear: academicYear ? String(academicYear).trim() : (studentsDB[index].academicYear || '2024/2025'),
      parentName: parentName ? String(parentName).trim() : studentsDB[index].parentName,
      parentPhone: parentPhone ? String(parentPhone).trim() : studentsDB[index].parentPhone,
      photoUrl: photoUrl !== undefined ? photoUrl : studentsDB[index].photoUrl
    };

    // Update student's attendance records to reflect the new class
    attendanceDB = attendanceDB.map(a => {
      if (a.studentId === id || a.nisn === studentsDB[index].nisn) {
        return {
          ...a,
          classId: finalClassId,
          className: finalClassName
        };
      }
      return a;
    });

    // Update counts for all classes
    classesDB.forEach(c => {
      c.studentCount = studentsDB.filter(s => s.classId === c.id || (c.name && s.className && s.className.trim().toLowerCase() === c.name.trim().toLowerCase())).length;
    });

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);

    // Await sync to Supabase if connected
    try {
      await upsertStudentToSupabase(studentsDB[index]);
    } catch (e) {
      console.error('Error updating student in Supabase:', e);
    }

    res.json({ success: true, student: studentsDB[index], message: 'Data siswa berhasil diperbarui!' });
  });

  app.delete('/api/master/students/:id', (req, res) => {
    const { id } = req.params;
    const student = studentsDB.find(s => s.id === id);
    if (!student) {
      return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
    }

    studentsDB = studentsDB.filter(s => s.id !== id);
    // Remove attendance records belonging to deleted student
    attendanceDB = attendanceDB.filter(a => a.studentId !== id && a.nisn !== student.nisn);

    // Update class counts
    classesDB.forEach(c => {
      c.studentCount = studentsDB.filter(s => s.classId === c.id).length;
    });

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    deleteStudentFromSupabase(id, student.nisn).catch(e => console.error('Error deleting student from Supabase:', e));
    res.json({ success: true, message: 'Data siswa berhasil dihapus!' });
  });

  // Bulk Delete Students
  app.post('/api/master/students/bulk-delete', (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Daftar ID siswa tidak boleh kosong.' });
    }

    const idSet = new Set(ids.map(id => String(id)));
    const targetStudents = studentsDB.filter(s => idSet.has(s.id));

    if (targetStudents.length === 0) {
      return res.status(404).json({ error: 'Tidak ada siswa yang cocok untuk dihapus.' });
    }

    const targetNisns = new Set(targetStudents.map(s => s.nisn));
    studentsDB = studentsDB.filter(s => !idSet.has(s.id));
    // Remove attendance records belonging to deleted students
    attendanceDB = attendanceDB.filter(a => !idSet.has(a.studentId) && !targetNisns.has(a.nisn));

    // Update class counts
    classesDB.forEach(c => {
      c.studentCount = studentsDB.filter(s => s.classId === c.id).length;
    });

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);

    // Async deletion from Supabase
    targetStudents.forEach(st => {
      deleteStudentFromSupabase(st.id, st.nisn).catch(e => console.error('Error deleting student from Supabase:', e));
    });

    res.json({
      success: true,
      count: targetStudents.length,
      message: `Berhasil menghapus masal ${targetStudents.length} data siswa!`
    });
  });

  // Upload student 3x4 photo (Supabase Storage with Base64 fallback)
  app.post('/api/upload/student-photo', async (req, res) => {
    try {
      const { base64Data, nisn } = req.body;
      if (!base64Data) {
        return res.status(400).json({ error: 'Data foto 3x4 wajib disertakan.' });
      }

      const uploadResult = await uploadStudentPhotoToSupabase(base64Data, nisn || '0000000000');
      res.json({
        success: true,
        photoUrl: uploadResult.url,
        isSupabase: uploadResult.isSupabase,
        message: uploadResult.isSupabase 
          ? 'Pas foto berhasil diunggah ke Supabase Storage bucket!' 
          : 'Pas foto disimpan (Base64 fallback). Hubungkan Supabase untuk penyimpanan CDN cloud.'
      });
    } catch (err: any) {
      console.error('Error photo upload endpoint:', err);
      res.status(500).json({ error: err?.message || 'Gagal memproses unggah pas foto.' });
    }
  });

  // Teacher CRUD
  app.post('/api/master/teachers', async (req, res) => {
    const { nip, name, gender, username, password, subject, assignedClassId, role } = req.body;

    if (!nip || !name || !username) {
      return res.status(400).json({ error: 'NIP, Nama, dan Username wajib diisi.' });
    }

    const assignedClass = classesDB.find(c => c.id === assignedClassId);
    const newTeacher: Teacher = {
      id: `tch-${Date.now()}`,
      nip: nip.trim(),
      name: name.trim(),
      gender: gender || 'L',
      username: username.trim().toLowerCase(),
      password: password ? password.trim() : undefined,
      subject: subject || 'Mata Pelajaran',
      role: role || 'guru',
      assignedClassId: assignedClass ? assignedClass.id : undefined,
      assignedClassName: assignedClass?.name || undefined
    };

    teachersDB.push(newTeacher);

    if (assignedClass) {
      teachersDB.forEach(t => {
        if (t.assignedClassId === assignedClass.id && t.id !== newTeacher.id) {
          t.assignedClassId = undefined;
          t.assignedClassName = undefined;
        }
      });
      assignedClass.teacherId = newTeacher.id;
      assignedClass.teacherName = newTeacher.name;
    }

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    await upsertTeacherToSupabase(newTeacher);
    res.json({ success: true, teacher: newTeacher, message: 'Data guru berhasil ditambahkan!' });
  });

  app.put('/api/master/teachers/:id', async (req, res) => {
    const { id } = req.params;
    const index = teachersDB.findIndex(t => t.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Guru tidak ditemukan.' });
    }

    const prevClassId = teachersDB[index].assignedClassId;
    const { nip, name, gender, username, password, subject, assignedClassId, role } = req.body;
    const assignedClass = assignedClassId ? classesDB.find(c => c.id === assignedClassId) : undefined;

    teachersDB[index] = {
      ...teachersDB[index],
      nip: nip || teachersDB[index].nip,
      name: name || teachersDB[index].name,
      gender: gender || teachersDB[index].gender,
      username: username ? username.toLowerCase() : teachersDB[index].username,
      password: password !== undefined ? (password.trim() || undefined) : teachersDB[index].password,
      subject: subject || teachersDB[index].subject,
      role: role || teachersDB[index].role || 'guru',
      assignedClassId: assignedClassId ? (assignedClass ? assignedClass.id : assignedClassId) : undefined,
      assignedClassName: assignedClass ? assignedClass.name : undefined
    };

    if (prevClassId && prevClassId !== teachersDB[index].assignedClassId) {
      const oldClass = classesDB.find(c => c.id === prevClassId);
      if (oldClass && oldClass.teacherId === id) {
        oldClass.teacherId = undefined;
        oldClass.teacherName = undefined;
      }
    }

    if (assignedClass) {
      teachersDB.forEach(t => {
        if (t.assignedClassId === assignedClass.id && t.id !== id) {
          t.assignedClassId = undefined;
          t.assignedClassName = undefined;
        }
      });
      assignedClass.teacherId = teachersDB[index].id;
      assignedClass.teacherName = teachersDB[index].name;
    }

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    await upsertTeacherToSupabase(teachersDB[index]);
    res.json({ success: true, teacher: teachersDB[index], message: 'Data guru berhasil diperbarui!' });
  });

  app.delete('/api/master/teachers/:id', async (req, res) => {
    const { id } = req.params;
    const teacher = teachersDB.find(t => t.id === id);
    teachersDB = teachersDB.filter(t => t.id !== id);
    classesDB.forEach(c => {
      if (c.teacherId === id) {
        c.teacherId = undefined;
        c.teacherName = undefined;
      }
    });
    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    await deleteTeacherFromSupabase(id, teacher?.nip);
    res.json({ success: true, message: 'Data guru berhasil dihapus!' });
  });

  // Class CRUD
  app.post('/api/master/classes', async (req, res) => {
    const { name, gradeLevel, teacherId } = req.body;
    if (!name || !gradeLevel) {
      return res.status(400).json({ error: 'Nama Kelas dan Tingkat wajib diisi.' });
    }

    const trimmedName = name.trim();
    if (classesDB.some(c => c.name.toLowerCase() === trimmedName.toLowerCase())) {
      return res.status(400).json({ error: `Kelas dengan nama "${trimmedName}" sudah ada!` });
    }

    const teacher = teacherId ? teachersDB.find(t => t.id === teacherId) : undefined;
    const newClass: ClassRoom = {
      id: `cls-${Date.now()}`,
      name: trimmedName,
      gradeLevel: normalizeGradeLevel(gradeLevel, trimmedName),
      teacherId: teacher?.id,
      teacherName: teacher?.name,
      studentCount: 0
    };

    classesDB.push(newClass);

    if (teacher) {
      classesDB.forEach(c => {
        if (c.id !== newClass.id && c.teacherId === teacher.id) {
          c.teacherId = undefined;
          c.teacherName = undefined;
        }
      });
      teachersDB.forEach(t => {
        if (t.assignedClassId === newClass.id && t.id !== teacher.id) {
          t.assignedClassId = undefined;
          t.assignedClassName = undefined;
        }
      });
      teacher.assignedClassId = newClass.id;
      teacher.assignedClassName = newClass.name;
    }

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    await upsertClassToSupabase(newClass);
    res.json({ success: true, class: newClass, message: 'Kelas berhasil dibuat!' });
  });

  app.put('/api/master/classes/:id', async (req, res) => {
    const { id } = req.params;
    const index = classesDB.findIndex(c => c.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
    }

    const { name, gradeLevel, teacherId } = req.body;
    const prevName = classesDB[index].name;
    const newName = name ? name.trim() : prevName;
    const newGrade = normalizeGradeLevel(gradeLevel || classesDB[index].gradeLevel, newName);

    if (name && newName.toLowerCase() !== prevName.toLowerCase()) {
      if (classesDB.some(c => c.id !== id && c.name.toLowerCase() === newName.toLowerCase())) {
        return res.status(400).json({ error: `Kelas dengan nama "${newName}" sudah ada!` });
      }
    }

    const oldTeacherId = classesDB[index].teacherId;
    const teacher = teacherId ? teachersDB.find(t => t.id === teacherId) : undefined;

    classesDB[index] = {
      ...classesDB[index],
      name: newName,
      gradeLevel: newGrade,
      teacherId: teacherId !== undefined ? (teacher ? teacher.id : undefined) : classesDB[index].teacherId,
      teacherName: teacherId !== undefined ? (teacher ? teacher.name : undefined) : classesDB[index].teacherName
    };

    if (teacherId !== undefined) {
      if (oldTeacherId && oldTeacherId !== teacherId) {
        const oldT = teachersDB.find(t => t.id === oldTeacherId);
        if (oldT && oldT.assignedClassId === id) {
          oldT.assignedClassId = undefined;
          oldT.assignedClassName = undefined;
        }
      }
      if (teacher) {
        classesDB.forEach(c => {
          if (c.id !== id && c.teacherId === teacher.id) {
            c.teacherId = undefined;
            c.teacherName = undefined;
          }
        });
        teachersDB.forEach(t => {
          if (t.assignedClassId === id && t.id !== teacher.id) {
            t.assignedClassId = undefined;
            t.assignedClassName = undefined;
          }
        });
        teacher.assignedClassId = id;
        teacher.assignedClassName = newName;
      } else {
        teachersDB.forEach(t => {
          if (t.assignedClassId === id) {
            t.assignedClassId = undefined;
            t.assignedClassName = undefined;
          }
        });
      }
    } else if (name && newName !== prevName) {
      const currentT = teachersDB.find(t => t.id === classesDB[index].teacherId);
      if (currentT) {
        currentT.assignedClassName = newName;
      }
    }

    if (name && newName !== prevName) {
      studentsDB.forEach(s => {
        if (s.classId === id) {
          s.className = newName;
        }
      });
      attendanceDB.forEach(a => {
        if (a.classId === id) {
          a.className = newName;
        }
      });
      bkNotesDB.forEach(n => {
        if (n.className === prevName) n.className = newName;
      });
      waliReferralsDB.forEach(r => {
        if (r.classId === id || r.className === prevName) r.className = newName;
      });
      bk40DayMonitoringDB.forEach(m => {
        if (m.classId === id || m.className === prevName) m.className = newName;
      });
      bkLettersDB.forEach(l => {
        if (l.className === prevName) l.className = newName;
      });
    }

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    await upsertClassToSupabase(classesDB[index]);
    res.json({ success: true, class: classesDB[index], message: 'Data kelas berhasil diperbarui!' });
  });

  app.delete('/api/master/classes/:id', async (req, res) => {
    const { id } = req.params;
    const cls = classesDB.find(c => c.id === id);
    if (!cls) {
      return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
    }

    const studentCount = studentsDB.filter(s => s.classId === id).length;
    if (studentCount > 0) {
      return res.status(400).json({
        error: `Kelas "${cls.name}" tidak dapat dihapus karena masih memiliki ${studentCount} siswa!`
      });
    }

    teachersDB.forEach(t => {
      if (t.assignedClassId === id) {
        t.assignedClassId = undefined;
        t.assignedClassName = undefined;
      }
    });

    classesDB = classesDB.filter(c => c.id !== id);
    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    persistData(true);
    await deleteClassFromSupabase(id);
    res.json({ success: true, message: `Kelas "${cls.name}" berhasil dihapus!` });
  });

  // ==================== BK COUNSELING ENDPOINTS ====================
  app.get('/api/bk/notes', (req, res) => {
    const { studentId, search, statusResiko } = req.query;
    let filtered = [...bkNotesDB];

    if (studentId) {
      filtered = filtered.filter(n => n.studentId === studentId);
    }
    if (statusResiko) {
      filtered = filtered.filter(n => n.statusResiko === statusResiko);
    }
    if (search) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(n =>
        n.studentName.toLowerCase().includes(q) ||
        n.nisn.includes(q) ||
        n.className.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        n.note.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, notes: filtered });
  });

  app.post('/api/bk/notes', (req, res) => {
    const { studentId, date, counselorName, category, statusResiko, note, actionTaken, spLevel, followUpDate } = req.body;

    const student = studentsDB.find(s => s.id === studentId || s.nisn === studentId);
    if (!student && !req.body.studentName) {
      return res.status(400).json({ error: 'Data siswa wajib dipilih untuk mencatat bimbingan BK.' });
    }

    const newNote: BKNote = {
      id: `bk-${Date.now()}`,
      studentId: student ? student.id : studentId,
      studentName: student ? student.name : (req.body.studentName || 'Siswa'),
      nisn: student ? student.nisn : (req.body.nisn || '-'),
      className: student ? student.className : (req.body.className || '-'),
      date: date || new Date().toISOString().split('T')[0],
      time: new Date().toTimeString().split(' ')[0].substring(0, 5),
      counselorName: counselorName || 'Guru BK',
      category: category || 'Konseling Individual',
      statusResiko: statusResiko || 'Sedang',
      note: note || '',
      actionTaken: actionTaken || '',
      spLevel: spLevel || 'Tanpa SP',
      followUpDate: followUpDate || ''
    };

    bkNotesDB.unshift(newNote);
    persistData();
    res.json({ success: true, note: newNote, message: 'Catatan Bimbingan BK berhasil disimpan!' });
  });

  app.put('/api/bk/notes/:id', (req, res) => {
    const { id } = req.params;
    const index = bkNotesDB.findIndex(n => n.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Catatan Bimbingan BK tidak ditemukan.' });
    }

    bkNotesDB[index] = {
      ...bkNotesDB[index],
      ...req.body
    };

    persistData();
    res.json({ success: true, note: bkNotesDB[index], message: 'Catatan Bimbingan BK berhasil diperbarui!' });
  });

  app.delete('/api/bk/notes/:id', (req, res) => {
    const { id } = req.params;
    const initialLen = bkNotesDB.length;
    bkNotesDB = bkNotesDB.filter(n => n.id !== id);

    if (bkNotesDB.length === initialLen) {
      return res.status(404).json({ error: 'Catatan BK tidak ditemukan.' });
    }

    persistData();
    res.json({ success: true, message: 'Catatan Bimbingan BK berhasil dihapus!' });
  });

  // ==================== BK LETTERS MANAGEMENT ENDPOINTS ====================
  app.get('/api/bk/letters', (req, res) => {
    const { type, studentId, search } = req.query;
    let filtered = [...bkLettersDB];

    if (type && type !== 'ALL') {
      filtered = filtered.filter(l => l.type === type);
    }
    if (studentId) {
      filtered = filtered.filter(l => l.studentId === studentId);
    }
    if (search) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(l =>
        l.studentName.toLowerCase().includes(q) ||
        l.letterNumber.toLowerCase().includes(q) ||
        l.nisn.includes(q) ||
        (l.reason && l.reason.toLowerCase().includes(q))
      );
    }

    res.json({ success: true, letters: filtered });
  });

  app.post('/api/bk/letters', (req, res) => {
    const letterData = req.body;
    if (letterData.id) {
      const idx = bkLettersDB.findIndex(l => l.id === letterData.id);
      if (idx !== -1) {
        bkLettersDB[idx] = { ...bkLettersDB[idx], ...letterData };
        persistData(true);
        return res.json({ success: true, letter: bkLettersDB[idx], message: 'Surat berhasil diperbarui!' });
      }
    }

    const newLetter: BKLetterRecord = {
      id: `ltr-${Date.now()}`,
      type: letterData.type || 'panggilan_ortu',
      letterNumber: letterData.letterNumber || `421.3/BK/${Math.floor(100 + Math.random() * 900)}/2026`,
      date: letterData.date || new Date().toISOString().split('T')[0],
      studentId: letterData.studentId || '',
      studentName: letterData.studentName || 'Siswa',
      nisn: letterData.nisn || '',
      className: letterData.className || '',
      parentName: letterData.parentName || 'Orang Tua / Wali',
      parentPhone: letterData.parentPhone || '',
      counselorName: letterData.counselorName || 'Guru BK',
      meetingDate: letterData.meetingDate,
      meetingTime: letterData.meetingTime,
      venue: letterData.venue,
      reason: letterData.reason,
      statementPoints: letterData.statementPoints,
      spLevel: letterData.spLevel,
      sanctionCommitment: letterData.sanctionCommitment,
      foundationNotificationDetails: letterData.foundationNotificationDetails,
      status: letterData.status || 'Diterbitkan',
      createdAt: new Date().toISOString()
    };

    bkLettersDB.unshift(newLetter);
    persistData(true);
    res.json({ success: true, letter: newLetter, message: 'Surat resmi BK berhasil disimpan ke arsip!' });
  });

  app.delete('/api/bk/letters/:id', (req, res) => {
    const { id } = req.params;
    const initialLen = bkLettersDB.length;
    bkLettersDB = bkLettersDB.filter(l => l.id !== id);
    if (bkLettersDB.length === initialLen) {
      return res.status(404).json({ error: 'Surat tidak ditemukan.' });
    }
    persistData(true);
    res.json({ success: true, message: 'Surat berhasil dihapus dari arsip!' });
  });

  // ==================== WALI KELAS REFERRALS & BK 40-DAY MONITORING ENDPOINTS ====================
  app.get('/api/bk/referrals', (req, res) => {
    const { classId, studentId, status, search } = req.query;
    let filtered = [...waliReferralsDB];
    if (classId && classId !== 'all') {
      filtered = filtered.filter(r => r.classId === classId);
    }
    if (studentId) {
      filtered = filtered.filter(r => r.studentId === studentId);
    }
    if (status && status !== 'all') {
      filtered = filtered.filter(r => r.status === status);
    }
    if (search) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(r =>
        r.studentName.toLowerCase().includes(q) ||
        r.nisn.includes(q) ||
        r.className.toLowerCase().includes(q) ||
        r.waliKelasName.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    }
    res.json({ success: true, referrals: filtered });
  });

  app.post('/api/bk/referrals', (req, res) => {
    const referralData = req.body;
    if (referralData.id) {
      const idx = waliReferralsDB.findIndex(r => r.id === referralData.id);
      if (idx !== -1) {
        waliReferralsDB[idx] = { ...waliReferralsDB[idx], ...referralData, updatedAt: new Date().toISOString() };
        persistData();
        return res.json({ success: true, referral: waliReferralsDB[idx], message: 'Rujukan berhasil diperbarui!' });
      }
    }

    const newReferral: WaliKelasReferral = {
      id: `ref-${Date.now()}`,
      studentId: referralData.studentId || '',
      studentName: referralData.studentName || 'Siswa',
      nisn: referralData.nisn || '',
      classId: referralData.classId || '',
      className: referralData.className || '',
      waliKelasId: referralData.waliKelasId || '',
      waliKelasName: referralData.waliKelasName || 'Wali Kelas',
      date: referralData.date || new Date().toISOString().split('T')[0],
      issueCategory: referralData.issueCategory || 'Alpa / Bolos Berulang',
      notes: referralData.notes || '',
      attendanceSummary: referralData.attendanceSummary || { hadir: 0, izin: 0, sakit: 0, alpa: 0, attendanceRate: 100 },
      recommendedAction: referralData.recommendedAction || 'Mohon pemantauan 40 hari oleh BK',
      status: referralData.status || 'Menunggu Tindak Lanjut BK',
      createdAt: new Date().toISOString()
    };
    waliReferralsDB.unshift(newReferral);
    persistData();
    res.json({ success: true, referral: newReferral, message: 'Rujukan siswa bermasalah berhasil dikirimkan ke Guru BK!' });
  });

  app.delete('/api/bk/referrals/:id', (req, res) => {
    const { id } = req.params;
    const initialLen = waliReferralsDB.length;
    waliReferralsDB = waliReferralsDB.filter(r => r.id !== id);
    if (waliReferralsDB.length === initialLen) {
      return res.status(404).json({ error: 'Rujukan tidak ditemukan.' });
    }
    persistData();
    res.json({ success: true, message: 'Rujukan berhasil dihapus!' });
  });

  app.get('/api/bk/monitoring-40', (req, res) => {
    const { classId, studentId, status, search } = req.query;
    let filtered = [...bk40DayMonitoringDB];
    if (classId && classId !== 'all') {
      filtered = filtered.filter(m => m.classId === classId);
    }
    if (studentId) {
      filtered = filtered.filter(m => m.studentId === studentId);
    }
    if (status && status !== 'all') {
      filtered = filtered.filter(m => m.status === status);
    }
    if (search) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(m =>
        m.studentName.toLowerCase().includes(q) ||
        m.nisn.includes(q) ||
        m.className.toLowerCase().includes(q) ||
        m.waliKelasName.toLowerCase().includes(q) ||
        m.counselorName.toLowerCase().includes(q)
      );
    }
    res.json({ success: true, monitorings: filtered });
  });

  app.post('/api/bk/monitoring-40', (req, res) => {
    const data = req.body;
    const startDate = data.startDate || new Date().toISOString().split('T')[0];
    const sDateObj = new Date(startDate);
    sDateObj.setDate(sDateObj.getDate() + 40);
    const endDate = data.endDate || sDateObj.toISOString().split('T')[0];

    const newMonitoring: BK40DayMonitoring = {
      id: `mon-${Date.now()}`,
      referralId: data.referralId || '',
      studentId: data.studentId || '',
      studentName: data.studentName || 'Siswa',
      nisn: data.nisn || '',
      classId: data.classId || '',
      className: data.className || '',
      waliKelasId: data.waliKelasId,
      waliKelasName: data.waliKelasName || 'Wali Kelas',
      counselorName: data.counselorName || 'Guru BK',
      startDate,
      endDate,
      totalDays: 40,
      targetGoals: data.targetGoals && data.targetGoals.length > 0 ? data.targetGoals : [
        'Hadir di madrasah sebelum pukul 07:00 WIB setiap hari sekolah',
        'Nol (0) Alpa selama masa kontrak pemantauan 40 hari',
        'Wajib lapor presensi pagi ke ruang BK setiap hari Senin & Kamis',
        'Mengikuti seluruh jam pelajaran KBM hingga waktu pulang 14:00 WIB'
      ],
      status: 'Aktif',
      logs: data.logs && data.logs.length > 0 ? data.logs : [
        {
          id: `log-${Date.now()}`,
          date: startDate,
          dayNumber: 1,
          counselorName: data.counselorName || 'Guru BK',
          category: 'Konseling Tatap Muka',
          note: 'Penerimaan rujukan dari wali kelas dan pembukaan resmi program pemantauan 40 hari.',
          studentCondition: 'Membaik',
          verifiedAttendance: 'Hadir'
        }
      ],
      createdAt: new Date().toISOString()
    };
    bk40DayMonitoringDB.unshift(newMonitoring);

    // If referralId is present, sync status
    if (data.referralId) {
      const rIdx = waliReferralsDB.findIndex(r => r.id === data.referralId);
      if (rIdx !== -1) {
        waliReferralsDB[rIdx].status = 'Dalam Monitoring 40 Hari';
        waliReferralsDB[rIdx].monitoringId = newMonitoring.id;
        waliReferralsDB[rIdx].bkFeedbackNote = `Program monitoring 40 hari telah aktif dimulai per ${startDate} oleh ${newMonitoring.counselorName}.`;
      }
    }

    persistData();
    res.json({ success: true, monitoring: newMonitoring, message: 'Program pemantauan 40 hari BK berhasil diaktifkan!' });
  });

  app.post('/api/bk/monitoring-40/:id/logs', (req, res) => {
    const { id } = req.params;
    const logData = req.body;
    const mon = bk40DayMonitoringDB.find(m => m.id === id);
    if (!mon) {
      return res.status(404).json({ error: 'Data program monitoring 40 hari tidak ditemukan.' });
    }

    const newLog: BKMonitoringLog = {
      id: `log-${Date.now()}`,
      date: logData.date || new Date().toISOString().split('T')[0],
      dayNumber: logData.dayNumber || (mon.logs.length + 1),
      counselorName: logData.counselorName || mon.counselorName,
      category: logData.category || 'Evaluasi Perilaku',
      note: logData.note || '',
      studentCondition: logData.studentCondition || 'Membaik',
      verifiedAttendance: logData.verifiedAttendance
    };

    mon.logs.push(newLog);
    mon.updatedAt = new Date().toISOString();
    persistData();
    res.json({ success: true, log: newLog, message: 'Catatan perkembangan berhasil ditambahkan!' });
  });

  app.put('/api/bk/monitoring-40/:id/status', (req, res) => {
    const { id } = req.params;
    const { status, finalEvaluation } = req.body;
    const mon = bk40DayMonitoringDB.find(m => m.id === id);
    if (!mon) {
      return res.status(404).json({ error: 'Data program monitoring tidak ditemukan.' });
    }

    mon.status = status;
    if (finalEvaluation) mon.finalEvaluation = finalEvaluation;
    if (status === 'Berhasil / Lulus' || status === 'Perlu Panggilan Ortu / SP') {
      mon.completedAt = new Date().toISOString();
    }
    mon.updatedAt = new Date().toISOString();

    if (mon.referralId) {
      const rIdx = waliReferralsDB.findIndex(r => r.id === mon.referralId);
      if (rIdx !== -1) {
        if (status === 'Berhasil / Lulus') {
          waliReferralsDB[rIdx].status = 'Selesai / Tuntas';
          waliReferralsDB[rIdx].bkFeedbackNote = `Siswa telah sukses menyelesaikan program pemantauan 40 hari dengan predikat disiplin membaik. Evaluasi: ${finalEvaluation || 'Baik'}`;
        } else if (status === 'Perlu Panggilan Ortu / SP') {
          waliReferralsDB[rIdx].bkFeedbackNote = `Terjadi pelanggaran selama masa pemantauan 40 hari. BK menerbitkan surat panggilan orang tua / peringatan. Evaluasi: ${finalEvaluation || 'Perlu pembinaan lanjutan'}`;
        }
      }
    }

    persistData();
    res.json({ success: true, message: 'Status monitoring berhasil diperbarui!' });
  });

  app.delete('/api/bk/monitoring-40/:id', (req, res) => {
    const { id } = req.params;
    const initialLen = bk40DayMonitoringDB.length;
    bk40DayMonitoringDB = bk40DayMonitoringDB.filter(m => m.id !== id);
    if (bk40DayMonitoringDB.length === initialLen) {
      return res.status(404).json({ error: 'Data program monitoring tidak ditemukan.' });
    }
    persistData();
    res.json({ success: true, message: 'Program monitoring berhasil dihapus!' });
  });

  // Attendance Scanning & Manual Single Recording
  app.post('/api/attendance/scan', async (req, res) => {
    const {
      nisn,
      status = 'Hadir',
      notes = '',
      recordedBy = 'Sistem QR Code',
      recordedByRole = 'admin',
      isManual = false,
      student: clientStudent
    } = req.body;

    if (!nisn) {
      return res.status(400).json({ error: 'Kode QR Code / NISN wajib diisi.' });
    }

    const rawNisn = String(nisn).trim();
    // Sanitize NISN: strip whitespace, newlines, carriage returns, quotes
    let cleanNisn = rawNisn.replace(/[\r\n"']/g, '').trim();
    if (cleanNisn.toLowerCase().startsWith('nisn:')) {
      cleanNisn = cleanNisn.slice(5).trim();
    } else if (cleanNisn.toLowerCase().startsWith('nisn-')) {
      cleanNisn = cleanNisn.slice(5).trim();
    }
    const digitsOnly = cleanNisn.replace(/\D/g, '');

    // Robust student lookup: by exact nisn, digits-only, without leading zeroes, or by id
    let student = studentsDB.find(s => {
      const sNisn = String(s.nisn || '').trim();
      const sDigits = sNisn.replace(/\D/g, '');
      if (sNisn === cleanNisn || s.id === cleanNisn) return true;
      if (digitsOnly && sDigits && digitsOnly === sDigits) return true;
      if (digitsOnly && sDigits && digitsOnly.replace(/^0+/, '') === sDigits.replace(/^0+/, '')) return true;
      return false;
    });

    // Fallback 1: check local backup
    if (!student) {
      const backup = readLocalDBBackup();
      if (backup && Array.isArray(backup.students)) {
        student = backup.students.find(s => {
          const sNisn = String(s.nisn || '').trim();
          const sDigits = sNisn.replace(/\D/g, '');
          if (sNisn === cleanNisn || s.id === cleanNisn) return true;
          if (digitsOnly && sDigits && digitsOnly === sDigits) return true;
          return false;
        });
        if (student && !studentsDB.some(s => s.id === student?.id)) {
          studentsDB.push(student);
        }
      }
    }

    // Fallback 2: client student data
    if (!student && clientStudent && clientStudent.name) {
      student = {
        id: clientStudent.id || `std-${cleanNisn || Date.now()}`,
        nisn: cleanNisn || clientStudent.nisn || `NISN-${Date.now()}`,
        name: String(clientStudent.name).trim(),
        gender: clientStudent.gender || 'L',
        classId: clientStudent.classId || 'cls-1',
        className: clientStudent.className || 'X 1',
        parentName: clientStudent.parentName || 'Wali Murid',
        parentPhone: clientStudent.parentPhone || '-'
      };
      studentsDB.push(student);
    }

    if (!student) {
      return res.status(404).json({ error: `NISN "${cleanNisn || nisn}" tidak terdaftar di database siswa sekolah.` });
    }

    const todayStr = getTodayStr();
    const timeStr = getTimeStr();

    // Check Late Status (only tag automatic late note if scanning Hadir and not already tagged)
    let autoNotes = notes || '';
    if (status === 'Hadir' && !isManual && checkIsLate(timeStr)) {
      const lateTag = `[TERLAMBAT] (Batas: ${schoolSettingsDB.batasTerlambat} WIB)`;
      if (!autoNotes.includes(lateTag)) {
        autoNotes = autoNotes ? `${autoNotes} | ${lateTag}` : lateTag;
      }
    }

    const finalNisn = student.nisn || cleanNisn;
    const canonicalId = `att-${todayStr}-${finalNisn}`;
    const existingIndex = attendanceDB.findIndex(a => {
      const aNisn = String(a.nisn || '').trim();
      return (aNisn === finalNisn || (digitsOnly && aNisn.replace(/\D/g, '') === digitsOnly) || a.studentId === student?.id) && a.date === todayStr;
    });

    let record: AttendanceRecord;
    if (existingIndex !== -1) {
      const prevRec = attendanceDB[existingIndex];
      record = {
        ...prevRec,
        id: canonicalId,
        studentId: student.id || prevRec.studentId,
        nisn: finalNisn,
        studentName: student.name || prevRec.studentName,
        classId: student.classId || prevRec.classId,
        className: student.className || prevRec.className,
        status: status as any,
        time: timeStr,
        notes: notes !== undefined && notes !== '' ? autoNotes : (autoNotes || prevRec.notes || ''),
        recordedBy,
        recordedByRole
      };
      // Remove any duplicates for same date + nisn and put updated record at top
      attendanceDB = [
        record,
        ...attendanceDB.filter(a => !(
          (String(a.nisn || '').trim() === finalNisn || a.studentId === student?.id) &&
          a.date === todayStr
        ))
      ];
    } else {
      record = {
        id: canonicalId,
        studentId: student.id,
        nisn: finalNisn,
        studentName: student.name,
        classId: student.classId,
        className: student.className,
        date: todayStr,
        time: timeStr,
        status: status as any,
        notes: autoNotes,
        recordedBy,
        recordedByRole
      };
      attendanceDB.unshift(record);
    }

    recentLocalAttendanceWrites.set(`${todayStr}_${finalNisn}`, {
      record,
      updatedAt: Date.now()
    });

    // Respond immediately (< 15ms) while syncing to Supabase & debounced local backup in the background
    res.json({
      success: true,
      record,
      student,
      message: `Presensi ${student.name} (${student.className}) berhasil dicatat sebagai "${status}" pada pukul ${timeStr} WIB.`
    });

    schedulePersistData(1500);
    queueAttendanceUpsertToSupabase(record);
  });

  // Explicit Reset Daily Attendance (Reset Pencatatan Kehadiran Hari Ini / 12 Malam)
  app.post('/api/attendance/reset-daily', (req, res) => {
    const todayStr = getTodayStr();
    const prevCount = attendanceDB.filter(a => a.date === todayStr).length;
    // Keep all historical attendance from other dates, clear only today's records
    attendanceDB = attendanceDB.filter(a => a.date !== todayStr);
    recentLocalAttendanceWrites.clear();
    persistData();
    res.json({
      success: true,
      todayDate: todayStr,
      clearedCount: prevCount,
      message: `Pencatatan presensi hari ini (${todayStr}) berhasil direset. Seluruh siswa (${studentsDB.length} siswa) kembali dalam daftar belum absen.`
    });
  });

  // Bulk manual attendance submission
  app.post('/api/attendance/manual', async (req, res) => {
    const { records, date, recordedBy, recordedByRole } = req.body;
    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'Format data presensi tidak valid.' });
    }

    const targetDate = date || getTodayStr();
    const currentTime = getTimeStr();
    const recordsToSync: AttendanceRecord[] = [];

    records.forEach((item: {
      nisn: string;
      status: any;
      notes?: string;
      checkOutStatus?: any;
      checkOutTime?: string;
      studentName?: string;
      classId?: string;
      className?: string;
    }) => {
      const cleanNisn = String(item.nisn || '').trim();
      if (!cleanNisn) return;

      let student = studentsDB.find(s => String(s.nisn || '').trim() === cleanNisn);
      if (!student && item.studentName) {
        student = {
          id: `std-${cleanNisn}`,
          nisn: cleanNisn,
          name: String(item.studentName).trim(),
          gender: 'L',
          classId: item.classId || 'cls-1',
          className: item.className || 'X 1',
          parentName: 'Wali Murid',
          parentPhone: '-'
        };
      }
      if (!student) return;

      const canonicalId = `att-${targetDate}-${cleanNisn}`;
      const existingIndex = attendanceDB.findIndex(a => String(a.nisn || '').trim() === cleanNisn && a.date === targetDate);

      if (existingIndex !== -1) {
        const prev = attendanceDB[existingIndex];
        const updatedRecord: AttendanceRecord = {
          ...prev,
          id: canonicalId,
          studentId: student.id || prev.studentId,
          nisn: cleanNisn,
          studentName: student.name || prev.studentName,
          classId: student.classId || prev.classId,
          className: student.className || prev.className,
          status: item.status,
          time: prev.time && prev.time !== '-' ? prev.time : currentTime,
          notes: item.notes !== undefined ? item.notes : (prev.notes || ''),
          recordedBy: recordedBy || 'Guru Kelas',
          recordedByRole: recordedByRole || 'guru',
          checkOutStatus: item.checkOutStatus !== undefined ? item.checkOutStatus : prev.checkOutStatus,
          checkOutTime: item.checkOutTime !== undefined ? item.checkOutTime : prev.checkOutTime
        };
        attendanceDB[existingIndex] = updatedRecord;
        recordsToSync.push(updatedRecord);
        recentLocalAttendanceWrites.set(`${targetDate}_${cleanNisn}`, {
          record: updatedRecord,
          updatedAt: Date.now()
        });
      } else {
        const newRecord: AttendanceRecord = {
          id: canonicalId,
          studentId: student.id,
          nisn: cleanNisn,
          studentName: student.name,
          classId: student.classId,
          className: student.className,
          date: targetDate,
          time: currentTime,
          status: item.status,
          notes: item.notes || '',
          recordedBy: recordedBy || 'Guru Kelas',
          recordedByRole: recordedByRole || 'guru',
          checkOutStatus: item.checkOutStatus,
          checkOutTime: item.checkOutTime
        };
        attendanceDB.unshift(newRecord);
        recordsToSync.push(newRecord);
        recentLocalAttendanceWrites.set(`${targetDate}_${cleanNisn}`, {
          record: newRecord,
          updatedAt: Date.now()
        });
      }
    });

    persistData();

    // Directly await upsert to Supabase so deployed serverless instances and clients immediately see it
    try {
      if (recordsToSync.length > 0) {
        await upsertAttendanceToSupabase(recordsToSync);
      }
    } catch (sbErr) {
      console.warn('[Supabase Sync Warning on Manual Attendance]:', sbErr);
    }

    res.json({
      success: true,
      records: recordsToSync,
      message: `Presensi ${recordsToSync.length} siswa berhasil disimpan.`
    });
  });

  // Bulk dismissal / checkout attendance submission (Absensi Pulang Jam Terakhir)
  app.post('/api/attendance/checkout', async (req, res) => {
    const { classId, date, recordedBy, students } = req.body;
    if (!Array.isArray(students)) {
      return res.status(400).json({ error: 'Data absensi jam pulang tidak valid.' });
    }

    const targetDate = date || getTodayStr();
    const currentTime = getTimeStr();
    let updatedCount = 0;
    const checkoutRecordsToSync: AttendanceRecord[] = [];

    students.forEach((item: { nisn: string; checkedOut: boolean; notes?: string }) => {
      const cleanNisn = String(item.nisn || '').trim();
      const student = studentsDB.find(s => String(s.nisn || '').trim() === cleanNisn);
      if (!student) return;

      const canonicalId = `att-${targetDate}-${cleanNisn}`;
      const existingIndex = attendanceDB.findIndex(a => String(a.nisn || '').trim() === cleanNisn && a.date === targetDate);
      const isCheckedOut = !!item.checkedOut;
      const isEarly = checkIsEarlyDismissal(currentTime);
      const computedCheckOutStatus = isCheckedOut
        ? (isEarly ? 'Bolos / Pulang Awal' : 'Pulang')
        : 'Bolos / Pulang Awal';

      if (existingIndex !== -1) {
        attendanceDB[existingIndex] = {
          ...attendanceDB[existingIndex],
          id: canonicalId,
          nisn: cleanNisn,
          checkOutTime: isCheckedOut ? currentTime : '-',
          checkOutStatus: computedCheckOutStatus,
          checkOutBy: recordedBy || 'Guru Jam Terakhir',
          notes: item.notes
            ? (attendanceDB[existingIndex].notes ? `${attendanceDB[existingIndex].notes} | Jam Pulang: ${item.notes}` : `Jam Pulang: ${item.notes}`)
            : attendanceDB[existingIndex].notes
        };
        checkoutRecordsToSync.push(attendanceDB[existingIndex]);
        recentLocalAttendanceWrites.set(`${targetDate}_${cleanNisn}`, {
          record: attendanceDB[existingIndex],
          updatedAt: Date.now()
        });
        updatedCount++;
      } else {
        const newAtt: AttendanceRecord = {
          id: canonicalId,
          studentId: student.id,
          nisn: cleanNisn,
          studentName: student.name,
          classId: student.classId,
          className: student.className,
          date: targetDate,
          time: '-',
          status: isCheckedOut ? 'Hadir' : 'Alpa',
          recordedBy: recordedBy || 'Guru Jam Terakhir',
          recordedByRole: 'guru',
          checkOutTime: isCheckedOut ? currentTime : '-',
          checkOutStatus: computedCheckOutStatus,
          checkOutBy: recordedBy || 'Guru Jam Terakhir',
          notes: item.notes ? `Jam Pulang: ${item.notes}` : ''
        };
        attendanceDB.unshift(newAtt);
        checkoutRecordsToSync.push(newAtt);
        recentLocalAttendanceWrites.set(`${targetDate}_${cleanNisn}`, {
          record: newAtt,
          updatedAt: Date.now()
        });
        updatedCount++;
      }
    });

    const targetClass = classesDB.find(c => c.id === classId);
    const className = targetClass ? targetClass.name : '';

    persistData();

    try {
      if (checkoutRecordsToSync.length > 0) {
        await upsertAttendanceToSupabase(checkoutRecordsToSync);
      }
    } catch (sbErr) {
      console.warn('[Supabase Sync Warning on Checkout]:', sbErr);
    }

    res.json({
      success: true,
      message: `Absensi jam pulang ${className ? 'Kelas ' + className : ''} (${updatedCount} siswa) berhasil disimpan pada pukul ${currentTime} WIB.`
    });
  });

  // Helper to merge remote attendance rows into memory without dropping history or recent local writes
  const mergeRemoteAttendanceIntoDB = (remoteAtt: any[], isFullSync: boolean) => {
    if (!remoteAtt || remoteAtt.length === 0) return;
    const mappedRemote: AttendanceRecord[] = remoteAtt.map((r: any) => ({
      id: r.id,
      studentId: r.student_id || '',
      nisn: String(r.nisn || '').trim(),
      studentName: String(r.student_name || '').trim(),
      classId: r.class_id || '',
      className: r.class_name || '',
      date: r.date,
      time: r.time || '-',
      status: r.status,
      notes: r.notes || '',
      recordedBy: r.recorded_by || 'System',
      recordedByRole: r.recorded_by_role || 'guru',
      checkOutTime: r.check_out_time || '-',
      checkOutStatus: r.check_out_status || '-',
      checkOutBy: r.check_out_by || '-'
    }));

    const now = Date.now();
    const map = new Map<string, AttendanceRecord>();
    attendanceDB.forEach(a => {
      const cleanNisn = String(a.nisn || '').trim();
      if (!cleanNisn || !a.date) return;
      const key = `${a.date}_${cleanNisn}`;
      const canonicalId = `att-${a.date}-${cleanNisn}`;
      map.set(key, { ...a, id: canonicalId, nisn: cleanNisn });
    });
    mappedRemote.forEach(r => {
      if ((hasBootSupabase || studentsDB.some(s => !isMockDemoStudent(s))) && isMockDemoAttendanceRecord(r)) return;
      if (!r.nisn || !r.date) return;
      const key = `${r.date}_${r.nisn}`;
      const canonicalId = `att-${r.date}-${r.nisn}`;
      const recentWrite = recentLocalAttendanceWrites.get(key);
      if (recentWrite && now - recentWrite.updatedAt < 120000) {
        map.set(key, recentWrite.record);
        return;
      }
      const existing = map.get(key);
      if (!existing || r.id === canonicalId) {
        map.set(key, { ...r, id: canonicalId });
      }
    });
    attendanceDB = Array.from(map.values());

    if (isFullSync) {
      lastFullAttendanceSyncAt = Date.now();
      lastIncrementalAttendanceSyncAt = Date.now();
      cleanOrphanAttendance();
      setImmediate(() => {
        saveLocalDBBackup({
          classes: classesDB,
          teachers: teachersDB,
          students: studentsDB,
          attendance: attendanceDB,
          bkNotes: bkNotesDB,
          bkLetters: bkLettersDB,
          waliReferrals: waliReferralsDB,
          bk40DayMonitoring: bk40DayMonitoringDB,
          settings: schoolSettingsDB
        });
      });
    } else {
      lastIncrementalAttendanceSyncAt = Date.now();
    }
  };

  const runSupabaseAttendanceSync = async (isFullSync: boolean) => {
    const cfg = loadSupabaseConfig();
    if (!cfg.url || !cfg.anonKey || cfg.status !== 'connected') return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    if (isFullSync) {
      if (!fullAttendanceSyncInFlight) {
        fullAttendanceSyncInFlight = (async () => {
          const resAll = await fetchAllAttendanceFromSupabase(supabase);
          if (resAll.error) throw new Error(resAll.error);
          return resAll.data;
        })().finally(() => {
          fullAttendanceSyncInFlight = null;
        });
      }
      try {
        const remoteAtt = await fullAttendanceSyncInFlight;
        mergeRemoteAttendanceIntoDB(remoteAtt, true);
      } catch (sbErr) {
        console.warn('Error during full attendance sync:', sbErr);
      }
      return;
    }

    if (incrementalAttendanceSyncInFlight) return incrementalAttendanceSyncInFlight;
    incrementalAttendanceSyncInFlight = (async () => {
      try {
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        let minDateStr: string;
        try {
          minDateStr = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Jakarta',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
          }).format(sevenDaysAgo);
        } catch {
          minDateStr = sevenDaysAgo.toISOString().split('T')[0];
        }
        const resInc = await fetchAllAttendanceFromSupabase(supabase, { minDate: minDateStr });
        if (!resInc.error && resInc.data) {
          mergeRemoteAttendanceIntoDB(resInc.data, false);
        }
      } catch (sbErr) {
        console.warn('Error during incremental attendance sync:', sbErr);
      } finally {
        incrementalAttendanceSyncInFlight = null;
      }
    })();
    return incrementalAttendanceSyncInFlight;
  };

  // Get attendance records (stale-while-revalidate: responds instantly when warm, syncs in background)
  app.get('/api/attendance', async (req, res) => {
    const forceSync = req.query.forceSync === '1' || req.query.forceSync === 'true';
    const nowTs = Date.now();
    const isColdOrTruncated = attendanceDB.length <= 1000;

    if (forceSync || isColdOrTruncated) {
      await runSupabaseAttendanceSync(true);
    } else if (nowTs - lastIncrementalAttendanceSyncAt > 30000) {
      // Refresh only the last 7 days in the background without blocking or re-downloading full history
      setImmediate(() => { runSupabaseAttendanceSync(false); });
    }

    cleanOrphanAttendance();
    const { classId, startDate, endDate, nisn, status, search } = req.query;

    let filtered = [...attendanceDB];

    if (studentsDB && studentsDB.length > 0) {
      const validNisns = new Set(studentsDB.map(s => String(s.nisn || '').trim()));
      const validIds = new Set(studentsDB.map(s => String(s.id || '').trim()));
      const validNames = new Set(studentsDB.map(s => (s.name || '').trim().toLowerCase()));
      filtered = filtered.filter(a =>
        (a.nisn && validNisns.has(String(a.nisn).trim())) ||
        (a.studentId && validIds.has(String(a.studentId).trim())) ||
        (a.studentName && validNames.has(a.studentName.trim().toLowerCase())) ||
        (a.studentName && a.studentName.trim().length > 0)
      );
    }

    if (classId && classId !== 'all') {
      filtered = filtered.filter(a => a.classId === classId);
    }

    if (nisn) {
      const cleanNisn = String(nisn).trim();
      filtered = filtered.filter(a => String(a.nisn).trim() === cleanNisn);
    }

    if (startDate) {
      filtered = filtered.filter(a => a.date >= (startDate as string));
    }

    if (endDate) {
      filtered = filtered.filter(a => a.date <= (endDate as string));
    }

    if (status && status !== 'all') {
      filtered = filtered.filter(a => a.status === status);
    }

    if (search) {
      const q = (search as string).toLowerCase().trim();
      filtered = filtered.filter(a =>
        (a.studentName && a.studentName.toLowerCase().includes(q)) ||
        (a.nisn && a.nisn.includes(q)) ||
        (a.className && a.className.toLowerCase().includes(q))
      );
    }

    // Sort by date desc then time desc
    filtered.sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.time.localeCompare(a.time);
    });

    res.json({ records: filtered, total: filtered.length });
  });

  // Import Batch Students
  app.post('/api/import/students', async (req, res) => {
    const { students } = req.body;
    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ error: 'Data import siswa kosong atau tidak valid.' });
    }

    let addedCount = 0;
    let updatedCount = 0;
    let createdClassesCount = 0;
    const newlyCreatedClassNames: string[] = [];
    const batchTs = Date.now().toString().slice(-5);

    students.forEach((item, itemIdx) => {
      const cleanName = String(item.name || '').trim();
      if (!cleanName) return;

      const rawClassName = String(item.className || item.class || item.NamaKelas || item['Nama Kelas'] || item['Kelas'] || '').trim();
      let cls = findMatchingClass(rawClassName, item.classId, classesDB);

      // Auto create class if specified className does not exist yet
      if (!cls && rawClassName) {
        const gradeLevel = inferGradeLevel(rawClassName);
        cls = {
          id: `cls-${Date.now()}-${itemIdx}-${Math.random().toString(36).substring(2, 7)}`,
          name: rawClassName,
          gradeLevel: gradeLevel,
          studentCount: 0
        };
        classesDB.push(cls);
        createdClassesCount++;
        newlyCreatedClassNames.push(rawClassName);
      } else if (!cls && classesDB.length > 0) {
        cls = classesDB[0];
      }

      const genderCode: 'L' | 'P' = (String(item.gender || '').trim().toUpperCase().startsWith('P') || item.gender === 'Perempuan') ? 'P' : 'L';
      let cleanNisn = String(item.nisn || '').replace(/^['`]+/, '').trim();
      if (!cleanNisn || cleanNisn === '-' || cleanNisn === '0') {
        cleanNisn = `NIS${batchTs}${String(itemIdx + 1).padStart(3, '0')}`;
      }

      const cleanBirthDate = item.birthDate ? (normalizeDateToYMD(item.birthDate) || String(item.birthDate).trim()) : undefined;
      const cleanAddress = item.address ? String(item.address).trim() : undefined;
      const cleanAcademicYear = item.academicYear ? String(item.academicYear).trim() : '2024/2025';

      let existingIndex = studentsDB.findIndex(s => s.nisn === cleanNisn);
      if (existingIndex === -1 && item.id) {
        existingIndex = studentsDB.findIndex(s => s.id === item.id);
      }
      if (existingIndex === -1 && cleanNisn.startsWith('NIS')) {
        existingIndex = studentsDB.findIndex(
          s => s.name.trim().toLowerCase() === cleanName.toLowerCase() &&
               (cls ? s.classId === cls.id || s.className.toLowerCase() === cls.name.toLowerCase() : true)
        );
      }

      if (existingIndex !== -1) {
        studentsDB[existingIndex] = {
          ...studentsDB[existingIndex],
          nisn: cleanNisn.startsWith('NIS') && studentsDB[existingIndex].nisn && !studentsDB[existingIndex].nisn.startsWith('NIS')
            ? studentsDB[existingIndex].nisn
            : cleanNisn,
          name: cleanName || studentsDB[existingIndex].name,
          gender: genderCode,
          classId: cls ? cls.id : studentsDB[existingIndex].classId,
          className: cls ? cls.name : studentsDB[existingIndex].className,
          birthDate: cleanBirthDate !== undefined ? cleanBirthDate : studentsDB[existingIndex].birthDate,
          address: cleanAddress !== undefined ? cleanAddress : studentsDB[existingIndex].address,
          academicYear: cleanAcademicYear || studentsDB[existingIndex].academicYear || '2024/2025',
          parentName: item.parentName ? String(item.parentName).trim() : studentsDB[existingIndex].parentName,
          parentPhone: item.parentPhone ? String(item.parentPhone).trim() : studentsDB[existingIndex].parentPhone
        };
        updatedCount++;
      } else {
        const newSt: Student = {
          id: item.id || `std-${Date.now()}-${itemIdx}-${Math.random().toString(36).substring(2, 7)}`,
          nisn: cleanNisn,
          name: cleanName,
          gender: genderCode,
          classId: cls ? cls.id : 'cls-1',
          className: cls ? cls.name : 'X 1',
          birthDate: cleanBirthDate,
          address: cleanAddress,
          academicYear: cleanAcademicYear || '2024/2025',
          parentName: item.parentName ? String(item.parentName).trim() : 'Wali Murid',
          parentPhone: item.parentPhone ? String(item.parentPhone).trim() : '-',
          defaultPassword: '123'
        };
        studentsDB.push(newSt);
        addedCount++;
      }
    });

    // Synchronize class counts and relations
    const synced = syncClassesAndStudentsData(classesDB, studentsDB, teachersDB);
    classesDB = synced.classes;
    studentsDB = synced.students;
    teachersDB = synced.teachers;
    cleanOrphanAttendance();

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    saveLocalDBBackup({
      classes: classesDB,
      teachers: teachersDB,
      students: studentsDB,
      attendance: attendanceDB,
      bkNotes: bkNotesDB,
      bkLetters: bkLettersDB,
      waliReferrals: waliReferralsDB,
      bk40DayMonitoring: bk40DayMonitoringDB,
      settings: schoolSettingsDB
    });

    // Await pushAllToSupabase so cloud database is updated before client refreshes
    const cfg = loadSupabaseConfig();
    if (cfg.url && cfg.anonKey) {
      try {
        await pushAllToSupabase({
          classes: classesDB,
          teachers: teachersDB,
          students: studentsDB,
          attendance: attendanceDB,
          settings: schoolSettingsDB
        });
      } catch (err) {
        console.warn('Error pushing imported students to Supabase:', err);
      }
    }

    let extraMsg = '';
    if (createdClassesCount > 0) {
      extraMsg = ` (${createdClassesCount} kelas baru otomatis dibuat: ${newlyCreatedClassNames.join(', ')})`;
    }

    res.json({
      success: true,
      students: studentsDB,
      classes: classesDB,
      message: `Import Berhasil! ${addedCount} data siswa baru ditambahkan, ${updatedCount} data diperbarui.${extraMsg}`
    });
  });

  // Import Batch Teachers
  app.post('/api/import/teachers', async (req, res) => {
    const { teachers } = req.body;
    if (!Array.isArray(teachers) || teachers.length === 0) {
      return res.status(400).json({ error: 'Data import guru kosong atau tidak valid.' });
    }

    let addedCount = 0;
    let updatedCount = 0;
    teachers.forEach((item, idx) => {
      const cleanName = String(item.name || '').trim();
      if (!cleanName) return;
      const cleanNip = String(item.nip || '').trim() || `NIP-${Date.now()}-${idx}`;
      const existingIdx = teachersDB.findIndex(t => t.nip === cleanNip || (item.id && t.id === item.id));
      if (existingIdx !== -1) {
        teachersDB[existingIdx] = {
          ...teachersDB[existingIdx],
          name: cleanName,
          gender: item.gender === 'P' ? 'P' : 'L',
          username: (item.username || teachersDB[existingIdx].username || cleanName.split(' ')[0]).toLowerCase(),
          subject: item.subject || teachersDB[existingIdx].subject || 'Guru Pengajar'
        };
        updatedCount++;
      } else {
        teachersDB.push({
          id: `tch-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
          nip: cleanNip,
          name: cleanName,
          gender: item.gender === 'P' ? 'P' : 'L',
          username: (item.username || cleanName.split(' ')[0]).toLowerCase(),
          subject: item.subject || 'Guru Pengajar'
        });
        addedCount++;
      }
    });

    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    saveLocalDBBackup({
      classes: classesDB,
      teachers: teachersDB,
      students: studentsDB,
      attendance: attendanceDB,
      bkNotes: bkNotesDB,
      bkLetters: bkLettersDB,
      waliReferrals: waliReferralsDB,
      bk40DayMonitoring: bk40DayMonitoringDB,
      settings: schoolSettingsDB
    });

    const cfg = loadSupabaseConfig();
    if (cfg.url && cfg.anonKey) {
      try {
        await pushAllToSupabase({
          classes: classesDB,
          teachers: teachersDB,
          students: studentsDB,
          attendance: attendanceDB,
          settings: schoolSettingsDB
        });
      } catch (err) {
        console.warn('Error pushing imported teachers to Supabase:', err);
      }
    }

    res.json({
      success: true,
      teachers: teachersDB,
      message: `Import Berhasil! ${addedCount} data guru baru ditambahkan, ${updatedCount} diperbarui.`
    });
  });

  // Refresh/Re-hydrate from Supabase if configured (never overwrite real school DB with dummy data)
  app.post('/api/reset-data', async (req, res) => {
    const cfg = loadSupabaseConfig();
    if (cfg.url && cfg.anonKey && cfg.status === 'connected') {
      await ensureServerHydrated(true);
      return res.json({
        success: true,
        message: 'Data sekolah berhasil disinkronkan ulang dari database Supabase!'
      });
    }
    classesDB = [...INITIAL_CLASSES];
    teachersDB = [...INITIAL_TEACHERS];
    studentsDB = [...INITIAL_STUDENTS];
    attendanceDB = generateInitialAttendance();
    hasHydratedFromCloudOrBackup = true;
    lastLocalMasterMutationAt = Date.now();
    saveLocalDBBackup({
      classes: classesDB,
      teachers: teachersDB,
      students: studentsDB,
      attendance: attendanceDB,
      bkNotes: bkNotesDB,
      bkLetters: bkLettersDB,
      waliReferrals: waliReferralsDB,
      bk40DayMonitoring: bk40DayMonitoringDB,
      settings: schoolSettingsDB
    });
    res.json({ success: true, message: 'Database telah direset ke kondisi awal!' });
  });

  // ==================== GOOGLE SHEETS DATABASE ENDPOINTS ====================

  // Get current spreadsheet configuration status
  app.get('/api/sheets/status', (req, res) => {
    res.json(getCurrentSheetsConfig());
  });

  // Initialize or connect to Google Spreadsheet
  app.post('/api/sheets/init', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const { accessToken: bodyToken, spreadsheetId } = req.body;
      const accessToken = (authHeader && authHeader.startsWith('Bearer '))
        ? authHeader.split(' ')[1]
        : bodyToken;

      if (!accessToken) {
        return res.status(401).json({ error: 'OAuth Access Token Google tidak ditemukan. Harap Sign-in via Google.' });
      }

      const config = await initGoogleSpreadsheet(accessToken, spreadsheetId);
      // Automatically push initial data to the spreadsheet
      await pushAllToSpreadsheet(accessToken, config.spreadsheetId, studentsDB, teachersDB, classesDB, attendanceDB);

      res.json({
        success: true,
        ...config,
        message: 'Database Google Spreadsheet berhasil terhubung & disinkronisasi!'
      });
    } catch (error: any) {
      console.error('Error init Google Sheets:', error);
      const rawMsg = error?.response?.data?.error?.message || error?.message || '';
      let userMsg = 'Gagal mengonfigurasi Google Spreadsheet database.';
      if (rawMsg.includes('invalid authentication credentials') || rawMsg.includes('Invalid Credentials') || error?.code === 401) {
        userMsg = 'Token Akses Google OAuth tidak valid atau sudah kadaluarsa. Silakan lakukan Sign-In Google ulang atau perbarui Access Token secara manual.';
      } else if (rawMsg) {
        userMsg = `Google API Error: ${rawMsg}`;
      }
      res.status(500).json({ error: userMsg });
    }
  });

  // Sync state from server DB -> Google Spreadsheet
  app.post('/api/sheets/sync-to-sheet', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const { accessToken: bodyToken, spreadsheetId } = req.body;
      const accessToken = (authHeader && authHeader.startsWith('Bearer '))
        ? authHeader.split(' ')[1]
        : bodyToken;
      const targetId = spreadsheetId || getCurrentSheetsConfig().spreadsheetId;

      if (!accessToken || !targetId) {
        return res.status(400).json({ error: 'Membutuhkan Access Token dan Spreadsheet ID.' });
      }

      const result = await pushAllToSpreadsheet(accessToken, targetId, studentsDB, teachersDB, classesDB, attendanceDB);
      res.json({ success: true, ...result, message: 'Seluruh data berhasil diekspor ke Google Spreadsheet!' });
    } catch (error: any) {
      console.error('Error sync-to-sheet:', error);
      const rawMsg = error?.response?.data?.error?.message || error?.message || '';
      let userMsg = 'Gagal mengekspor data ke Google Spreadsheet.';
      if (rawMsg.includes('invalid authentication credentials') || rawMsg.includes('Invalid Credentials') || error?.code === 401) {
        userMsg = 'Token Akses Google OAuth tidak valid atau sudah kadaluarsa. Silakan lakukan Sign-In Google ulang.';
      } else if (rawMsg) {
        userMsg = `Google API Error: ${rawMsg}`;
      }
      res.status(500).json({ error: userMsg });
    }
  });

  // Sync state from Google Spreadsheet -> server DB
  app.post('/api/sheets/sync-from-sheet', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const { accessToken: bodyToken, spreadsheetId } = req.body;
      const accessToken = (authHeader && authHeader.startsWith('Bearer '))
        ? authHeader.split(' ')[1]
        : bodyToken;
      const targetId = spreadsheetId || getCurrentSheetsConfig().spreadsheetId;

      if (!accessToken || !targetId) {
        return res.status(400).json({ error: 'Membutuhkan Access Token dan Spreadsheet ID.' });
      }

      const pulledData = await pullAllFromSpreadsheet(accessToken, targetId);
      if (pulledData.students.length > 0) studentsDB = pulledData.students;
      if (pulledData.teachers.length > 0) teachersDB = pulledData.teachers;
      if (pulledData.classes.length > 0) classesDB = pulledData.classes;
      if (pulledData.attendanceRecords.length > 0) attendanceDB = pulledData.attendanceRecords;

      res.json({
        success: true,
        counts: {
          students: studentsDB.length,
          teachers: teachersDB.length,
          classes: classesDB.length,
          attendance: attendanceDB.length
        },
        message: 'Data berhasil diimpor & disinkronkan dari Google Spreadsheet database!'
      });
    } catch (error: any) {
      console.error('Error sync-from-sheet:', error);
      const rawMsg = error?.response?.data?.error?.message || error?.message || '';
      let userMsg = 'Gagal mengimpor data dari Google Spreadsheet.';
      if (rawMsg.includes('invalid authentication credentials') || rawMsg.includes('Invalid Credentials') || error?.code === 401) {
        userMsg = 'Token Akses Google OAuth tidak valid atau sudah kadaluarsa. Silakan lakukan Sign-In Google ulang.';
      } else if (rawMsg) {
        userMsg = `Google API Error: ${rawMsg}`;
      }
      res.status(500).json({ error: userMsg });
    }
  });

  // ==================== SUPABASE API ROUTES ====================

  // Get Supabase config & status
  app.get('/api/supabase/config', async (req, res) => {
    const config = loadSupabaseConfig();
    res.json({
      ...config,
      schema: SUPABASE_SQL_SCHEMA
    });
  });

  // Save Supabase config & test connection
  app.post('/api/supabase/config', async (req, res) => {
    const { url, anonKey, autoSync } = req.body;
    if (!url || !anonKey) {
      return res.status(400).json({ error: 'Supabase URL dan Anon Key wajib diisi.' });
    }

    saveSupabaseConfig({
      url: url.trim(),
      anonKey: anonKey.trim(),
      autoSync: autoSync ?? true
    });

    const health = await testSupabaseConnection();
    if (health.success) {
      res.json({
        success: true,
        message: health.message,
        status: 'connected'
      });
    } else {
      res.status(400).json({
        error: health.message,
        status: 'error'
      });
    }
  });

  // Push local data -> Supabase
  app.post('/api/supabase/push', async (req, res) => {
    try {
      const result = await pushAllToSupabase({
        classes: classesDB,
        teachers: teachersDB,
        students: studentsDB,
        attendance: attendanceDB,
        settings: schoolSettingsDB
      });

      if (result.success) {
        res.json(result);
      } else {
        res.status(500).json({ error: result.message });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Gagal mengekspor data ke Supabase.' });
    }
  });

  // Pull data from Supabase -> local memory
  app.post('/api/supabase/pull', async (req, res) => {
    try {
      const result = await pullAllFromSupabase();
      if (result.success && result.data) {
        if (result.data.classes.length > 0) classesDB = result.data.classes;
        if (result.data.teachers.length > 0) teachersDB = result.data.teachers;
        if (result.data.students.length > 0) studentsDB = result.data.students;
        if (result.data.attendance.length > 0) attendanceDB = result.data.attendance;
        if (result.data.settings) schoolSettingsDB = { ...schoolSettingsDB, ...result.data.settings };

        const synced = syncClassesAndStudentsData(classesDB, studentsDB, teachersDB);
        classesDB = synced.classes;
        studentsDB = synced.students;
        teachersDB = synced.teachers;
        hasHydratedFromCloudOrBackup = true;
        lastCloudMasterPullAt = Date.now();
        lastFullAttendanceSyncAt = Date.now();
        lastIncrementalAttendanceSyncAt = Date.now();

        saveLocalDBBackup({
          classes: classesDB,
          teachers: teachersDB,
          students: studentsDB,
          attendance: attendanceDB,
          bkNotes: bkNotesDB,
          bkLetters: bkLettersDB,
          waliReferrals: waliReferralsDB,
          bk40DayMonitoring: bk40DayMonitoringDB,
          settings: schoolSettingsDB
        });

        res.json({
          success: true,
          message: result.message,
          counts: {
            students: studentsDB.length,
            teachers: teachersDB.length,
            classes: classesDB.length,
            attendance: attendanceDB.length
          }
        });
      } else {
        res.status(500).json({ error: result.message });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Gagal mengimpor data dari Supabase.' });
    }
  });

  // Clear stale server caches & compact local-db.json without deleting any database records
  app.post('/api/cache/clear', async (_req, res) => {
    try {
      const fs = await import('fs');
      const localDbPath = path.join(process.cwd(), 'data', 'local-db.json');
      const beforeSize = fs.existsSync(localDbPath) ? fs.statSync(localDbPath).size : 0;

      // Drop stale in-memory write trackers (> 2 minutes old)
      const now = Date.now();
      for (const [key, val] of recentLocalAttendanceWrites.entries()) {
        if (now - val.updatedAt > 120000) {
          recentLocalAttendanceWrites.delete(key);
        }
      }

      // Deduplicate attendance in memory keeping canonical IDs & remove orphans
      cleanOrphanAttendance();
      const dedup = new Map<string, AttendanceRecord>();
      attendanceDB.forEach(a => {
        const cleanNisn = String(a.nisn || '').trim();
        if (!cleanNisn || !a.date) return;
        const key = `${a.date}_${cleanNisn}`;
        const canonicalId = `att-${a.date}-${cleanNisn}`;
        const existing = dedup.get(key);
        if (!existing || a.id === canonicalId) {
          dedup.set(key, { ...a, id: canonicalId, nisn: cleanNisn });
        }
      });
      attendanceDB = Array.from(dedup.values());

      // Save compacted (minified) local backup
      saveLocalDBBackup({
        classes: classesDB,
        teachers: teachersDB,
        students: studentsDB,
        attendance: attendanceDB,
        bkNotes: bkNotesDB,
        bkLetters: bkLettersDB,
        waliReferrals: waliReferralsDB,
        bk40DayMonitoring: bk40DayMonitoringDB,
        settings: schoolSettingsDB
      });

      const afterSize = fs.existsSync(localDbPath) ? fs.statSync(localDbPath).size : 0;
      const freedBytes = Math.max(0, beforeSize - afterSize);

      // Reset sync cooldown timestamps so next background check runs cleanly
      lastCloudSettingsPullAt = 0;
      lastCloudMasterPullAt = 0;
      lastIncrementalAttendanceSyncAt = 0;

      res.json({
        success: true,
        freedBytes,
        message: 'Cache server berhasil dibersihkan & dipadatkan tanpa menghapus data presensi.'
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal membersihkan cache server.' });
    }
  });

  // Vite middleware for development (only when not on Vercel)
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (!process.env.VERCEL) {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(PORT, '0.0.0.0', async () => {
      console.log(`[SMA Islam Ra'iyatul Husnan Server] running on http://localhost:${PORT}`);
      await ensureServerHydrated(true);
    });
  }
}

startServer();

export default app;
