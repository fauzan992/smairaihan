import { createClient, SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { ClassRoom, Teacher, Student, AttendanceRecord, SchoolSettings, BKNote, BKLetterRecord, WaliKelasReferral, BK40DayMonitoring } from '../types';
import { normalizeDateToYMD } from '../utils/studentAuthHelper';
import { normalizeGradeLevel, MOCK_DEMO_TEACHER_IDS, isMockDemoStudent, isMockDemoAttendanceRecord } from '../utils/dataSync';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  autoSync: boolean;
  lastSyncTime?: string;
  status: 'connected' | 'disconnected' | 'unconfigured' | 'error';
  errorMessage?: string;
}

const CONFIG_PATH = path.join(process.cwd(), 'data', 'supabase-config.json');
const LOCAL_DB_PATH = path.join(process.cwd(), 'data', 'local-db.json');

// Default config
let currentSupabaseConfig: SupabaseConfig = {
  url: process.env.SUPABASE_URL || 'https://zxnkiqupojwydazkurfv.supabase.co',
  anonKey: process.env.SUPABASE_ANON_KEY || 'sb_publishable_PvMiB0Or-lpYWjVSaa0FeQ_a33a0ISz',
  autoSync: true,
  status: 'connected'
};

export function encodeStudentMetaPassword(s: Partial<Student>): string {
  let basePwd = '123';
  if (s.defaultPassword && typeof s.defaultPassword === 'string') {
    if (s.defaultPassword.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(s.defaultPassword);
        basePwd = parsed.p || '123';
      } catch {
        basePwd = '123';
      }
    } else {
      basePwd = s.defaultPassword;
    }
  }
  const meta: Record<string, string> = { p: basePwd };
  if (s.birthDate) meta.b = String(s.birthDate).trim();
  if (s.address) meta.a = String(s.address).trim();
  if (s.academicYear) meta.y = String(s.academicYear).trim();
  if (s.photoUrl && !s.photoUrl.startsWith('data:')) meta.u = s.photoUrl;

  if (Object.keys(meta).length === 1) return basePwd;
  return JSON.stringify(meta);
}

export function decodeStudentFromSupabaseRow(s: any, fallbackLocal?: Partial<Student>): Student {
  let defaultPassword = s.default_password || s.defaultPassword || '123';
  let metaBirthDate: string | undefined;
  let metaAddress: string | undefined;
  let metaAcademicYear: string | undefined;
  let metaPhotoUrl: string | undefined;

  if (typeof defaultPassword === 'string' && defaultPassword.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(defaultPassword);
      defaultPassword = parsed.p || '123';
      metaBirthDate = parsed.b || undefined;
      metaAddress = parsed.a || undefined;
      metaAcademicYear = parsed.y || undefined;
      metaPhotoUrl = parsed.u || undefined;
    } catch {
      defaultPassword = '123';
    }
  }

  return {
    id: s.id,
    nisn: String(s.nisn || '').trim(),
    name: String(s.name || '').trim(),
    gender: (String(s.gender || 'L').toUpperCase().startsWith('P') ? 'P' : 'L') as 'L' | 'P',
    classId: s.class_id || s.classId || fallbackLocal?.classId || '',
    className: s.class_name || s.className || fallbackLocal?.className || '',
    birthDate: s.birth_date || s.birthDate || metaBirthDate || fallbackLocal?.birthDate || undefined,
    address: s.address || metaAddress || fallbackLocal?.address || undefined,
    academicYear: s.academic_year || s.academicYear || metaAcademicYear || fallbackLocal?.academicYear || '2024/2025',
    parentName: s.parent_name || s.parentName || fallbackLocal?.parentName || '',
    parentPhone: s.parent_phone || s.parentPhone || fallbackLocal?.parentPhone || '',
    photoUrl: s.photo_url || s.photoUrl || metaPhotoUrl || fallbackLocal?.photoUrl || '',
    defaultPassword
  };
}

// Ensure data folder exists
const ensureDataDir = () => {
  const dir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

// Load saved config
export function loadSupabaseConfig(): SupabaseConfig {
  try {
    ensureDataDir();
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf-8');
      const parsed = JSON.parse(data);
      currentSupabaseConfig = { ...currentSupabaseConfig, ...parsed };
    }
  } catch (err) {
    console.error('Error loading Supabase config file:', err);
  }
  return currentSupabaseConfig;
}

// Save config
export function saveSupabaseConfig(config: Partial<SupabaseConfig>): SupabaseConfig {
  ensureDataDir();
  currentSupabaseConfig = { ...currentSupabaseConfig, ...config };
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(currentSupabaseConfig, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving Supabase config file:', err);
  }
  return currentSupabaseConfig;
}

const FALLBACK_LOCAL_DB_PATH = path.join('/tmp', 'local-db.json');

