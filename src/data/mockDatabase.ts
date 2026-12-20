import { Student, Teacher, ClassRoom, AttendanceRecord, AttendanceStatus, BKNote, KBMJournalEntry, WaliKelasReferral, BK40DayMonitoring } from '../types';

export const INITIAL_CLASSES: ClassRoom[] = [
  { id: 'cls-1', name: 'X MIPA 1', gradeLevel: 'X', teacherId: 'tch-1', teacherName: 'Ust. Ahmad Fausan, S.Pd', studentCount: 5 },
  { id: 'cls-2', name: 'X MIPA 2', gradeLevel: 'X', teacherId: 'tch-4', teacherName: 'Ustadzah Nurul Hidayah, S.Si', studentCount: 4 },
  { id: 'cls-3', name: 'XI MIPA 1', gradeLevel: 'XI', teacherId: 'tch-2', teacherName: 'Ustadzah Siti Nurhaliza, M.Pd', studentCount: 4 },
  { id: 'cls-4', name: 'XI IPS 1', gradeLevel: 'XI', teacherId: 'tch-5', teacherName: 'Ust. Bambang Kurniawan, S.E', studentCount: 3 },
  { id: 'cls-5', name: 'XII MIPA 1', gradeLevel: 'XII', teacherId: 'tch-3', teacherName: 'Ust. Muhammad Ridwan, S.Ag', studentCount: 4 },
];

export const INITIAL_TEACHERS: Teacher[] = [
  { id: 'tch-1', nip: '198504122010011002', name: 'Ust. Ahmad Fausan, S.Pd', gender: 'L', username: 'ahmad', password: 'guru123', subject: 'Matematika', assignedClassId: 'cls-1', assignedClassName: 'X MIPA 1', role: 'guru' },
  { id: 'tch-2', nip: '199008232015022001', name: 'Ustadzah Siti Nurhaliza, M.Pd', gender: 'P', username: 'siti', password: 'guru123', subject: 'Fisika', assignedClassId: 'cls-3', assignedClassName: 'XI MIPA 1', role: 'guru' },
  { id: 'tch-3', nip: '198811052012011003', name: 'Ust. Muhammad Ridwan, S.Ag', gender: 'L', username: 'ridwan', password: 'guru123', subject: 'Pendidikan Agama Islam', assignedClassId: 'cls-5', assignedClassName: 'XII MIPA 1', role: 'guru' },
  { id: 'tch-4', nip: '199203152018022004', name: 'Ustadzah Nurul Hidayah, S.Si', gender: 'P', username: 'nurul', password: 'guru123', subject: 'Biologi', assignedClassId: 'cls-2', assignedClassName: 'X MIPA 2', role: 'guru' },
  { id: 'tch-5', nip: '198307202009011005', name: 'Ust. Bambang Kurniawan, S.E', gender: 'L', username: 'bambang', password: 'guru123', subject: 'Ekonomi', assignedClassId: 'cls-4', assignedClassName: 'XI IPS 1', role: 'guru' },
  { id: 'tch-bk', nip: '199105152016022005', name: 'Ibu Rahmawati, S.Psi', gender: 'P', username: 'rahma', password: 'bk123', subject: 'Bimbingan Konseling (BK)', role: 'bk' },
];

