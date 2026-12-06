import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  AttendanceRecord,
  AttendanceStatus,
  INSTITUTION_TYPES,
  InstitutionPublic,
  InstitutionType,
  StudentRecord,
  getSectionsForClass,
} from './src/shared/institutionConfig.js';

dotenv.config();

interface StoredInstitution extends InstitutionPublic {
  passwordHash: string;
  passwordSalt: string;
  qrSecret: string;
}

interface StoredStudent extends Omit<StudentRecord, 'qrPayload'> {}

interface DatabaseSchema {
  institutions: StoredInstitution[];
  students: StoredStudent[];
  attendance: AttendanceRecord[];
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'hajira-db.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'hajira_session';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function getLocalTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash, salt: usedSalt };
}

function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const computed = crypto.scryptSync(password, storedSalt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (computed.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(computed, storedBuf);
}

function signSessionToken(instId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      instId,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.instId || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return String(parsed.instId);
  } catch {
    return null;
  }
}

function computeQrHmac(
  qrSecret: string,
  institutionId: string,
  studentId: string,
  studentCode: number,
  roll: string
): string {
  const message = `${institutionId}:${studentId}:${studentCode}:${roll}`;
  return crypto.createHmac('sha256', qrSecret).update(message).digest('hex').slice(0, 16).toUpperCase();
}

function buildStudentQrPayload(inst: StoredInstitution, student: StoredStudent): string {
  const sig = computeQrHmac(inst.qrSecret, inst.id, student.id, student.studentCode, student.roll);
  return [
    'হাজিরা এআই আইডি কার্ড',
    `প্রতিষ্ঠান: ${inst.name}`,
    `নাম: ${student.name}`,
    `শ্রেণি: ${student.className} (${student.section})`,
    `রোল: ${student.roll} | আইডি: ${student.studentCode}`,
    `HAJIRA1|${inst.id}|${student.studentCode}|${student.roll}|${sig}`,
  ].join('\n');
}

function toPublicInstitution(inst: StoredInstitution): InstitutionPublic {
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

function toPublicStudent(inst: StoredInstitution, student: StoredStudent): StudentRecord {
  return {
    ...student,
    qrPayload: buildStudentQrPayload(inst, student),
  };
}

function buildSeedDatabase(): DatabaseSchema {
  const demoId = 'inst_junaid_demo';
  const demoSalt = crypto.randomBytes(16).toString('hex');
  // Demo institution uses a random unguessable password hash; users access it via the dedicated Demo button
  const demoPass = hashPassword(crypto.randomBytes(24).toString('hex'), demoSalt);
  const demoInst: StoredInstitution = {
    id: demoId,
    name: 'জুনায়েদ মাধ্যমিক বিদ্যালয়',
    type: 'school',
    address: 'বরিশাল ভোলা',
    eiin: '',
    mobile: '+9660581991368',
    lateCutoffTime: '08:30',
    voiceEnabled: true,
    createdAt: new Date().toISOString(),
    passwordHash: demoPass.hash,
    passwordSalt: demoPass.salt,
    qrSecret: crypto.randomBytes(32).toString('hex'),
  };

  const students: StoredStudent[] = [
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

  // Seed 5 days of attendance ending on today's local date so Today + Monthly Report look rich immediately
  const todayStr = getLocalTodayDate();
  const todayDate = new Date(`${todayStr}T08:00:00`);
  const year = todayDate.getFullYear();
  const month = todayDate.getMonth();
  const currentDay = todayDate.getDate();

  // Build up to 5 dates in the current month ending at todayStr
  const recentDates: string[] = [];
  for (let offset = 4; offset >= 0; offset--) {
    const d = Math.max(1, currentDay - offset);
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (!recentDates.includes(dateStr)) {
      recentDates.push(dateStr);
    }
  }
  // Ensure we have 5 distinct dates in the month if currentDay < 5
  let extraDay = currentDay + 1;
  while (recentDates.length < 5 && extraDay <= 28) {
    // Only use past days if possible, otherwise keep available days
    break;
  }

  const attendance: AttendanceRecord[] = [];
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
  };
}

function loadDatabase(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = buildSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!Array.isArray(parsed.institutions) || !Array.isArray(parsed.students) || !Array.isArray(parsed.attendance)) {
      throw new Error('Invalid DB shape');
    }
    return parsed;
  } catch {
    const seed = buildSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
}