// Save Local DB backup
export function saveLocalDBBackup(data: {
  classes: ClassRoom[];
  teachers: Teacher[];
  students: Student[];
  attendance: AttendanceRecord[];
  bkNotes?: BKNote[];
  bkLetters?: BKLetterRecord[];
  waliReferrals?: WaliKelasReferral[];
  bk40DayMonitoring?: BK40DayMonitoring[];
  settings?: SchoolSettings;
}) {
  try {
    ensureDataDir();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    try {
      fs.writeFileSync(FALLBACK_LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (fallbackErr) {
      console.error('Error saving local db backup:', err, fallbackErr);
    }
  }
}

// Read Local DB backup
export function readLocalDBBackup(): {
  classes?: ClassRoom[];
  teachers?: Teacher[];
  students?: Student[];
  attendance?: AttendanceRecord[];
  bkNotes?: BKNote[];
  bkLetters?: BKLetterRecord[];
  waliReferrals?: WaliKelasReferral[];
  bk40DayMonitoring?: BK40DayMonitoring[];
  settings?: SchoolSettings;
} | null {
  try {
    ensureDataDir();
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const content = fs.readFileSync(LOCAL_DB_PATH, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    // try fallback
  }
  try {
    if (fs.existsSync(FALLBACK_LOCAL_DB_PATH)) {
      const content = fs.readFileSync(FALLBACK_LOCAL_DB_PATH, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading local db backup:', err);
  }
  return null;
}

// Get Supabase Client instance
export function getSupabaseClient(): SupabaseClient | null {
  const cfg = loadSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return null;
  }
  try {
    return createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: false }
    });
  } catch (err) {
    console.error('Failed to create Supabase client:', err);
    return null;
  }
}

// Check Supabase connection health
export async function testSupabaseConnection(): Promise<{ success: boolean; message: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    saveSupabaseConfig({ status: 'unconfigured', errorMessage: 'Supabase URL atau Anon Key belum dikonfigurasi.' });
    return { success: false, message: 'Supabase URL atau Anon Key belum diatur.' };
  }

  try {
    // Ping students table or check health
    const { data, error } = await supabase.from('students').select('id').limit(1);
    if (error) {
      // If table missing or invalid credentials
      if (error.code === 'PGRST301' || error.message.includes('JWT') || error.message.includes('apiKey')) {
        saveSupabaseConfig({ status: 'error', errorMessage: `Autentikasi Supabase Gagal: ${error.message}` });
        return { success: false, message: `Kredensial Supabase tidak valid: ${error.message}` };
      }
      // If table doesn't exist yet, but connection was made
      if (error.code === '42P01') {
        saveSupabaseConfig({ status: 'connected', errorMessage: 'Tabel Supabase belum dibuat. Jalankan SQL setup script.' });
        return { success: true, message: 'Koneksi ke Supabase berhasil! (Tabel belum dibuat, klik Pembuat Tabel SQL).' };
      }
    }
    
    saveSupabaseConfig({ status: 'connected', errorMessage: undefined });
    return { success: true, message: 'Koneksi ke Supabase Database berhasil & aktif!' };
  } catch (err: any) {
    const msg = err.message || 'Gagal terhubung ke Supabase server.';
    saveSupabaseConfig({ status: 'error', errorMessage: msg });
    return { success: false, message: msg };
  }
}

// SQL Schema Generator for Supabase SQL Editor
export const SUPABASE_SQL_SCHEMA = `-- SQL Schema Setup for SMA Islam Ra'iyatul Husnan Attendance System

-- 1. Table: classes
CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  grade_level TEXT,
  teacher_id TEXT,
  teacher_name TEXT,
  student_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Table: teachers
CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  nip TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  gender TEXT DEFAULT 'L',
  username TEXT NOT NULL,
  password TEXT,
  subject TEXT,
  role TEXT DEFAULT 'guru',
  assigned_class_id TEXT,
  assigned_class_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Table: students
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  nisn TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  gender TEXT DEFAULT 'L',
  class_id TEXT NOT NULL,
  class_name TEXT NOT NULL,
  birth_date TEXT,
  address TEXT,
  parent_name TEXT,
  parent_phone TEXT,
  photo_url TEXT,
  default_password TEXT DEFAULT '123',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure missing columns exist for existing tables
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'guru';
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS password TEXT;

ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS default_password TEXT DEFAULT '123';
ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_date TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_name TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_phone TEXT;

ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_out_time TEXT;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_out_status TEXT;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_out_by TEXT;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS recorded_by_role TEXT;

-- 4. Table: attendance
CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  student_id TEXT,
  nisn TEXT NOT NULL,
  student_name TEXT NOT NULL,
  class_id TEXT NOT NULL,
  class_name TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL,
  notes TEXT,
  recorded_by TEXT NOT NULL,
  recorded_by_role TEXT,
  check_out_time TEXT,
  check_out_status TEXT,
  check_out_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Table: school_settings
CREATE TABLE IF NOT EXISTS school_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  nama_sekolah TEXT,
  sub_nama_sekolah TEXT,
  npsn TEXT,
  nss TEXT,
  akreditasi TEXT,
  alamat TEXT,
  desa_kelurahan TEXT,
  kecamatan TEXT,
  kabupaten_kota TEXT,
  provinsi TEXT,
  kode_pos TEXT,
  telepon TEXT,
  email TEXT,
  website TEXT,
  logo_url TEXT,
  nama_kepala_sekolah TEXT,
  nip_kepala_sekolah TEXT,
  naungan_yayasan TEXT,
  jam_masuk TEXT,
  batas_terlambat TEXT,
  jam_pulang TEXT,
  batas_pulang TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS) or Allow Public Anon Access
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow public anon access to classes" ON classes;
DROP POLICY IF EXISTS "Allow public anon access to teachers" ON teachers;
DROP POLICY IF EXISTS "Allow public anon access to students" ON students;
DROP POLICY IF EXISTS "Allow public anon access to attendance" ON attendance;
DROP POLICY IF EXISTS "Allow public anon access to school_settings" ON school_settings;

-- Create Policies for Anon Read/Write Access
CREATE POLICY "Allow public anon access to classes" ON classes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public anon access to teachers" ON teachers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public anon access to students" ON students FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public anon access to attendance" ON attendance FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public anon access to school_settings" ON school_settings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public Storage Read Access" ON storage.objects FOR SELECT USING (bucket_id = 'student-photos');
CREATE POLICY "Public Storage Upload Access" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'student-photos');
`;

// Upload Student Photo to Supabase Storage Bucket
export async function uploadStudentPhotoToSupabase(
  base64Data: string,
  nisn: string
): Promise<{ success: boolean; url?: string; isSupabase?: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  const cfg = loadSupabaseConfig();

  if (!base64Data) {
    return { success: true, url: '' };
  }

  // If already a remote HTTP URL (from prior Supabase upload), return as is
  if (base64Data.startsWith('http://') || base64Data.startsWith('https://')) {
    return { success: true, url: base64Data, isSupabase: true };
  }

  // Extract mime type and raw base64 buffer
  const matches = base64Data.match(/^data:(image\/[a-zA-Z0-9\+\-]+);base64,(.+)$/);
  let mimeType = 'image/jpeg';
  let base64Body = base64Data;
  if (matches && matches.length === 3) {
    mimeType = matches[1];
    base64Body = matches[2];
  }

  const fileBuffer = Buffer.from(base64Body, 'base64');
  const ext = mimeType.split('/')[1] || 'jpg';
  const filePath = `pas_foto_${nisn}_${Date.now()}.${ext}`;

  if (supabase && cfg.status === 'connected') {
    try {
      const { data, error } = await supabase.storage
        .from('student-photos')
        .upload(filePath, fileBuffer, {
          contentType: mimeType,
          upsert: true
        });

      if (error) {
        console.warn('Supabase Storage upload note (using base64 fallback):', error.message);
        return { success: true, url: base64Data, isSupabase: false, error: error.message };
      }

      // Get public URL
      const { data: publicUrlData } = supabase.storage
        .from('student-photos')
        .getPublicUrl(filePath);

      if (publicUrlData?.publicUrl) {
        return { success: true, url: publicUrlData.publicUrl, isSupabase: true };
      }
    } catch (err: any) {
      console.warn('Supabase storage upload error:', err?.message || err);
    }
  }

  // Fallback to base64 Data URI if Supabase Storage is unconfigured or unavailable
  return { success: true, url: base64Data, isSupabase: false };
}