export const INITIAL_BK_NOTES: BKNote[] = [
  {
    id: 'bk-1',
    studentId: 'std-5',
    studentName: 'Bilal Ramadhan',
    nisn: '0061234505',
    className: 'X MIPA 1',
    date: '2026-08-03',
    time: '09:30',
    counselorName: 'Ibu Rahmawati, S.Psi (Guru BK)',
    category: 'Konseling Individual',
    statusResiko: 'Sedang',
    note: 'Siswa sering alpa di hari Senin. Dilakukan pemanggilan individual untuk klarifikasi alasan ketidakhadiran.',
    actionTaken: 'Siswa berjanji meningkatkan kedisiplinan dan menandatangani komitmen hadir tepat waktu.',
    spLevel: 'Tanpa SP',
    followUpDate: '2026-08-10'
  },
  {
    id: 'bk-2',
    studentId: 'std-9',
    studentName: 'Rizky Al-Fatih',
    nisn: '0061234509',
    className: 'X MIPA 2',
    date: '2026-08-04',
    time: '10:15',
    counselorName: 'Ibu Rahmawati, S.Psi (Guru BK)',
    category: 'Pemanggilan Orang Tua',
    statusResiko: 'Tinggi (Kritis)',
    note: 'Akumulasi Alpa mencapai 3 hari berturut-turut. Perlu penanganan intensif bersama orang tua.',
    actionTaken: 'Menerbitkan Surat Pemanggilan Orang Tua ke sekolah pada hari Jumat jam 09:00 WIB.',
    spLevel: 'SP-1',
    followUpDate: '2026-08-07'
  }
];

export const INITIAL_WALI_REFERRALS: WaliKelasReferral[] = [
  {
    id: 'ref-1',
    studentId: 'std-5',
    studentName: 'Bilal Ramadhan',
    nisn: '0061234505',
    classId: 'cls-1',
    className: 'X MIPA 1',
    waliKelasId: 'tch-1',
    waliKelasName: 'Ust. Ahmad Fausan, S.Pd',
    date: '2026-08-01',
    issueCategory: 'Alpa / Bolos Berulang',
    notes: 'Siswa telah memiliki 3 kali alpa tanpa konfirmasi orang tua. Sudah ditegur langsung oleh wali kelas namun belum ada perbaikan signifikan. Mohon pendampingan intensif dari tim BK.',
    attendanceSummary: {
      hadir: 18,
      izin: 1,
      sakit: 1,
      alpa: 3,
      attendanceRate: 78.3,
      recentAlpaDates: ['2026-07-25', '2026-07-28', '2026-07-30']
    },
    recommendedAction: 'Mohon program pemantauan 40 hari & konseling individual berkala',
    status: 'Dalam Monitoring 40 Hari',
    monitoringId: 'mon-1',
    bkFeedbackNote: 'Rujukan diterima oleh Ibu Rahmawati, S.Psi. Siswa dimasukkan ke dalam program pemantauan disiplin presensi 40 hari.',
    createdAt: '2026-08-01T08:30:00.000Z',
    updatedAt: '2026-08-02T10:00:00.000Z'
  },
  {
    id: 'ref-2',
    studentId: 'std-9',
    studentName: 'Rizky Al-Fatih',
    nisn: '0061234509',
    classId: 'cls-2',
    className: 'X MIPA 2',
    waliKelasId: 'tch-4',
    waliKelasName: 'Ustadzah Nurul Hidayah, S.Si',
    date: '2026-08-04',
    issueCategory: 'Kehadiran Kritis (<85%)',
    notes: 'Siswa sering datang terlambat melebihi jam 07:15 dan akumulasi alpa sudah mencapai batas peringatan. Wali kelas sudah menghubungi orang tua.',
    attendanceSummary: {
      hadir: 16,
      izin: 2,
      sakit: 2,
      alpa: 4,
      attendanceRate: 66.7,
      recentAlpaDates: ['2026-07-29', '2026-08-01', '2026-08-03', '2026-08-04']
    },
    recommendedAction: 'Pemanggilan orang tua ke sekolah dan tindak lanjut BK',
    status: 'Menunggu Tindak Lanjut BK',
    createdAt: '2026-08-04T07:45:00.000Z'
  }
];

