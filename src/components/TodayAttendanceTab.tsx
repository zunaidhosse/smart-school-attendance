import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageSquare, PhoneCall, Search, Sparkles, UserX, Volume2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  AttendanceRecord,
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
  toBengaliDigits,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface TodayAttendanceTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  attendance: AttendanceRecord[];
  todayDate: string;
  onRefresh: () => Promise<void>;
  onSpeak: (text: string) => void;
}

export const TodayAttendanceTab: React.FC<TodayAttendanceTabProps> = ({
  institution,
  students,
  attendance,
  todayDate,
  onRefresh,
  onSpeak,
}) => {
  const [classFilter, setClassFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [markingUnscanned, setMarkingUnscanned] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [noticeTopic, setNoticeTopic] = useState('অভিভাবক সমাবেশ ও উপস্থিতি বিষয়ে জরুরি বিজ্ঞপ্তি');
  const [noticeExtra, setNoticeExtra] = useState('');
  const [generatedNotice, setGeneratedNotice] = useState('');
  const [noticeLoading, setNoticeLoading] = useState(false);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [noticeCopied, setNoticeCopied] = useState(false);

  const classes = INSTITUTION_TYPES[institution.type]?.classes || [];

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      if (rec.date === todayDate) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [attendance, todayDate]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'all' && s.className !== classFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.roll.toLowerCase().includes(q) ||
        String(s.studentCode).includes(q)
      );
    });
  }, [students, classFilter, searchQuery]);

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    let unscanned = 0;
    for (const stu of filteredStudents) {
      const rec = attendanceMap.get(stu.id);
      if (!rec) {
        unscanned += 1;
      } else if (rec.status === 'present') {
        present += 1;
      } else if (rec.status === 'late') {
        late += 1;
      } else if (rec.status === 'leave') {
        leave += 1;
      } else {
        absent += 1;
      }
    }
    return { present, late, absent, leave, unscanned };
  }, [filteredStudents, attendanceMap]);

  const handleVoiceUnscanned = () => {
    const missing = filteredStudents.filter((s) => {
      const rec = attendanceMap.get(s.id);
      return !rec || rec.status === 'absent';
    });

    if (missing.length === 0) {
      onSpeak('অভিনন্দন! এই তালিকার সকল শিক্ষার্থী আজ হাজিরা দিয়েছে।');
      return;
    }

    const previewNames = missing
      .slice(0, 8)
      .map((s) => `${s.name}, শ্রেণি ${s.className}, রোল ${s.roll}`)
      .join('। ');
    const moreText =
      missing.length > 8 ? ` এবং আরও ${toBengaliDigits(missing.length - 8)} জন বাকি আছে।` : '।';
    onSpeak(
      `আজ এখনো স্ক্যান করেনি বা অনুপস্থিত ${toBengaliDigits(missing.length)} জন: ${previewNames}${moreText}`
    );
  };

  const handleMarkRemainingAbsent = async () => {
    setMarkingUnscanned(true);
    try {
      const res = await apiFetch<{ updatedCount: number }>('/api/attendance/mark-unscanned', {
        method: 'POST',
        body: JSON.stringify({
          date: todayDate,
          className: classFilter === 'all' ? '' : classFilter,
          status: 'absent',
        }),
      });
      await onRefresh();
      if (res.updatedCount > 0) {
        onSpeak(`বাকি ${toBengaliDigits(res.updatedCount)} জনকে অনুপস্থিত হিসেবে চিহ্নিত করা হয়েছে।`);
      }
    } finally {
      setMarkingUnscanned(false);
    }
  };

  const buildGuardianMessage = (stu: StudentRecord, rec?: AttendanceRecord): string => {
    const statusLabel = !rec
      ? 'এখনো স্ক্যান করেনি'
      : rec.status === 'present'
      ? `উপস্থিত (সময়: ${rec.time})`
      : rec.status === 'late'
      ? `দেরিতে উপস্থিত (সময়: ${rec.time})`
      : rec.status === 'leave'
      ? `অনুমোদিত ছুটিতে আছে${rec.note ? ` (${rec.note})` : ''}`
      : 'অনুপস্থিত';

    return `আসসালামু আলাইকুম। ${institution.name} থেকে জানানো যাচ্ছে যে, শিক্ষার্থী ${stu.name} (শ্রেণি: ${stu.className}, রোল: ${stu.roll}) আজ (${todayDate}) ${statusLabel}।`;
  };

  const formatBdWaNumber = (mobile: string): string => {
    const digits = mobile.replace(/\D/g, '');
    if (digits.startsWith('880')) return digits;
    if (digits.startsWith('0')) return `88${digits}`;
    return `880${digits}`;
  };

  const handleCopyMessage = async (stu: StudentRecord, rec?: AttendanceRecord) => {
    try {
      await navigator.clipboard.writeText(buildGuardianMessage(stu, rec));
      setCopiedId(stu.id);
      setTimeout(() => setCopiedId((prev) => (prev === stu.id ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleGenerateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoticeError(null);
    setNoticeLoading(true);
    try {
      const res = await apiFetch<{ notice: string }>('/api/ai/guardian-notice', {
        method: 'POST',
        body: JSON.stringify({ topic: noticeTopic, extraInfo: noticeExtra }),
      });
      setGeneratedNotice(res.notice);
    } catch (err) {
      setNoticeError(err instanceof Error ? err.message : 'নোটিশ তৈরি করা যায়নি।');
    } finally {
      setNoticeLoading(false);
    }
  };

  const handleCopyNotice = async () => {
    if (!generatedNotice) return;
    try {
      await navigator.clipboard.writeText(generatedNotice);
      setNoticeCopied(true);
      setTimeout(() => setNoticeCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5">
          <select
            aria-label="শ্রেণি অনুযায়ী ফিল্টার"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white border border-stone-200/90 text-sm font-medium text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
          >
            <option value="all">সব শ্রেণি ({toBengaliDigits(students.length)})</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                শ্রেণি {c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-7 relative">
          <Search className="w-4 h-4 text-[#6B726E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নাম, রোল বা আইডি দিয়ে খুঁজুন..."
            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-white border border-stone-200/90 text-sm text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
          />
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleVoiceUnscanned}
          className="min-h-[44px] px-4 py-2 rounded-full bg-white border border-stone-200 hover:bg-[#F3EFE2] text-sm font-semibold text-[#1C2420] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Volume2 className="w-4 h-4 text-[#006A4E] shrink-0" />
          <span>কারা স্ক্যান করেনি</span>
        </button>

        <button
          type="button"
          onClick={() => setShowNoticeModal(true)}
          className="min-h-[44px] px-4 py-2 rounded-full bg-white border border-stone-200 hover:bg-[#DCF2EA]/50 text-sm font-semibold text-[#006A4E] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>এআই অভিভাবক নোটিশ</span>
        </button>

        {stats.unscanned > 0 && (
          <button
            type="button"
            onClick={handleMarkRemainingAbsent}
            disabled={markingUnscanned}
            className="min-h-[44px] px-4 py-2 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-sm font-semibold text-rose-800 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <UserX className="w-4 h-4 shrink-0" />
            <span>
              {markingUnscanned
                ? 'চিহ্নিত হচ্ছে...'
                : `বাকি ${toBengaliDigits(stats.unscanned)} জনকে অনুপস্থিত দিন`}
            </span>
          </button>
        )}
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#DCF2EA] border border-[#006A4E]/15 p-3.5 sm:p-4 text-center">
          <div className="font-display text-2xl sm:text-3xl font-bold text-[#006A4E] tabular-nums">
            {stats.present}
          </div>
          <div className="text-xs sm:text-sm font-medium text-[#00553E] mt-0.5">উপস্থিত</div>
        </div>

        <div className="rounded-2xl bg-[#FCEFC7] border border-amber-500/20 p-3.5 sm:p-4 text-center">
          <div className="font-display text-2xl sm:text-3xl font-bold text-amber-800 tabular-nums">
            {stats.late}
          </div>
          <div className="text-xs sm:text-sm font-medium text-amber-900 mt-0.5">দেরি</div>
        </div>

        <div className="rounded-2xl bg-[#FCE4EA] border border-rose-500/20 p-3.5 sm:p-4 text-center">
          <div className="font-display text-2xl sm:text-3xl font-bold text-rose-700 tabular-nums">
            {stats.absent}
          </div>
          <div className="text-xs sm:text-sm font-medium text-rose-800 mt-0.5">অনুপস্থিত</div>
        </div>

        <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 sm:p-4 text-center">
          <div className="font-display text-2xl sm:text-3xl font-bold text-sky-800 tabular-nums">
            {stats.leave}
          </div>
          <div className="text-xs sm:text-sm font-medium text-sky-900 mt-0.5">অনুমোদিত ছুটি</div>
        </div>
      </div>

      {/* Student List */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200/90 p-8 text-center space-y-2">
          <p className="text-base font-semibold text-[#1C2420]">কোনো শিক্ষার্থী পাওয়া যায়নি</p>
          <p className="text-sm text-[#57605B]">
            নতুন শিক্ষার্থী যোগ করতে উপরের "শিক্ষার্থী" ট্যাবে যান অথবা ফিল্টার পরিবর্তন করুন।
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/90 divide-y divide-stone-100 overflow-hidden">
          {filteredStudents.map((stu) => {
            const rec = attendanceMap.get(stu.id);
            const message = buildGuardianMessage(stu, rec);
            const smsHref = `sms:${stu.guardianMobile}?body=${encodeURIComponent(message)}`;
            const waHref = `https://wa.me/${formatBdWaNumber(stu.guardianMobile)}?text=${encodeURIComponent(message)}`;

            return (
              <div
                key={stu.id}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF7F0]/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <StudentAvatar
                    photoDataUrl={stu.photoDataUrl}
                    variant={stu.avatarVariant}
                    name={stu.name}
                    sizeClass="w-11 h-11"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-base text-[#1C2420] truncate">
                      {stu.name}
                    </div>
                    <div className="text-xs sm:text-sm text-[#57605B] flex flex-wrap items-center gap-1.5">
                      <span>শ্রেণি {stu.className}</span>
                      <span aria-hidden="true">·</span>
                      <span>{stu.section}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">রোল {stu.roll}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3">
                  {/* Status + Time */}
                  <div className="flex items-center gap-2">
                    {rec ? (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                          rec.status === 'present'
                            ? 'bg-[#DCF2EA] text-[#006A4E]'
                            : rec.status === 'late'
                            ? 'bg-[#FCEFC7] text-amber-900'
                            : rec.status === 'leave'
                            ? 'bg-sky-100 text-sky-900'
                            : 'bg-[#FCE4EA] text-rose-800'
                        }`}
                      >
                        {rec.status === 'present'
                          ? 'উপস্থিত'
                          : rec.status === 'late'
                          ? 'দেরি'
                          : rec.status === 'leave'
                          ? `ছুটি${rec.note ? ` · ${rec.note}` : ''}`
                          : 'অনুপস্থিত'}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600 whitespace-nowrap">
                        স্ক্যান বাকি
                      </span>
                    )}

                    <span className="font-mono text-sm text-[#374151] tabular-nums w-12 text-center">
                      {rec ? rec.time : '—'}
                    </span>
                  </div>

                  {/* Guardian Message Actions */}
                  <div className="flex items-center gap-1.5">
                    <a
                      href={smsHref}
                      title={`অভিভাবককে এসএমএস পাঠান (${stu.guardianMobile})`}
                      className="min-h-[38px] px-3 py-1.5 rounded-full border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-[#1C2420] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#006A4E]" />
                      <span>এসএমএস</span>
                    </a>

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`অভিভাবককে হোয়াটসঅ্যাপে বার্তা পাঠান (${stu.guardianMobile})`}
                      className="min-h-[38px] px-3 py-1.5 rounded-full border border-stone-200 bg-white hover:bg-[#DCF2EA]/50 text-xs font-semibold text-[#1C2420] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-[#006A4E]" />
                      <span>হোয়াটসঅ্যাপ</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleCopyMessage(stu, rec)}
                      title="অভিভাবকের বার্তা কপি করুন"
                      className="min-h-[38px] min-w-[38px] rounded-full border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {copiedId === stu.id ? (
                        <Check className="w-3.5 h-3.5 text-[#006A4E]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AI Guardian Notice Modal */}
      {showNoticeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowNoticeModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#006A4E]">
                <Sparkles className="w-5 h-5" />
                <h3 className="font-display text-lg font-bold">এআই অভিভাবক নোটিশ তৈরি</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNoticeModal(false)}
                aria-label="বন্ধ করুন"
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateNotice} className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B5550]">নোটিশের বিষয়</label>
                <select
                  value={noticeTopic}
                  onChange={(e) => setNoticeTopic(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-sm text-[#1C2420]"
                >
                  <option value="অভিভাবক সমাবেশ ও উপস্থিতি বিষয়ে জরুরি বিজ্ঞপ্তি">
                    অভিভাবক সমাবেশ ও উপস্থিতি বিষয়ে জরুরি বিজ্ঞপ্তি
                  </option>
                  <option value="৭৫%-এর কম উপস্থিতি থাকায় সতর্কীকরণ বার্তা">
                    ৭৫%-এর কম উপস্থিতি থাকায় সতর্কীকরণ বার্তা
                  </option>
                  <option value="আসন্ন সাময়িক পরীক্ষার সময়সূচি ও প্রস্তুতি">
                    আসন্ন সাময়িক পরীক্ষার সময়সূচি ও প্রস্তুতি
                  </option>
                  <option value="সরকারি ছুটির কারণে বিদ্যালয় বন্ধের ঘোষণা">
                    সরকারি ছুটির কারণে বিদ্যালয় বন্ধের ঘোষণা
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4B5550]">
                  অতিরিক্ত তথ্য (তারিখ, সময় বা বিশেষ নির্দেশনা — ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={noticeExtra}
                  onChange={(e) => setNoticeExtra(e.target.value)}
                  placeholder="যেমন: আগামী শনিবার সকাল ১০টায়"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-sm text-[#1C2420]"
                />
              </div>

              {noticeError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                  {noticeError}
                </div>
              )}

              <button
                type="submit"
                disabled={noticeLoading}
                className="min-h-[44px] px-5 py-2 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{noticeLoading ? 'নোটিশ লেখা হচ্ছে...' : 'বাংলা নোটিশ তৈরি করুন'}</span>
              </button>
            </form>

            {generatedNotice && (
              <div className="space-y-2.5 pt-2 border-t border-stone-100">
                <textarea
                  rows={5}
                  value={generatedNotice}
                  onChange={(e) => setGeneratedNotice(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#FAF7F0] border border-stone-200 text-sm text-[#1C2420] leading-relaxed"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyNotice()}
                    className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#DCF2EA] text-[#006A4E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {noticeCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{noticeCopied ? 'কপি হয়েছে' : 'নোটিশ কপি করুন'}</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(generatedNotice)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#006A4E] text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>হোয়াটসঅ্যাপে শেয়ার</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