// Sync Push local database to Supabase
export async function pushAllToSupabase(data: {
  classes: ClassRoom[];
  teachers: Teacher[];
  students: Student[];
  attendance: AttendanceRecord[];
  settings?: SchoolSettings;
}): Promise<{ success: boolean; message: string; details?: any }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, message: 'Supabase URL atau Anon Key belum diatur.' };
  }

  try {
    // 1. Classes
    const classesData = data.classes.map(c => ({
      id: c.id,
      name: c.name,
      grade_level: normalizeGradeLevel(c.gradeLevel, c.name),
      teacher_id: c.teacherId || null,
      teacher_name: c.teacherName || null,
      student_count: c.studentCount || 0
    }));

    if (classesData.length > 0) {
      const { error: errClasses } = await supabase.from('classes').upsert(classesData, { onConflict: 'id' });
      if (errClasses) throw new Error(`Tabel classes: ${errClasses.message}`);
    }

    // 2. Teachers
    const { data: existingSupaTeachers } = await supabase.from('teachers').select('id, nip');
    const teacherIdByNip = new Map<string, string>();
    (existingSupaTeachers || []).forEach((et: any) => {
      if (et.nip && et.id) teacherIdByNip.set(String(et.nip).trim(), et.id);
    });

    const dedupTeachersMap = new Map<string, Teacher>();
    data.teachers.forEach((t, idx) => {
      const cleanNip = String(t.nip || '').trim() || `nip-${idx}`;
      dedupTeachersMap.set(cleanNip, { ...t, nip: cleanNip });
    });

    const teachersData = Array.from(dedupTeachersMap.values()).map(t => ({
      id: teacherIdByNip.get(t.nip) || t.id,
      nip: t.nip,
      name: t.name,
      gender: t.gender || 'L',
      username: t.username,
      subject: t.subject || 'Mata Pelajaran',
      assigned_class_id: t.assignedClassId || null,
      assigned_class_name: t.assignedClassName || null,
      role: t.role || 'guru',
      password: t.password || ''
    }));

    if (teachersData.length > 0) {
      let { error: errTeachers } = await supabase.from('teachers').upsert(teachersData, { onConflict: 'id' });
      if (errTeachers && errTeachers.message && (errTeachers.message.includes('role') || errTeachers.message.includes('password'))) {
        console.warn('Supabase teachers table missing role/password column. Retrying without them...');
        const teachersDataBasic = teachersData.map(({ role, password, ...rest }) => rest);
        const retryRes = await supabase.from('teachers').upsert(teachersDataBasic, { onConflict: 'id' });
        errTeachers = retryRes.error;
      }
      if (errTeachers) throw new Error(`Tabel teachers: ${errTeachers.message}`);
    }

    // 3. Students (use verified core columns and reconcile unique nisn with existing Supabase rows)
    const { data: existingSupaStudents } = await supabase.from('students').select('id, nisn');
    const studentIdByNisn = new Map<string, string>();
    (existingSupaStudents || []).forEach((es: any) => {
      if (es.nisn && es.id) studentIdByNisn.set(String(es.nisn).trim(), es.id);
    });

    const dedupStudentsMap = new Map<string, Student>();
    data.students.forEach((s, idx) => {
      const rawNisn = String(s.nisn || '').trim();
      const validNisn = (rawNisn && rawNisn !== '-' && rawNisn !== '0')
        ? rawNisn
        : `NIS-${s.id || idx}`;
      dedupStudentsMap.set(validNisn, { ...s, nisn: validNisn });
    });

    const studentsData = Array.from(dedupStudentsMap.values()).map((s, idx) => ({
      id: studentIdByNisn.get(s.nisn) || s.id || `std-${Date.now()}-${idx}`,
      nisn: s.nisn,
      name: String(s.name || '').trim(),
      gender: s.gender || 'L',
      class_id: s.classId || 'cls-1',
      class_name: s.className || 'X 1',
      parent_name: s.parentName || '',
      parent_phone: s.parentPhone || '',
      default_password: encodeStudentMetaPassword(s)
    }));

    if (studentsData.length > 0) {
      const chunkSize = 200;
      for (let i = 0; i < studentsData.length; i += chunkSize) {
        const chunk = studentsData.slice(i, i + chunkSize);
        let { error: errStudents } = await supabase.from('students').upsert(chunk, { onConflict: 'id' });
        if (errStudents) {
          console.warn('Supabase students table notice. Retrying with minimal core columns:', errStudents.message);
          const chunkMinimal = chunk.map(({ id, nisn, name, gender, class_id, class_name }) => ({
            id, nisn, name, gender, class_id, class_name
          }));
          const retryRes = await supabase.from('students').upsert(chunkMinimal, { onConflict: 'id' });
          errStudents = retryRes.error;
        }
        if (errStudents) throw new Error(`Tabel students: ${errStudents.message}`);
      }
    }

    // 4. Attendance (deduplicated by date + nisn with canonical ID)
    const dedupAttMap = new Map<string, AttendanceRecord>();
    data.attendance.forEach(a => {
      const cleanNisn = String(a.nisn || '').trim();
      if (!cleanNisn || !a.date) return;
      const key = `${a.date}_${cleanNisn}`;
      const canonicalId = `att-${a.date}-${cleanNisn}`;
      dedupAttMap.set(key, { ...a, id: canonicalId, nisn: cleanNisn });
    });

    const attendanceData = Array.from(dedupAttMap.values()).map(a => ({
      id: a.id,
      student_id: a.studentId || '',
      nisn: a.nisn,
      student_name: a.studentName,
      class_id: a.classId,
      class_name: a.className,
      date: a.date,
      time: a.time,
      status: a.status,
      notes: a.notes || '',
      recorded_by: a.recordedBy,
      recorded_by_role: a.recordedByRole || 'guru',
      check_out_time: a.checkOutTime || '-',
      check_out_status: a.checkOutStatus || '-',
      check_out_by: a.checkOutBy || '-'
    }));

    if (attendanceData.length > 0) {
      const { error: errAtt } = await upsertAttendanceChunks(supabase, attendanceData, 500);
      if (errAtt) throw new Error(`Tabel attendance: ${errAtt}`);
    }

    // 5. School Settings
    if (data.settings) {
      const s = data.settings;
      const settingsRow = {
        id: 'default',
        nama_sekolah: s.namaSekolah,
        sub_nama_sekolah: s.subNamaSekolah,
        npsn: s.npsn,
        nss: s.nss,
        akreditasi: s.akreditasi,
        alamat: s.alamat,
        desa_kelurahan: s.desaKelurahan,
        kecamatan: s.kecamatan,
        kabupaten_kota: s.kabupatenKota,
        provinsi: s.provinsi,
        kode_pos: s.kodePos,
        telepon: s.telepon,
        email: s.email,
        website: s.website,
        logo_url: s.logoUrl,
        nama_kepala_sekolah: s.namaKepalaSekolah,
        nip_kepala_sekolah: s.nipKepalaSekolah,
        naungan_yayasan: s.naunganYayasan,
        jam_masuk: s.jamMasuk,
        batas_terlambat: s.batasTerlambat,
        jam_pulang: s.jamPulang,
        batas_pulang: s.batasPulang
      };
      try {
        await supabase.from('school_settings').upsert([settingsRow], { onConflict: 'id' });
      } catch (e) {
        console.warn('Failed to upsert school_settings in pushAllToSupabase:', e);
      }
    }

    saveSupabaseConfig({
      lastSyncTime: new Date().toISOString(),
      status: 'connected',
      errorMessage: undefined
    });

    return {
      success: true,
      message: `Berhasil mengekspor data ke Supabase: ${data.students.length} Siswa, ${data.teachers.length} Guru, ${data.classes.length} Kelas, ${data.attendance.length} Absensi, Identitas Sekolah.`
    };
  } catch (err: any) {
    console.warn('[Supabase Sync Push] Warning:', err.message || err);
    saveSupabaseConfig({ status: 'disconnected', errorMessage: err.message || 'Tidak dapat terhubung ke Supabase' });
    return { success: false, message: `Gagal sinkronisasi Supabase (menggunakan penyimpanan lokal): ${err.message}` };
  }
}