export const INITIAL_BK_40_MONITORING: BK40DayMonitoring[] = [
  {
    id: 'mon-1',
    referralId: 'ref-1',
    studentId: 'std-5',
    studentName: 'Bilal Ramadhan',
    nisn: '0061234505',
    classId: 'cls-1',
    className: 'X MIPA 1',
    waliKelasId: 'tch-1',
    waliKelasName: 'Ust. Ahmad Fausan, S.Pd',
    counselorName: 'Ibu Rahmawati, S.Psi',
    startDate: '2026-08-02',
    endDate: '2026-09-11',
    totalDays: 40,
    targetGoals: [
      'Hadir di madrasah sebelum pukul 07:00 WIB setiap hari sekolah',
      'Nol (0) Alpa selama masa kontrak pemantauan 40 hari',
      'Wajib lapor presensi pagi ke ruang BK setiap hari Senin & Kamis',
      'Mengikuti seluruh jam pelajaran KBM hingga waktu pulang 14:00 WIB'
    ],
    status: 'Aktif',
    logs: [
      {
        id: 'log-1',
        date: '2026-08-02',
        dayNumber: 1,
        counselorName: 'Ibu Rahmawati, S.Psi',
        category: 'Konseling Tatap Muka',
        note: 'Penetapan kontrak pemantauan 40 hari. Siswa menyepakati target kedisiplinan dan menandatangani pakta integritas.',
        studentCondition: 'Membaik',
        verifiedAttendance: 'Hadir'
      },
      {
        id: 'log-2',
        date: '2026-08-03',
        dayNumber: 2,
        counselorName: 'Ibu Rahmawati, S.Psi',
        category: 'Absensi / Presensi',
        note: 'Siswa hadir tepat waktu pukul 06:52 WIB dan melapor ke ruang BK dengan rapi.',
        studentCondition: 'Sangat Baik',
        verifiedAttendance: 'Hadir'
      },
      {
        id: 'log-3',
        date: '2026-08-07',
        dayNumber: 6,
        counselorName: 'Ibu Rahmawati, S.Psi',
        category: 'Pemantauan Kelas',
        note: 'Wali kelas Ust. Ahmad mengkonfirmasi siswa aktif mengikuti pelajaran Matematika tanpa izin keluar.',
        studentCondition: 'Sangat Baik',
        verifiedAttendance: 'Hadir'
      },
      {
        id: 'log-4',
        date: '2026-08-11',
        dayNumber: 10,
        counselorName: 'Ibu Rahmawati, S.Psi',
        category: 'Evaluasi Perilaku',
        note: 'Evaluasi 10 hari pertama: Sangat positif. Belum ada catatan alpa maupun terlambat. Sikap kooperatif.',
        studentCondition: 'Sangat Baik',
        verifiedAttendance: 'Hadir'
      }
    ],
    createdAt: '2026-08-02T09:00:00.000Z',
    updatedAt: '2026-08-11T11:00:00.000Z'
  }
];

