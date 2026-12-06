import React, { useId, useMemo } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Globe,
  GraduationCap,
  Handshake,
  IdCard,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  User,
  Users,
} from 'lucide-react';
import { buildCode39Bars } from '../lib/barcode';
import {
  InstitutionPublic,
  StudentRecord,
  formatUniqueStudentId,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface ModernSchoolIdCardProps {
  institution: InstitutionPublic;
  student: StudentRecord;
  qrDataUrl?: string;
  side: 'front' | 'back';
  compact?: boolean;
}

const SCHOOL_RULES = [
  'This ID card is the property of the school.',
  'It must be carried at all times while in the school premises.',
  'Loss of this card should be reported immediately to the authority.',
  'Misuse of this card is strictly prohibited.',
  'This card is non-transferable.',
] as const;

export const ModernSchoolIdCard: React.FC<ModernSchoolIdCardProps> = ({
  institution,
  student,
  qrDataUrl,
  side,
  compact = false,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uniqueId = formatUniqueStudentId(student, institution);
  const barcode = useMemo(() => buildCode39Bars(uniqueId), [uniqueId]);

  const rawMotto = institution.motto?.trim();
  const motto =
    !rawMotto || rawMotto === 'Knowledge • Faith • Good Character'
      ? 'Learn • Practice • Excel'
      : rawMotto;

  const mottoParts = motto
    .split('•')
    .map((part) => part.trim())
    .filter(Boolean);

  const sessionLabel =
    student.session?.trim() || institution.academicSession?.trim() || '2025 – 2026';
  const emailLabel = institution.email?.trim() || '—';
  const websiteLabel = institution.website?.trim() || '—';

  return (
    <div
      className="relative w-full aspect-[540/856] rounded-[18px] overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#F7FAFF] to-[#EEF5FF] select-none shadow-md"
      style={{
        boxShadow:
          '0 0 0 2px #0A2463, 0 0 0 4px #D4AF37, 0 12px 26px -10px rgba(10, 36, 99, 0.35)',
      }}
    >
      {/* Subtle Light Education Wave Texture */}
      <svg
        aria-hidden="true"
        viewBox="0 0 540 856"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={`bg-glow-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#EFF6FF" />
            <stop offset="100%" stopColor="#DCEBFF" />
          </linearGradient>
        </defs>
        <rect width="540" height="856" fill={`url(#bg-glow-${uid})`} />
        <path
          d="M0,250 Q280,200 540,280 L540,560 Q260,500 0,580 Z"
          fill="#FFFFFF"
          fillOpacity="0.65"
        />
      </svg>

      {side === 'front' ? (
        <div className="relative h-full flex flex-col justify-between">
          {/* Top Navy & Gold Curve + Crest + School Name */}
          <div className="relative w-full pt-3 px-3 pb-2">
            {/* Top-left Navy + Gold Corner Swoop */}
            <svg
              aria-hidden="true"
              viewBox="0 0 540 165"
              className="absolute inset-x-0 top-0 w-full h-[86px] pointer-events-none"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id={`navy-top-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#071B4B" />
                  <stop offset="55%" stopColor="#0D2F7A" />
                  <stop offset="100%" stopColor="#1B56B5" />
                </linearGradient>
                <linearGradient id={`gold-top-${uid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B8860B" />
                  <stop offset="45%" stopColor="#F5DC7F" />
                  <stop offset="100%" stopColor="#C89B2B" />
                </linearGradient>
              </defs>
              {/* Gold Outer Edge */}
              <path
                d="M0,0 L405,0 Q260,18 178,60 Q92,102 0,152 Z"
                fill={`url(#gold-top-${uid})`}
              />
              {/* Royal Navy Main Fill */}
              <path
                d="M0,0 L385,0 Q245,15 162,55 Q82,94 0,138 Z"
                fill={`url(#navy-top-${uid})`}
              />
              {/* Bright Blue Accent Ribbon */}
              <path
                d="M0,96 Q75,54 170,22 Q255,0 345,0 L315,0 Q230,10 150,45 Q75,78 0,120 Z"
                fill="#2271D8"
                fillOpacity="0.45"
              />
            </svg>

            {/* Right Mid-Header Gold & Navy Wave */}
            <svg
              aria-hidden="true"
              viewBox="0 0 540 70"
              className="absolute right-0 bottom-[-14px] w-[70%] h-[34px] pointer-events-none"
              preserveAspectRatio="none"
            >
              <path
                d="M0,62 Q290,56 540,2 L540,42 Q320,66 0,66 Z"
                fill="#D4AF37"
              />
              <path
                d="M40,66 Q330,62 540,16 L540,70 L320,70 Q210,70 40,66 Z"
                fill="#0A2463"
              />
            </svg>

            <div className="relative z-10 flex items-start gap-2 pt-1">
              {/* School Logo / Gold Laurel Book Crest */}
              <div className="w-[34%] flex flex-col items-center shrink-0 pt-1">
                {institution.logoDataUrl ? (
                  <div className="w-14 h-14 rounded-full bg-white p-1 border-2 border-[#D4AF37] shadow-sm flex items-center justify-center overflow-hidden">
                    <img
                      src={institution.logoDataUrl}
                      alt={institution.name}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                ) : (
                  <svg viewBox="0 0 130 118" className="w-[74px] h-[68px]" aria-hidden="true">
                    {/* Star */}
                    <polygon
                      points="65,4 68.5,14 79,14 70.5,20 73.5,30 65,24 56.5,30 59.5,20 51,14 61.5,14"
                      fill="#E2AF26"
                    />
                    {/* Fountain Pen Nib */}
                    <path
                      d="M65,24 L74,48 L65,60 L56,48 Z"
                      fill="#0A2463"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    />
                    <line x1="65" y1="29" x2="65" y2="46" stroke="#FFFFFF" strokeWidth="1.4" />
                    <circle cx="65" cy="46" r="2.2" fill="#FFFFFF" />
                    {/* Left & Right Laurel Wreath */}
                    <path
                      d="M32,84 Q18,62 24,36 M32,84 Q24,60 32,40"
                      fill="none"
                      stroke="#C9971A"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M98,84 Q112,62 106,36 M98,84 Q106,60 98,40"
                      fill="none"
                      stroke="#C9971A"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    {/* Laurel Leaves */}
                    <g fill="#D4AF37">
                      <ellipse cx="22" cy="52" rx="4.5" ry="2.4" transform="rotate(-35 22 52)" />
                      <ellipse cx="21" cy="64" rx="4.5" ry="2.4" transform="rotate(-25 21 64)" />
                      <ellipse cx="25" cy="75" rx="4.5" ry="2.4" transform="rotate(-10 25 75)" />
                      <ellipse cx="108" cy="52" rx="4.5" ry="2.4" transform="rotate(35 108 52)" />
                      <ellipse cx="109" cy="64" rx="4.5" ry="2.4" transform="rotate(25 109 64)" />
                      <ellipse cx="105" cy="75" rx="4.5" ry="2.4" transform="rotate(10 105 75)" />
                    </g>
                    {/* Open Book */}
                    <path
                      d="M34,54 Q49,49 64,59 L64,85 Q49,76 34,82 Z"
                      fill="#1450A3"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M96,54 Q81,49 66,59 L66,85 Q81,76 96,82 Z"
                      fill="#1450A3"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M30,83 Q48,77 65,88 Q82,77 100,83"
                      fill="none"
                      stroke="#0A2463"
                      strokeWidth="2.4"
                    />
                    {/* Knowledge is Power Ribbon */}
                    <path
                      d="M12,92 Q65,81 118,92 L113,108 Q65,97 17,108 Z"
                      fill="#0A2463"
                    />
                    <text
                      x="65"
                      y="101"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="8.8"
                      fontWeight="700"
                      fontFamily="sans-serif"
                    >
                      Knowledge is Power
                    </text>
                  </svg>
                )}
              </div>

              {/* School Title & Motto */}
              <div className="flex-1 min-w-0 text-center pt-1.5 pr-0.5">
                <h3
                  className={`font-display ${
                    compact ? 'text-[14px]' : 'text-[16px]'
                  } font-extrabold text-[#08205C] leading-[1.16] tracking-tight line-clamp-2`}
                >
                  {institution.name}
                </h3>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-x-1 text-[9px] italic font-semibold text-[#0F172A]">
                  {mottoParts.length > 1 ? (
                    mottoParts.map((part, idx) => (
                      <React.Fragment key={idx}>
                        <span>{part}</span>
                        {idx < mottoParts.length - 1 && (
                          <span className="text-[#1D6FE8] not-italic font-bold">•</span>
                        )}
                      </React.Fragment>
                    ))
                  ) : (
                    <span>{motto}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Photo (Left) + Structured Navy Pill Fields (Right) */}
          <div className="relative z-10 px-3 pt-2 pb-1 grid grid-cols-12 gap-2.5 items-center">
            <div className="col-span-5 flex justify-center">
              <div className="w-full max-w-[106px] aspect-[4/4.9] rounded-[11px] border-[2.5px] border-[#0A2463] bg-[#3BA8F6] p-[2px] shadow-xs overflow-hidden flex items-center justify-center">
                {student.photoDataUrl ? (
                  <img
                    src={student.photoDataUrl}
                    alt={student.name}
                    className="w-full h-full object-cover rounded-[8px]"
                  />
                ) : (
                  <StudentAvatar
                    photoDataUrl={undefined}
                    variant={student.avatarVariant}
                    name={student.name}
                    sizeClass="w-full h-full rounded-[8px]"
                  />
                )}
              </div>
            </div>

            <div className="col-span-7 space-y-1.5 text-left">
              {/* Name */}
              <div>
                <div className="inline-flex items-center gap-1 bg-[#0A2463] text-white rounded-full pl-0.5 pr-2.5 py-[2px] shadow-2xs">
                  <span className="w-3.5 h-3.5 rounded-full bg-white text-[#0A2463] flex items-center justify-center shrink-0">
                    <User className="w-2.5 h-2.5 stroke-[2.6]" />
                  </span>
                  <span className="text-[8.5px] font-bold leading-none">Name :</span>
                </div>
                <div className="ml-2 -mt-1 pt-1 pb-0.5 px-2.5 rounded-full bg-white/95 border border-[#BBD4F7] text-[10px] font-bold text-[#0F172A] truncate">
                  {student.name}
                </div>
              </div>

              {/* Class */}
              <div>
                <div className="inline-flex items-center gap-1 bg-[#0A2463] text-white rounded-full pl-0.5 pr-2.5 py-[2px] shadow-2xs">
                  <span className="w-3.5 h-3.5 rounded-full bg-white text-[#0A2463] flex items-center justify-center shrink-0">
                    <GraduationCap className="w-2.5 h-2.5 stroke-[2.5]" />
                  </span>
                  <span className="text-[8.5px] font-bold leading-none">Class :</span>
                </div>
                <div className="ml-2 -mt-1 pt-1 pb-0.5 px-2.5 rounded-full bg-white/95 border border-[#BBD4F7] text-[9.5px] font-bold text-[#0F172A] truncate">
                  {student.className} ({student.section})
                </div>
              </div>

              {/* Roll No */}
              <div>
                <div className="inline-flex items-center gap-1 bg-[#0A2463] text-white rounded-full pl-0.5 pr-2.5 py-[2px] shadow-2xs">
                  <span className="w-3.5 h-3.5 rounded-full bg-white text-[#0A2463] flex items-center justify-center shrink-0">
                    <IdCard className="w-2.5 h-2.5 stroke-[2.4]" />
                  </span>
                  <span className="text-[8.5px] font-bold leading-none">Roll No :</span>
                </div>
                <div className="ml-2 -mt-1 pt-1 pb-0.5 px-2.5 rounded-full bg-white/95 border border-[#BBD4F7] text-[9.5px] font-mono font-bold text-[#0F172A] tabular-nums truncate">
                  {student.roll}
                </div>
              </div>

              {/* Session */}
              <div>
                <div className="inline-flex items-center gap-1 bg-[#0A2463] text-white rounded-full pl-0.5 pr-2.5 py-[2px] shadow-2xs">
                  <span className="w-3.5 h-3.5 rounded-full bg-white text-[#0A2463] flex items-center justify-center shrink-0">
                    <Calendar className="w-2.5 h-2.5 stroke-[2.4]" />
                  </span>
                  <span className="text-[8.5px] font-bold leading-none">Session :</span>
                </div>
                <div className="ml-2 -mt-1 pt-1 pb-0.5 px-2.5 rounded-full bg-white/95 border border-[#BBD4F7] text-[9.5px] font-mono font-bold text-[#0F172A] tabular-nums truncate">
                  {sessionLabel}
                </div>
              </div>
            </div>
          </div>

          {/* STUDENT ID CARD Banner + Barcode + Unique ID */}
          <div className="relative z-10 flex flex-col items-center pt-0.5">
            {/* Gold Accent Wave behind Navy Pill */}
            <div className="relative w-full flex items-center justify-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 540 24"
                className="absolute inset-x-0 w-full h-3.5"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id={`gold-mid-${uid}`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#D4AF37" />
                    <stop offset="50%" stopColor="#F8E28C" />
                    <stop offset="100%" stopColor="#D4AF37" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,4 Q120,20 270,12 Q420,20 540,12 Q420,24 270,18 Q120,24 0,16 Z"
                  fill={`url(#gold-mid-${uid})`}
                />
              </svg>
              <div className="relative px-5 py-[3px] rounded-full bg-gradient-to-r from-[#071B4B] via-[#0E3180] to-[#071B4B] text-white font-display text-[11px] font-extrabold tracking-wider shadow-xs">
                STUDENT ID CARD
              </div>
            </div>

            {/* Code-39 Barcode + Unique Student ID */}
            <div className="mt-1.5 flex flex-col items-center">
              <svg
                viewBox={`0 0 ${barcode.totalWidth} 32`}
                className="w-[138px] h-[27px]"
                preserveAspectRatio="none"
                aria-label={`Barcode ${uniqueId}`}
              >
                {barcode.bars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={bar.x}
                    y={0}
                    width={bar.w}
                    height={32}
                    fill="#0F172A"
                  />
                ))}
              </svg>
              <span className="font-mono text-[10px] font-bold tracking-wider text-[#0F172A] tabular-nums mt-0.5">
                {uniqueId}
              </span>
            </div>
          </div>

          {/* Bottom Diagonal Navy/Gold Wave + Open Book Icon + Tagline */}
          <div className="relative w-full h-[64px] shrink-0">
            <svg
              aria-hidden="true"
              viewBox="0 0 540 120"
              className="absolute inset-0 w-full h-full"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id={`navy-bot-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#08205C" />
                  <stop offset="65%" stopColor="#0D348C" />
                  <stop offset="100%" stopColor="#1B56B5" />
                </linearGradient>
                <linearGradient id={`gold-bot-${uid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B8860B" />
                  <stop offset="45%" stopColor="#F5DC7F" />
                  <stop offset="100%" stopColor="#C89B2B" />
                </linearGradient>
              </defs>
              {/* Gold Outer Edge */}
              <path
                d="M0,0 Q130,82 320,120 L0,120 Z"
                fill={`url(#gold-bot-${uid})`}
              />
              {/* Main Left-Bottom Navy Wave */}
              <path
                d="M0,16 Q126,90 295,120 L0,120 Z"
                fill={`url(#navy-bot-${uid})`}
              />
              {/* Bottom Navy Accent */}
              <path
                d="M170,120 Q360,96 540,42 L540,120 Z"
                fill="#071B4B"
                fillOpacity="0.92"
              />
              <path
                d="M185,120 Q370,92 540,34 L540,48 Q370,104 220,120 Z"
                fill={`url(#gold-bot-${uid})`}
              />
            </svg>

            {/* Bottom-Left White Open Book Graphic */}
            <div className="relative z-10 h-full flex items-end justify-between px-3 pb-2">
              <div className="text-white pl-1 pb-0.5">
                <BookOpen className="w-7 h-7 stroke-[2]" />
              </div>

              <div className="text-right pr-1 pb-2.5">
                <div className="text-[9.5px] italic font-bold text-[#08205C] leading-[1.12]">
                  Education
                  <br />
                  Builds a Better Future
                </div>
                <div className="ml-auto mt-0.5 w-20 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* BACK SIDE */
        <div className="relative h-full flex flex-col justify-between">
          {/* Top School Building Illustration + Curved Navy Name Panel */}
          <div className="relative w-full h-[112px] shrink-0 overflow-hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 540 215"
              className="w-full h-full block"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id={`sky-school-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6DB3F2" />
                  <stop offset="65%" stopColor="#B9DCFA" />
                  <stop offset="100%" stopColor="#E6F2FD" />
                </linearGradient>
                <linearGradient id={`gold-back-top-${uid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B8860B" />
                  <stop offset="50%" stopColor="#F5DC7F" />
                  <stop offset="100%" stopColor="#C89B2B" />
                </linearGradient>
              </defs>

              {/* Sky */}
              <rect width="540" height="175" fill={`url(#sky-school-${uid})`} />
              {/* Soft Clouds */}
              <ellipse cx="95" cy="42" rx="46" ry="14" fill="#FFFFFF" fillOpacity="0.65" />
              <ellipse cx="220" cy="30" rx="52" ry="13" fill="#FFFFFF" fillOpacity="0.6" />

              {/* Modern Multi-Story School Building */}
              <rect x="34" y="54" width="235" height="114" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
              <rect x="28" y="48" width="247" height="9" fill="#E2E8F0" />
              {/* Vertical Glass Entrance Tower */}
              <rect x="242" y="34" width="52" height="134" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
              <rect x="252" y="46" width="32" height="118" fill="#64748B" fillOpacity="0.45" />
              {/* Side Wing */}
              <rect x="294" y="64" width="120" height="104" fill="#E2E8F0" />
              {/* Building Windows Grid */}
              {[66, 94, 122].map((wy) =>
                [48, 80, 112, 144, 176, 208].map((wx) => (
                  <rect
                    key={`${wx}-${wy}`}
                    x={wx}
                    y={wy}
                    width="22"
                    height="18"
                    rx="1.5"
                    fill="#334155"
                    fillOpacity="0.72"
                  />
                ))
              )}

              {/* Green School Lawn */}
              <path d="M0,162 Q160,152 380,162 L380,200 L0,200 Z" fill="#4D9E2A" />
              {/* Foreground Trees */}
              <rect x="16" y="132" width="6" height="32" fill="#5C4033" />
              <circle cx="19" cy="110" r="24" fill="#2F7D1E" />
              <circle cx="9" cy="120" r="16" fill="#3C9426" />
              <circle cx="110" cy="144" r="18" fill="#3B8E24" />
              <circle cx="224" cy="148" r="14" fill="#2F7D1E" />

              {/* Gold & White Bottom Separator Curve */}
              <path
                d="M0,188 Q160,154 540,188 L540,215 L0,215 Z"
                fill="#FFFFFF"
              />
              <path
                d="M0,180 Q180,148 540,182 L540,196 Q180,160 0,192 Z"
                fill={`url(#gold-back-top-${uid})`}
              />

              {/* Curved Right Royal Navy Panel */}
              <path
                d="M366,0 L540,0 L540,188 Q390,154 344,122 Q302,88 366,0 Z"
                fill={`url(#gold-back-top-${uid})`}
              />
              <path
                d="M376,0 L540,0 L540,178 Q398,146 354,116 Q314,84 376,0 Z"
                fill="#071B4B"
              />
            </svg>

            {/* School Name Inside Top-Right Navy Curve */}
            <div className="absolute top-2.5 right-2.5 w-[42%] text-center">
              <h3 className="font-display text-[11.5px] font-extrabold text-white leading-[1.18] drop-shadow-xs line-clamp-3">
                {institution.name}
              </h3>
            </div>
          </div>

          {/* Rules & Regulations Heading + List */}
          <div className="relative z-10 px-3.5 pt-1 space-y-1.5">
            <div className="flex items-center justify-center gap-2">
              <span className="h-[1.5px] flex-1 bg-[#0A2463]/75" />
              <span className="px-4 py-[2.5px] rounded-full bg-[#0A2463] text-white font-display text-[10.5px] font-bold tracking-wide shadow-2xs">
                Rules &amp; Regulations
              </span>
              <span className="h-[1.5px] flex-1 bg-[#0A2463]/75" />
            </div>

            <div className="space-y-1.5 pt-0.5">
              {SCHOOL_RULES.map((rule, idx) => {
                const IconComp =
                  idx === 0
                    ? BookOpen
                    : idx === 1
                    ? Handshake
                    : idx === 2
                    ? AlertCircle
                    : idx === 3
                    ? Users
                    : RotateCcw;
                return (
                  <div key={idx} className="flex items-center gap-2 text-left">
                    <span className="w-[18px] h-[18px] rounded-full bg-[#0A2463] text-white flex items-center justify-center shrink-0">
                      <IconComp className="w-2.5 h-2.5 stroke-[2.2]" />
                    </span>
                    <p className="text-[9px] leading-[1.24] text-[#0F172A] font-semibold">
                      {rule}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Soft Blue Container: QR Code (Left) + Divider + School Contact Details (Right) */}
          <div className="relative z-10 px-3 pt-1">
            <div className="rounded-xl bg-[#DCEBFF]/90 border border-[#9DC3F5] px-2.5 py-2 flex items-center gap-2">
              <div className="w-[64px] h-[64px] rounded-md bg-white p-1 border border-[#0A2463]/35 shrink-0 flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`${student.name} QR Code`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-100 rounded animate-pulse" />
                )}
              </div>

              <div className="w-[1.5px] self-stretch bg-[#0A2463]/70 shrink-0 my-0.5" />

              <div className="flex-1 min-w-0 space-y-0.5 text-left">
                <div className="flex items-center gap-1.5 text-[8.5px] text-[#0F172A] font-mono font-semibold tabular-nums">
                  <Phone className="w-2.5 h-2.5 text-[#0A2463] shrink-0" />
                  <span className="truncate">{institution.mobile}</span>
                </div>
                <div className="flex items-start gap-1.5 text-[8.5px] text-[#0F172A] font-medium leading-tight">
                  <MapPin className="w-2.5 h-2.5 text-[#0A2463] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{institution.address}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[8px] text-[#0F172A] font-mono">
                  <Mail className="w-2.5 h-2.5 text-[#0A2463] shrink-0" />
                  <span className="truncate">{emailLabel}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[8px] text-[#0F172A] font-mono">
                  <Globe className="w-2.5 h-2.5 text-[#0A2463] shrink-0" />
                  <span className="truncate">{websiteLabel}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Curved Royal Navy & Gold Footer */}
          <div className="relative w-full h-[38px] shrink-0">
            <svg
              aria-hidden="true"
              viewBox="0 0 540 66"
              className="w-full h-full block"
              preserveAspectRatio="none"
            >
              <path d="M0,4 Q270,48 540,4 L540,66 L0,66 Z" fill="#D4AF37" />
              <path d="M0,14 Q270,58 540,14 L540,66 L0,66 Z" fill="#071B4B" />
            </svg>
            <div className="absolute inset-x-0 bottom-1.5 text-center px-3">
              <span className="text-[8.5px] italic font-medium text-white tracking-wide">
                — Together Towards a Brighter Tomorrow —
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