export async function fetchAllRowsFromSupabase<T = any>(
  supabase: any,
  table: string,
  options?: {
    pageSize?: number;
    concurrency?: number;
    orderBy?: { column: string; ascending: boolean }[];
    applyFilters?: (query: any) => any;
  }
): Promise<{ data: T[]; error: string | null }> {
  const pageSize = options?.pageSize || 1000;
  const concurrency = options?.concurrency || 5;
  const orderBy = options?.orderBy || [{ column: 'id', ascending: true }];

  const buildPageQuery = (from: number, to: number, includeCount = false) => {
    let query = includeCount
      ? supabase.from(table).select('*', { count: 'exact' })
      : supabase.from(table).select('*');
    if (options?.applyFilters) {
      query = options.applyFilters(query);
    }
    for (const ord of orderBy) {
      query = query.order(ord.column, { ascending: ord.ascending });
    }
    return query.range(from, to);
  };

  // First page with exact count allows parallel fetching of all remaining pages
  const firstRes = await buildPageQuery(0, pageSize - 1, true);
  if (firstRes.error) {
    return { data: [], error: firstRes.error.message || String(firstRes.error) };
  }

  const firstRows = (firstRes.data || []) as T[];
  if (firstRows.length < pageSize) {
    return { data: firstRows, error: null };
  }

  const allRows: T[] = [...firstRows];
  const totalCount = typeof firstRes.count === 'number' ? firstRes.count : null;

  if (totalCount && totalCount > pageSize) {
    const remainingRanges: Array<[number, number]> = [];
    for (let from = pageSize; from < totalCount; from += pageSize) {
      remainingRanges.push([from, from + pageSize - 1]);
    }
    for (let i = 0; i < remainingRanges.length; i += concurrency) {
      const batch = remainingRanges.slice(i, i + concurrency);
      const results = await Promise.all(batch.map(([from, to]) => buildPageQuery(from, to, false)));
      for (const res of results) {
        if (res.error) {
          return { data: allRows, error: res.error.message || String(res.error) };
        }
        if (res.data && res.data.length > 0) {
          allRows.push(...(res.data as T[]));
        }
      }
    }
    return { data: allRows, error: null };
  }

  // Fallback if count wasn't returned: sequential pagination
  let from = pageSize;
  while (true) {
    const res = await buildPageQuery(from, from + pageSize - 1, false);
    if (res.error) {
      return { data: allRows, error: res.error.message || String(res.error) };
    }
    const rows = (res.data || []) as T[];
    if (rows.length === 0) break;
    allRows.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return { data: allRows, error: null };
}

export async function fetchAllAttendanceFromSupabase(
  supabase: any,
  options?: { minDate?: string; maxDate?: string }
): Promise<{ data: any[]; error: string | null }> {
  return fetchAllRowsFromSupabase(supabase, 'attendance', {
    pageSize: 1000,
    orderBy: [
      { column: 'date', ascending: false },
      { column: 'id', ascending: true }
    ],
    applyFilters: (q) => {
      let filtered = q;
      if (options?.minDate) filtered = filtered.gte('date', options.minDate);
      if (options?.maxDate) filtered = filtered.lte('date', options.maxDate);
      return filtered;
    }
  });
}

async function upsertAttendanceChunks(
  supabase: any,
  rows: any[],
  chunkSize = 500
): Promise<{ error: string | null }> {
  let missingExtendedColumns = false;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const prepareBasic = (items: any[]) =>
      items.map(({ check_out_time, check_out_status, check_out_by, recorded_by_role, ...rest }) => rest);

    let payloadChunk = missingExtendedColumns ? prepareBasic(chunk) : chunk;
    let { error } = await supabase.from('attendance').upsert(payloadChunk, { onConflict: 'id' });
    if (
      error &&
      !missingExtendedColumns &&
      error.message &&
      (error.message.includes('check_out') || error.message.includes('recorded_by_role'))
    ) {
      console.warn('Supabase attendance table missing checkout columns. Retrying chunk with basic fields...');
      missingExtendedColumns = true;
      const retry = await supabase.from('attendance').upsert(prepareBasic(chunk), { onConflict: 'id' });
      error = retry.error;
    }
    if (error) {
      return { error: error.message || String(error) };
    }
  }
  return { error: null };
}

