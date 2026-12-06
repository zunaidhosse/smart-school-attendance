import {
  AttendanceRecord,
  AttendanceStatus,
  INSTITUTION_TYPES,
  InstitutionPublic,
  InstitutionType,
  StudentRecord,
  getSectionsForClass,
} from '../shared/institutionConfig';

interface LocalInstitution extends InstitutionPublic {
  passwordHash: string;
  passwordSalt: string;
  qrSecret: string;
}

interface LocalStudent extends Omit<StudentRecord, 'qrPayload'> {}

interface LocalDatabase {
  institutions: LocalInstitution[];
  students: LocalStudent[];
  attendance: AttendanceRecord[];
  activeInstitutionId: string | null;
}

const STORAGE_KEY = 'hajira_ai_static_db_v1';

function randomHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeQrHmac(
  qrSecret: string,
  institutionId: string,
  studentId: string,
  studentCode: number,
  roll: string
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(qrSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    'HMAC',
    key,
    enc.encode(`${institutionId}:${studentId}:${studentCode}:${roll}`)
  );
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16)
    .toUpperCase();
}

async function buildStudentQrPayload(
  inst: LocalInstitution,
  student: LocalStudent
): Promise<string> {
  const sig = await computeQrHmac(
    inst.qrSecret,
    inst.id,
    student.id,
    student.studentCode,
    student.roll
  );
  return [
    'হাজিরা এআই আইডি কার্ড',
    `প্রতিষ্ঠান: ${inst.name}`,
    `নাম: ${student.name}`,
    `শ্রেণি: ${student.className} (${student.section})`,
    `রোল: ${student.roll} | আইডি: ${student.studentCode}`,
    `HAJIRA1|${inst.id}|${student.studentCode}|${student.roll}|${sig}`,
  ].join('\n');
}

function getLocalTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function determineStatusFromCutoff(timeHHMM: string, cutoffHHMM: string): 'present' | 'late' {
  return timeHHMM > cutoffHHMM ? 'late' : 'present';
}

function toPublicInstitution(inst: LocalInstitution): InstitutionPublic {
  return {
    id: inst.id,
    name: inst.name,
    type: inst.type,
    address: inst.address,
    eiin: inst.eiin,
    mobile: inst.mobile,
    logoDataUrl: inst.logoDataUrl,
    motto: inst.motto,
    email: inst.email,
    website: inst.website,
    academicSession: inst.academicSession,
    principalSignatureDataUrl: inst.principalSignatureDataUrl,
    lateCutoffTime: inst.lateCutoffTime,
    voiceEnabled: inst.voiceEnabled,
    createdAt: inst.createdAt,
  };
}

async function toPublicStudent(
  inst: LocalInstitution,
  student: LocalStudent
): Promise<StudentRecord> {
  return {
    ...student,
    qrPayload: await buildStudentQrPayload(inst, student),
  };
}