export const INITIAL_STUDENTS: Student[] = [
  { id: 'std-1', nisn: '0061234501', name: 'Muhammad Farhan', gender: 'L', classId: 'cls-1', className: 'X MIPA 1', birthDate: '2008-04-12', academicYear: '2024/2025', parentName: 'H. Abdullah', parentPhone: '081234567890', defaultPassword: '123' },
  { id: 'std-2', nisn: '0061234502', name: 'Aisyah Az-Zahra', gender: 'P', classId: 'cls-1', className: 'X MIPA 1', birthDate: '2008-08-25', academicYear: '2024/2025', parentName: 'Hj. Mariam', parentPhone: '081234567891', defaultPassword: '123' },
  { id: 'std-3', nisn: '0061234503', name: 'Ahmad Zaki Mubarak', gender: 'L', classId: 'cls-1', className: 'X MIPA 1', birthDate: '2008-01-15', academicYear: '2024/2025', parentName: 'Drs. Sulaiman', parentPhone: '081234567892', defaultPassword: '123' },
  { id: 'std-4', nisn: '0061234504', name: 'Nur Fatimah Syahira', gender: 'P', classId: 'cls-1', className: 'X MIPA 1', birthDate: '2008-11-03', academicYear: '2024/2025', parentName: 'Ustadz Usman', parentPhone: '081234567893', defaultPassword: '123' },
  { id: 'std-5', nisn: '0061234505', name: 'Bilal Ramadhan', gender: 'L', classId: 'cls-1', className: 'X MIPA 1', birthDate: '2008-06-20', academicYear: '2024/2025', parentName: 'H. Mubarok', parentPhone: '081234567894', defaultPassword: '123' },
  
  { id: 'std-6', nisn: '0061234506', name: 'Dewi Rahmawati', gender: 'P', classId: 'cls-2', className: 'X MIPA 2', birthDate: '2008-03-10', academicYear: '2024/2025', parentName: 'Syamsul Bahri', parentPhone: '081234567895', defaultPassword: '123' },
  { id: 'std-7', nisn: '0061234507', name: 'Fikri Haikal', gender: 'L', classId: 'cls-2', className: 'X MIPA 2', birthDate: '2008-07-19', academicYear: '2024/2025', parentName: 'H. Hasanudin', parentPhone: '081234567896', defaultPassword: '123' },
  { id: 'std-8', nisn: '0061234508', name: 'Khadijah Nabilah', gender: 'P', classId: 'cls-2', className: 'X MIPA 2', birthDate: '2008-09-05', academicYear: '2024/2025', parentName: 'Ir. Iskandar', parentPhone: '081234567897', defaultPassword: '123' },
  { id: 'std-9', nisn: '0061234509', name: 'Rizky Al-Fatih', gender: 'L', classId: 'cls-2', className: 'X MIPA 2', birthDate: '2008-12-30', academicYear: '2024/2025', parentName: 'H. Subhan', parentPhone: '081234567898', defaultPassword: '123' },

  { id: 'std-10', nisn: '0061234510', name: 'Zahra Humaira', gender: 'P', classId: 'cls-3', className: 'XI MIPA 1', birthDate: '2007-02-14', academicYear: '2024/2025', parentName: 'H. Faisal', parentPhone: '081234567899', defaultPassword: '123' },
  { id: 'std-11', nisn: '0061234511', name: 'Omar Al-Mukhtar', gender: 'L', classId: 'cls-3', className: 'XI MIPA 1', birthDate: '2007-05-22', academicYear: '2024/2025', parentName: 'Dr. Mukhtar', parentPhone: '081234567800', defaultPassword: '123' },
  { id: 'std-12', nisn: '0061234512', name: 'Salma Salsabila', gender: 'P', classId: 'cls-3', className: 'XI MIPA 1', birthDate: '2007-10-18', academicYear: '2024/2025', parentName: 'H. Thohir', parentPhone: '081234567801', defaultPassword: '123' },
  { id: 'std-13', nisn: '0061234513', name: 'Rayhan Putra', gender: 'L', classId: 'cls-3', className: 'XI MIPA 1', birthDate: '2007-12-01', academicYear: '2024/2025', parentName: 'H. Mulyadi', parentPhone: '081234567802', defaultPassword: '123' },

  { id: 'std-14', nisn: '0061234514', name: 'Yusuf Habibi', gender: 'L', classId: 'cls-5', className: 'XII MIPA 1', birthDate: '2006-03-28', academicYear: '2024/2025', parentName: 'H. Syarifuddin', parentPhone: '081234567803', defaultPassword: '123' },
  { id: 'std-15', nisn: '0061234515', name: 'Maryam Qonita', gender: 'P', classId: 'cls-5', className: 'XII MIPA 1', birthDate: '2006-09-17', academicYear: '2024/2025', parentName: 'H. Zainal', parentPhone: '081234567804', defaultPassword: '123' },
];