function saveDatabase(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let db: DatabaseSchema = loadDatabase();

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

function setSessionCookie(res: Response, req: Request, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';
  const maxAge = 60 * 60 * 24 * 14;
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`
    );
  }
}

function clearSessionCookie(res: Response, req: Request): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  }
}

interface AuthedRequest extends Request {
  institution?: StoredInstitution;
}

function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const customHeader = req.headers['x-requested-with'];
    if (customHeader !== 'HajiraAI') {
      res.status(403).json({ error: 'নিরাপত্তা যাচাই ব্যর্থ হয়েছে। পেজ রিলোড করে আবার চেষ্টা করুন।' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  let token: string | undefined;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req);
    token = cookies[COOKIE_NAME];
  }
  const instId = token ? verifySessionToken(token) : null;
  if (!instId) {
    res.status(401).json({ error: 'অনুগ্রহ করে প্রতিষ্ঠানের অ্যাকাউন্টে লগইন করুন।' });
    return;
  }
  const inst = db.institutions.find((i) => i.id === instId);
  if (!inst) {
    res.status(401).json({ error: 'প্রতিষ্ঠানের অ্যাকাউন্ট পাওয়া যায়নি।' });
    return;
  }
  req.institution = inst;
  next();
}

function isValidImageDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 2_500_000;
}

function determineStatusFromCutoff(timeHHMM: string, cutoffHHMM: string): AttendanceStatus {
  return timeHHMM <= cutoffHHMM ? 'present' : 'late';
}

function upsertAttendance(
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
  const record: AttendanceRecord = {
    id: existingIdx >= 0 ? db.attendance[existingIdx].id : `att_${date}_${studentId}`,
    institutionId,
    studentId,
    date,
    status,
    time,
    method,
    note: note ? note.trim().slice(0, 140) : undefined,
    updatedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) {
    db.attendance[existingIdx] = record;
  } else {
    db.attendance.push(record);
  }
  saveDatabase(db);
  return record;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  app.use('/api', requireCsrfHeader);

  // Auth: Get current session
  app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      token = parseCookies(req)[COOKIE_NAME];
    }
    const instId = token ? verifySessionToken(token) : null;
    if (!instId) {
      res.json({ institution: null });
      return;
    }
    const inst = db.institutions.find((i) => i.id === instId);
    if (!inst) {
      res.json({ institution: null });
      return;
    }
    res.json({ institution: toPublicInstitution(inst), token });
  });

  // Auth: Demo institution quick access
  app.post('/api/auth/demo', (req: Request, res: Response) => {
    const demoInst = db.institutions.find((i) => i.id === 'inst_junaid_demo');
    if (!demoInst) {
      res.status(404).json({ error: 'ডেমো প্রতিষ্ঠান পাওয়া যায়নি।' });
      return;
    }
    const token = signSessionToken(demoInst.id);
    setSessionCookie(res, req, token);
    res.json({ institution: toPublicInstitution(demoInst), token });
  });

  // Auth: Register new institution
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const type = body.type as InstitutionType;
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const eiin = typeof body.eiin === 'string' ? body.eiin.trim() : '';
    const mobile = typeof body.mobile === 'string' ? body.mobile.trim().replace(/\s+/g, '') : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const logoDataUrl = isValidImageDataUrl(body.logoDataUrl) ? body.logoDataUrl : undefined;

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'প্রতিষ্ঠানের নাম লিখুন।' });
      return;
    }
    if (!INSTITUTION_TYPES[type]) {
      res.status(400).json({ error: 'সঠিক প্রতিষ্ঠানের ধরন নির্বাচন করুন।' });
      return;
    }
    if (!address) {
      res.status(400).json({ error: 'প্রতিষ্ঠানের ঠিকানা লিখুন।' });
      return;
    }
    if (!/^\+?[0-9]{6,18}$/.test(mobile)) {
      res.status(400).json({ error: 'সঠিক মোবাইল নম্বর দিন (কমপক্ষে ৬ অঙ্ক)।' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
      return;
    }

    const exists = db.institutions.find((i) => i.mobile === mobile);
    if (exists) {
      res.status(409).json({ error: 'এই মোবাইল নম্বরে ইতিমধ্যে একটি অ্যাকাউন্ট রয়েছে।' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newInst: StoredInstitution = {
      id: `inst_${crypto.randomBytes(8).toString('hex')}`,
      name,
      type,
      address,
      eiin: eiin || '',
      mobile,
      logoDataUrl,
      lateCutoffTime: '08:30',
      voiceEnabled: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
      qrSecret: crypto.randomBytes(32).toString('hex'),
    };

    db.institutions.push(newInst);
    saveDatabase(db);

    const token = signSessionToken(newInst.id);
    setSessionCookie(res, req, token);
    res.status(201).json({ institution: toPublicInstitution(newInst), token });
  });

  // Auth: Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body || {};
    const mobile = typeof body.mobile === 'string' ? body.mobile.trim().replace(/\s+/g, '') : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!mobile || !password) {
      res.status(400).json({ error: 'মোবাইল নম্বর এবং পাসওয়ার্ড দিন।' });
      return;
    }

    const inst = db.institutions.find((i) => i.mobile === mobile);
    if (!inst || !verifyPassword(password, inst.passwordHash, inst.passwordSalt)) {
      res.status(401).json({ error: 'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।' });
      return;
    }

    const token = signSessionToken(inst.id);
    setSessionCookie(res, req, token);
    res.json({ institution: toPublicInstitution(inst), token });
  });

  // Auth: Logout
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  // Institution: Update settings
  app.patch('/api/institution', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};

    if (typeof body.name === 'string' && body.name.trim().length >= 2) {
      inst.name = body.name.trim();
    }
    if (typeof body.type === 'string' && INSTITUTION_TYPES[body.type as InstitutionType]) {
      inst.type = body.type as InstitutionType;
    }
    if (typeof body.address === 'string' && body.address.trim().length >= 2) {
      inst.address = body.address.trim();
    }
    if (typeof body.eiin === 'string') {
      inst.eiin = body.eiin.trim();
    }
    if (typeof body.lateCutoffTime === 'string' && /^\d{2}:\d{2}$/.test(body.lateCutoffTime)) {
      inst.lateCutoffTime = body.lateCutoffTime;
    }
    if (typeof body.voiceEnabled === 'boolean') {
      inst.voiceEnabled = body.voiceEnabled;
    }
    if (body.logoDataUrl === null) {
      inst.logoDataUrl = undefined;
    } else if (isValidImageDataUrl(body.logoDataUrl)) {
      inst.logoDataUrl = body.logoDataUrl;
    }
    if (typeof body.motto === 'string') {
      inst.motto = body.motto.trim() || undefined;
    }
    if (typeof body.email === 'string') {
      inst.email = body.email.trim() || undefined;
    }
    if (typeof body.website === 'string') {
      inst.website = body.website.trim() || undefined;
    }
    if (typeof body.academicSession === 'string') {
      inst.academicSession = body.academicSession.trim() || undefined;
    }
    if (body.principalSignatureDataUrl === null) {
      inst.principalSignatureDataUrl = undefined;
    } else if (isValidImageDataUrl(body.principalSignatureDataUrl)) {
      inst.principalSignatureDataUrl = body.principalSignatureDataUrl;
    }

    saveDatabase(db);
    res.json({ institution: toPublicInstitution(inst) });
  });

  // Students: List all students for institution
  app.get('/api/students', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const list = db.students
      .filter((s) => s.institutionId === inst.id)
      .sort((a, b) => a.studentCode - b.studentCode)
      .map((s) => toPublicStudent(inst, s));
    res.json({ students: list });
  });

  // Students: Add student
  app.post('/api/students', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const className = typeof body.className === 'string' ? body.className.trim() : '';
    const section = typeof body.section === 'string' ? body.section.trim() : '';
    const roll = typeof body.roll === 'string' || typeof body.roll === 'number' ? String(body.roll).trim() : '';
    const guardianMobile =
      typeof body.guardianMobile === 'string' ? body.guardianMobile.trim().replace(/\s+/g, '') : '';
    const photoDataUrl = isValidImageDataUrl(body.photoDataUrl) ? body.photoDataUrl : undefined;
    const avatarVariant = body.avatarVariant === 'girl' ? 'girl' : 'boy';

    const typeCfg = INSTITUTION_TYPES[inst.type];
    const validClass = typeCfg.classes.includes(className) ? className : typeCfg.classes[0];
    const validSections = getSectionsForClass(inst.type, validClass);
    const validSection = validSections.includes(section) ? section : validSections[0];

    if (!name) {
      res.status(400).json({ error: 'শিক্ষার্থীর নাম লিখুন।' });
      return;
    }
    if (!roll) {
      res.status(400).json({ error: 'রোল নম্বর লিখুন।' });
      return;
    }

    const instStudents = db.students.filter((s) => s.institutionId === inst.id);
    const maxCode = instStudents.reduce((max, s) => Math.max(max, s.studentCode), 100);

    const newStudent: StoredStudent = {
      id: `stu_${crypto.randomBytes(6).toString('hex')}`,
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
      className: validClass,
      section: validSection,
      roll,
      guardianMobile: guardianMobile || '01700000000',
      photoDataUrl,
      avatarVariant,
      createdAt: new Date().toISOString(),
    };

    db.students.push(newStudent);
    saveDatabase(db);
    res.status(201).json({ student: toPublicStudent(inst, newStudent) });
  });

  // Students: Update student photo & details
  app.patch('/api/students/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const student = db.students.find((s) => s.id === req.params.id && s.institutionId === inst.id);
    if (!student) {
      res.status(404).json({ error: 'শিক্ষার্থী পাওয়া যায়নি।' });
      return;
    }
    const body = req.body || {};
    if (isValidImageDataUrl(body.photoDataUrl)) {
      student.photoDataUrl = body.photoDataUrl;
    } else if (body.photoDataUrl === null) {
      student.photoDataUrl = undefined;
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      student.name = body.name.trim();
    }
    if (typeof body.fatherName === 'string') {
      student.fatherName = body.fatherName.trim() || undefined;
    }
    if (typeof body.dob === 'string') {
      student.dob = body.dob.trim() || undefined;
    }
    if (typeof body.session === 'string') {
      student.session = body.session.trim() || undefined;
    }
    if (typeof body.className === 'string' && body.className.trim()) {
      student.className = body.className.trim();
    }
    if (typeof body.section === 'string' && body.section.trim()) {
      student.section = body.section.trim();
    }
    if (typeof body.roll === 'string' || typeof body.roll === 'number') {
      const r = String(body.roll).trim();
      if (r) student.roll = r;
    }
    if (typeof body.guardianMobile === 'string' && body.guardianMobile.trim()) {
      student.guardianMobile = body.guardianMobile.trim();
    }
    saveDatabase(db);
    res.json({ student: toPublicStudent(inst, student) });
  });

  // Students: Bulk import up to 200 students
  app.post('/api/students/bulk', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const items = Array.isArray(body.students) ? body.students.slice(0, 200) : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'কমপক্ষে একজন শিক্ষার্থীর তথ্য দিন।' });
      return;
    }

    const typeCfg = INSTITUTION_TYPES[inst.type];
    const instStudents = db.students.filter((s) => s.institutionId === inst.id);
    let nextCode = instStudents.reduce((max, s) => Math.max(max, s.studentCode), 100) + 1;

    const added: StudentRecord[] = [];
    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const name = typeof raw.name === 'string' ? raw.name.trim() : '';
      const roll =
        typeof raw.roll === 'string' || typeof raw.roll === 'number' ? String(raw.roll).trim() : '';
      if (!name || !roll) continue;

      const rawClass = typeof raw.className === 'string' ? raw.className.trim() : '';
      const validClass = typeCfg.classes.includes(rawClass) ? rawClass : typeCfg.classes[0];
      const validSections = getSectionsForClass(inst.type, validClass);
      const rawSec = typeof raw.section === 'string' ? raw.section.trim() : '';
      const validSection = validSections.includes(rawSec) ? rawSec : validSections[0];
      const guardianMobile =
        typeof raw.guardianMobile === 'string' && raw.guardianMobile.trim()
          ? raw.guardianMobile.trim().replace(/\s+/g, '')
          : '01700000000';
      const avatarVariant = raw.avatarVariant === 'girl' ? 'girl' : 'boy';

      const stu: StoredStudent = {
        id: `stu_${crypto.randomBytes(6).toString('hex')}`,
        institutionId: inst.id,
        studentCode: nextCode++,
        name,
        ...(typeof raw.fatherName === 'string' && raw.fatherName.trim()
          ? { fatherName: raw.fatherName.trim() }
          : {}),
        ...(typeof raw.dob === 'string' && raw.dob.trim() ? { dob: raw.dob.trim() } : {}),
        ...(typeof raw.session === 'string' && raw.session.trim()
          ? { session: raw.session.trim() }
          : {}),
        className: validClass,
        section: validSection,
        roll,
        guardianMobile,
        avatarVariant,
        createdAt: new Date().toISOString(),
      };
      db.students.push(stu);
      added.push(toPublicStudent(inst, stu));
    }

    if (added.length === 0) {
      res.status(400).json({ error: 'কোনো বৈধ শিক্ষার্থীর সারি পাওয়া যায়নি।' });
      return;
    }

    saveDatabase(db);
    res.status(201).json({ addedCount: added.length, students: added });
  });

  // Students: Delete student
  app.delete('/api/students/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const idx = db.students.findIndex((s) => s.id === req.params.id && s.institutionId === inst.id);
    if (idx < 0) {
      res.status(404).json({ error: 'শিক্ষার্থী পাওয়া যায়নি।' });
      return;
    }
    const removed = db.students[idx];
    db.students.splice(idx, 1);
    db.attendance = db.attendance.filter(
      (a) => !(a.institutionId === inst.id && a.studentId === removed.id)
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Attendance: Get records for a specific date or month
  app.get('/api/attendance', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;

    let records = db.attendance.filter((a) => a.institutionId === inst.id);
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      records = records.filter((a) => a.date === date);
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      records = records.filter((a) => a.date.startsWith(`${month}-`));
    }
    res.json({ attendance: records });
  });

  // Attendance: Manual Roll Call mark (supports present, late, absent, leave)
  app.post('/api/attendance/mark', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const studentId = typeof body.studentId === 'string' ? body.studentId : '';
    const status = body.status as AttendanceStatus;
    const note = typeof body.note === 'string' ? body.note : undefined;
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getLocalTodayDate();

    if (!['present', 'late', 'absent', 'leave'].includes(status)) {
      res.status(400).json({ error: 'সঠিক হাজিরার অবস্থা দিন।' });
      return;
    }

    const student = db.students.find((s) => s.id === studentId && s.institutionId === inst.id);
    if (!student) {
      res.status(404).json({ error: 'শিক্ষার্থী পাওয়া যায়নি।' });
      return;
    }

    const time = status === 'absent' || status === 'leave' ? '—' : getLocalTimeHHMM();
    const record = upsertAttendance(inst.id, student.id, date, status, time, 'manual', note);
    res.json({ record, student: toPublicStudent(inst, student) });
  });

  // Attendance: Mark all unscanned students for today as absent (or present)
  app.post('/api/attendance/mark-unscanned', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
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

    res.json({ updatedCount: updated.length, records: updated });
  });

  // Attendance: QR Scan with strict HMAC-SHA256 anti-forgery verification
  app.post('/api/attendance/qr-scan', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const rawQr = typeof body.qrText === 'string' ? body.qrText.trim() : '';
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getLocalTodayDate();

    if (!rawQr) {
      res.status(400).json({ error: 'কিউআর কোড পাওয়া যায়নি।' });
      return;
    }

    const lines: string[] = rawQr.split(/\r?\n/).map((l: string) => l.trim());
    const tokenLine = lines.find((l: string) => l.startsWith('HAJIRA1|'));
    if (!tokenLine) {
      res.status(400).json({
        forged: true,
        error: 'অবৈধ কিউআর কোড! এটি হাজিরা এআই-এর স্বীকৃত আইডি কার্ড নয়।',
      });
      return;
    }

    const parts = tokenLine.split('|');
    if (parts.length !== 5) {
      res.status(400).json({
        forged: true,
        error: 'নকল বা বিকৃত কার্ড শনাক্ত হয়েছে! কিউআর গঠন সঠিক নয়।',
      });
      return;
    }

    const [, qrInstId, codeStr, rollStr, providedSig] = parts;

    if (qrInstId !== inst.id) {
      res.status(403).json({
        forged: true,
        error: 'সতর্কতা: এটি অন্য প্রতিষ্ঠানের কার্ড! আপনার প্রতিষ্ঠানে গ্রহণযোগ্য নয়।',
      });
      return;
    }

    const studentCode = Number(codeStr);
    const student = db.students.find(
      (s) => s.institutionId === inst.id && s.studentCode === studentCode
    );

    if (!student) {
      res.status(404).json({
        forged: true,
        error: 'সতর্কতা: এই আইডির কোনো শিক্ষার্থী প্রতিষ্ঠানে নিবন্ধিত নেই (নকল কার্ড)।',
      });
      return;
    }

    const expectedSig = computeQrHmac(
      inst.qrSecret,
      inst.id,
      student.id,
      student.studentCode,
      student.roll
    );
    const sigMatches =
      providedSig.length === expectedSig.length &&
      crypto.timingSafeEqual(Buffer.from(providedSig, 'utf8'), Buffer.from(expectedSig, 'utf8')) &&
      rollStr === student.roll;

    if (!sigMatches) {
      res.status(403).json({
        forged: true,
        error: 'নকল কার্ড ধরা পড়েছে! কার্ডের গোপন ডিজিটাল স্বাক্ষর মেলেনি।',
      });
      return;
    }

    const time = getLocalTimeHHMM();
    const status = determineStatusFromCutoff(time, inst.lateCutoffTime);
    const record = upsertAttendance(inst.id, student.id, date, status, time, 'qr');

    res.json({
      verified: true,
      record,
      student: toPublicStudent(inst, student),
    });
  });

  // Attendance: Face Recognition using Gemini Vision (gemini-4-hydrogen)
  app.post('/api/attendance/face-recognize', requireAuth, async (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
    const className = typeof body.className === 'string' ? body.className : '';
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : getLocalTodayDate();

    if (!isValidImageDataUrl(imageBase64)) {
      res.status(400).json({ error: 'ক্যামেরা থেকে একটি স্পষ্ট মুখের ছবি নিন।' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'মুখ চেনার এআই সেবা চালুর জন্য সার্ভারের জেমিনি এপিআই কী সেট করা প্রয়োজন।',
      });
      return;
    }

    const candidates = db.students
      .filter(
        (s) =>
          s.institutionId === inst.id &&
          Boolean(s.photoDataUrl) &&
          (!className || s.className === className)
      )
      .slice(0, 14);

    if (candidates.length === 0) {
      res.status(400).json({
        error: 'মুখ চেনা চালানোর জন্য প্রথমে শিক্ষার্থী ট্যাবে গিয়ে কমপক্ষে একজন শিক্ষার্থীর ছবি যোগ করুন।',
      });
      return;
    }

    try {
      const stripHeader = (dataUrl: string) => {
        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) return null;
        return { mimeType: match[1], data: match[2] };
      };

      const liveImg = stripHeader(imageBase64);
      if (!liveImg) {
        res.status(400).json({ error: 'ছবির ফরম্যাট সঠিক নয়।' });
        return;
      }

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
        {
          text:
            'You are a school attendance face-matching assistant. The FIRST image below is a live camera photo of a student trying to check in. Compare the face in the FIRST image against the enrolled student reference photos listed afterwards. Only mark matched=true if you are confident the live camera face is the same person as one of the enrolled students. Respond strictly in JSON.',
        },
        { text: 'LIVE CAMERA PHOTO TO IDENTIFY:' },
        { inlineData: liveImg },
        { text: 'ENROLLED STUDENTS:' },
      ];

      for (const cand of candidates) {
        const refImg = cand.photoDataUrl ? stripHeader(cand.photoDataUrl) : null;
        if (refImg) {
          parts.push({
            text: `Student Code: ${cand.studentCode}, Name: ${cand.name}, Class: ${cand.className}, Roll: ${cand.roll}`,
          });
          parts.push({ inlineData: refImg });
        }
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matched: { type: Type.BOOLEAN, description: 'True if face clearly matches one enrolled student' },
              studentCode: {
                type: Type.INTEGER,
                description: 'The matching studentCode integer, or 0 if not matched',
              },
              confidence: { type: Type.NUMBER, description: 'Confidence between 0 and 1' },
              reasonBn: {
                type: Type.STRING,
                description: 'Short explanation in Bengali about why it matched or did not match',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!parsed.matched || !parsed.studentCode) {
        res.status(404).json({
          matched: false,
          error: parsed.reasonBn || 'ক্যামেরার মুখ নিবন্ধিত কোনো শিক্ষার্থীর সাথে মেলেনি।',
        });
        return;
      }

      const matchedStudent = candidates.find((c) => c.studentCode === Number(parsed.studentCode));
      if (!matchedStudent) {
        res.status(404).json({
          matched: false,
          error: 'নিবন্ধিত শিক্ষার্থীর তথ্য মেলেনি। আবার চেষ্টা করুন।',
        });
        return;
      }

      const time = getLocalTimeHHMM();
      const status = determineStatusFromCutoff(time, inst.lateCutoffTime);
      const record = upsertAttendance(inst.id, matchedStudent.id, date, status, time, 'face');

      res.json({
        matched: true,
        confidence: parsed.confidence ?? 0.9,
        reasonBn: parsed.reasonBn || 'মুখ সফলভাবে শনাক্ত হয়েছে।',
        record,
        student: toPublicStudent(inst, matchedStudent),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'এআই মুখ চেনায় সমস্যা হয়েছে।';
      res.status(502).json({ error: `মুখ চেনা যাচাই করা যায়নি: ${message}` });
    }
  });

  // Institution: Export complete backup JSON (own institution only)
  app.get('/api/institution/backup', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const students = db.students.filter((s) => s.institutionId === inst.id);
    const attendance = db.attendance.filter((a) => a.institutionId === inst.id);
    res.json({
      exportedAt: new Date().toISOString(),
      version: 1,
      institution: toPublicInstitution(inst),
      students,
      attendance,
    });
  });

  // Institution: Restore backup JSON (merges/replaces own students & attendance safely)
  app.post('/api/institution/restore', requireAuth, (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const rawStudents = Array.isArray(body.students) ? body.students : null;
    const rawAttendance = Array.isArray(body.attendance) ? body.attendance : null;

    if (!rawStudents || !rawAttendance) {
      res.status(400).json({ error: 'সঠিক ব্যাকআপ JSON ফাইল দিন।' });
      return;
    }

    const idMap = new Map<string, string>();
    const restoredStudents: StoredStudent[] = [];
    let fallbackCode = 101;

    for (const s of rawStudents.slice(0, 1000)) {
      if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name.trim()) continue;
      const newId = `stu_${crypto.randomBytes(6).toString('hex')}`;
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
        className: typeof s.className === 'string' ? s.className : INSTITUTION_TYPES[inst.type].classes[0],
        section: typeof s.section === 'string' ? s.section : 'সাধারণ',
        roll: typeof s.roll === 'string' || typeof s.roll === 'number' ? String(s.roll) : '1',
        guardianMobile: typeof s.guardianMobile === 'string' ? s.guardianMobile : '01700000000',
        photoDataUrl: isValidImageDataUrl(s.photoDataUrl) ? s.photoDataUrl : undefined,
        avatarVariant: s.avatarVariant === 'girl' ? 'girl' : 'boy',
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
      });
    }

    const restoredAttendance: AttendanceRecord[] = [];
    for (const a of rawAttendance.slice(0, 20000)) {
      if (!a || typeof a !== 'object') continue;
      const mappedStudentId = typeof a.studentId === 'string' ? idMap.get(a.studentId) : undefined;
      if (!mappedStudentId) continue;
      const dateStr = typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : '';
      const status = ['present', 'late', 'absent', 'leave'].includes(a.status) ? a.status : 'present';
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
    db.attendance = db.attendance.filter((a) => a.institutionId !== inst.id).concat(restoredAttendance);
    saveDatabase(db);

    res.json({
      studentsCount: restoredStudents.length,
      attendanceCount: restoredAttendance.length,
    });
  });

  // AI: Draft polite Bengali guardian notice using Gemini
  app.post('/api/ai/guardian-notice', requireAuth, async (req: AuthedRequest, res: Response) => {
    const inst = req.institution!;
    const body = req.body || {};
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const extraInfo = typeof body.extraInfo === 'string' ? body.extraInfo.trim() : '';

    if (!topic) {
      res.status(400).json({ error: 'নোটিশের বিষয় লিখুন।' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'এআই নোটিশ তৈরির জন্য সার্ভারের জেমিনি এপিআই কী প্রয়োজন।',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `প্রতিষ্ঠানের নাম: ${inst.name} (${inst.address})\nনোটিশের বিষয়: ${topic}\nঅতিরিক্ত তথ্য: ${extraInfo || 'নেই'}\n\nউপরের তথ্যের ভিত্তিতে অভিভাবকদের SMS ও WhatsApp-এ পাঠানোর উপযোগী একটি সংক্ষিপ্ত, মার্জিত ও আন্তরিক বাংলা নোটিশ লিখে দিন (সর্বোচ্চ ৪-৫ বাক্যে)। শেষে প্রতিষ্ঠানের নাম যুক্ত করবেন।`,
      });
      const text = (response.text || '').trim();
      if (!text) {
        res.status(502).json({ error: 'নোটিশ তৈরি করা যায়নি।' });
        return;
      }
      res.json({ notice: text });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'এআই নোটিশ তৈরিতে সমস্যা হয়েছে।';
      res.status(502).json({ error: msg });
    }
  });

  const httpServer = http.createServer(app);

  // Vite middleware in dev, static dist in prod
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Hajira AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
