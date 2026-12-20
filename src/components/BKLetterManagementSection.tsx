import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Student, ClassRoom, AttendanceRecord, BKNote, BKLetterRecord, BKLetterType, User, SchoolSettings } from '../types';
import { apiService } from '../services/apiService';
import { SchoolLogo } from './SchoolLogo';
import {
  Mail, FileText, ScrollText, Building2, Printer, Download, Plus, Search,
  Filter, CheckCircle2, AlertTriangle, UserCheck, Trash2, Edit3, Eye,
  RefreshCw, ArrowRight, ShieldAlert, Sparkles, Send, X, ExternalLink,
  ChevronRight, Calendar, MapPin, Clock, Users, UserX, Award
} from 'lucide-react';

interface BKLetterManagementSectionProps {
  user: User | null;
  students: Student[];
  classes: ClassRoom[];
  attendanceRecords: AttendanceRecord[];
  bkNotes: BKNote[];
  onRefreshData?: () => void;
  initialStudent?: Student | null;
  initialLetterType?: BKLetterType;
}

export const BKLetterManagementSection: React.FC<BKLetterManagementSectionProps> = ({
  user,
  students,
  classes,
  attendanceRecords,
  bkNotes,
  onRefreshData,
  initialStudent,
  initialLetterType
}) => {
  // Navigation tabs within Letter Management Menu
  type LetterNavTab = 'builder' | 'archive' | 'quick_action';
  const [navTab, setNavTab] = useState<LetterNavTab>('builder');

  // Active Letter Type in Builder
  const [selectedType, setSelectedType] = useState<BKLetterType>(initialLetterType || 'panggilan_ortu');

  // School Settings
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);

  useEffect(() => {
    apiService.getSettings().then(res => {
      if (res.success && res.settings) {
        setSchoolSettings(res.settings);
      }
    });
  }, []);

  // Letters Archive State
  const [lettersList, setLettersList] = useState<BKLetterRecord[]>([]);
  const [isLoadingLetters, setIsLoadingLetters] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveTypeFilter, setArchiveTypeFilter] = useState<'ALL' | BKLetterType>('ALL');
  const [archiveClassFilter, setArchiveClassFilter] = useState('ALL');

  // Fetch letters archive
  const loadLettersArchive = async () => {
    setIsLoadingLetters(true);
    try {
      const res = await apiService.getBKLetters();
      if (res.success && res.letters) {
        setLettersList(res.letters);
      }
    } catch (err) {
      console.error('Error fetching letters', err);
    } finally {
      setIsLoadingLetters(false);
    }
  };

  useEffect(() => {
    loadLettersArchive();
  }, []);

  // Form State for Letter Builder
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudent?.id || '');
  const [builderClassFilter, setBuilderClassFilter] = useState<string>('ALL');
  const [builderStudentSearch, setBuilderStudentSearch] = useState<string>('');

  const [letterNumber, setLetterNumber] = useState('');
  const [letterDate, setLetterDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [parentName, setParentName] = useState('');
  const [counselorName, setCounselorName] = useState(user?.name || 'Guru BK');
  
  // 1. Panggilan Ortu Fields
  const [meetingDate, setMeetingDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [meetingTime, setMeetingTime] = useState('09:00 WIB');
  const [venue, setVenue] = useState('Ruang Bimbingan & Konseling (BK) SMA Islam Ra\'iyatul Husnan');
  const [summonsReason, setSummonsReason] = useState('Musyawarah dan tindak lanjut penanganan presensi ketidakhadiran (Alpa) serta evaluasi kedisiplinan belajar siswa di sekolah.');
  const [specialNote, setSpecialNote] = useState('Mengingat pentingnya masa depan pendidikan ananda, kami mengharapkan kehadiran Bapak/Ibu tepat pada waktunya dan tidak diwakilkan.');

  // 2. Pernyataan Siswa Fields
  const [spLevel, setSpLevel] = useState<'SP-1' | 'SP-2' | 'SP-3' | 'Perjanjian Khusus'>('SP-1');
  const [violationDescription, setViolationDescription] = useState('Telah melakukan ketidakhadiran tanpa keterangan (Alpa) secara berulang dan melanggar tata tertib sekolah.');
  const [statementCommitments, setStatementCommitments] = useState<string[]>([
    'Berjanji akan hadir di sekolah tepat waktu setiap hari aktif belajar sebelum bel masuk pukul 07.00 WIB.',
    'Tidak akan mengulangi tindakan alpa, membolos, atau meninggalkan jam pelajaran tanpa izin resmi.',
    'Berjanji akan mengikuti seluruh kegiatan belajar mengajar (KBM) dan program ibadah di sekolah dengan tertib dan sungguh-sungguh.',
    'Bersedia mematuhi seluruh peraturan dan tata tertib yang berlaku di SMA Islam Ra\'iyatul Husnan.',
    'Apabila di kemudian hari saya mengulangi pelanggaran atau melanggar isi perjanjian ini, saya bersedia menerima sanksi tegas sesuai aturan sekolah hingga dikembalikan kepada orang tua / dikeluarkan.'
  ]);
  const [newCommitmentText, setNewCommitmentText] = useState('');

  // 3. Pemberitahuan Yayasan Fields
  const [foundationBoardTitle, setFoundationBoardTitle] = useState('Ketua Yayasan Ra\'iyatul Husnan');
  const [foundationViolationsSummary, setFoundationViolationsSummary] = useState('Akumulasi ketidakhadiran (Alpa) lebih dari 5 hari serta pengabaian terhadap teguran lisan dan tertulis tata tertib sekolah.');
  const [foundationActionsTaken, setFoundationActionsTaken] = useState('1. Konseling individual oleh Guru BK (2 kali pertemuan).\n2. Pemanggilan orang tua/wali murid ke sekolah.\n3. Penandatanganan Surat Pernyataan Siswa (SP-1).');
  const [foundationRecommendedSanction, setFoundationRecommendedSanction] = useState('Mohon arahan dan pertimbangan Dewan Pengurus Yayasan mengenai tindak lanjut pembinaan khusus di lingkungan pesantren atau penetapan sanksi skorsing terarah selama 7 hari kerja.');
  const [foundationNotesToBoard, setFoundationNotesToBoard] = useState('Laporan ini disampaikan sebagai pertimbangan bersama antara Pihak Sekolah dan Pengurus Yayasan Ra\'iyatul Husnan demi menjaga wibawa kedisiplinan lembaga.');

  // Editing existing letter target
  const [editingLetterId, setEditingLetterId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // When initialStudent changes
  useEffect(() => {
    if (initialStudent) {
      setSelectedStudentId(initialStudent.id);
    }
  }, [initialStudent]);

  // Selected student object
  const selectedStudent = useMemo(() => {
    return students.find(s => s.id === selectedStudentId) || null;
  }, [students, selectedStudentId]);

  // Calculate attendance metrics for selected student
  const studentMetrics = useMemo(() => {
    if (!selectedStudent) return { alpa: 0, sakit: 0, izin: 0, hadir: 0, totalAbsence: 0 };
    const sId = (selectedStudent.id || '').trim();
    const sNisn = (selectedStudent.nisn || '').trim();
    const records = attendanceRecords.filter(r => {
      const rId = (r.studentId || '').trim();
      const rNisn = (r.nisn || '').trim();
      return (sId && rId === sId) || (sNisn && rNisn === sNisn);
    });
    const alpa = records.filter(r => r.status === 'Alpa').length;
    const sakit = records.filter(r => r.status === 'Sakit').length;
    const izin = records.filter(r => r.status === 'Izin').length;
    const hadir = records.filter(r => r.status === 'Hadir').length;
    return { alpa, sakit, izin, hadir, totalAbsence: alpa + sakit + izin };
  }, [selectedStudent, attendanceRecords]);

  // Update form defaults when selected student or type changes
  useEffect(() => {
    if (selectedStudent) {
      setParentName(selectedStudent.parentName || 'Bapak/Ibu Orang Tua / Wali');
      const randomCode = Math.floor(100 + Math.random() * 900);
      const romanMonth = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][new Date().getMonth()];
      const year = new Date().getFullYear();

      if (selectedType === 'panggilan_ortu') {
        setLetterNumber(`421.3/BK-SMA-RH/${randomCode}/${romanMonth}/${year}`);
        if (studentMetrics.alpa > 0) {
          setSummonsReason(`Klarifikasi dan pembinaan terkait akumulasi ketidakhadiran tanpa keterangan (Alpa) sebanyak ${studentMetrics.alpa} hari belajar serta perumusan solusi bersama pihak orang tua.`);
        }
      } else if (selectedType === 'pernyataan_siswa') {
        setLetterNumber(`421.3/SP-SISWA/BK-RH/${randomCode}/${year}`);
        if (studentMetrics.alpa >= 5) {
          setSpLevel('SP-2');
          setViolationDescription(`Akumulasi ketidakhadiran Alpa mencapai ${studentMetrics.alpa} hari dan sering terlambat masuk sekolah.`);
        } else if (studentMetrics.alpa >= 3) {
          setSpLevel('SP-1');
          setViolationDescription(`Ketidakhadiran Alpa sebanyak ${studentMetrics.alpa} hari tanpa pemberitahuan resmi dari orang tua.`);
        }
      } else if (selectedType === 'pemberitahuan_yayasan') {
        setLetterNumber(`421.3/BK-YAYASAN/${randomCode}/${romanMonth}/${year}`);
        if (studentMetrics.alpa >= 3) {
          setFoundationViolationsSummary(`Siswa atas nama ${selectedStudent.name} (${selectedStudent.className}) tercatat memiliki akumulasi Alpa sebanyak ${studentMetrics.alpa} hari dan pelanggaran ketertiban jam belajar.`);
        }
      }
    }
  }, [selectedStudent, selectedType]);

  // Filtered Students for Dropdown/Search
  const filteredStudentsForBuilder = useMemo(() => {
    return students.filter(st => {
      const matchClass = builderClassFilter === 'ALL' || st.classId === builderClassFilter || st.className === builderClassFilter;
      const q = builderStudentSearch.toLowerCase().trim();
      const matchQuery = !q || st.name.toLowerCase().includes(q) || st.nisn.includes(q);
      return matchClass && matchQuery;
    });
  }, [students, builderClassFilter, builderStudentSearch]);

  // High Risk Students for Quick Actions (O(N + M) single-pass aggregation)
  const highRiskStudents = useMemo(() => {
    const count = students.length;
    const alpaArr = new Int32Array(count);
    const totalAbsentArr = new Int32Array(count);
    const notesCountArr = new Int32Array(count);
    const hasCriticalNoteArr = new Uint8Array(count);
    const lettersCountArr = new Int32Array(count);

    const idToIndices = new Map<string, number[]>();
    const nisnToIndices = new Map<string, number[]>();
    for (let i = 0; i < count; i++) {
      const sId = (students[i].id || '').trim();
      const sNisn = (students[i].nisn || '').trim();
      if (sId) {
        const list = idToIndices.get(sId);
        if (list) list.push(i);
        else idToIndices.set(sId, [i]);
      }
      if (sNisn) {
        const list = nisnToIndices.get(sNisn);
        if (list) list.push(i);
        else nisnToIndices.set(sNisn, [i]);
      }
    }

    const collectMatches = (id: string, nisn: string): number[] => {
      const byId = id ? idToIndices.get(id) : undefined;
      const byNisn = nisn ? nisnToIndices.get(nisn) : undefined;
      if (!byId && !byNisn) return [];
      if (byId && !byNisn) return byId;
      if (!byId && byNisn) return byNisn;
      if (byId!.length === 1 && byNisn!.length === 1 && byId![0] === byNisn![0]) return byId!;
      return Array.from(new Set([...byId!, ...byNisn!]));
    };

    for (let j = 0; j < attendanceRecords.length; j++) {
      const r = attendanceRecords[j];
      if (r.status !== 'Alpa' && r.status !== 'Sakit' && r.status !== 'Izin') continue;
      const matches = collectMatches((r.studentId || '').trim(), (r.nisn || '').trim());
      for (let k = 0; k < matches.length; k++) {
        const idx = matches[k];
        totalAbsentArr[idx]++;
        if (r.status === 'Alpa') alpaArr[idx]++;
      }
    }

    for (let j = 0; j < bkNotes.length; j++) {
      const n = bkNotes[j];
      const matches = collectMatches(n.studentId || '', n.nisn || '');
      const isCritical = n.statusResiko === 'Tinggi (Kritis)';
      for (let k = 0; k < matches.length; k++) {
        const idx = matches[k];
        notesCountArr[idx]++;
        if (isCritical) hasCriticalNoteArr[idx] = 1;
      }
    }

    for (let j = 0; j < lettersList.length; j++) {
      const l = lettersList[j];
      const matches = collectMatches(l.studentId || '', l.nisn || '');
      for (let k = 0; k < matches.length; k++) {
        lettersCountArr[matches[k]]++;
      }
    }

    return students
      .map((st, idx) => {
        const alpa = alpaArr[idx];
        const totalAbsent = totalAbsentArr[idx];
        const notesCount = notesCountArr[idx];

        let riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
        if (alpa >= 3 || totalAbsent >= 7 || hasCriticalNoteArr[idx] === 1) {
          riskLevel = 'HIGH';
        } else if (alpa >= 1 || totalAbsent >= 4 || notesCount > 0) {
          riskLevel = 'MEDIUM';
        }

        return {
          student: st,
          alpa,
          totalAbsent,
          riskLevel,
          notesCount,
          lettersCount: lettersCountArr[idx]
        };
      })
      .filter(item => item.riskLevel === 'HIGH' || item.alpa >= 2)
      .sort((a, b) => b.alpa - a.alpa);
  }, [students, attendanceRecords, bkNotes, lettersList]);

  // Filtered Archive
  const filteredArchive = useMemo(() => {
    return lettersList.filter(item => {
      const matchType = archiveTypeFilter === 'ALL' || item.type === archiveTypeFilter;
      const matchClass = archiveClassFilter === 'ALL' || item.className === archiveClassFilter;
      const q = archiveSearch.toLowerCase().trim();
      const matchQuery =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.letterNumber.toLowerCase().includes(q) ||
        item.nisn.includes(q) ||
        (item.reason && item.reason.toLowerCase().includes(q));
      return matchType && matchClass && matchQuery;
    });
  }, [lettersList, archiveTypeFilter, archiveClassFilter, archiveSearch]);

  // Handle Save Letter to Archive
  const handleSaveLetter = async () => {
    if (!selectedStudent) {
      alert('Pilih siswa terlebih dahulu!');
      return;
    }
    if (!letterNumber.trim()) {
      alert('Nomor surat wajib diisi!');
      return;
    }

    setIsSaving(true);
    setSaveSuccessMsg(null);

    const letterPayload: Partial<BKLetterRecord> = {
      id: editingLetterId || undefined,
      type: selectedType,
      letterNumber,
      date: letterDate,
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      nisn: selectedStudent.nisn,
      className: selectedStudent.className,
      parentName: parentName || selectedStudent.parentName,
      parentPhone: selectedStudent.parentPhone,
      counselorName,
      meetingDate: selectedType === 'panggilan_ortu' ? meetingDate : undefined,
      meetingTime: selectedType === 'panggilan_ortu' ? meetingTime : undefined,
      venue: selectedType === 'panggilan_ortu' ? venue : undefined,
      reason: selectedType === 'panggilan_ortu' ? summonsReason : selectedType === 'pernyataan_siswa' ? violationDescription : foundationViolationsSummary,
      statementPoints: selectedType === 'pernyataan_siswa' ? statementCommitments : undefined,
      spLevel: selectedType === 'pernyataan_siswa' ? spLevel : undefined,
      sanctionCommitment: selectedType === 'pernyataan_siswa' ? 'Bersedia menerima sanksi tegas hingga dikembalikan kepada orang tua apabila melanggar perjanjian ini.' : undefined,
      foundationNotificationDetails: selectedType === 'pemberitahuan_yayasan' ? {
        yayasanName: schoolSettings?.naunganYayasan || 'Yayasan Ra\'iyatul Husnan',
        violationsSummary: foundationViolationsSummary,
        actionsTakenSummary: foundationActionsTaken,
        recommendedSanction: foundationRecommendedSanction,
        notesToBoard: foundationNotesToBoard
      } : undefined,
      status: 'Diterbitkan'
    };

    try {
      const res = await apiService.saveBKLetter(letterPayload);
      if (res.success) {
        setSaveSuccessMsg('Surat berhasil disimpan ke dalam arsip resmi!');
        loadLettersArchive();
        if (onRefreshData) onRefreshData();
        setTimeout(() => setSaveSuccessMsg(null), 4000);
      } else {
        alert(res.error || 'Gagal menyimpan surat');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan saat menyimpan surat');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Edit from Archive
  const handleEditLetter = (letter: BKLetterRecord) => {
    setEditingLetterId(letter.id);
    setSelectedType(letter.type);
    setSelectedStudentId(letter.studentId);
    setLetterNumber(letter.letterNumber);
    setLetterDate(letter.date);
    setParentName(letter.parentName || '');
    setCounselorName(letter.counselorName || user?.name || 'Guru BK');

    if (letter.type === 'panggilan_ortu') {
      if (letter.meetingDate) setMeetingDate(letter.meetingDate);
      if (letter.meetingTime) setMeetingTime(letter.meetingTime);
      if (letter.venue) setVenue(letter.venue);
      if (letter.reason) setSummonsReason(letter.reason);
    } else if (letter.type === 'pernyataan_siswa') {
      if (letter.spLevel) setSpLevel(letter.spLevel as any);
      if (letter.reason) setViolationDescription(letter.reason);
      if (letter.statementPoints && letter.statementPoints.length > 0) {
        setStatementCommitments(letter.statementPoints);
      }
    } else if (letter.type === 'pemberitahuan_yayasan' && letter.foundationNotificationDetails) {
      setFoundationViolationsSummary(letter.foundationNotificationDetails.violationsSummary || '');
      setFoundationActionsTaken(letter.foundationNotificationDetails.actionsTakenSummary || '');
      setFoundationRecommendedSanction(letter.foundationNotificationDetails.recommendedSanction || '');
      setFoundationNotesToBoard(letter.foundationNotificationDetails.notesToBoard || '');
    }

    setNavTab('builder');
  };

  // Handle Delete from Archive
  const handleDeleteLetter = async (id: string, letterNo: string) => {
    if (!window.confirm(`Hapus surat nomor "${letterNo}" dari arsip?`)) return;
    try {
      const res = await apiService.deleteBKLetter(id);
      if (res.success) {
        loadLettersArchive();
        if (onRefreshData) onRefreshData();
      } else {
        alert(res.error || 'Gagal menghapus surat');
      }
    } catch (err: any) {
      alert(err?.message || 'Terjadi kesalahan');
    }
  };

  // Export Archive to Excel
  const handleExportArchiveExcel = () => {
    if (lettersList.length === 0) {
      alert('Belum ada arsip surat untuk diekspor.');
      return;
    }
    const exportData = lettersList.map((item, idx) => ({
      'No': idx + 1,
      'Nomor Surat': item.letterNumber,
      'Jenis Surat': item.type === 'panggilan_ortu' ? 'Surat Panggilan Ortu' : item.type === 'pernyataan_siswa' ? 'Surat Pernyataan Siswa' : 'Pemberitahuan Yayasan',
      'Tanggal Surat': item.date,
      'Nama Siswa': item.studentName,
      'NISN': item.nisn,
      'Kelas': item.className,
      'Nama Orang Tua': item.parentName || '-',
      'Perihal / Masalah': item.reason || '-',
      'Konselor BK': item.counselorName,
      'Status': item.status || 'Diterbitkan'
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Arsip_Surat_BK');
    XLSX.writeFile(wb, `Arsip_Surat_Layanan_BK_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Handle Quick Action Trigger
  const handleTriggerQuickAction = (st: Student, type: BKLetterType) => {
    setSelectedStudentId(st.id);
    setSelectedType(type);
    setNavTab('builder');
  };

  // Add commitment point
  const handleAddCommitment = () => {
    if (!newCommitmentText.trim()) return;
    setStatementCommitments([...statementCommitments, newCommitmentText.trim()]);
    setNewCommitmentText('');
  };

  // Remove commitment point
  const handleRemoveCommitment = (index: number) => {
    setStatementCommitments(statementCommitments.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-6">
      {/* Print Specific CSS Override to ensure clean letter printing */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-bk-letter, #printable-bk-letter * {
            visibility: visible !important;
          }
          #printable-bk-letter {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 20mm !important;
            box-shadow: none !important;
            border: none !important;
            font-size: 11pt !important;
            line-height: 1.5 !important;
            color: #000 !important;
            background: #fff !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 15mm;
          }
        }
      `}</style>

      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-teal-900 via-emerald-800 to-slate-900 text-white rounded-3xl p-6 shadow-xl border border-teal-700/60 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-amber-400/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[10px] font-extrabold text-amber-300 uppercase tracking-widest bg-amber-950/80 px-3 py-1 rounded-full border border-amber-600/60 inline-flex items-center gap-1.5 shadow-2xs">
                <ScrollText className="w-3.5 h-3.5 text-amber-400" /> MANAJEMEN PERSURATAN LAYANAN BK
              </span>
              <span className="text-[10px] font-extrabold text-teal-200 bg-teal-950/80 px-2.5 py-0.5 rounded-full border border-teal-700">
                SMA ISLAM RA'IYATUL HUSNAN (SWASTA / YAYASAN)
              </span>
              <span className="text-[10px] font-bold text-slate-300 bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-slate-700">
                Format Standar Non-NIP
              </span>
            </div>

            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              Administrasi & Persuratan Resmi Layanan Konseling
            </h2>
            <p className="text-xs text-teal-100/90 mt-1 max-w-3xl">
              Pusat penerbitan dan arsip 3 jenis surat resmi BK: <strong>Surat Panggilan Orang Tua/Wali</strong>, <strong>Surat Pernyataan / Perjanjian Siswa</strong>, dan <strong>Surat Pemberitahuan terhadap Yayasan tentang Pelanggaran Siswa</strong> dengan kop surat resmi yayasan dan tanpa identitas NIP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportArchiveExcel}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer border border-emerald-500/60"
            >
              <Download className="w-4 h-4 text-emerald-200" /> Export Arsip Excel
            </button>
            <button
              onClick={() => {
                setEditingLetterId(null);
                setNavTab('builder');
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer border border-amber-300"
            >
              <Plus className="w-4 h-4" /> Buat Surat Baru
            </button>
          </div>
        </div>

        {/* Quick Stats Counter */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-teal-800/80">
          <div className="bg-teal-950/60 border border-teal-700/50 rounded-2xl p-3">
            <p className="text-[10px] uppercase font-bold text-teal-300">Total Arsip Surat</p>
            <p className="text-2xl font-black text-white mt-0.5">{lettersList.length}</p>
          </div>
          <div className="bg-teal-950/60 border border-teal-700/50 rounded-2xl p-3">
            <p className="text-[10px] uppercase font-bold text-teal-300">Surat Panggilan Ortu</p>
            <p className="text-2xl font-black text-amber-300 mt-0.5">
              {lettersList.filter(l => l.type === 'panggilan_ortu').length}
            </p>
          </div>
          <div className="bg-teal-950/60 border border-teal-700/50 rounded-2xl p-3">
            <p className="text-[10px] uppercase font-bold text-teal-300">Surat Pernyataan Siswa</p>
            <p className="text-2xl font-black text-emerald-300 mt-0.5">
              {lettersList.filter(l => l.type === 'pernyataan_siswa').length}
            </p>
          </div>
          <div className="bg-teal-950/60 border border-teal-700/50 rounded-2xl p-3">
            <p className="text-[10px] uppercase font-bold text-teal-300">Pemberitahuan Yayasan</p>
            <p className="text-2xl font-black text-rose-300 mt-0.5">
              {lettersList.filter(l => l.type === 'pemberitahuan_yayasan').length}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs (3 Main Sections) */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <button
          onClick={() => setNavTab('builder')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            navTab === 'builder'
              ? 'bg-teal-800 text-white shadow-sm font-black'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Mail className="w-4 h-4" />
          <span>Generator & Cetak Surat Aktif</span>
          {editingLetterId && (
            <span className="text-[9px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-black">
              Mode Edit
            </span>
          )}
        </button>

        <button
          onClick={() => setNavTab('archive')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            navTab === 'archive'
              ? 'bg-teal-800 text-white shadow-sm font-black'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ScrollText className="w-4 h-4" />
          <span>Arsip & Riwayat Surat Diterbitkan</span>
          <span className="text-[10px] bg-teal-900/10 text-teal-900 px-2 py-0.5 rounded-full font-extrabold">
            {lettersList.length}
          </span>
        </button>

        <button
          onClick={() => setNavTab('quick_action')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            navTab === 'quick_action'
              ? 'bg-teal-800 text-white shadow-sm font-black'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-rose-500" />
          <span>Siswa Perlu Surat Segera (Alpa & Kasus)</span>
          {highRiskStudents.length > 0 && (
            <span className="text-[10px] bg-rose-100 text-rose-800 font-extrabold px-2 py-0.5 rounded-full border border-rose-300">
              {highRiskStudents.length} Siswa
            </span>
          )}
        </button>
      </div>

      {/* SECTION 1: BUILDER & PRINT GENERATOR */}
      {navTab === 'builder' && (
        <div className="space-y-6">
          {/* Sub-selector: Choose 1 of 3 Letter Types */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              onClick={() => {
                setSelectedType('panggilan_ortu');
                setEditingLetterId(null);
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 relative ${
                selectedType === 'panggilan_ortu'
                  ? 'bg-teal-50/80 border-teal-600 shadow-sm ring-2 ring-teal-500/20'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                selectedType === 'panggilan_ortu' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                <Mail className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 block">
                  Layanan Ortu
                </span>
                <h4 className="font-extrabold text-sm text-slate-900 leading-tight mt-0.5">
                  1. Surat Panggilan Orang Tua / Wali
                </h4>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                  Pemanggilan resmi orang tua ke sekolah terkait absensi alpa atau klarifikasi tata tertib.
                </p>
              </div>
            </button>

            <button
              onClick={() => {
                setSelectedType('pernyataan_siswa');
                setEditingLetterId(null);
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 relative ${
                selectedType === 'pernyataan_siswa'
                  ? 'bg-amber-50/80 border-amber-600 shadow-sm ring-2 ring-amber-500/20'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                selectedType === 'pernyataan_siswa' ? 'bg-amber-500 text-slate-950 font-black' : 'bg-slate-100 text-slate-600'
              }`}>
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 block">
                  Perjanjian Siswa
                </span>
                <h4 className="font-extrabold text-sm text-slate-900 leading-tight mt-0.5">
                  2. Surat Pernyataan / Perjanjian Siswa
                </h4>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                  Perjanjian komitmen disiplin dan kesiapan menerima sanksi (SP-1 / SP-2 / SP-3).
                </p>
              </div>
            </button>

            <button
              onClick={() => {
                setSelectedType('pemberitahuan_yayasan');
                setEditingLetterId(null);
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 relative ${
                selectedType === 'pemberitahuan_yayasan'
                  ? 'bg-rose-50/80 border-rose-600 shadow-sm ring-2 ring-rose-500/20'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                selectedType === 'pemberitahuan_yayasan' ? 'bg-rose-700 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800 block">
                  Eskalasi Lembaga
                </span>
                <h4 className="font-extrabold text-sm text-slate-900 leading-tight mt-0.5">
                  3. Pemberitahuan terhadap Yayasan
                </h4>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                  Laporan pelanggaran siswa kepada Yayasan Ra'iyatul Husnan untuk pertimbangan tindakan.
                </p>
              </div>
            </button>
          </div>

          {/* Success Banner */}
          {saveSuccessMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 flex items-center justify-between animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 text-xs font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{saveSuccessMsg}</span>
              </div>
              <button
                onClick={() => setNavTab('archive')}
                className="text-xs font-extrabold text-emerald-800 underline hover:text-emerald-950 cursor-pointer"
              >
                Buka Arsip Surat →
              </button>
            </div>
          )}

          {/* Two-Column Layout: Form Controls on Left, Authentic Document on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: FORM CONTROLS (5 cols on lg) */}
            <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4 text-xs">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    {selectedType === 'panggilan_ortu' && <Mail className="w-4 h-4 text-teal-700" />}
                    {selectedType === 'pernyataan_siswa' && <FileText className="w-4 h-4 text-amber-600" />}
                    {selectedType === 'pemberitahuan_yayasan' && <Building2 className="w-4 h-4 text-rose-600" />}
                    <span>Parameter & Data Surat</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Lengkapi parameter di bawah ini. Dokumen di sebelah kanan akan terisi otomatis secara real-time.
                  </p>
                </div>
                {editingLetterId && (
                  <button
                    type="button"
                    onClick={() => setEditingLetterId(null)}
                    className="text-[10px] text-rose-600 font-bold hover:underline cursor-pointer"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              {/* 1. Pilih Siswa Target */}
              <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div className="flex justify-between items-center">
                  <label className="font-extrabold text-slate-800 text-xs">
                    1. Siswa Terkait Pelanggaran / Layanan*
                  </label>
                  <span className="text-[10px] text-slate-500">Filter cepat</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={builderClassFilter}
                    onChange={(e) => setBuilderClassFilter(e.target.value)}
                    className="p-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Cari nama / NISN..."
                    value={builderStudentSearch}
                    onChange={(e) => setBuilderStudentSearch(e.target.value)}
                    className="p-2 bg-white border border-slate-300 rounded-xl text-xs font-medium"
                  />
                </div>

                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full p-2.5 bg-white border-2 border-teal-600/60 rounded-xl font-bold text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {filteredStudentsForBuilder.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.className}) - NISN: {s.nisn}
                    </option>
                  ))}
                </select>

                {selectedStudent && (
                  <div className="mt-2 p-2.5 bg-teal-50/80 border border-teal-200 rounded-xl space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-teal-950">{selectedStudent.name}</span>
                      <span className="text-[10px] font-bold bg-teal-200/80 text-teal-900 px-2 py-0.5 rounded-full">
                        {selectedStudent.className}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Wali: <strong>{selectedStudent.parentName || '-'}</strong> • Telp: {selectedStudent.parentPhone || '-'}
                    </p>
                    <div className="flex items-center gap-3 pt-1 text-[10px] font-bold">
                      <span className="text-rose-700">Alpa: {studentMetrics.alpa} hari</span>
                      <span className="text-amber-700">Sakit: {studentMetrics.sakit}</span>
                      <span className="text-blue-700">Izin: {studentMetrics.izin}</span>
                      <span className="text-emerald-700">Hadir: {studentMetrics.hadir}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Informasi Pokok Surat */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nomor Surat Resmi*</label>
                    <input
                      type="text"
                      value={letterNumber}
                      onChange={(e) => setLetterNumber(e.target.value)}
                      placeholder="Cth: 421.3/BK-SMA-RH/042/2026"
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tanggal Surat</label>
                    <input
                      type="date"
                      value={letterDate}
                      onChange={(e) => setLetterDate(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Orang Tua / Wali Murid</label>
                  <input
                    type="text"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Nama Orang Tua / Wali"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Guru / Konselor BK Pembuat Surat</label>
                  <input
                    type="text"
                    value={counselorName}
                    onChange={(e) => setCounselorName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  />
                </div>
              </div>

              {/* 3. Parameter Khusus Berdasarkan Jenis Surat */}
              {/* JIKA 1: SURAT PANGGILAN */}
              {selectedType === 'panggilan_ortu' && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h4 className="font-extrabold text-teal-900 text-xs flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Agenda & Jadwal Pemanggilan
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Hari & Tanggal Pertemuan*</label>
                      <input
                        type="date"
                        value={meetingDate}
                        onChange={(e) => setMeetingDate(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Waktu / Pukul*</label>
                      <input
                        type="text"
                        value={meetingTime}
                        onChange={(e) => setMeetingTime(e.target.value)}
                        placeholder="misal: 09:00 WIB s/d Selesai"
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tempat Pertemuan</label>
                    <input
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hal / Alasan Pemanggilan</label>
                    <textarea
                      rows={2}
                      value={summonsReason}
                      onChange={(e) => setSummonsReason(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Catatan Penting untuk Orang Tua</label>
                    <textarea
                      rows={2}
                      value={specialNote}
                      onChange={(e) => setSpecialNote(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>
                </div>
              )}

              {/* JIKA 2: SURAT PERNYATAAN SISWA */}
              {selectedType === 'pernyataan_siswa' && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h4 className="font-extrabold text-amber-900 text-xs flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" /> Klasifikasi & Butir Perjanjian
                  </h4>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tingkat Surat Peringatan / Perjanjian</label>
                    <select
                      value={spLevel}
                      onChange={(e) => setSpLevel(e.target.value as any)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-xs"
                    >
                      <option value="SP-1">Surat Peringatan I (SP-1)</option>
                      <option value="SP-2">Surat Peringatan II (SP-2)</option>
                      <option value="SP-3">Surat Peringatan Terakhir (SP-3 / Skorsing)</option>
                      <option value="Perjanjian Khusus">Surat Perjanjian Khusus Kedisiplinan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Rincian Pelanggaran yang Diakui</label>
                    <textarea
                      rows={2}
                      value={violationDescription}
                      onChange={(e) => setViolationDescription(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Butir-Butir Pernyataan & Janji Siswa</label>
                    <div className="space-y-2 mb-2 max-h-48 overflow-y-auto pr-1">
                      {statementCommitments.map((cmt, idx) => (
                        <div key={idx} className="flex items-start gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                          <span className="font-bold text-slate-600 text-[10px] mt-0.5">{idx + 1}.</span>
                          <span className="flex-1 text-[11px] text-slate-800 leading-tight">{cmt}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCommitment(idx)}
                            className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer shrink-0"
                            title="Hapus butir"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Tambah janji/komitmen baru..."
                        value={newCommitmentText}
                        onChange={(e) => setNewCommitmentText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCommitment();
                          }
                        }}
                        className="flex-1 p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddCommitment}
                        className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs cursor-pointer"
                      >
                        + Tambah
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* JIKA 3: SURAT PEMBERITAHUAN YAYASAN */}
              {selectedType === 'pemberitahuan_yayasan' && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h4 className="font-extrabold text-rose-900 text-xs flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> Parameter Laporan ke Dewan Yayasan
                  </h4>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ditujukan Kepada</label>
                    <input
                      type="text"
                      value={foundationBoardTitle}
                      onChange={(e) => setFoundationBoardTitle(e.target.value)}
                      placeholder="Ketua Yayasan Ra'iyatul Husnan"
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Uraian / Kronologi Pelanggaran Siswa</label>
                    <textarea
                      rows={2}
                      value={foundationViolationsSummary}
                      onChange={(e) => setFoundationViolationsSummary(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Upaya Pembinaan yang Telah Ditempuh Sekolah</label>
                    <textarea
                      rows={3}
                      value={foundationActionsTaken}
                      onChange={(e) => setFoundationActionsTaken(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-mono text-[11px]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Rekomendasi Tindak Lanjut untuk Yayasan</label>
                    <textarea
                      rows={2}
                      value={foundationRecommendedSanction}
                      onChange={(e) => setFoundationRecommendedSanction(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Catatan Tambahan Dewan Pengurus</label>
                    <textarea
                      rows={2}
                      value={foundationNotesToBoard}
                      onChange={(e) => setFoundationNotesToBoard(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons: Save & Print */}
              <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleSaveLetter}
                  disabled={isSaving || !selectedStudent}
                  className="w-full py-3 bg-teal-800 hover:bg-teal-900 text-white rounded-xl font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Menyimpan...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" /> Simpan ke Arsip Resmi Surat BK
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-xl font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-400" /> Cetak Langsung Dokumen Resmi (A4)
                </button>
              </div>
            </div>

            {/* RIGHT: AUTHENTIC PRINTABLE DOCUMENT LIVE PREVIEW (7 cols on lg) */}
            <div className="lg:col-span-7 bg-white p-8 rounded-3xl border-2 border-slate-300 shadow-xl space-y-4 font-serif text-slate-900 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 no-print">
                <span className="text-[10px] font-sans font-extrabold uppercase tracking-widest text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
                  📄 Pratinjau Dokumen Asli Siap Cetak (A4)
                </span>
                <span className="text-[10px] font-sans text-slate-400 font-bold">
                  Format Resmi Tanpa NIP
                </span>
              </div>

              {/* PRINTABLE LETTER CONTAINER */}
              <div id="printable-bk-letter" className="space-y-4">
                {/* 1. KOP SURAT RESMI YAYASAN & SEKOLAH */}
                <div className="flex items-center justify-between border-b-[3px] border-double border-slate-900 pb-3 gap-3">
                  <div className="shrink-0">
                    <SchoolLogo
                      size={68}
                      logoUrl={schoolSettings?.logoUrl}
                      schoolName={schoolSettings?.namaSekolah}
                      subName={schoolSettings?.subNamaSekolah}
                    />
                  </div>

                  <div className="text-center flex-1 space-y-0.5">
                    <h3 className="font-sans font-black text-xs uppercase tracking-wider text-slate-800">
                      {schoolSettings?.naunganYayasan || "YAYASAN RA'IYATUL HUSNAN"}
                    </h3>
                    <h2 className="font-serif font-black text-lg uppercase text-emerald-900 tracking-wider">
                      {schoolSettings?.namaSekolah || "SMA ISLAM RA'IYATUL HUSNAN"}
                    </h2>
                    <p className="font-sans text-[10px] text-slate-600">
                      {schoolSettings?.alamat || "Jl. Raya Wringin No. 45"}, {schoolSettings?.kecamatan || "Wringin"} - {schoolSettings?.kabupatenKota || "Bondowoso"} • Telp: {schoolSettings?.telepon || "(0332) 421xxx"}
                    </p>
                    <p className="font-sans text-[9px] text-emerald-700 font-extrabold uppercase tracking-widest">
                      AKREDITASI {schoolSettings?.akreditasi || "B"} • NPSN: {schoolSettings?.npsn || "20521620"} • NSS: {schoolSettings?.nss || "302052202010"}
                    </p>
                  </div>

                  <div className="shrink-0 w-16 invisible hidden sm:block">
                    {/* Visual balance spacer */}
                  </div>
                </div>

                {/* TEMPLATE A: SURAT PEMANGGILAN ORANG TUA / WALI */}
                {selectedType === 'panggilan_ortu' && (
                  <div className="space-y-3.5 leading-relaxed">
                    {/* Header Nomor & Tanggal */}
                    <div className="flex justify-between items-start text-[11px] pt-1">
                      <div className="space-y-0.5">
                        <p>Nomor : <strong>{letterNumber || '421.3/BK-SMA-RH/.../2026'}</strong></p>
                        <p>Sifat &nbsp;&nbsp;: Penting / Rahasia</p>
                        <p>Lamp. &nbsp;: -</p>
                        <p>Perihal : <strong>SURAT PEMANGGILAN ORANG TUA / WALI</strong></p>
                      </div>
                      <div className="text-right">
                        <p>
                          {schoolSettings?.kabupatenKota || "Bondowoso"}, {new Date(letterDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                      </div>
                    </div>

                    {/* Tujuan Surat */}
                    <div className="pt-2 text-[11px] space-y-0.5">
                      <p>Kepada Yth.</p>
                      <p className="font-bold">Bapak / Ibu {parentName || selectedStudent?.parentName || 'Orang Tua / Wali Murid'}</p>
                      <p>Orang Tua / Wali dari: <strong>{selectedStudent?.name || '...........................................'}</strong></p>
                      <p>Kelas: <strong>{selectedStudent?.className || '...'}</strong> (NISN: {selectedStudent?.nisn || '...'})</p>
                      <p>Di Tempat</p>
                    </div>

                    {/* Kalimat Pembuka & Isi */}
                    <div className="text-justify text-[11px] space-y-2 pt-1 leading-normal">
                      <p><em>Assalamu'alaikum Warahmatullahi Wabarakatuh,</em></p>
                      <p>
                        Puji syukur kehadirat Allah SWT atas limpahan rahmat dan karunia-Nya. Sholawat serta salam semoga senantiasa tercurah kepada junjungan Nabi Muhammad SAW.
                      </p>
                      <p>
                        Sehubungan dengan perkembangan pembinaan kedisiplinan dan monitoring kehadiran siswa di {schoolSettings?.namaSekolah || "SMA Islam Ra'iyatul Husnan"}, dengan ini kami mengharapkan kehadiran Bapak/Ibu Orang Tua / Wali Murid pada:
                      </p>

                      <div className="my-2 p-3 bg-slate-50 border border-slate-300 rounded-lg font-sans text-[11px] space-y-1">
                        <p><strong>Hari / Tanggal :</strong> {meetingDate ? new Date(meetingDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '......................'}</p>
                        <p><strong>Waktu &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:</strong> {meetingTime || '09:00 WIB s/d Selesai'}</p>
                        <p><strong>Tempat &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:</strong> {venue || 'Ruang BK SMA Islam Ra\'iyatul Husnan'}</p>
                        <p><strong>Menghadap &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:</strong> {counselorName} (Guru BK) & Kepala Sekolah</p>
                        <p><strong>Acara / Maksud &nbsp;:</strong> {summonsReason}</p>
                      </div>

                      <p>
                        {specialNote}
                      </p>
                      <p>
                        Demikian surat pemanggilan ini kami sampaikan. Atas perhatian, kerja sama, dan kehadiran Bapak/Ibu, kami sampaikan terima kasih yang sebesar-besarnya.
                      </p>
                      <p><em>Wassalamu'alaikum Warahmatullahi Wabarakatuh.</em></p>
                    </div>

                    {/* Tanda Tangan Resmi (TANPA NIP!) */}
                    <div className="pt-6 grid grid-cols-2 text-center text-[11px]">
                      <div>
                        <p>Mengetahui,</p>
                        <p className="font-bold">Kepala {schoolSettings?.namaSekolah || "SMA Islam Ra'iyatul Husnan"}</p>
                        <div className="h-16"></div>
                        <p className="font-bold underline">{schoolSettings?.namaKepalaSekolah || "SAIFURRAHMAN, SH"}</p>
                        <p className="text-[10px] text-slate-500 font-sans font-medium">Kepala Sekolah</p>
                      </div>

                      <div>
                        <p>Konselor Sekolah,</p>
                        <p className="font-bold">Guru Bimbingan Konseling (BK)</p>
                        <div className="h-16"></div>
                        <p className="font-bold underline">{counselorName}</p>
                        <p className="text-[10px] text-slate-500 font-sans font-medium">Guru / Konselor BK</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TEMPLATE B: SURAT PERNYATAAN / PERJANJIAN SISWA */}
                {selectedType === 'pernyataan_siswa' && (
                  <div className="space-y-3.5 leading-relaxed">
                    {/* Judul Surat di Tengah */}
                    <div className="text-center pt-1 space-y-0.5">
                      <h3 className="font-bold text-sm uppercase underline tracking-wider">
                        SURAT PERNYATAAN / PERJANJIAN SISWA
                      </h3>
                      <p className="text-[11px] font-sans font-bold text-slate-600">
                        Nomor: {letterNumber || '421.3/SP-SISWA/BK-RH/.../2026'} • Klasifikasi: {spLevel}
                      </p>
                    </div>

                    {/* Pengantar & Identitas Siswa */}
                    <div className="text-[11px] space-y-1.5 pt-1">
                      <p>Yang bertanda tangan di bawah ini:</p>

                      <div className="pl-4 font-sans space-y-1 text-[11px]">
                        <p>Nama Lengkap &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: <strong>{selectedStudent?.name || '...................................................'}</strong></p>
                        <p>NISN &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {selectedStudent?.nisn || '...........................'}</p>
                        <p>Kelas / Jurusan &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {selectedStudent?.className || '...........................'}</p>
                        <p>Nama Orang Tua/Wali : {parentName || selectedStudent?.parentName || '...................................................'}</p>
                        <p>Alamat / Domisili &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {selectedStudent?.address || 'Kec. Wringin, Kab. Bondowoso'}</p>
                      </div>
                    </div>

                    {/* Pernyataan & Pelanggaran */}
                    <div className="text-[11px] space-y-2 pt-1 text-justify">
                      <p>
                        Dengan ini menyatakan dengan sesungguhnya di hadapan Guru BK, Kepala Sekolah, dan Orang Tua/Wali Murid bahwa saya mengakui telah melakukan pelanggaran tata tertib sekolah, yaitu:
                      </p>
                      <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-sans italic text-[11px]">
                        "{violationDescription}"
                      </div>

                      <p>
                        Atas perbuatan tersebut, saya menyatakan penyesalan yang mendalam dan <strong>BERJANJI DENGAN SUNGGUH-SUNGGUH</strong> untuk:
                      </p>

                      {/* Butir-butir komitmen */}
                      <ol className="list-decimal pl-6 space-y-1 font-sans text-[11px]">
                        {statementCommitments.map((cmt, idx) => (
                          <li key={idx} className="leading-tight">{cmt}</li>
                        ))}
                      </ol>

                      <p>
                        Surat pernyataan ini saya buat dalam keadaan sadar, sehat jasmani dan rohani, serta tanpa ada paksaan dari pihak manapun.
                      </p>
                    </div>

                    {/* Tanggal & Tempat */}
                    <div className="text-right text-[11px] pt-2">
                      <p>
                        {schoolSettings?.kabupatenKota || "Bondowoso"}, {new Date(letterDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    </div>

                    {/* Tanda Tangan 4 Pihak (TANPA NIP!) */}
                    <div className="pt-2 grid grid-cols-2 gap-y-6 text-center text-[11px]">
                      <div>
                        <p>Orang Tua / Wali Murid,</p>
                        <div className="h-16"></div>
                        <p className="font-bold underline">{parentName || selectedStudent?.parentName || '( ................................... )'}</p>
                      </div>

                      <div>
                        <p>Yang Membuat Pernyataan (Siswa),</p>
                        <div className="h-4"></div>
                        <span className="text-[9px] font-sans border border-slate-400 px-1.5 py-0.5 rounded text-slate-500 inline-block mb-1">
                          Materai Rp 10.000
                        </span>
                        <div className="h-6"></div>
                        <p className="font-bold underline">{selectedStudent?.name || '( ................................... )'}</p>
                        <p className="text-[10px] text-slate-500 font-sans">NISN: {selectedStudent?.nisn || '-'}</p>
                      </div>

                      <div>
                        <p>Mengetahui,</p>
                        <p className="font-bold">Kepala {schoolSettings?.namaSekolah || "SMA Islam Ra'iyatul Husnan"}</p>
                        <div className="h-14"></div>
                        <p className="font-bold underline">{schoolSettings?.namaKepalaSekolah || "SAIFURRAHMAN, SH"}</p>
                        <p className="text-[10px] text-slate-500 font-sans">Kepala Sekolah</p>
                      </div>

                      <div>
                        <p>Konselor Pembimbing,</p>
                        <p className="font-bold">Guru Bimbingan Konseling (BK)</p>
                        <div className="h-14"></div>
                        <p className="font-bold underline">{counselorName}</p>
                        <p className="text-[10px] text-slate-500 font-sans">Guru / Konselor BK</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TEMPLATE C: SURAT PEMBERITAHUAN TERHADAP YAYASAN TENTANG PELANGGARAN SISWA */}
                {selectedType === 'pemberitahuan_yayasan' && (
                  <div className="space-y-3.5 leading-relaxed">
                    {/* Header Nomor & Tanggal */}
                    <div className="flex justify-between items-start text-[11px] pt-1">
                      <div className="space-y-0.5">
                        <p>Nomor : <strong>{letterNumber || '421.3/BK-YAYASAN/.../2026'}</strong></p>
                        <p>Sifat &nbsp;&nbsp;: Penting / Rahasia</p>
                        <p>Lamp. &nbsp;: 1 (Satu) Berkas Rekapitulasi</p>
                        <p>Perihal : <strong>PEMBERITAHUAN PELANGGARAN SISWA KEPADA YAYASAN</strong></p>
                      </div>
                      <div className="text-right">
                        <p>
                          {schoolSettings?.kabupatenKota || "Bondowoso"}, {new Date(letterDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                      </div>
                    </div>

                    {/* Tujuan Surat ke Yayasan */}
                    <div className="pt-2 text-[11px] space-y-0.5">
                      <p>Kepada Yth.</p>
                      <p className="font-bold">{foundationBoardTitle || "Ketua Yayasan Ra'iyatul Husnan"}</p>
                      <p>Dewan Pembina / Pengurus {schoolSettings?.naunganYayasan || "Yayasan Ra'iyatul Husnan"}</p>
                      <p>Di Tempat</p>
                    </div>

                    {/* Isi Surat Laporan Eskalasi */}
                    <div className="text-justify text-[11px] space-y-2 pt-1 leading-normal">
                      <p><em>Assalamu'alaikum Warahmatullahi Wabarakatuh,</em></p>
                      <p>
                        Semoga Allah SWT senantiasa melimpahkan hidayah dan taufiq-Nya kepada segenap jajaran Pengurus {schoolSettings?.naunganYayasan || "Yayasan Ra'iyatul Husnan"} dalam membimbing dan memajukan lembaga pendidikan Islam ini.
                      </p>
                      <p>
                        Bersama ini kami dari Layanan Bimbingan dan Konseling (BK) {schoolSettings?.namaSekolah || "SMA Islam Ra'iyatul Husnan"} menyampaikan laporan dan pemberitahuan resmi mengenai pelanggaran disiplin siswa:
                      </p>

                      <div className="pl-4 font-sans text-[11px] space-y-0.5 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                        <p>Nama Siswa &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: <strong>{selectedStudent?.name || '...................................................'}</strong></p>
                        <p>NISN &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {selectedStudent?.nisn || '...........................'}</p>
                        <p>Kelas / Jurusan &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: {selectedStudent?.className || '...........................'}</p>
                        <p>Nama Orang Tua/Wali : {parentName || selectedStudent?.parentName || '...................................................'}</p>
                      </div>

                      <p><strong>1. Uraian & Kronologi Pelanggaran:</strong></p>
                      <div className="pl-3 text-[11px] text-slate-800 font-sans">
                        {foundationViolationsSummary}
                      </div>

                      <p><strong>2. Langkah Pembinaan yang Telah Dilaksanakan Sekolah:</strong></p>
                      <div className="pl-3 text-[11px] text-slate-800 whitespace-pre-line font-sans">
                        {foundationActionsTaken}
                      </div>

                      <p><strong>3. Rekomendasi Tindak Lanjut untuk Pengurus Yayasan:</strong></p>
                      <div className="pl-3 text-[11px] text-slate-800 font-sans font-medium">
                        {foundationRecommendedSanction}
                      </div>

                      <p>
                        {foundationNotesToBoard}
                      </p>

                      <p>
                        Demikian laporan pemberitahuan ini kami sampaikan untuk menjadi maklum dan bahan pertimbangan bersama. Atas petunjuk, perhatian, dan bimbingan Pengurus Yayasan, kami ucapkan terima kasih.
                      </p>
                      <p><em>Wassalamu'alaikum Warahmatullahi Wabarakatuh.</em></p>
                    </div>

                    {/* Tanda Tangan Resmi (TANPA NIP!) */}
                    <div className="pt-6 grid grid-cols-2 text-center text-[11px]">
                      <div>
                        <p>Mengetahui & Menyetujui,</p>
                        <p className="font-bold">Kepala {schoolSettings?.namaSekolah || "SMA Islam Ra'iyatul Husnan"}</p>
                        <div className="h-16"></div>
                        <p className="font-bold underline">{schoolSettings?.namaKepalaSekolah || "SAIFURRAHMAN, SH"}</p>
                        <p className="text-[10px] text-slate-500 font-sans">Kepala Sekolah</p>
                      </div>

                      <div>
                        <p>Pelapor,</p>
                        <p className="font-bold">Guru Bimbingan Konseling (BK)</p>
                        <div className="h-16"></div>
                        <p className="font-bold underline">{counselorName}</p>
                        <p className="text-[10px] text-slate-500 font-sans">Guru / Konselor BK</p>
                      </div>
                    </div>

                    {/* Tembusan */}
                    <div className="pt-4 border-t border-slate-200 text-[10px] font-sans text-slate-500 space-y-0.5">
                      <p><strong>Tembusan Yth:</strong></p>
                      <p>1. Ketua Yayasan Ra'iyatul Husnan</p>
                      <p>2. Komite Sekolah SMA Islam Ra'iyatul Husnan</p>
                      <p>3. Arsip Layanan Bimbingan Konseling</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: ARSIP SURAT DITERBITKAN */}
      {navTab === 'archive' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <ScrollText className="w-5 h-5 text-teal-700" />
                Arsip & Riwayat Surat Layanan BK
              </h3>
              <p className="text-xs text-slate-500">
                Daftar seluruh surat panggilan ortu, pernyataan siswa, dan laporan yayasan yang telah diterbitkan sistem.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadLettersArchive}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition-colors cursor-pointer"
                title="Refresh Arsip"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingLetters ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={handleExportArchiveExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" /> Export Excel
              </button>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={archiveTypeFilter}
                onChange={(e) => setArchiveTypeFilter(e.target.value as any)}
                className="p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700"
              >
                <option value="ALL">Semua Jenis Surat</option>
                <option value="panggilan_ortu">Surat Panggilan Ortu</option>
                <option value="pernyataan_siswa">Surat Pernyataan Siswa</option>
                <option value="pemberitahuan_yayasan">Pemberitahuan Yayasan</option>
              </select>

              <select
                value={archiveClassFilter}
                onChange={(e) => setArchiveClassFilter(e.target.value)}
                className="p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700"
              >
                <option value="ALL">Semua Kelas</option>
                {classes.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-64">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama, NISN, no surat..."
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
          </div>

          {/* Table of Letters */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Nomor & Tanggal</th>
                  <th className="p-3.5">Jenis Surat</th>
                  <th className="p-3.5">Siswa Terkait</th>
                  <th className="p-3.5">Perihal / Alasan</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredArchive.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Tidak ada arsip surat yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredArchive.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5">
                        <p className="font-mono font-bold text-slate-900">{item.letterNumber}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{item.date}</p>
                      </td>
                      <td className="p-3.5">
                        {item.type === 'panggilan_ortu' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-lg">
                            <Mail className="w-3 h-3 text-teal-600" /> Panggilan Ortu
                          </span>
                        )}
                        {item.type === 'pernyataan_siswa' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                            <FileText className="w-3 h-3 text-amber-600" /> Pernyataan Siswa ({item.spLevel || 'SP-1'})
                          </span>
                        )}
                        {item.type === 'pemberitahuan_yayasan' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
                            <Building2 className="w-3 h-3 text-rose-600" /> Laporan Yayasan
                          </span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <p className="font-bold text-slate-900">{item.studentName}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.className} • NISN: {item.nisn}
                        </p>
                      </td>
                      <td className="p-3.5 max-w-xs">
                        <p className="text-slate-700 text-xs line-clamp-2">
                          {item.reason || item.foundationNotificationDetails?.violationsSummary || '-'}
                        </p>
                      </td>
                      <td className="p-3.5">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          {item.status || 'Diterbitkan'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleEditLetter(item)}
                            className="p-1.5 bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700 rounded-lg transition-colors cursor-pointer"
                            title="Buka & Cetak Ulang"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEditLetter(item)}
                            className="p-1.5 bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-700 rounded-lg transition-colors cursor-pointer"
                            title="Edit Surat"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteLetter(item.id, item.letterNumber)}
                            className="p-1.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 rounded-lg transition-colors cursor-pointer"
                            title="Hapus dari Arsip"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 3: SISWA PERLU SURAT SEGERA (QUICK ACTIONS) */}
      {navTab === 'quick_action' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-600" />
                Daftar Siswa Butuh Penanganan Administrasi Segera
              </h3>
              <p className="text-xs text-slate-500">
                Siswa dengan akumulasi Alpa tinggi (&ge;2 hari) atau catatan konseling kritis yang memerlukan penerbitan surat resmi.
              </p>
            </div>
            <span className="text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 px-3 py-1 rounded-full">
              {highRiskStudents.length} Siswa Terdeteksi
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {highRiskStudents.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-400">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                <p className="font-bold text-slate-700 text-sm">Tidak ada siswa berisiko tinggi saat ini.</p>
                <p className="text-xs text-slate-400 mt-0.5">Semua kehadiran siswa dalam batas kedisiplinan yang baik.</p>
              </div>
            ) : (
              highRiskStudents.map(({ student, alpa, totalAbsent, riskLevel, lettersCount }) => (
                <div
                  key={student.id}
                  className="bg-slate-50 hover:bg-slate-100/80 transition-all border border-slate-200 rounded-2xl p-4.5 space-y-3"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900">{student.name}</h4>
                      <p className="text-[11px] text-slate-500">
                        {student.className} • NISN: {student.nisn}
                      </p>
                    </div>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      riskLevel === 'HIGH' ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}>
                      {riskLevel === 'HIGH' ? 'Kritis' : 'Perlu Perhatian'}
                    </span>
                  </div>

                  <div className="p-2.5 bg-white rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between text-slate-700">
                      <span>Total Alpa:</span>
                      <strong className="text-rose-600 font-black">{alpa} Hari</strong>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Total Absen:</span>
                      <span className="font-bold">{totalAbsent} Hari</span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Arsip Surat Diterbitkan:</span>
                      <span className="font-bold text-teal-800">{lettersCount} Surat</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[10px] font-extrabold uppercase text-slate-500">Tindakan Cepat 1-Klik:</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        onClick={() => handleTriggerQuickAction(student, 'panggilan_ortu')}
                        className="py-1.5 px-2 bg-teal-800 hover:bg-teal-900 text-white rounded-lg text-[10px] font-bold text-center cursor-pointer transition-colors"
                        title="Buat Surat Panggilan Orang Tua"
                      >
                        📞 Panggilan
                      </button>
                      <button
                        onClick={() => handleTriggerQuickAction(student, 'pernyataan_siswa')}
                        className="py-1.5 px-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-[10px] font-black text-center cursor-pointer transition-colors"
                        title="Buat Surat Pernyataan / Perjanjian"
                      >
                        📝 Perjanjian
                      </button>
                      <button
                        onClick={() => handleTriggerQuickAction(student, 'pemberitahuan_yayasan')}
                        className="py-1.5 px-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-[10px] font-bold text-center cursor-pointer transition-colors"
                        title="Laporkan ke Pengurus Yayasan"
                      >
                        🏛️ Yayasan
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