// Lightweight settings-only pull (avoids downloading 13k+ attendance rows)
export async function pullSettingsFromSupabase(): Promise<{
  success: boolean;
  settings?: SchoolSettings;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase not configured' };

  try {
    const savedBackup = readLocalDBBackup();
    const { data: st, error } = await supabase.from('school_settings').select('*').maybeSingle();
    if (error) return { success: false, error: error.message };
    if (!st) return { success: true, settings: undefined };

    const settings: SchoolSettings = {
      namaSekolah: st.nama_sekolah || "SMA ISLAM RA'IYATUL HUSNAN",
      subNamaSekolah: st.sub_nama_sekolah || "WRINGIN BONDOWOSO",
      npsn: st.npsn || "20521620",
      nss: st.nss || "302052202010",
      akreditasi: st.akreditasi || "B",
      alamat: st.alamat || "Jl. Raya Wringin No. 45",
      desaKelurahan: st.desa_kelurahan || "Wringin",
      kecamatan: st.kecamatan || "Wringin",
      kabupatenKota: st.kabupaten_kota || "Bondowoso",
      provinsi: st.provinsi || "Jawa Timur",
      kodePos: st.kode_pos || "68252",
      telepon: st.telepon || "(0332) 421xxx / 081234567890",
      email: st.email || "smaislam.raiyatulhusnan@gmail.sch.id",
      website: st.website || "www.smaislam-raiyatulhusnan.sch.id",
      logoUrl: st.logo_url || "/school-logo.png",
      namaKepalaSekolah: (st.nama_kepala_sekolah && st.nama_kepala_sekolah !== "Ust. Ahmad Fausan, S.Pd") ? st.nama_kepala_sekolah : "SAIFURRAHMAN, SH",
      nipKepalaSekolah: (st.nip_kepala_sekolah && st.nip_kepala_sekolah !== "198504122010011002") ? st.nip_kepala_sekolah : "",
      naunganYayasan: st.naungan_yayasan || "Yayasan Ra'iyatul Husnan Wringin",
      jamMasuk: st.jam_masuk || '07:00',
      batasTerlambat: st.batas_terlambat || '07:15',
      jamPulang: st.jam_pulang || '14:00',
      batasPulang: st.batas_pulang || '16:00',
      hariLiburRutin: [0, 6],
      hariLiburKhusus: savedBackup?.settings?.hariLiburKhusus || [
        { id: 'hol-1', date: '2026-08-17', name: 'HUT Kemerdekaan RI ke-81', isNational: true }
      ],
      allowAbsenLibur: savedBackup?.settings?.allowAbsenLibur !== undefined ? savedBackup.settings.allowAbsenLibur : true
    };
    return { success: true, settings };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

// Lightweight master-data-only pull (classes, teachers, students — NO attendance download)
export async function pullMasterDataFromSupabase(
  existingTeachers: Teacher[] = [],
  existingStudents: Student[] = []
): Promise<{
  success: boolean;
  data?: { classes: ClassRoom[]; teachers: Teacher[]; students: Student[] };
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase not configured' };

  try {
    const [resClasses, resTeachers, resStudents] = await Promise.all([
      supabase.from('classes').select('*'),
      supabase.from('teachers').select('*'),
      fetchAllRowsFromSupabase(supabase, 'students', { pageSize: 1000, orderBy: [{ column: 'id', ascending: true }] })
    ]);

    if (resClasses.error) throw new Error(`Classes: ${resClasses.error.message}`);
    if (resTeachers.error) throw new Error(`Teachers: ${resTeachers.error.message}`);
    if (resStudents.error) throw new Error(`Students: ${resStudents.error}`);

    const classes: ClassRoom[] = (resClasses.data || []).map(c => ({
      id: c.id,
      name: c.name,
      gradeLevel: normalizeGradeLevel(c.grade_level, c.name),
      teacherId: c.teacher_id || undefined,
      teacherName: c.teacher_name || undefined,
      studentCount: c.student_count || 0
    }));

    const rawMappedTeachers: Teacher[] = (resTeachers.data || []).map(t => {
      const existing = existingTeachers.find(l => l.id === t.id || l.nip === t.nip);
      return {
        id: t.id,
        nip: t.nip,
        name: t.name,
        gender: (t.gender === 'P' ? 'P' : 'L') as 'L' | 'P',
        username: t.username,
        subject: t.subject || 'Mata Pelajaran',
        role: (t.role as any) || existing?.role || (t.subject && t.subject.toLowerCase().includes('bk') ? 'bk' : 'guru'),
        password: t.password || existing?.password || undefined,
        assignedClassId: t.assigned_class_id || undefined,
        assignedClassName: t.assigned_class_name || undefined
      };
    });

    const hasRealPulledTeachers = rawMappedTeachers.some(t => t.id && !MOCK_DEMO_TEACHER_IDS.has(t.id));
    const teachers: Teacher[] = hasRealPulledTeachers
      ? rawMappedTeachers.filter(t => !MOCK_DEMO_TEACHER_IDS.has(t.id))
      : rawMappedTeachers;

    if (hasRealPulledTeachers) {
      classes.forEach(c => {
        if (c.teacherId && MOCK_DEMO_TEACHER_IDS.has(c.teacherId)) {
          c.teacherId = undefined;
          c.teacherName = undefined;
        }
      });
    }

    const rawMappedStudents: Student[] = (resStudents.data || []).map(s => {
      const existingLocal = existingStudents.find(l => l.id === s.id || l.nisn === s.nisn);
      return decodeStudentFromSupabaseRow(s, existingLocal);
    });
    const hasRealPulledStudents = rawMappedStudents.some(s => !isMockDemoStudent(s));
    const students: Student[] = hasRealPulledStudents
      ? rawMappedStudents.filter(s => !isMockDemoStudent(s))
      : rawMappedStudents;

    return { success: true, data: { classes, teachers, students } };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

// Pull data from Supabase to local store
export async function pullAllFromSupabase(): Promise<{
  success: boolean;
  message: string;
  data?: {
    classes: ClassRoom[];
    teachers: Teacher[];
    students: Student[];
    attendance: AttendanceRecord[];
    settings?: SchoolSettings;
  };
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const backup = readLocalDBBackup();
    if (backup && (backup.classes || backup.students)) {
      return {
        success: true,
        message: 'Supabase belum dikonfigurasi. Menggunakan data lokal.',
        data: {
          classes: backup.classes || [],
          teachers: backup.teachers || [],
          students: backup.students || [],
          attendance: backup.attendance || [],
          settings: backup.settings
        }
      };
    }
    return { success: false, message: 'Supabase URL atau Anon Key belum diatur.' };
  }

  try {
    const [resClasses, resTeachers, resStudents, resAtt, resSettings] = await Promise.all([
      supabase.from('classes').select('*'),
      supabase.from('teachers').select('*'),
      fetchAllRowsFromSupabase(supabase, 'students', { pageSize: 1000, orderBy: [{ column: 'id', ascending: true }] }),
      fetchAllAttendanceFromSupabase(supabase),
      supabase.from('school_settings').select('*').maybeSingle()
    ]);

    if (resClasses.error) throw new Error(`Classes: ${resClasses.error.message}`);
    if (resTeachers.error) throw new Error(`Teachers: ${resTeachers.error.message}`);
    if (resStudents.error) throw new Error(`Students: ${resStudents.error}`);
    if (resAtt.error) throw new Error(`Attendance: ${resAtt.error}`);

    const classes: ClassRoom[] = (resClasses.data || []).map(c => ({
      id: c.id,
      name: c.name,
      gradeLevel: normalizeGradeLevel(c.grade_level, c.name),
      teacherId: c.teacher_id || undefined,
      teacherName: c.teacher_name || undefined,
      studentCount: c.student_count || 0
    }));

    const savedBackup = readLocalDBBackup();
    const rawMappedTeachers: Teacher[] = (resTeachers.data || []).map(t => {
      const existing = (savedBackup?.teachers || []).find(l => l.id === t.id || l.nip === t.nip);
      return {
        id: t.id,
        nip: t.nip,
        name: t.name,
        gender: (t.gender === 'P' ? 'P' : 'L') as 'L' | 'P',
        username: t.username,
        subject: t.subject || 'Mata Pelajaran',
        role: (t.role as any) || existing?.role || (t.subject && t.subject.toLowerCase().includes('bk') ? 'bk' : 'guru'),
        password: t.password || existing?.password || undefined,
        assignedClassId: t.assigned_class_id || undefined,
        assignedClassName: t.assigned_class_name || undefined
      };
    });

    const hasRealPulledTeachers = rawMappedTeachers.some(t => t.id && !MOCK_DEMO_TEACHER_IDS.has(t.id));
    const teachers: Teacher[] = hasRealPulledTeachers
      ? rawMappedTeachers.filter(t => !MOCK_DEMO_TEACHER_IDS.has(t.id))
      : rawMappedTeachers;

    if (hasRealPulledTeachers) {
      classes.forEach(c => {
        if (c.teacherId && MOCK_DEMO_TEACHER_IDS.has(c.teacherId)) {
          c.teacherId = undefined;
          c.teacherName = undefined;
        }
      });
    }

    const rawMappedStudents: Student[] = (resStudents.data || []).map(s => {
      const existingLocal = (savedBackup?.students || []).find(l => l.id === s.id || l.nisn === s.nisn);
      return decodeStudentFromSupabaseRow(s, existingLocal);
    });
    const hasRealPulledStudents = rawMappedStudents.some(s => !isMockDemoStudent(s));
    const students: Student[] = hasRealPulledStudents
      ? rawMappedStudents.filter(s => !isMockDemoStudent(s))
      : rawMappedStudents;

    const rawAttendance: AttendanceRecord[] = (resAtt.data || []).map(a => ({
      id: a.id,
      studentId: a.student_id,
      nisn: String(a.nisn || '').trim(),
      studentName: a.student_name,
      classId: a.class_id,
      className: a.class_name,
      date: a.date,
      time: a.time,
      status: a.status,
      notes: a.notes,
      recordedBy: a.recorded_by,
      recordedByRole: a.recorded_by_role,
      checkOutTime: a.check_out_time,
      checkOutStatus: a.check_out_status,
      checkOutBy: a.check_out_by
    }));

    const dedupPulledAtt = new Map<string, AttendanceRecord>();
    rawAttendance.forEach(a => {
      if (hasRealPulledStudents && isMockDemoAttendanceRecord(a)) return;
      const cleanNisn = String(a.nisn || '').trim();
      if (!cleanNisn || !a.date) return;
      const key = `${a.date}_${cleanNisn}`;
      const canonicalId = `att-${a.date}-${cleanNisn}`;
      const existing = dedupPulledAtt.get(key);
      if (!existing || a.id === canonicalId) {
        dedupPulledAtt.set(key, { ...a, id: canonicalId, nisn: cleanNisn });
      }
    });
    const attendance: AttendanceRecord[] = Array.from(dedupPulledAtt.values());

    let settings: SchoolSettings | undefined = undefined;
    if (resSettings.data) {
      const st = resSettings.data;
      settings = {
        namaSekolah: st.nama_sekolah || "SMA ISLAM RA'IYATUL HUSNAN",
        subNamaSekolah: st.sub_nama_sekolah || "WRINGIN BONDOWOSO",
        npsn: st.npsn || "20521620",
        nss: st.nss || "302052202010",
        akreditasi: st.akreditasi || "B",
        alamat: st.alamat || "Jl. Raya Wringin No. 45",
        desaKelurahan: st.desa_kelurahan || "Wringin",
        kecamatan: st.kecamatan || "Wringin",
        kabupatenKota: st.kabupaten_kota || "Bondowoso",
        provinsi: st.provinsi || "Jawa Timur",
        kodePos: st.kode_pos || "68252",
        telepon: st.telepon || "(0332) 421xxx / 081234567890",
        email: st.email || "smaislam.raiyatulhusnan@gmail.sch.id",
        website: st.website || "www.smaislam-raiyatulhusnan.sch.id",
        logoUrl: st.logo_url || "/school-logo.png",
        namaKepalaSekolah: (st.nama_kepala_sekolah && st.nama_kepala_sekolah !== "Ust. Ahmad Fausan, S.Pd") ? st.nama_kepala_sekolah : "SAIFURRAHMAN, SH",
        nipKepalaSekolah: (st.nip_kepala_sekolah && st.nip_kepala_sekolah !== "198504122010011002") ? st.nip_kepala_sekolah : "",
        naunganYayasan: st.naungan_yayasan || "Yayasan Ra'iyatul Husnan Wringin",
        jamMasuk: st.jam_masuk || '07:00',
        batasTerlambat: st.batas_terlambat || '07:15',
        jamPulang: st.jam_pulang || '14:00',
        batasPulang: st.batas_pulang || '16:00',
        hariLiburRutin: [0, 6],
        hariLiburKhusus: savedBackup?.settings?.hariLiburKhusus || [
          { id: 'hol-1', date: '2026-08-17', name: 'HUT Kemerdekaan RI ke-81', isNational: true }
        ],
        allowAbsenLibur: savedBackup?.settings?.allowAbsenLibur !== undefined ? savedBackup.settings.allowAbsenLibur : true
      };
    }

    const fetchedData = {
      classes,
      teachers,
      students,
      attendance,
      ...(savedBackup?.bkNotes ? { bkNotes: savedBackup.bkNotes } : {}),
      ...(savedBackup?.bkLetters ? { bkLetters: savedBackup.bkLetters } : {}),
      ...(savedBackup?.waliReferrals ? { waliReferrals: savedBackup.waliReferrals } : {}),
      ...(savedBackup?.bk40DayMonitoring ? { bk40DayMonitoring: savedBackup.bk40DayMonitoring } : {}),
      ...(settings ? { settings } : {})
    };
    saveLocalDBBackup(fetchedData);

    saveSupabaseConfig({
      lastSyncTime: new Date().toISOString(),
      status: 'connected',
      errorMessage: undefined
    });

    return {
      success: true,
      message: `Berhasil mengimpor data dari Supabase: ${students.length} Siswa, ${teachers.length} Guru, ${classes.length} Kelas, ${attendance.length} Record Presensi${settings ? ', Identitas Sekolah' : ''}.`,
      data: fetchedData
    };
  } catch (err: any) {
    console.warn('[Supabase Sync Pull] Unable to connect to Supabase:', err.message || err);
    saveSupabaseConfig({ status: 'disconnected', errorMessage: 'Server Supabase tidak dapat terhubung (menggunakan data lokal).' });
    
    const backup = readLocalDBBackup();
    if (backup && (backup.classes || backup.students)) {
      return {
        success: true,
        message: 'Menggunakan database lokal (Supabase offline).',
        data: {
          classes: backup.classes || [],
          teachers: backup.teachers || [],
          students: backup.students || [],
          attendance: backup.attendance || [],
          settings: backup.settings
        }
      };
    }
    return { success: false, message: `Gagal mengimpor dari Supabase: ${err.message}` };
  }
}

export async function deleteTeacherFromSupabase(id: string, nip?: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    if (id) await supabase.from('teachers').delete().eq('id', id);
    if (nip) await supabase.from('teachers').delete().eq('nip', nip);
    if (id) {
      await supabase.from('classes').update({ teacher_id: null, teacher_name: null }).eq('teacher_id', id);
    }
  } catch (err) {
    console.error('Error deleting teacher from Supabase:', err);
  }
}

export async function deleteClassFromSupabase(id: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    if (id) await supabase.from('classes').delete().eq('id', id);
    if (id) {
      await supabase.from('teachers').update({ assigned_class_id: null, assigned_class_name: null }).eq('assigned_class_id', id);
    }
  } catch (err) {
    console.error('Error deleting class from Supabase:', err);
  }
}

export async function upsertStudentToSupabase(student: Student): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase server client not initialized' };
  try {
    const formattedBirthDate = student.birthDate ? (normalizeDateToYMD(student.birthDate) || student.birthDate) : null;
    const trimmedNisn = String(student.nisn).trim();

    // Standard payload with verified Supabase schema columns
    const standardPayload: any = {
      name: String(student.name).trim(),
      gender: student.gender || 'L',
      class_id: student.classId,
      class_name: student.className,
      parent_name: student.parentName || '',
      parent_phone: student.parentPhone || '',
      default_password: encodeStudentMetaPassword({
        ...student,
        birthDate: formattedBirthDate || undefined
      })
    };

    // 1. Try update by NISN
    let { error, data } = await supabase
      .from('students')
      .update(standardPayload)
      .eq('nisn', trimmedNisn)
      .select('id');

    // 2. If not found by NISN, try by ID
    if (!error && (!data || data.length === 0) && student.id) {
      const resById = await supabase
        .from('students')
        .update({ ...standardPayload, nisn: trimmedNisn })
        .eq('id', student.id)
        .select('id');
      error = resById.error;
      data = resById.data;
    }

    // 3. If still not matched, try upsert
    if (!error && (!data || data.length === 0)) {
      const upsertPayload = {
        id: student.id || `std-${Date.now()}`,
        nisn: trimmedNisn,
        ...standardPayload
      };
      const upsertRes = await supabase.from('students').upsert(upsertPayload, { onConflict: 'id' }).select('id');
      error = upsertRes.error;
    }

    // 4. Schema-resilient fallback: update minimal core columns
    if (error) {
      console.warn('[Supabase Server] Notice updating student, retrying with core columns:', error.message);
      const corePayload = {
        name: standardPayload.name,
        gender: standardPayload.gender,
        class_id: standardPayload.class_id,
        class_name: standardPayload.class_name
      };
      let coreRes = await supabase.from('students').update(corePayload).eq('nisn', trimmedNisn);
      if (coreRes.error && student.id) {
        coreRes = await supabase.from('students').update(corePayload).eq('id', student.id);
      }
      if (coreRes.error) {
        console.error('[Supabase Server] Core update failed:', coreRes.error);
        return { success: false, error: coreRes.error.message };
      }
    }

    // 5. Recalculate student counts for classes in Supabase
    try {
      const { data: allClasses } = await supabase.from('classes').select('id');
      if (allClasses && allClasses.length > 0) {
        for (const c of allClasses) {
          const { count } = await supabase.from('students').select('*', { count: 'exact', head: true }).eq('class_id', c.id);
          if (typeof count === 'number') {
            await supabase.from('classes').update({ student_count: count }).eq('id', c.id);
          }
        }
      }
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.error('Error upserting student to Supabase:', err);
    return { success: false, error: err?.message };
  }
}

export async function deleteStudentFromSupabase(id: string, nisn?: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    if (id) await supabase.from('students').delete().eq('id', id);
    if (nisn) await supabase.from('students').delete().eq('nisn', nisn);
  } catch (err) {
    console.error('Error deleting student from Supabase:', err);
  }
}

