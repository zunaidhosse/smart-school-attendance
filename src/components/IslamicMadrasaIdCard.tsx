import React, { useId, useMemo } from 'react';
import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { buildCode39Bars } from '../lib/barcode';
import {
  InstitutionPublic,
  StudentRecord,
  formatUniqueStudentId,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface IslamicMadrasaIdCardProps {
  institution: InstitutionPublic;
  student: StudentRecord;
  qrDataUrl?: string;
  side: 'front' | 'back';
  compact?: boolean;
}

const DEFAULT_TERMS = [
  'This card is the property of the institution.',
  'It must be carried at all times while in the premises.',
  'Loss of this card should be reported immediately to the authority.',
  'Misuse of this card is strictly prohibited.',
  'This card is non-transferable.',
];

export const IslamicMadrasaIdCard: React.FC<IslamicMadrasaIdCardProps> = ({
  institution,
  student,
  qrDataUrl,
  side,
  compact = false,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uniqueId = formatUniqueStudentId(student, institution);
  const barcode = useMemo(() => buildCode39Bars(uniqueId), [uniqueId]);

  const motto = institution.motto?.trim() || 'Knowledge • Faith • Good Character';
  const sessionLabel = student.session?.trim() || institution.academicSession?.trim() || '2025 – 2026';
  const fatherLabel = student.fatherName?.trim() || '—';
  const dobLabel = student.dob?.trim() || '—';
  const emailLabel = institution.email?.trim() || '';
  const websiteLabel = institution.website?.trim() || '';

  const textScale = compact ? 'text-[9.5px]' : 'text-[11px]';

  return (
    <div
      className="relative w-full aspect-[540/856] rounded-[18px] overflow-hidden bg-[#FAF8F2] select-none shadow-md"
      style={{
        containerType: 'inline-size',
        boxShadow:
          '0 0 0 2px #004D32, 0 0 0 4.5px #D4AF37, 0 12px 26px -10px rgba(0, 56, 36, 0.35)',
      }}
    >
      {/* Subtle Islamic Geometric Pattern Overlay */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.08]"
      >
        <defs>
          <pattern
            id={`geo-${uid}`}
            width="36"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M18 2 L22 14 L34 18 L22 22 L18 34 L14 22 L2 18 L14 14 Z"
              fill="none"
              stroke="#006A4E"
              strokeWidth="0.9"
            />
            <circle cx="18" cy="18" r="4" fill="none" stroke="#B8860B" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#geo-${uid})`} />
      </svg>

      {side === 'front' ? (
        <div className="relative h-full flex flex-col justify-between">
          {/* Top Emerald & Gold Islamic Arch Header */}
          <div className="relative w-full">
            <svg
              viewBox="0 0 540 176"
              className="w-full aspect-[540/176] block"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`emerald-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#00422B" />
                  <stop offset="50%" stopColor="#006A4E" />
                  <stop offset="100%" stopColor="#00442D" />
                </linearGradient>
                <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#A67C00" />
                  <stop offset="35%" stopColor="#F5DC7F" />
                  <stop offset="65%" stopColor="#D4AF37" />
                  <stop offset="100%" stopColor="#9E7300" />
                </linearGradient>
                <pattern
                  id={`archgeo-${uid}`}
                  width="28"
                  height="28"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M14 2 L18 10 L26 14 L18 18 L14 26 L10 18 L2 14 L10 10 Z"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity="0.12"
                    strokeWidth="0.8"
                  />
                </pattern>
              </defs>

              {/* Gold Outer Arch */}
              <path
                d="M0,0 L540,0 L540,144 Q474,154 422,118 Q346,126 270,94 Q194,126 118,118 Q66,154 0,144 Z"
                fill={`url(#gold-${uid})`}
              />
              {/* Main Emerald Arch */}
              <path
                d="M0,0 L540,0 L540,136 Q474,146 422,110 Q346,118 270,84 Q194,118 118,110 Q66,146 0,136 Z"
                fill={`url(#emerald-${uid})`}
              />
              <path
                d="M0,0 L540,0 L540,136 Q474,146 422,110 Q346,118 270,84 Q194,118 118,110 Q66,146 0,136 Z"
                fill={`url(#archgeo-${uid})`}
              />
            </svg>

            {/* Arabic Bismillah — Centered Inside Dark Emerald Zone */}
            <div className="absolute inset-x-0 top-0 h-[46%] flex items-center justify-center px-6 pt-1 pb-1.5">
              <p
                dir="rtl"
                className="font-bold text-[#FCE89C] text-center whitespace-nowrap"
                style={{
                  fontFamily: '"Amiri", "Noto Naskh Arabic", serif',
                  fontSize: '6.9cqw',
                  lineHeight: 1.5,
                  letterSpacing: 'normal',
                  textShadow: '0 1px 2px rgba(0, 28, 18, 0.55)',
                }}
              >
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </p>
            </div>
          </div>

          {/* Faint Background Mosque Silhouette in Body */}
          <svg
            aria-hidden="true"
            viewBox="0 0 540 160"
            className="absolute left-0 right-0 top-[29%] w-full opacity-[0.07] pointer-events-none"
          >
            <path
              d="M0,160 L0,120 L24,120 L24,95 L32,80 L40,95 L40,120 L65,120 Q85,78 105,120 L145,120 L145,160 Z M395,160 L395,120 L420,120 Q445,74 470,120 L498,120 L498,95 L506,78 L514,95 L514,120 L540,120 L540,160 Z"
              fill="#006A4E"
            />
          </svg>

          {/* Center Emblem + Institution Title + Pill */}
          <div className="relative px-3.5 -mt-[13%] flex flex-col items-center text-center">
            {institution.logoDataUrl ? (
              <div className="w-12 h-12 rounded-full bg-white p-0.5 border-2 border-[#D4AF37] shadow-xs flex items-center justify-center overflow-hidden">
                <img
                  src={institution.logoDataUrl}
                  alt={institution.name}
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
            ) : (
              /* Iconic Mosque Dome + Open Book Emblem (matches Attachment 2) */
              <svg viewBox="0 0 120 74" className="w-16 h-10 drop-shadow-xs" aria-hidden="true">
                <path
                  d="M60 6 L60 12 M56 10 Q60 4 64 10"
                  stroke="#D4AF37"
                  strokeWidth="2"
                  fill="none"
                />
                <path
                  d="M36 46 Q36 22 60 14 Q84 22 84 46 Z"
                  fill="#006A4E"
                  stroke="#D4AF37"
                  strokeWidth="1.5"
                />
                <rect x="26" y="34" width="6" height="16" fill="#005236" rx="1" />
                <rect x="88" y="34" width="6" height="16" fill="#005236" rx="1" />
                <path
                  d="M18 52 Q39 45 60 54 Q81 45 102 52 L98 62 Q79 56 60 63 Q41 56 22 62 Z"
                  fill="#004D32"
                  stroke="#D4AF37"
                  strokeWidth="1.3"
                />
              </svg>
            )}

            <h3
              className={`font-display ${
                compact ? 'text-[14px]' : 'text-[17px]'
              } font-bold text-[#01462E] leading-tight mt-0.5 px-2`}
            >
              {institution.name}
            </h3>
            <p className="text-[9.5px] font-medium text-[#006A4E] tracking-tight mt-0.5">
              {motto}
            </p>

            {/* Ornamental divider */}
            <div className="flex items-center justify-center gap-1.5 w-36 my-1">
              <span className="h-[1px] flex-1 bg-[#006A4E]/45" />
              <span className="w-1.5 h-1.5 rotate-45 bg-[#D4AF37] inline-block" />
              <span className="h-[1px] flex-1 bg-[#006A4E]/45" />
            </div>

            {/* Student ID Card Title Badge */}
            <div className="px-5 py-0.5 rounded-full bg-gradient-to-r from-[#00482F] via-[#006A4E] to-[#00482F] border border-[#D4AF37]/70 text-white font-display text-[11px] font-bold tracking-wide shadow-xs">
              Student ID Card
            </div>
          </div>

          {/* Photo + Key-Value Fields */}
          <div className="relative px-3.5 py-1.5 grid grid-cols-12 gap-2.5 items-center">
            <div className="col-span-5 flex justify-center">
              <div className="p-0.5 rounded-xl border-2 border-[#005A3C] bg-[#008C5F] shadow-xs w-full max-w-[112px] aspect-[4/4.8] overflow-hidden flex items-center justify-center">
                {student.photoDataUrl ? (
                  <img
                    src={student.photoDataUrl}
                    alt={student.name}
                    className="w-full h-full object-cover rounded-[9px]"
                  />
                ) : (
                  <StudentAvatar
                    photoDataUrl={undefined}
                    variant={student.avatarVariant}
                    name={student.name}
                    sizeClass="w-full h-full rounded-[9px]"
                  />
                )}
              </div>
            </div>

            <div className={`col-span-7 space-y-0.5 text-left ${textScale} text-[#1A2420]`}>
              <div className="grid grid-cols-[44px_8px_1fr] items-baseline leading-snug">
                <span className="font-semibold text-[#01462E]">Name</span>
                <span>:</span>
                <span className="font-bold text-[#111827] truncate">{student.name}</span>
              </div>
              <div className="grid grid-cols-[44px_8px_1fr] items-baseline leading-snug">
                <span className="font-semibold text-[#01462E]">Father</span>
                <span>:</span>
                <span className="font-medium truncate">{fatherLabel}</span>
              </div>
              <div className="grid grid-cols-[44px_8px_1fr] items-baseline leading-snug">
                <span className="font-semibold text-[#01462E]">Class</span>
                <span>:</span>
                <span className="font-medium truncate">
                  {student.className} ({student.section})
                </span>
              </div>
              <div className="grid grid-cols-[44px_8px_1fr] items-baseline leading-snug">
                <span className="font-semibold text-[#01462E]">Roll No</span>
                <span>:</span>
                <span className="font-mono font-semibold tabular-nums">{student.roll}</span>
              </div>
              <div className="grid grid-cols-[44px_8px_1fr] items-baseline leading-snug">
                <span className="font-semibold text-[#01462E]">Session</span>
                <span>:</span>
                <span className="font-mono text-[9.5px] tabular-nums">{sessionLabel}</span>
              </div>
              <div className="grid grid-cols-[44px_8px_1fr] items-baseline leading-snug">
                <span className="font-semibold text-[#01462E]">DOB</span>
                <span>:</span>
                <span className="font-mono text-[9.5px] tabular-nums">{dobLabel}</span>
              </div>
            </div>
          </div>

          {/* Barcode (Left) + Principal Signature (Right) */}
          <div className="relative px-4 pb-1 flex items-end justify-between gap-2">
            <div className="flex flex-col items-center">
              <svg
                viewBox={`0 0 ${barcode.totalWidth} 32`}
                className="w-[108px] h-[26px]"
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
                    fill="#111827"
                  />
                ))}
              </svg>
              <span className="font-mono text-[9.5px] font-bold tracking-wider text-[#111827] tabular-nums mt-0.5">
                {uniqueId}
              </span>
            </div>

            <div className="flex flex-col items-center min-w-[82px]">
              {institution.principalSignatureDataUrl ? (
                <img
                  src={institution.principalSignatureDataUrl}
                  alt="Principal Signature"
                  className="h-7 max-w-[82px] object-contain"
                />
              ) : (
                <svg viewBox="0 0 110 34" className="w-20 h-7" aria-hidden="true">
                  <path
                    d="M12 26 C22 10, 34 6, 30 22 C28 28, 42 14, 48 18 C52 20, 56 12, 62 18 C67 22, 74 12, 82 17 C88 20, 96 14, 102 15"
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M10 27 Q54 22 96 24"
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
              <div className="w-full border-t border-[#1C2420]/75 pt-0.5 text-center text-[9.5px] font-bold text-[#01462E]">
                Principal
              </div>
            </div>
          </div>

          {/* Bottom Curved Emerald & Gold Footer */}
          <div className="relative w-full">
            <svg
              viewBox="0 0 540 64"
              className="w-full block"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,10 Q270,48 540,10 L540,64 L0,64 Z"
                fill="#D4AF37"
              />
              <path
                d="M0,18 Q270,56 540,18 L540,64 L0,64 Z"
                fill="#004D32"
              />
            </svg>
            <div className="absolute inset-x-0 bottom-1.5 text-center px-3">
              <span className="text-[9.5px] italic font-medium text-[#FAF8F2] tracking-wide">
                — May Allah make us righteous —
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* BACK SIDE */
        <div className="relative h-full flex flex-col justify-between">
          {/* Scenic Mosque Skyline Header */}
          <div className="relative w-full">
            <svg
              viewBox="0 0 540 232"
              className="w-full block"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#003E28" />
                  <stop offset="55%" stopColor="#076D4B" />
                  <stop offset="100%" stopColor="#A9D6BE" />
                </linearGradient>
              </defs>
              <rect width="540" height="218" fill={`url(#sky-${uid})`} />

              {/* Crescent Moon & Star */}
              <circle cx="468" cy="64" r="14" fill="#F9E79F" />
              <circle cx="473" cy="61" r="11.5" fill="#04593C" />
              <polygon
                points="484,54 486,58 490,58 487,61 488,65 484,62 480,65 481,61 478,58 482,58"
                fill="#F9E79F"
              />

              {/* Multi-Dome Mosque Silhouette */}
              <path
                d="M0,210 L0,162 L18,162 L18,132 L25,112 L32,132 L32,162 L52,162 Q78,108 104,162 L120,162 L120,122 L127,102 L134,122 L134,162 L162,162 L162,140 Q180,122 198,140 L198,162 L218,162 L218,118 L224,96 L230,118 L230,162 Q270,84 310,162 L322,162 L322,136 Q340,118 358,136 L358,162 L378,162 L378,110 L385,84 L392,110 L392,162 L416,162 Q442,114 468,162 L486,162 L486,132 L493,115 L500,132 L500,162 L540,162 L540,210 Z"
                fill="#004C31"
                fillOpacity="0.92"
              />

              {/* Sweeping Gold Arch */}
              <path
                d="M0,204 Q270,134 540,204 L540,232 L0,232 Z"
                fill="#D4AF37"
              />
              <path
                d="M0,214 Q270,144 540,214 L540,232 L0,232 Z"
                fill="#FAF8F2"
              />
            </svg>

            {/* Top Header Title */}
            <div className="absolute inset-x-0 top-3.5 text-center px-3">
              <h3
                className={`font-display ${
                  compact ? 'text-[14px]' : 'text-[17px]'
                } font-bold text-white leading-tight drop-shadow-xs`}
              >
                {institution.name}
              </h3>
              <div className="flex items-center justify-center gap-2 mt-0.5">
                <span className="h-[1px] w-7 bg-white/75" />
                <span className="text-[10.5px] font-semibold text-[#F9E79F]">
                  Student ID Card
                </span>
                <span className="h-[1px] w-7 bg-white/75" />
              </div>
            </div>

            {/* Terms & Conditions Pill */}
            <div className="absolute inset-x-0 bottom-0 flex justify-center">
              <span className="px-5 py-0.5 rounded-full bg-gradient-to-r from-[#00482F] via-[#006A4E] to-[#00482F] border border-[#D4AF37]/75 text-white font-display text-[11px] font-bold shadow-xs">
                Terms &amp; Conditions
              </span>
            </div>
          </div>

          {/* Rules List */}
          <div className="relative px-4 pt-1.5 space-y-1">
            {DEFAULT_TERMS.map((rule, idx) => (
              <div key={idx} className="flex items-start gap-2 text-left">
                <span className="w-4 h-4 rounded-full bg-[#005A3C] text-white font-mono text-[9px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <p className="text-[9.5px] leading-snug text-[#1F2937] font-medium">{rule}</p>
              </div>
            ))}
          </div>

          {/* 8-Point Star Divider */}
          <div className="relative px-4 flex items-center justify-center gap-2 py-0.5">
            <span className="h-[1px] flex-1 bg-[#006A4E]/45" />
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#006A4E]" aria-hidden="true">
              <path
                d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <rect
                x="7.5"
                y="7.5"
                width="9"
                height="9"
                fill="none"
                stroke="#B8860B"
                strokeWidth="1.2"
              />
            </svg>
            <span className="h-[1px] flex-1 bg-[#006A4E]/45" />
          </div>

          {/* Bottom QR + Contact Us */}
          <div className="relative px-3.5 pb-1 flex items-center justify-between gap-2.5">
            <div className="w-[74px] h-[74px] rounded-xl border-2 border-[#005A3C] bg-white p-1 shrink-0 flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`${student.name} QR Code`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full bg-stone-100 rounded animate-pulse" />
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1 text-left">
              <div className="inline-block px-3.5 py-0.5 rounded-full bg-[#005236] text-white text-[9.5px] font-bold">
                Contact Us
              </div>
              <div className="flex items-center gap-1.5 text-[9px] text-[#1C2420] font-mono tabular-nums">
                <Phone className="w-3 h-3 text-[#005A3C] shrink-0" />
                <span className="truncate">{institution.mobile}</span>
              </div>
              <div className="flex items-start gap-1.5 text-[9px] text-[#1C2420] leading-tight">
                <MapPin className="w-3 h-3 text-[#005A3C] shrink-0 mt-0.5" />
                <span className="line-clamp-2">{institution.address}</span>
              </div>
              {(emailLabel || websiteLabel) && (
                <div className="space-y-0.5">
                  {emailLabel && (
                    <div className="flex items-center gap-1.5 text-[8.5px] text-[#1C2420] font-mono">
                      <Mail className="w-3 h-3 text-[#005A3C] shrink-0" />
                      <span className="truncate">{emailLabel}</span>
                    </div>
                  )}
                  {websiteLabel && (
                    <div className="flex items-center gap-1.5 text-[8.5px] text-[#1C2420] font-mono">
                      <Globe className="w-3 h-3 text-[#005A3C] shrink-0" />
                      <span className="truncate">{websiteLabel}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Curved Emerald & Gold Footer */}
          <div className="relative w-full">
            <svg
              viewBox="0 0 540 58"
              className="w-full block"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,10 Q270,42 540,10 L540,58 L0,58 Z"
                fill="#D4AF37"
              />
              <path
                d="M0,17 Q270,49 540,17 L540,58 L0,58 Z"
                fill="#004D32"
              />
            </svg>
            <div className="absolute inset-x-0 bottom-1.5 text-center px-3">
              <span className="text-[9px] italic font-medium text-[#FAF8F2] tracking-wide">
                — Islamic Education for a Better Tomorrow —
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
