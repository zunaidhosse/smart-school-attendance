import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Eye, FileDown, ShieldCheck, X } from 'lucide-react';
import { downloadAllIdCardsPdf, downloadSingleIdCardPdf } from '../lib/idCardPdf';
import {
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
  toBengaliDigits,
} from '../shared/institutionConfig';
import { BangladeshFlag, StudentAvatar } from './HeritageVisuals';

interface IdCardsTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
}

export const IdCardsTab: React.FC<IdCardsTabProps> = ({ institution, students }) => {
  const [classFilter, setClassFilter] = useState<string>('all');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [busyAll, setBusyAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewStudent, setPreviewStudent] = useState<StudentRecord | null>(null);

  const classes = INSTITUTION_TYPES[institution.type]?.classes || [];

  const filteredStudents = useMemo(
    () => students.filter((s) => classFilter === 'all' || s.className === classFilter),
    [students, classFilter]
  );

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const s of students) {
        try {
          next[s.id] = await QRCode.toDataURL(s.qrPayload, {
            width: 300,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: { dark: '#0F172A', light: '#FFFFFF' },
          });
        } catch {
          // Ignore individual QR errors
        }
      }
      if (active) setQrMap(next);
    };
    void generateAll();
    return () => {
      active = false;
    };
  }, [students]);

  const handleBulkPdf = async () => {
    setBusyAll(true);
    try {
      await downloadAllIdCardsPdf(institution, filteredStudents);
    } finally {
      setBusyAll(false);
    }
  };

  const handleSinglePdf = async (stu: StudentRecord) => {
    setBusyId(stu.id);
    try {
      await downloadSingleIdCardPdf(institution, stu);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-stone-200/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#4B5550] leading-relaxed">
          <ShieldCheck className="w-5 h-5 text-[#006A4E] shrink-0 mt-0.5" />
          <p>
            প্রতিটি কার্ডের আইডি আলাদা ও কিউআর গোপন সংকেতে সই করা। নকল বা অন্য প্রতিষ্ঠানের কার্ড ধরা পড়বে। PDF করে ছেপে শিক্ষার্থীকে দিন।
          </p>
        </div>

        <select
          aria-label="শ্রেণি অনুযায়ী ফিল্টার"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-xs sm:text-sm font-medium text-[#1C2420] shrink-0"
        >
          <option value="all">সব শ্রেণি ({toBengaliDigits(students.length)})</option>
          {classes.map((c) => (
            <option key={c} value={c}>
              শ্রেণি {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <button
          type="button"
          onClick={() => void handleBulkPdf()}
          disabled={busyAll || filteredStudents.length === 0}
          className="min-h-[46px] px-6 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <FileDown className="w-4 h-4" />
          <span>{busyAll ? 'PDF তৈরি হচ্ছে...' : 'সব কার্ড PDF ডাউনলোড'}</span>
        </button>
      </div>

      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200/90 p-8 text-center text-sm text-[#57605B]">
          আইডি কার্ড তৈরি করতে প্রথমে "শিক্ষার্থী" ট্যাবে শিক্ষার্থী যোগ করুন।
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {filteredStudents.map((stu) => (
            <div
              key={stu.id}
              className="bg-white rounded-2xl border-2 border-[#1C2420]/85 p-3 sm:p-4 flex flex-col items-center text-center space-y-2.5"
            >
              {/* Card Header */}
              <div className="w-full flex items-start justify-center gap-2">
                {institution.logoDataUrl ? (
                  <img
                    src={institution.logoDataUrl}
                    alt={institution.name}
                    className="w-8 h-6 object-cover rounded border border-stone-200 shrink-0 mt-0.5"
                  />
                ) : (
                  <BangladeshFlag className="w-9 h-6 shrink-0 mt-0.5" />
                )}
                <div className="text-left min-w-0">
                  <div className="font-display text-xs sm:text-sm font-bold text-[#1C2420] leading-tight truncate">
                    {institution.name}
                  </div>
                  <div className="text-[11px] text-[#57605B] truncate">{institution.address}</div>
                </div>
              </div>

              {/* QR Code */}
              <div className="w-full aspect-square max-w-[156px] bg-white p-1 flex items-center justify-center">
                {qrMap[stu.id] ? (
                  <img
                    src={qrMap[stu.id]}
                    alt={`${stu.name} এর কিউআর কোড`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full bg-stone-100 rounded-lg animate-pulse" />
                )}
              </div>

              {/* Avatar */}
              <StudentAvatar
                photoDataUrl={stu.photoDataUrl}
                variant={stu.avatarVariant}
                name={stu.name}
                sizeClass="w-16 h-16"
              />

              {/* Student Details */}
              <div className="space-y-0.5 w-full">
                <div className="font-display text-sm sm:text-base font-bold text-[#1C2420] truncate">
                  {stu.name}
                </div>
                <div className="text-xs text-[#4B5550]">
                  শ্রেণি {stu.className} · রোল <span className="font-mono tabular-nums">{stu.roll}</span>
                </div>
                <div className="text-xs text-[#4B5550] font-mono tabular-nums">
                  আইডি {stu.studentCode}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-center gap-2 pt-1 w-full">
                <button
                  type="button"
                  onClick={() => void handleSinglePdf(stu)}
                  disabled={busyId === stu.id}
                  className="min-h-[36px] px-4 py-1 rounded-full border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-[#1C2420] cursor-pointer disabled:opacity-50"
                >
                  {busyId === stu.id ? '...' : 'PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStudent(stu)}
                  title="পূর্ণাঙ্গ আইডি কার্ড প্রিভিউ"
                  className="min-h-[36px] min-w-[36px] rounded-full border border-stone-200 bg-[#FAF7F0] hover:bg-[#EFE9D8] text-[#006A4E] flex items-center justify-center cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full ID Card Modal Preview (matches Screenshot 3 & 6) */}
      {previewStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewStudent(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl overflow-hidden shadow-2xl border border-stone-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Emerald Card Header */}
            <div className="bg-[#006A4E] text-white p-4 relative">
              <button
                type="button"
                onClick={() => setPreviewStudent(null)}
                aria-label="বন্ধ করুন"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 mb-2">
                {institution.logoDataUrl ? (
                  <img
                    src={institution.logoDataUrl}
                    alt={institution.name}
                    className="w-11 h-7 object-cover rounded border border-white/60 bg-white"
                  />
                ) : (
                  <div className="border border-white/80 rounded p-0.5 bg-[#006A4E]">
                    <BangladeshFlag className="w-10 h-6" />
                  </div>
                )}
              </div>
              <div className="text-center space-y-0.5">
                <h3 className="font-display text-xl font-bold">{institution.name}</h3>
                <p className="text-xs text-emerald-100">{institution.address}</p>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-4">
                <StudentAvatar
                  photoDataUrl={previewStudent.photoDataUrl}
                  variant={previewStudent.avatarVariant}
                  name={previewStudent.name}
                  sizeClass="w-24 h-28"
                />
                <div className="space-y-1 min-w-0">
                  <div className="font-display text-xl font-bold text-[#1C2420]">
                    {previewStudent.name}
                  </div>
                  <div className="text-sm text-[#475569]">শ্রেণি: {previewStudent.className}</div>
                  <div className="text-sm text-[#475569]">বিভাগ: {previewStudent.section}</div>
                  <div className="text-sm text-[#475569] font-mono tabular-nums">
                    রোল: {previewStudent.roll}
                  </div>
                  <div className="text-sm text-[#475569] font-mono tabular-nums">
                    আইডি: {previewStudent.studentCode}
                  </div>
                </div>
              </div>

              <div className="flex justify-center pt-1">
                {qrMap[previewStudent.id] && (
                  <img
                    src={qrMap[previewStudent.id]}
                    alt="QR Code"
                    className="w-52 h-52 object-contain"
                  />
                )}
              </div>

              <p className="text-center text-xs text-[#64748B]">
                কিউআর স্ক্যান করে হাজিরা দিন
              </p>

              <button
                type="button"
                onClick={() => void handleSinglePdf(previewStudent)}
                className="w-full min-h-[44px] rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>এই কার্ড PDF ডাউনলোড করুন</span>
              </button>
            </div>

            {/* Bottom green/red strip */}
            <div className="h-2.5 flex">
              <div className="w-[72%] bg-[#006A4E]" />
              <div className="w-[28%] bg-[#F42A41]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