export async function upsertAttendanceToSupabase(
  records: AttendanceRecord | AttendanceRecord[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  const recList = Array.isArray(records) ? records : [records];
  if (recList.length === 0) return { success: true, count: 0 };

  try {
    const dedupMap = new Map<string, any>();
    const nonCanonicalIdsToDelete: string[] = [];

    recList.forEach(a => {
      const cleanNisn = String(a.nisn || '').trim();
      if (!cleanNisn || !a.date) return;
      const canonicalId = `att-${a.date}-${cleanNisn}`;
      if (a.id && a.id !== canonicalId) {
        nonCanonicalIdsToDelete.push(a.id);
      }
      dedupMap.set(canonicalId, {
        id: canonicalId,
        student_id: a.studentId || '',
        nisn: cleanNisn,
        student_name: String(a.studentName || '').trim(),
        class_id: a.classId || '',
        class_name: a.className || '',
        date: a.date,
        time: a.time || '-',
        status: a.status,
        notes: a.notes || '',
        recorded_by: a.recordedBy || 'System',
        recorded_by_role: a.recordedByRole || 'guru',
        check_out_time: a.checkOutTime || '-',
        check_out_status: a.checkOutStatus || '-',
        check_out_by: a.checkOutBy || '-'
      });
    });

    const payload = Array.from(dedupMap.values());
    if (payload.length === 0) return { success: true, count: 0 };

    if (nonCanonicalIdsToDelete.length > 0) {
      try {
        await supabase.from('attendance').delete().in('id', nonCanonicalIdsToDelete);
      } catch {}
    }

    const { error } = await upsertAttendanceChunks(supabase, payload, 500);
    if (error) {
      console.error('[Supabase Server] Error upserting attendance:', error);
      return { success: false, error };
    }

    return { success: true, count: payload.length };
  } catch (err: any) {
    console.error('[Supabase Server] Attendance upsert exception:', err);
    return { success: false, error: err?.message };
  }
}

export async function upsertClassToSupabase(cls: ClassRoom): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  try {
    const payload = {
      id: cls.id,
      name: cls.name,
      grade_level: normalizeGradeLevel(cls.gradeLevel, cls.name),
      teacher_id: cls.teacherId || null,
      teacher_name: cls.teacherName || null,
      student_count: cls.studentCount || 0
    };

    const { error } = await supabase.from('classes').upsert([payload], { onConflict: 'id' });
    if (error) return { success: false, error: error.message };

    // Keep linked students' class_name consistent
    await supabase.from('students').update({ class_name: cls.name }).eq('class_id', cls.id);

    // Keep linked teachers 1-to-1 consistent
    if (cls.teacherId) {
      await supabase
        .from('teachers')
        .update({ assigned_class_id: null, assigned_class_name: null })
        .eq('assigned_class_id', cls.id)
        .neq('id', cls.teacherId);
      await supabase
        .from('teachers')
        .update({ assigned_class_id: cls.id, assigned_class_name: cls.name })
        .eq('id', cls.teacherId);
    } else {
      await supabase
        .from('teachers')
        .update({ assigned_class_id: null, assigned_class_name: null })
        .eq('assigned_class_id', cls.id);
    }

    // Keep attendance class_name consistent
    await supabase.from('attendance').update({ class_name: cls.name }).eq('class_id', cls.id);

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase Server] Error upserting class:', err);
    return { success: false, error: err?.message };
  }
}

