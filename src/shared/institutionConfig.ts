export type InstitutionType = 'kindergarten' | 'school' | 'college' | 'madrasa';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave';

export interface InstitutionTypeConfig {
  id: InstitutionType;
  labelBn: string;
  shortLabelBn: string;
  classes: string[];
  sectionsByClass: Record<string, string[]>;
  defaultSections: string[];
}

export const INSTITUTION_TYPES: Record<InstitutionType, InstitutionTypeConfig> = {
  kindergarten: {
    id: 'kindergarten',
    labelBn: 'কিন্ডারগার্টেন / প্রাথমিক',
    shortLabelBn: 'প্রাথমিক',
    classes: ['প্লে', 'নার্সারি', 'কেজি', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম'],
    sectionsByClass: {},
    defaultSections: ['সাধারণ', 'ক', 'খ'],
  },
  school: {
    id: 'school',
    labelBn: 'মাধ্যমিক বিদ্যালয়',
    shortLabelBn: 'মাধ্যমিক',
    classes: ['৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম'],
    sectionsByClass: {
      '৬ষ্ঠ': ['সাধারণ', 'ক', 'খ'],
      '৭ম': ['সাধারণ', 'ক', 'খ'],
      '৮ম': ['সাধারণ', 'ক', 'খ'],
      '৯ম': ['সাধারণ', 'বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা'],
      '১০ম': ['সাধারণ', 'বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা'],
    },
    defaultSections: ['সাধারণ', 'বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা'],
  },
  college: {
    id: 'college',
    labelBn: 'কলেজ',
    shortLabelBn: 'কলেজ',
    classes: ['একাদশ', 'দ্বাদশ', 'ডিগ্রি ১ম বর্ষ', 'ডিগ্রি ২য় বর্ষ', 'ডিগ্রি ৩য় বর্ষ', 'অনার্স'],
    sectionsByClass: {},
    defaultSections: ['বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা'],
  },
  madrasa: {
    id: 'madrasa',
    labelBn: 'মাদ্রাসা',
    shortLabelBn: 'মাদ্রাসা',
    classes: [
      'ইবতেদায়ী ১ম',
      'ইবতেদায়ী ২য়',
      'ইবতেদায়ী ৩য়',
      'ইবতেদায়ী ৪র্থ',
      'ইবতেদায়ী ৫ম',
      'দাখিল ৬ষ্ঠ',
      'দাখিল ৭ম',
      'দাখিল ৮ম',
      'দাখিল ৯ম',
      'দাখিল ১০ম',
      'আলিম ১ম বর্ষ',
      'আলিম ২য় বর্ষ',
      'ফাজিল',
    ],
    sectionsByClass: {
      'দাখিল ৯ম': ['সাধারণ', 'বিজ্ঞান', 'মুজাব্বিদ'],
      'দাখিল ১০ম': ['সাধারণ', 'বিজ্ঞান', 'মুজাব্বিদ'],
      'আলিম ১ম বর্ষ': ['সাধারণ', 'বিজ্ঞান', 'মুজাব্বিদ'],
      'আলিম ২য় বর্ষ': ['সাধারণ', 'বিজ্ঞান', 'মুজাব্বিদ'],
    },
    defaultSections: ['সাধারণ', 'কুরআন ও তাজভীদ', 'মুজাব্বিদ', 'বিজ্ঞান'],
  },
};

export interface InstitutionPublic {
  id: string;
  name: string;
  type: InstitutionType;
  address: string;
  eiin: string;
  mobile: string;
  logoDataUrl?: string;
  motto?: string;
  email?: string;
  website?: string;
  academicSession?: string;
  principalSignatureDataUrl?: string;
  lateCutoffTime: string; // "HH:MM" 24-hour format, e.g., "08:30"
  voiceEnabled: boolean;
  createdAt: string;
}

export interface StudentRecord {
  id: string;
  institutionId: string;
  studentCode: number; // e.g., 101, 102, 107
  name: string;
  fatherName?: string;
  dob?: string;
  session?: string;
  className: string;
  section: string;
  roll: string;
  guardianMobile: string;
  photoDataUrl?: string;
  avatarVariant: 'boy' | 'girl';
  qrPayload: string;
  createdAt: string;
}

export function formatUniqueStudentId(
  student: Pick<StudentRecord, 'studentCode' | 'session'>,
  institution?: Pick<InstitutionPublic, 'academicSession'>
): string {
  const sessionSrc = (student.session || institution?.academicSession || '').trim();
  const yearMatch = sessionSrc.match(/\d{4}/);
  const yearPrefix = yearMatch ? yearMatch[0] : String(new Date().getFullYear());
  return `${yearPrefix}${String(student.studentCode).padStart(4, '0')}`;
}

export interface AttendanceRecord {
  id: string;
  institutionId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  time: string; // HH:MM
  method: 'qr' | 'face' | 'manual';
  note?: string;
  updatedAt: string;
}

export function getSectionsForClass(type: InstitutionType, className: string): string[] {
  const cfg = INSTITUTION_TYPES[type] || INSTITUTION_TYPES.school;
  return cfg.sectionsByClass[className] || cfg.defaultSections;
}

export function toBengaliDigits(value: string | number): string {
  const map: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return String(value).replace(/[0-9]/g, (d) => map[d] || d);
}
