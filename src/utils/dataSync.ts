import { ClassRoom, Student, Teacher } from '../types';

export function normalizeClassName(name: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/^kelas\s+/i, '')
    .replace(/^kls\s+/i, '')
    .replace(/\b10\b/g, 'x')
    .replace(/\b11\b/g, 'xi')
    .replace(/\b12\b/g, 'xii')
    .replace(/[^a-z0-9]/g, '');
}

export function findMatchingClass(
  className?: string,
  classId?: string,
  classes: ClassRoom[] = []
): ClassRoom | undefined {
  if (!classes || classes.length === 0) return undefined;

  const raw = className ? className.trim() : '';
  const rawLower = raw.toLowerCase();
  const norm = raw ? normalizeClassName(raw) : '';

  // 1. Check if classId matches
  if (classId) {
    const foundById = classes.find(c => c.id === classId);
    if (foundById) {
      if (!raw) return foundById;
      // If className matches foundById, return it
      if (foundById.name.trim().toLowerCase() === rawLower || (norm && normalizeClassName(foundById.name) === norm)) {
        return foundById;
      }
      // If className explicitly matches a different class, the user/admin likely changed className
      const classByName = classes.find(c => c.name.trim().toLowerCase() === rawLower || (norm && normalizeClassName(c.name) === norm));
      if (classByName) return classByName;
      return foundById;
    }
  }

  if (!raw) return undefined;

  // 2. Exact match (case-insensitive & trimmed)
  const exact = classes.find(c => c.name.trim().toLowerCase() === rawLower);
  if (exact) return exact;

  // 3. Normalized match (ignoring 'Kelas' prefix, spaces, 10 vs X, etc.)
  if (norm) {
    const normMatch = classes.find(c => normalizeClassName(c.name) === norm);
    if (normMatch) return normMatch;
  }

  // 4. Substring match
  if (norm.length >= 3) {
    const containsMatch = classes.find(c => {
      const cNorm = normalizeClassName(c.name);
      return (cNorm && (cNorm.includes(norm) || norm.includes(cNorm)));
    });
    if (containsMatch) return containsMatch;
  }

  return undefined;
}

export function inferGradeLevel(className: string): 'X' | 'XI' | 'XII' {
  const norm = normalizeClassName(className);
  if (norm.startsWith('xii') || norm.includes('12')) return 'XII';
  if (norm.startsWith('xi') || norm.includes('11')) return 'XI';
  return 'X';
}

/**
 * Automatically connects & synchronizes student data with class data bidirectionally.
 * - Ensures every student's classId and className are matched to a valid ClassRoom.
 * - Auto-creates class if a student has a specific className that does not exist yet.
 * - Recalculates studentCount for each class based on actual connected students.
 * - Syncs teachers' assignedClassId and assignedClassName.
 */
export function normalizeGradeLevel(gradeLevel?: string, className?: string): 'X' | 'XI' | 'XII' {
  const g = String(gradeLevel || '').trim().toUpperCase();
  if (g === 'X' || g === '10' || g === 'KELAS X' || g === 'KELAS 10') return 'X';
  if (g === 'XI' || g === '11' || g === 'KELAS XI' || g === 'KELAS 11') return 'XI';
  if (g === 'XII' || g === '12' || g === 'KELAS XII' || g === 'KELAS 12') return 'XII';
  if (className) return inferGradeLevel(className);
  return 'X';
}

export const MOCK_DEMO_TEACHER_IDS = new Set([
  'tch-1',
  'tch-2',
  'tch-3',
  'tch-4',
  'tch-5',
  'tch-bk'
]);

export const MOCK_DEMO_STUDENT_IDS = new Set(
  Array.from({ length: 15 }, (_, i) => `std-${i + 1}`)
);

export const MOCK_DEMO_STUDENT_NISNS = new Set(
  Array.from({ length: 15 }, (_, i) => `00612345${String(i + 1).padStart(2, '0')}`)
);

export const MOCK_DEMO_BK_NOTE_IDS = new Set(['bk-1', 'bk-2']);
export const MOCK_DEMO_BK_LETTER_IDS = new Set(['ltr-1', 'ltr-2', 'ltr-3']);
export const MOCK_DEMO_WALI_REFERRAL_IDS = new Set(['ref-1', 'ref-2']);
export const MOCK_DEMO_BK_40_IDS = new Set(['mon-1']);
export const MOCK_DEMO_KBM_JOURNAL_IDS = new Set([
  'kbm-jrn-1',
  'kbm-jrn-2',
  'kbm-jrn-3',
  'kbm-jrn-4',
  'kbm-jrn-5',
  'kbm-jrn-6',
  'kbm-jrn-7'
]);

export function isMockDemoStudent(student: { id?: string; nisn?: string }): boolean {
  const id = String(student?.id || '').trim();
  const nisn = String(student?.nisn || '').trim();
  return (Boolean(id) && MOCK_DEMO_STUDENT_IDS.has(id)) || (Boolean(nisn) && MOCK_DEMO_STUDENT_NISNS.has(nisn));
}

export function isMockDemoAttendanceRecord(record: { id?: string; studentId?: string; nisn?: string }): boolean {
  const id = String(record?.id || '').trim();
  const studentId = String(record?.studentId || '').trim();
  const nisn = String(record?.nisn || '').trim();
  if (studentId && MOCK_DEMO_STUDENT_IDS.has(studentId)) return true;
  if (nisn && MOCK_DEMO_STUDENT_NISNS.has(nisn)) return true;
  if (id && /^att-.*-00612345(0[1-9]|1[0-5])$/.test(id)) return true;
  return false;
}

