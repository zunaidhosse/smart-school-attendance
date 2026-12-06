import React, { useMemo, useState } from 'react';
import { CalendarOff, Check, CheckCheck, Clock, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { playChime } from '../lib/voice';
import {
  AttendanceRecord,
  AttendanceStatus,
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
  toBengaliDigits,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface RollCallTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  attendance: AttendanceRecord[];
  todayDate: string;
  onRefresh: () => Promise<void>;
  onSpeak: (text: string) => void;
}

export const RollCallTab: React.FC<RollCallTabProps> = ({
  institution,
  students,
  attendance,
  todayDate,
  onRefresh,
  onSpeak,
}) => {
  const [classFilter, setClassFilter] = useState<string>('all');
  const [leaveReason, setLeaveReason] = useState<string>('অসুস্থতা');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const classes = INSTITUTION_TYPES[institution.type]?.classes || [];

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.date === todayDate) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [attendance, todayDate]);

  const filtered = useMemo(
    () => students.filter((s) => classFilter === 'all' || s.className === classFilter),
    [students, classFilter]
  );

  const markOne = async (stu: StudentRecord, status: AttendanceStatus) => {
    setBusyId(stu.id);
    try {
      await apiFetch('/api/attendance/mark', {
        method: 'POST',
        body: JSON.stringify({
          studentId: stu.id,
          status,
          date: todayDate,
          note: status === 'leave' ? leaveReason : undefined,
        }),
      });
      await onRefresh();
      if (status === 'present') {
        playChime('success');
        onSpeak(`উপস্থিত: ${stu.name}, রোল ${stu.roll}`);
      } else if (status === 'late') {
        playChime('warning');
        onSpeak(`দেরি: ${stu.name}, রোল ${stu.roll}`);
      } else if (status === 'leave') {
        playChime('warning');
        onSpeak(`অনুমোদিত ছুটি: ${stu.name}, রোল ${stu.roll}`);
      } else {
        playChime('error');
        onSpeak(`অনুপস্থিত: ${stu.name}, রোল ${stu.roll}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const markAllRemainingPresent = async () => {
    setBulkBusy(true);
    try {
      const res = await apiFetch<{ updatedCount: number }>('/api/attendance/mark-unscanned', {
        method: 'POST',
        body: JSON.stringify({
          date: todayDate,
          className: classFilter === 'all' ? '' : classFilter,
          status: 'present',
        }),
      });
      await onRefresh();
      if (res.updatedCount > 0) {
        playChime('success');
        onSpeak(`বাকি ${toBengaliDigits(res.updatedCount)} জনকে উপস্থিত হিসেবে চিহ্নিত করা হয়েছে।`);
      }
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="শ্রেণি নির্বাচন"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-stone-200/90 text-sm font-medium text-[#1C2420]"
          >
            <option value="all">সব শ্রেণি ({toBengaliDigits(students.length)})</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                শ্রেণি {c}
              </option>
            ))}
          </select>

          <select
            aria-label="ছুটির কারণ"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-stone-200/90 text-xs sm:text-sm font-medium text-[#4B5550]"
          >
            <option value="অসুস্থতা">ছুটির কারণ: অসুস্থতা</option>
            <option value="পারিবারিক কাজ">ছুটির কারণ: পারিবারিক কাজ</option>
            <option value="অনুমোদিত ছুটি">ছুটির কারণ: অনুমোদিত ছুটি</option>
          </select>
        </div>

        <button
          type="button"
          onClick={markAllRemainingPresent}
          disabled={bulkBusy || filtered.length === 0}
          className="min-h-[44px] px-5 py-2 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <CheckCheck className="w-4 h-4" />
          <span>{bulkBusy ? 'সংরক্ষণ হচ্ছে...' : 'বাকি সবাইকে উপস্থিত দিন'}</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200/90 p-8 text-center text-sm text-[#57605B]">
          রোল কল করার জন্য প্রথমে শিক্ষার্থী যোগ করুন।
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/90 divide-y divide-stone-100 overflow-hidden">
          {filtered.map((stu) => {
            const rec = attendanceMap.get(stu.id);
            const isBusy = busyId === stu.id;

            return (
              <div
                key={stu.id}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                    <div className="text-xs sm:text-sm text-[#57605B]">
                      শ্রেণি {stu.className} · {stu.section} · রোল{' '}
                      <span className="font-mono tabular-nums">{stu.roll}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void markOne(stu, 'present')}
                    className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      rec?.status === 'present'
                        ? 'bg-[#006A4E] text-white shadow-xs'
                        : 'bg-[#F7F3E8] text-[#1C2420] hover:bg-[#DCF2EA]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>উপস্থিত</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void markOne(stu, 'late')}
                    className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      rec?.status === 'late'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-[#F7F3E8] text-[#1C2420] hover:bg-[#FCEFC7]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>দেরি</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void markOne(stu, 'absent')}
                    className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      rec?.status === 'absent'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-[#F7F3E8] text-[#1C2420] hover:bg-[#FCE4EA]'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>অনুপস্থিত</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void markOne(stu, 'leave')}
                    className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      rec?.status === 'leave'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-[#F7F3E8] text-[#1C2420] hover:bg-sky-100'
                    }`}
                  >
                    <CalendarOff className="w-3.5 h-3.5" />
                    <span>ছুটি</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