// Generate past 30 days of historical attendance for realistic graph visualization
export function generateInitialAttendance(): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const today = new Date();
  
  // Historical data for past 30 working days
  for (let i = 30; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    // skip weekends
    if (d.getDay() === 0 || d.getDay() === 6) continue;

    const dateStr = d.toISOString().split('T')[0];

    INITIAL_STUDENTS.forEach((student, idx) => {
      // Determine status pseudo-randomly for consistency
      let status: AttendanceStatus = 'Hadir';
      let time = '07:05:12';
      let notes = '';

      const seed = (idx + 1) * 37 + i * 13;
      if (i === 0) {
        // Today's attendance
        if (idx === 0) { status = 'Hadir'; time = '07:04:15'; }
        else if (idx === 1) { status = 'Hadir'; time = '07:11:30'; }
        else if (idx === 2) { status = 'Izin'; time = '-'; notes = 'Acara Keluarga'; }
        else if (idx === 3) { status = 'Sakit'; time = '-'; notes = 'Demam dan flu'; }
        else if (idx === 4) { status = 'Hadir'; time = '06:58:45'; }
        else if (seed % 9 === 0) { status = 'Alpa'; time = '-'; notes = 'Tanpa keterangan'; }
        else if (seed % 7 === 0) { status = 'Sakit'; time = '-'; notes = 'Surat Dokter'; }
        else { status = 'Hadir'; time = `07:0${(idx % 8) + 1}:22`; }
      } else {
        if (seed % 17 === 0) { status = 'Sakit'; time = '-'; notes = 'Demam'; }
        else if (seed % 23 === 0) { status = 'Izin'; time = '-'; notes = 'Keperluan Keluarga'; }
        else if (seed % 29 === 0) { status = 'Alpa'; time = '-'; notes = 'Tanpa Keterangan'; }
        else {
          status = 'Hadir';
          const minute = 5 + (idx % 12);
          const second = 10 + (idx % 45);
          time = `07:${minute < 10 ? '0' + minute : minute}:${second < 10 ? '0' + second : second}`;
        }
      }

      records.push({
        id: `att-${dateStr}-${student.nisn}`,
        studentId: student.id,
        nisn: student.nisn,
        studentName: student.name,
        classId: student.classId,
        className: student.className,
        date: dateStr,
        time: status === 'Hadir' ? time : '-',
        status,
        notes,
        recordedBy: 'Sistem QR Code (Piket)',
        recordedByRole: 'admin'
      });
    });
  }

  return records;
}