function buildSeedDatabase(): LocalDatabase {
  const demoId = 'inst_junaid_demo';
  const demoInst: LocalInstitution = {
    id: demoId,
    name: 'জুনায়েদ মাধ্যমিক বিদ্যালয়',
    type: 'school',
    address: 'বরিশাল ভোলা',
    eiin: '',
    mobile: '+9660581991368',
    lateCutoffTime: '08:30',
    voiceEnabled: true,
    createdAt: new Date().toISOString(),
    passwordHash: randomHex(32),
    passwordSalt: randomHex(16),
    qrSecret: randomHex(32),
  };

  const students: LocalStudent[] = [
    {
      id: 'stu_101',
      institutionId: demoId,
      studentCode: 101,
      name: 'আরিফ হোসেন',
      className: '৬ষ্ঠ',
      section: 'সাধারণ',
      roll: '1',
      guardianMobile: '01711000101',
      avatarVariant: 'boy',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_102',
      institutionId: demoId,
      studentCode: 102,
      name: 'সুমাইয়া আক্তার',
      className: '৬ষ্ঠ',
      section: 'সাধারণ',
      roll: '2',
      guardianMobile: '01711000102',
      avatarVariant: 'girl',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_103',
      institutionId: demoId,
      studentCode: 103,
      name: 'রাকিব হাসান',
      className: '৭ম',
      section: 'সাধারণ',
      roll: '3',
      guardianMobile: '01711000103',
      avatarVariant: 'boy',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_104',
      institutionId: demoId,
      studentCode: 104,
      name: 'নুসরাত জাহান',
      className: '৭ম',
      section: 'সাধারণ',
      roll: '4',
      guardianMobile: '01711000104',
      avatarVariant: 'girl',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_105',
      institutionId: demoId,
      studentCode: 105,
      name: 'তানভীর আহমেদ',
      className: '৮ম',
      section: 'সাধারণ',
      roll: '5',
      guardianMobile: '01711000105',
      avatarVariant: 'boy',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_106',
      institutionId: demoId,
      studentCode: 106,
      name: 'মিম আক্তার',
      className: '৮ম',
      section: 'সাধারণ',
      roll: '6',
      guardianMobile: '01711000106',
      avatarVariant: 'girl',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_107',
      institutionId: demoId,
      studentCode: 107,
      name: 'ফাহিম রহমান',
      className: '৯ম',
      section: 'সাধারণ',
      roll: '7',
      guardianMobile: '01711000107',
      avatarVariant: 'boy',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'stu_108',
      institutionId: demoId,
      studentCode: 108,
      name: 'সাদিয়া ইসলাম',
      className: '১০ম',
      section: 'বিজ্ঞান',
      roll: '8',
      guardianMobile: '01711000108',
      avatarVariant: 'girl',
      createdAt: new Date().toISOString(),
    },
  ];

  const todayStr = getLocalTodayDate();
  const todayDate = new Date(`${todayStr}T08:00:00`);
  const year = todayDate.getFullYear();
  const month = todayDate.getMonth();
  const currentDay = todayDate.getDate();

  const recentDates: string[] = [];
  for (let offset = 4; offset >= 0; offset--) {
    const d = Math.max(1, currentDay - offset);
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (!recentDates.includes(dateStr)) recentDates.push(dateStr);
  }

  const patterns: Record<string, AttendanceStatus[]> = {
    stu_101: ['present', 'present', 'present', 'absent', 'present'],
    stu_102: ['present', 'present', 'present', 'present', 'present'],
    stu_103: ['absent', 'absent', 'present', 'absent', 'late'],
    stu_104: ['present', 'present', 'present', 'present', 'present'],
    stu_105: ['present', 'late', 'present', 'present', 'present'],
    stu_106: ['present', 'absent', 'present', 'absent', 'present'],
    stu_107: ['present', 'present', 'late', 'present', 'late'],
    stu_108: ['present', 'present', 'present', 'present', 'absent'],
  };

  const todayTimes: Record<string, string> = {
    stu_101: '07:42',
    stu_102: '07:48',
    stu_103: '09:14',
    stu_104: '07:55',
    stu_105: '08:02',
    stu_106: '08:11',
    stu_107: '08:47',
    stu_108: '—',
  };

  const attendance: AttendanceRecord[] = [];
  recentDates.forEach((dateStr, idx) => {
    const isLast = idx === recentDates.length - 1;
    for (const stu of students) {
      const seq = patterns[stu.id] || ['present', 'present', 'present', 'present', 'present'];
      const status = seq[idx % seq.length];
      const time = isLast
        ? todayTimes[stu.id] || (status === 'absent' ? '—' : '08:00')
        : status === 'absent'
        ? '—'
        : status === 'late'
        ? '08:52'
        : '07:50';

      attendance.push({
        id: `att_${dateStr}_${stu.id}`,
        institutionId: demoId,
        studentId: stu.id,
        date: dateStr,
        status,
        time,
        method: status === 'absent' ? 'manual' : 'qr',
        updatedAt: new Date().toISOString(),
      });
    }
  });

  return {
    institutions: [demoInst],
    students,
    attendance,
    activeInstitutionId: null,
  };
}

function loadDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (Array.isArray(parsed.institutions) && Array.isArray(parsed.students)) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const seeded = buildSeedDatabase();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: LocalDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function throwApiError(message: string, status = 400, forged = false): never {
  const err = new Error(message) as Error & { status?: number; forged?: boolean };
  err.status = status;
  err.forged = forged;
  throw err;
}

function getAuthedInstitution(db: LocalDatabase): LocalInstitution {
  if (!db.activeInstitutionId) {
    throwApiError('লগইন প্রয়োজন।', 401);
  }
  const inst = db.institutions.find((i) => i.id === db.activeInstitutionId);
  if (!inst) {
    throwApiError('সেশন মেয়াদোত্তীর্ণ হয়েছে।', 401);
  }
  return inst;
}