export async function upsertTeacherToSupabase(teacher: Teacher): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  try {
    const payload: any = {
      id: teacher.id,
      nip: teacher.nip,
      name: teacher.name,
      gender: teacher.gender || 'L',
      username: teacher.username,
      subject: teacher.subject || 'Mata Pelajaran',
      assigned_class_id: teacher.assignedClassId || null,
      assigned_class_name: teacher.assignedClassName || null,
      role: teacher.role || 'guru',
      password: teacher.password || ''
    };

    let { error } = await supabase.from('teachers').upsert([payload], { onConflict: 'id' });
    if (error && error.message && (error.message.includes('role') || error.message.includes('password'))) {
      const { role, password, ...basicPayload } = payload;
      const retry = await supabase.from('teachers').upsert([basicPayload], { onConflict: 'id' });
      error = retry.error;
    }
    if (error) return { success: false, error: error.message };

    if (teacher.assignedClassId) {
      await supabase
        .from('teachers')
        .update({ assigned_class_id: null, assigned_class_name: null })
        .eq('assigned_class_id', teacher.assignedClassId)
        .neq('id', teacher.id);
      await supabase
        .from('classes')
        .update({ teacher_id: teacher.id, teacher_name: teacher.name })
        .eq('id', teacher.assignedClassId);
    }

    return { success: true };
  } catch (err: any) {
    console.error('[Supabase Server] Error upserting teacher:', err);
    return { success: false, error: err?.message };
  }
}

export async function upsertSettingsToSupabase(s: SchoolSettings): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase client not initialized' };

  try {
    const settingsRow = {
      id: 'default',
      nama_sekolah: s.namaSekolah,
      sub_nama_sekolah: s.subNamaSekolah,
      npsn: s.npsn,
      nss: s.nss,
      akreditasi: s.akreditasi,
      alamat: s.alamat,
      desa_kelurahan: s.desaKelurahan,
      kecamatan: s.kecamatan,
      kabupaten_kota: s.kabupatenKota,
      provinsi: s.provinsi,
      kode_pos: s.kodePos,
      telepon: s.telepon,
      email: s.email,
      website: s.website,
      logo_url: s.logoUrl,
      nama_kepala_sekolah: s.namaKepalaSekolah,
      nip_kepala_sekolah: s.nipKepalaSekolah,
      naungan_yayasan: s.naunganYayasan,
      jam_masuk: s.jamMasuk,
      batas_terlambat: s.batasTerlambat,
      jam_pulang: s.jamPulang,
      batas_pulang: s.batasPulang
    };
    const { error } = await supabase.from('school_settings').upsert([settingsRow], { onConflict: 'id' });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase Server] Error upserting settings:', err);
    return { success: false, error: err?.message };
  }
}