export function generateInitialKBMJournals(): KBMJournalEntry[] {
  return [
    {
      id: 'kbm-jrn-1',
      date: '2026-08-03',
      sessionHour: 'Jam ke 1 - 2 (07:00 - 08:30)',
      classId: 'cls-1',
      className: 'X MIPA 1',
      subjectName: 'Matematika',
      teacherId: 'tch-1',
      teacherName: 'Ust. Ahmad Fausan, S.Pd',
      topic: 'Bab 1: Persamaan dan Pertidaksamaan Nilai Mutlak Linear Satu Variabel',
      notes: 'Siswa aktif bertanya mengenai sifat-sifat nilai mutlak. Pembelajaran berlangsung kondusif.',
      studentAttendance: [
        { nisn: '0061234501', studentName: 'Muhammad Farhan', gender: 'L', status: 'Hadir' },
        { nisn: '0061234502', studentName: 'Aisyah Az-Zahra', gender: 'P', status: 'Hadir' },
        { nisn: '0061234503', studentName: 'Ahmad Zaki Mubarak', gender: 'L', status: 'Hadir' },
        { nisn: '0061234504', studentName: 'Nur Fatimah Syahira', gender: 'P', status: 'Hadir' },
        { nisn: '0061234505', studentName: 'Bilal Ramadhan', gender: 'L', status: 'Hadir' },
      ],
      assignmentGiven: {
        title: 'Latihan Soal Nilai Mutlak Buku Paket Hal 24 No. 1 - 5',
        description: 'Dikerjakan di buku latihan matematika dan dikumpulkan pertemuan berikutnya.',
        dueDate: '2026-08-10'
      },
      createdAt: '2026-08-03T08:35:00.000Z'
    },
    {
      id: 'kbm-jrn-2',
      date: '2026-08-10',
      sessionHour: 'Jam ke 1 - 2 (07:00 - 08:30)',
      classId: 'cls-1',
      className: 'X MIPA 1',
      subjectName: 'Matematika',
      teacherId: 'tch-1',
      teacherName: 'Ust. Ahmad Fausan, S.Pd',
      topic: 'Bab 1: Penyelesaian Grafik Persamaan Nilai Mutlak & Penagihan Tugas',
      notes: 'Penagihan tugas pertemuan lalu. 1 siswa izin sakit (surat dokter terlampir).',
      studentAttendance: [
        { nisn: '0061234501', studentName: 'Muhammad Farhan', gender: 'L', status: 'Hadir' },
        { nisn: '0061234502', studentName: 'Aisyah Az-Zahra', gender: 'P', status: 'Hadir' },
        { nisn: '0061234503', studentName: 'Ahmad Zaki Mubarak', gender: 'L', status: 'Hadir' },
        { nisn: '0061234504', studentName: 'Nur Fatimah Syahira', gender: 'P', status: 'Sakit', notes: 'Surat dokter' },
        { nisn: '0061234505', studentName: 'Bilal Ramadhan', gender: 'L', status: 'Hadir' },
      ],
      assignmentGiven: {
        title: 'Tugas Mandiri Menggambar Grafik Fungsi Nilai Mutlak',
        description: 'Gunakan kertas milimeter blok untuk grafik.',
        dueDate: '2026-08-18'
      },
      createdAt: '2026-08-10T08:32:00.000Z'
    },
    {
      id: 'kbm-jrn-3',
      date: '2026-08-18',
      sessionHour: 'Jam ke 1 - 2 (07:00 - 08:30)',
      classId: 'cls-1',
      className: 'X MIPA 1',
      subjectName: 'Matematika',
      teacherId: 'tch-1',
      teacherName: 'Ust. Ahmad Fausan, S.Pd',
      topic: 'Bab 2: Sistem Persamaan Linear Tiga Variabel (SPLTV) - Metode Eliminasi',
      notes: 'Diskusi kelompok metode eliminasi. 1 siswa izin pulang awal karena demam saat jam ke-2.',
      studentAttendance: [
        { nisn: '0061234501', studentName: 'Muhammad Farhan', gender: 'L', status: 'Hadir' },
        { nisn: '0061234502', studentName: 'Aisyah Az-Zahra', gender: 'P', status: 'Hadir' },
        { nisn: '0061234503', studentName: 'Ahmad Zaki Mubarak', gender: 'L', status: 'Pulang Awal', timePulangAwal: '08:15', notes: 'Demam mendadak, dijemput orang tua ke UKS' },
        { nisn: '0061234504', studentName: 'Nur Fatimah Syahira', gender: 'P', status: 'Hadir' },
        { nisn: '0061234505', studentName: 'Bilal Ramadhan', gender: 'L', status: 'Hadir' },
      ],
      createdAt: '2026-08-18T08:30:00.000Z'
    },
    {
      id: 'kbm-jrn-4',
      date: '2026-08-24',
      sessionHour: 'Jam ke 1 - 2 (07:00 - 08:30)',
      classId: 'cls-1',
      className: 'X MIPA 1',
      subjectName: 'Matematika',
      teacherId: 'tch-1',
      teacherName: 'Ust. Ahmad Fausan, S.Pd',
      topic: 'Bab 2: SPLTV Metode Substitusi & Campuran, Pemecahan Masalah Kontekstual',
      notes: 'Latihan soal cerita penerapan SPLTV dalam kehidupan sehari-hari.',
      studentAttendance: [
        { nisn: '0061234501', studentName: 'Muhammad Farhan', gender: 'L', status: 'Hadir' },
        { nisn: '0061234502', studentName: 'Aisyah Az-Zahra', gender: 'P', status: 'Hadir' },
        { nisn: '0061234503', studentName: 'Ahmad Zaki Mubarak', gender: 'L', status: 'Hadir' },
        { nisn: '0061234504', studentName: 'Nur Fatimah Syahira', gender: 'P', status: 'Hadir' },
        { nisn: '0061234505', studentName: 'Bilal Ramadhan', gender: 'L', status: 'Izin', notes: 'Izin lomba tahfidz' },
      ],
      createdAt: '2026-08-24T08:30:00.000Z'
    },
    {
      id: 'kbm-jrn-5',
      date: '2026-08-04',
      sessionHour: 'Jam ke 3 - 4 (08:45 - 10:15)',
      classId: 'cls-3',
      className: 'XI MIPA 1',
      subjectName: 'Fisika',
      teacherId: 'tch-2',
      teacherName: 'Ustadzah Siti Nurhaliza, M.Pd',
      topic: 'Bab 1: Dinamika Rotasi dan Keseimbangan Benda Tegar',
      notes: 'Praktikum momen inersia sederhana di laboratorium fisika.',
      studentAttendance: [
        { nisn: '0061234510', studentName: 'Zahra Humaira', gender: 'P', status: 'Hadir' },
        { nisn: '0061234511', studentName: 'Omar Al-Mukhtar', gender: 'L', status: 'Hadir' },
        { nisn: '0061234512', studentName: 'Salma Salsabila', gender: 'P', status: 'Hadir' },
        { nisn: '0061234513', studentName: 'Rayhan Putra', gender: 'L', status: 'Hadir' },
      ],
      createdAt: '2026-08-04T10:15:00.000Z'
    },
    {
      id: 'kbm-jrn-6',
      date: '2026-08-11',
      sessionHour: 'Jam ke 3 - 4 (08:45 - 10:15)',
      classId: 'cls-3',
      className: 'XI MIPA 1',
      subjectName: 'Fisika',
      teacherId: 'tch-2',
      teacherName: 'Ustadzah Siti Nurhaliza, M.Pd',
      topic: 'Bab 1: Hukum Kekekalan Momentum Sudut & Titik Berat Benda',
      notes: 'Latihan soal titik berat benda 2 dimensi dan 3 dimensi.',
      studentAttendance: [
        { nisn: '0061234510', studentName: 'Zahra Humaira', gender: 'P', status: 'Hadir' },
        { nisn: '0061234511', studentName: 'Omar Al-Mukhtar', gender: 'L', status: 'Hadir' },
        { nisn: '0061234512', studentName: 'Salma Salsabila', gender: 'P', status: 'Hadir' },
        { nisn: '0061234513', studentName: 'Rayhan Putra', gender: 'L', status: 'Bolos', notes: 'Keluar saat praktikum tanpa izin guru' },
      ],
      createdAt: '2026-08-11T10:15:00.000Z'
    },
    {
      id: 'kbm-jrn-7',
      date: '2026-08-05',
      sessionHour: 'Jam ke 5 - 6 (10:30 - 12:00)',
      classId: 'cls-2',
      className: 'X MIPA 2',
      subjectName: 'Biologi',
      teacherId: 'tch-4',
      teacherName: 'Ustadzah Nurul Hidayah, S.Si',
      topic: 'Bab 1: Ruang Lingkup Biologi dan Metode Ilmiah',
      notes: 'Pengenalan alat laboratorium mikroskop dan keselamatan kerja.',
      studentAttendance: [
        { nisn: '0061234506', studentName: 'Dewi Rahmawati', gender: 'P', status: 'Hadir' },
        { nisn: '0061234507', studentName: 'Fikri Haikal', gender: 'L', status: 'Hadir' },
        { nisn: '0061234508', studentName: 'Khadijah Nabilah', gender: 'P', status: 'Hadir' },
        { nisn: '0061234509', studentName: 'Rizky Al-Fatih', gender: 'L', status: 'Alpa', notes: 'Tanpa keterangan' },
      ],
      createdAt: '2026-08-05T12:00:00.000Z'
    }
  ];
}