function upsertAttendance(
  db: LocalDatabase,
  institutionId: string,
  studentId: string,
  date: string,
  status: AttendanceStatus,
  time: string,
  method: 'qr' | 'face' | 'manual',
  note?: string
): AttendanceRecord {
  const existingIdx = db.attendance.findIndex(
    (a) => a.institutionId === institutionId && a.studentId === studentId && a.date === date
  );
  const cleanNote = typeof note === 'string' && note.trim() ? note.trim().slice(0, 140) : undefined;
  const record: AttendanceRecord = {
    id: `att_${date}_${studentId}`,
    institutionId,
    studentId,
    date,
    status,
    time,
    method,
    ...(cleanNote ? { note: cleanNote } : {}),
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    db.attendance[existingIdx] = record;
  } else {
    db.attendance.push(record);
  }
  saveDb(db);
  return record;
}

export async function handleLocalApi<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const parsedUrl = new URL(url, 'https://hajira.local');
  const pathname = parsedUrl.pathname;
  const body =
    typeof options.body === 'string' && options.body ? JSON.parse(options.body) : {};

  const db = loadDb();

  if (pathname === '/api/auth/me' && method === 'GET') {
    const inst = db.activeInstitutionId
      ? db.institutions.find((i) => i.id === db.activeInstitutionId)
      : undefined;
    return { institution: inst ? toPublicInstitution(inst) : null } as T;
  }

  if (pathname === '/api/auth/demo' && method === 'POST') {
    const demo = db.institutions.find((i) => i.id === 'inst_junaid_demo') || db.institutions[0];
    db.activeInstitutionId = demo.id;
    saveDb(db);
    return { institution: toPublicInstitution(demo), token: 'local-static-session' } as T;
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    db.activeInstitutionId = null;
    saveDb(db);
    return { ok: true } as T;
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const type: InstitutionType = INSTITUTION_TYPES[body.type as InstitutionType]
      ? (body.type as InstitutionType)
      : 'school';
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const eiin = typeof body.eiin === 'string' ? body.eiin.trim() : '';
    const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const logoDataUrl = typeof body.logoDataUrl === 'string' ? body.logoDataUrl : undefined;

    if (!name || !address || !mobile || !password) {
      throwApiError('প্রতিষ্ঠানের নাম, ঠিকানা, মোবাইল ও পাসওয়ার্ড আবশ্যক।', 400);
    }
    if (!/^\+?[0-9]{6,18}$/.test(mobile)) {
      throwApiError('সঠিক মোবাইল নম্বর দিন (যেমন 017xxxxxxxx)।', 400);
    }
    if (password.length < 6) {
      throwApiError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 400);
    }
    if (db.institutions.some((i) => i.mobile === mobile)) {
      throwApiError('এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।', 409);
    }

    const salt = randomHex(16);
    const passwordHash = await sha256Hex(`${salt}:${password}`);
    const newInst: LocalInstitution = {
      id: `inst_${randomHex(6)}`,
      name,
      type,
      address,
      eiin,
      mobile,
      logoDataUrl,
      lateCutoffTime: '08:30',
      voiceEnabled: true,
      createdAt: new Date().toISOString(),
      passwordHash,
      passwordSalt: salt,
      qrSecret: randomHex(32),
    };
    db.institutions.push(newInst);
    db.activeInstitutionId = newInst.id;
    saveDb(db);
    return { institution: toPublicInstitution(newInst), token: 'local-static-session' } as T;
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const inst = db.institutions.find((i) => i.mobile === mobile);
    if (!inst) {
      throwApiError('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }
    const candidate = await sha256Hex(`${inst.passwordSalt}:${password}`);
    if (candidate !== inst.passwordHash) {
      throwApiError('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }
    db.activeInstitutionId = inst.id;
    saveDb(db);
    return { institution: toPublicInstitution(inst), token: 'local-static-session' } as T;
  }

  const inst = getAuthedInstitution(db);

  if (pathname === '/api/institution' && method === 'PATCH') {
    if (typeof body.name === 'string' && body.name.trim()) inst.name = body.name.trim();
    if (body.type && INSTITUTION_TYPES[body.type as InstitutionType]) {
      inst.type = body.type as InstitutionType;
    }
    if (typeof body.address === 'string' && body.address.trim()) inst.address = body.address.trim();
    if (typeof body.eiin === 'string') inst.eiin = body.eiin.trim();
    if (typeof body.lateCutoffTime === 'string' && /^\d{2}:\d{2}$/.test(body.lateCutoffTime)) {
      inst.lateCutoffTime = body.lateCutoffTime;
    }
    if (typeof body.voiceEnabled === 'boolean') inst.voiceEnabled = body.voiceEnabled;
    if (body.logoDataUrl === null) inst.logoDataUrl = undefined;
    else if (typeof body.logoDataUrl === 'string') inst.logoDataUrl = body.logoDataUrl;
    if (typeof body.motto === 'string') inst.motto = body.motto.trim() || undefined;
    if (typeof body.email === 'string') inst.email = body.email.trim() || undefined;
    if (typeof body.website === 'string') inst.website = body.website.trim() || undefined;
    if (typeof body.academicSession === 'string') {
      inst.academicSession = body.academicSession.trim() || undefined;
    }
    if (body.principalSignatureDataUrl === null) inst.principalSignatureDataUrl = undefined;
    else if (typeof body.principalSignatureDataUrl === 'string') {
      inst.principalSignatureDataUrl = body.principalSignatureDataUrl;
    }
    saveDb(db);
    return { institution: toPublicInstitution(inst) } as T;
  }

  if (pathname === '/api/institution/backup' && method === 'GET') {
    const students = db.students.filter((s) => s.institutionId === inst.id);
    const attendance = db.attendance.filter((a) => a.institutionId === inst.id);
    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      institution: toPublicInstitution(inst),
      students,
      attendance,
    } as T;
  }

  if (pathname === '/api/institution/restore' && method === 'POST') {
    const rawStudents = Array.isArray(body.students) ? body.students : null;
    const rawAttendance = Array.isArray(body.attendance) ? body.attendance : null;
    if (!rawStudents || !rawAttendance) {
      throwApiError('সঠিক ব্যাকআপ JSON ফাইল দিন।', 400);
    }

    const idMap = new Map<string, string>();
    const restoredStudents: LocalStudent[] = [];
    let fallbackCode = 101;
    for (const s of rawStudents.slice(0, 1000)) {
      if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name.trim()) continue;
      const newId = `stu_${randomHex(6)}`;
      if (typeof s.id === 'string') idMap.set(s.id, newId);
      restoredStudents.push({
        id: newId,
        institutionId: inst.id,
        studentCode: Number(s.studentCode) > 0 ? Number(s.studentCode) : fallbackCode++,
        name: s.name.trim(),
        ...(typeof s.fatherName === 'string' && s.fatherName.trim()
          ? { fatherName: s.fatherName.trim() }
          : {}),
        ...(typeof s.dob === 'string' && s.dob.trim() ? { dob: s.dob.trim() } : {}),
        ...(typeof s.session === 'string' && s.session.trim()
          ? { session: s.session.trim() }
          : {}),
        className:
          typeof s.className === 'string' ? s.className : INSTITUTION_TYPES[inst.type].classes[0],
        section: typeof s.section === 'string' ? s.section : 'সাধারণ',
        roll: typeof s.roll === 'string' || typeof s.roll === 'number' ? String(s.roll) : '1',
        guardianMobile: typeof s.guardianMobile === 'string' ? s.guardianMobile : '01700000000',
        photoDataUrl: typeof s.photoDataUrl === 'string' ? s.photoDataUrl : undefined,
        avatarVariant: s.avatarVariant === 'girl' ? 'girl' : 'boy',
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
      });
    }

    const restoredAttendance: AttendanceRecord[] = [];
    for (const a of rawAttendance.slice(0, 20000)) {
      if (!a || typeof a !== 'object') continue;
      const mappedStudentId = typeof a.studentId === 'string' ? idMap.get(a.studentId) : undefined;
      if (!mappedStudentId) continue;
      const dateStr =
        typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : '';
      const status: AttendanceStatus = ['present', 'late', 'absent', 'leave'].includes(a.status)
        ? a.status
        : 'present';
      if (!dateStr) continue;
      restoredAttendance.push({
        id: `att_${dateStr}_${mappedStudentId}`,
        institutionId: inst.id,
        studentId: mappedStudentId,
        date: dateStr,
        status,
        time: typeof a.time === 'string' ? a.time : '—',
        method: ['qr', 'face', 'manual'].includes(a.method) ? a.method : 'manual',
        note: typeof a.note === 'string' ? a.note.slice(0, 140) : undefined,
        updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : new Date().toISOString(),
      });
    }

    db.students = db.students.filter((s) => s.institutionId !== inst.id).concat(restoredStudents);
    db.attendance = db.attendance
      .filter((a) => a.institutionId !== inst.id)
      .concat(restoredAttendance);
    saveDb(db);
    return {
      studentsCount: restoredStudents.length,
      attendanceCount: restoredAttendance.length,
    } as T;
  }

  if (pathname === '/api/students' && method === 'GET') {
    const instStudents = db.students.filter((s) => s.institutionId === inst.id);
    const students = await Promise.all(instStudents.map((s) => toPublicStudent(inst, s)));
    return { students } as T;
  }

  if (pathname === '/api/students' && method === 'POST') {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const className = typeof body.className === 'string' ? body.className.trim() : '';
    const section = typeof body.section === 'string' ? body.section.trim() : '';
    const roll = typeof body.roll === 'string' || typeof body.roll === 'number' ? String(body.roll).trim() : '';
    const guardianMobile = typeof body.guardianMobile === 'string' ? body.guardianMobile.trim() : '';
    if (!name || !className || !roll || !guardianMobile) {
      throwApiError('নাম, শ্রেণি, রোল ও অভিভাবকের মোবাইল আবশ্যক।', 400);
    }
    const maxCode = db.students
      .filter((s) => s.institutionId === inst.id)
      .reduce((m, s) => Math.max(m, s.studentCode), 100);
    const stu: LocalStudent = {
      id: `stu_${randomHex(6)}`,
      institutionId: inst.id,
      studentCode: maxCode + 1,
      name,
      ...(typeof body.fatherName === 'string' && body.fatherName.trim()
        ? { fatherName: body.fatherName.trim() }
        : {}),
      ...(typeof body.dob === 'string' && body.dob.trim() ? { dob: body.dob.trim() } : {}),
      ...(typeof body.session === 'string' && body.session.trim()
        ? { session: body.session.trim() }
        : {}),
      className,
      section: section || getSectionsForClass(inst.type, className)[0] || 'সাধারণ',
      roll,
      guardianMobile,
      photoDataUrl: typeof body.photoDataUrl === 'string' ? body.photoDataUrl : undefined,
      avatarVariant: body.avatarVariant === 'girl' ? 'girl' : 'boy',
      createdAt: new Date().toISOString(),
    };
    db.students.push(stu);
    saveDb(db);
    return { student: await toPublicStudent(inst, stu) } as T;
  }

  if (pathname === '/api/students/bulk' && method === 'POST') {
    const rows = Array.isArray(body.students) ? body.students : [];
    let nextCode =
      db.students
        .filter((s) => s.institutionId === inst.id)
        .reduce((m, s) => Math.max(m, s.studentCode), 100) + 1;
    const defaultClass = INSTITUTION_TYPES[inst.type]?.classes[0] || '৬ষ্ঠ';
    const added: StudentRecord[] = [];
    for (const row of rows.slice(0, 200)) {
      if (!row || typeof row !== 'object') continue;
      const name = typeof row.name === 'string' ? row.name.trim() : '';
      const roll =
        typeof row.roll === 'string' || typeof row.roll === 'number' ? String(row.roll).trim() : '';
      const guardianMobile =
        typeof row.guardianMobile === 'string' ? row.guardianMobile.trim() : '';
      if (!name || !roll || !guardianMobile) continue;
      const className =
        typeof row.className === 'string' && row.className.trim()
          ? row.className.trim()
          : defaultClass;
      const section =
        typeof row.section === 'string' && row.section.trim()
          ? row.section.trim()
          : getSectionsForClass(inst.type, className)[0] || 'সাধারণ';
      const stu: LocalStudent = {
        id: `stu_${randomHex(6)}`,
        institutionId: inst.id,
        studentCode: nextCode++,
        name,
        ...(typeof row.fatherName === 'string' && row.fatherName.trim()
          ? { fatherName: row.fatherName.trim() }
          : {}),
        ...(typeof row.dob === 'string' && row.dob.trim() ? { dob: row.dob.trim() } : {}),
        ...(typeof row.session === 'string' && row.session.trim()
          ? { session: row.session.trim() }
          : {}),
        className,
        section,
        roll,
        guardianMobile,
        avatarVariant: row.avatarVariant === 'girl' ? 'girl' : 'boy',
        createdAt: new Date().toISOString(),
      };
      db.students.push(stu);
      added.push(await toPublicStudent(inst, stu));
    }
    if (added.length === 0) {
      throwApiError('বৈধ কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।', 400);
    }
    saveDb(db);
    return { addedCount: added.length, students: added } as T;
  }

  if (pathname.startsWith('/api/students/') && method === 'PATCH') {
    const id = pathname.split('/').pop() || '';
    const stu = db.students.find((s) => s.id === id && s.institutionId === inst.id);
    if (!stu) throwApiError('শিক্ষার্থী পাওয়া যায়নি।', 404);
    if (typeof body.name === 'string' && body.name.trim()) stu.name = body.name.trim();
    if (typeof body.fatherName === 'string') stu.fatherName = body.fatherName.trim() || undefined;
    if (typeof body.dob === 'string') stu.dob = body.dob.trim() || undefined;
    if (typeof body.session === 'string') stu.session = body.session.trim() || undefined;
    if (typeof body.className === 'string' && body.className.trim()) stu.className = body.className.trim();
    if (typeof body.section === 'string' && body.section.trim()) stu.section = body.section.trim();
    if (typeof body.roll === 'string' || typeof body.roll === 'number') stu.roll = String(body.roll).trim();
    if (typeof body.guardianMobile === 'string' && body.guardianMobile.trim()) {
      stu.guardianMobile = body.guardianMobile.trim();
    }
    if (body.avatarVariant === 'boy' || body.avatarVariant === 'girl') {
      stu.avatarVariant = body.avatarVariant;
    }
    if (body.photoDataUrl === null) stu.photoDataUrl = undefined;
    else if (typeof body.photoDataUrl === 'string') stu.photoDataUrl = body.photoDataUrl;
    saveDb(db);
    return { student: await toPublicStudent(inst, stu) } as T;
  }

  if (pathname.startsWith('/api/students/') && method === 'DELETE') {
    const id = pathname.split('/').pop() || '';
    const idx = db.students.findIndex((s) => s.id === id && s.institutionId === inst.id);
    if (idx < 0) throwApiError('শিক্ষার্থী পাওয়া যায়নি।', 404);
    db.students.splice(idx, 1);
    db.attendance = db.attendance.filter((a) => !(a.institutionId === inst.id && a.studentId === id));
    saveDb(db);
    return { ok: true } as T;
  }

  if (pathname === '/api/attendance' && method === 'GET') {
    const date = parsedUrl.searchParams.get('date') || '';
    const month = parsedUrl.searchParams.get('month') || '';
    let records = db.attendance.filter((a) => a.institutionId === inst.id);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      records = records.filter((a) => a.date === date);
    } else if (/^\d{4}-\d{2}$/.test(month)) {
      records = records.filter((a) => a.date.startsWith(month));
    }
    return { attendance: records } as T;
  }

  if (pathname === '/api/attendance/mark' && method === 'POST') {
    const studentId = typeof body.studentId === 'string' ? body.studentId : '';
    const status = body.status as AttendanceStatus;
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getLocalTodayDate();
    if (!['present', 'late', 'absent', 'leave'].includes(status)) {
      throwApiError('সঠিক হাজিরার অবস্থা দিন।', 400);
    }
    const student = db.students.find((s) => s.id === studentId && s.institutionId === inst.id);
    if (!student) throwApiError('শিক্ষার্থী পাওয়া যায়নি।', 404);
    const time = status === 'absent' || status === 'leave' ? '—' : getLocalTimeHHMM();
    const record = upsertAttendance(db, inst.id, student.id, date, status, time, 'manual', body.note);
    return { record, student: await toPublicStudent(inst, student) } as T;
  }

  if (pathname === '/api/attendance/mark-unscanned' && method === 'POST') {
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getLocalTodayDate();
    const className = typeof body.className === 'string' ? body.className : '';
    const targetStatus: AttendanceStatus = body.status === 'present' ? 'present' : 'absent';
    const students = db.students.filter(
      (s) => s.institutionId === inst.id && (!className || s.className === className)
    );
    const existingIds = new Set(
      db.attendance.filter((a) => a.institutionId === inst.id && a.date === date).map((a) => a.studentId)
    );
    const updated: AttendanceRecord[] = [];
    const nowTime = getLocalTimeHHMM();
    for (const stu of students) {
      if (!existingIds.has(stu.id)) {
        updated.push(
          upsertAttendance(
            db,
            inst.id,
            stu.id,
            date,
            targetStatus,
            targetStatus === 'absent' ? '—' : nowTime,
            'manual'
          )
        );
      }
    }
    return { updatedCount: updated.length, records: updated } as T;
  }

  if (pathname === '/api/attendance/qr-scan' && method === 'POST') {
    const rawQr = typeof body.qrText === 'string' ? body.qrText.trim() : '';
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getLocalTodayDate();
    if (!rawQr) throwApiError('কিউআর কোড পাওয়া যায়নি।', 400);

    const tokenLine = rawQr
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .find((l: string) => l.startsWith('HAJIRA1|'));
    if (!tokenLine) {
      throwApiError('অবৈধ কিউআর কোড! এটি হাজিরা এআই-এর স্বীকৃত আইডি কার্ড নয়।', 400, true);
    }
    const parts = tokenLine.split('|');
    if (parts.length !== 5) {
      throwApiError('নকল বা বিকৃত কার্ড শনাক্ত হয়েছে! কিউআর গঠন সঠিক নয়।', 400, true);
    }
    const [, qrInstId, codeStr, rollStr, providedSig] = parts;
    if (qrInstId !== inst.id) {
      throwApiError(
        'সতর্কতা: এটি অন্য প্রতিষ্ঠানের কার্ড! আপনার প্রতিষ্ঠানে গ্রহণযোগ্য নয়।',
        403,
        true
      );
    }
    const student = db.students.find(
      (s) => s.institutionId === inst.id && s.studentCode === Number(codeStr)
    );
    if (!student) {
      throwApiError('সতর্কতা: এই আইডির কোনো শিক্ষার্থী প্রতিষ্ঠানে নিবন্ধিত নেই (নকল কার্ড)।', 404, true);
    }
    const expectedSig = await computeQrHmac(
      inst.qrSecret,
      inst.id,
      student.id,
      student.studentCode,
      student.roll
    );
    if (providedSig !== expectedSig || rollStr !== student.roll) {
      throwApiError('নকল কার্ড ধরা পড়েছে! কার্ডের গোপন ডিজিটাল স্বাক্ষর মেলেনি।', 403, true);
    }
    const time = getLocalTimeHHMM();
    const status = determineStatusFromCutoff(time, inst.lateCutoffTime);
    const record = upsertAttendance(db, inst.id, student.id, date, status, time, 'qr');
    return { verified: true, record, student: await toPublicStudent(inst, student) } as T;
  }

  if (pathname === '/api/attendance/face-recognize' && method === 'POST') {
    throwApiError(
      'GitHub Pages স্ট্যাটিক হোস্টিংয়ে এআই মুখ চেনা সার্ভার চালু নেই। কিউআর স্ক্যান ও রোল কল সম্পূর্ণভাবে কাজ করছে; মুখ চেনার জন্য Node সার্ভার হোস্টিং প্রয়োজন।',
      503
    );
  }

  if (pathname === '/api/ai/guardian-notice' && method === 'POST') {
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const extraInfo = typeof body.extraInfo === 'string' ? body.extraInfo.trim() : '';
    if (!topic) throwApiError('নোটিশের বিষয় লিখুন।', 400);
    const notice = [
      'সম্মানিত অভিভাবক,',
      `আসসালামু আলাইকুম। ${inst.name}-এর পক্ষ থেকে জানানো যাচ্ছে যে, ${topic}।`,
      extraInfo ? `${extraInfo}।` : 'বিষয়টি গুরুত্বসহকারে অবগত থাকার জন্য বিনীত অনুরোধ করা হলো।',
      `শুভেচ্ছান্তে,\n${inst.name}${inst.address ? `, ${inst.address}` : ''}`,
    ].join('\n');
    return { notice } as T;
  }

  throwApiError('সার্ভার রুট পাওয়া যায়নি।', 404);
}