export function syncClassesAndStudentsData(
  classes: ClassRoom[],
  students: Student[],
  teachers: Teacher[] = []
): { classes: ClassRoom[]; students: Student[]; teachers: Teacher[] } {
  const rawTeachers = teachers ? [...teachers] : [];
  const hasRealTeachers = rawTeachers.some(t => t.id && !MOCK_DEMO_TEACHER_IDS.has(t.id));
  const filteredTeachers = hasRealTeachers
    ? rawTeachers.filter(t => !MOCK_DEMO_TEACHER_IDS.has(t.id))
    : rawTeachers;

  let currentClasses = (classes ? [...classes] : []).map(cls => {
    if (hasRealTeachers && cls.teacherId && MOCK_DEMO_TEACHER_IDS.has(cls.teacherId)) {
      return {
        ...cls,
        teacherId: undefined,
        teacherName: undefined
      };
    }
    return cls;
  });

  const rawStudents = students ? [...students] : [];
  const hasRealStudents = rawStudents.some(s => !isMockDemoStudent(s));
  const currentStudents = hasRealStudents
    ? rawStudents.filter(s => !isMockDemoStudent(s))
    : rawStudents;

  const teacherById = new Map<string, Teacher>();
  filteredTeachers.forEach(t => {
    if (t.id) teacherById.set(t.id, t);
  });

  // 1. Sync Students with Classes
  const syncedStudents: Student[] = currentStudents.map(student => {
    let matchedClass = findMatchingClass(student.className, student.classId, currentClasses);

    // If student has a specific non-empty className that does not exist in currentClasses, auto-create it!
    if (!matchedClass && student.className && student.className.trim()) {
      const cleanClassName = student.className.trim();
      const gradeLevel = inferGradeLevel(cleanClassName);
      const newClass: ClassRoom = {
        id: `cls-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: cleanClassName,
        gradeLevel: gradeLevel,
        studentCount: 0
      };
      currentClasses.push(newClass);
      matchedClass = newClass;
    }

    // Fallback: assign to the first available class if unassigned and no className specified
    if (!matchedClass && currentClasses.length > 0) {
      matchedClass = currentClasses[0];
    }

    if (matchedClass) {
      return {
        ...student,
        classId: matchedClass.id,
        className: matchedClass.name
      };
    }

    return student;
  });

  // 2. Sync Classes with Student Count, Normalized GradeLevel & Authoritative Teacher Info
  const syncedClasses: ClassRoom[] = currentClasses.map(cls => {
    const connectedCount = syncedStudents.filter(
      s => s.classId === cls.id || (cls.name && s.className && s.className.trim().toLowerCase() === cls.name.trim().toLowerCase())
    ).length;

    let updatedTeacherName = cls.teacherName;
    let updatedTeacherId = cls.teacherId;

    if (cls.teacherId && teacherById.has(cls.teacherId)) {
      updatedTeacherName = teacherById.get(cls.teacherId)!.name;
    } else if (cls.teacherId && filteredTeachers.length > 0 && !teacherById.has(cls.teacherId)) {
      updatedTeacherId = undefined;
      updatedTeacherName = undefined;
    } else if (!cls.teacherId && cls.teacherName) {
      const foundTeacher = filteredTeachers.find(
        t => t.name.trim().toLowerCase() === cls.teacherName?.trim().toLowerCase()
      );
      if (foundTeacher) {
        updatedTeacherId = foundTeacher.id;
        updatedTeacherName = foundTeacher.name;
      }
    }

    return {
      ...cls,
      gradeLevel: normalizeGradeLevel(cls.gradeLevel, cls.name),
      studentCount: connectedCount,
      teacherId: updatedTeacherId,
      teacherName: updatedTeacherName
    };
  });

  // Map authoritative class -> teacher relationships
  const authoritativeClassByTeacherId = new Map<string, ClassRoom>();
  syncedClasses.forEach(c => {
    if (c.teacherId && !authoritativeClassByTeacherId.has(c.teacherId)) {
      authoritativeClassByTeacherId.set(c.teacherId, c);
    }
  });

  // 3. Sync Teachers with Assigned Class Info (enforce 1-to-1 integrity)
  const syncedTeachers: Teacher[] = filteredTeachers.map(teacher => {
    const authClass = authoritativeClassByTeacherId.get(teacher.id);
    if (authClass) {
      return {
        ...teacher,
        assignedClassId: authClass.id,
        assignedClassName: authClass.name
      };
    }

    let assignedClass = findMatchingClass(teacher.assignedClassName, teacher.assignedClassId, syncedClasses);
    if (assignedClass) {
      // If another teacher is already assigned as authoritative Wali Kelas for this class,
      // clear the stale duplicate link on this teacher.
      if (assignedClass.teacherId && assignedClass.teacherId !== teacher.id) {
        return {
          ...teacher,
          assignedClassId: undefined,
          assignedClassName: undefined
        };
      }
      return {
        ...teacher,
        assignedClassId: assignedClass.id,
        assignedClassName: assignedClass.name
      };
    }

    if (teacher.assignedClassId || teacher.assignedClassName) {
      return {
        ...teacher,
        assignedClassId: undefined,
        assignedClassName: undefined
      };
    }

    return teacher;
  });

  // 4. Ensure strictly unique IDs across all students to fix React duplicate key errors
  const seenStudentIds = new Set<string>();
  const uniqueStudents = syncedStudents.map((st, i) => {
    if (!st.id || seenStudentIds.has(st.id)) {
      const freshId = `std-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 7)}`;
      seenStudentIds.add(freshId);
      return { ...st, id: freshId };
    }
    seenStudentIds.add(st.id);
    return st;
  });

  return {
    classes: syncedClasses,
    students: uniqueStudents,
    teachers: syncedTeachers
  };
}

