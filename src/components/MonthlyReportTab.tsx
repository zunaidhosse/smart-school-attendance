import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, PhoneCall, Printer } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  AttendanceRecord,
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
  toBengaliDigits,
} from '../shared/institutionConfig';

interface MonthlyReportTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  initialMonth: string; // YYYY-MM
}

export const MonthlyReportTab: React.FC<MonthlyReportTabProps> = ({
  institution,
  students,
  initialMonth,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const classes = INSTITUTION_TYPES[institution.type]?.classes || [];

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ attendance: AttendanceRecord[] }>(`/api/attendance?month=${selectedMonth}`)
      .then((res) => {
        if (active) setRecords(res.attendance);
      })
      .catch(() => {
        if (active) setRecords([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMonth]);

  const distinctDays = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      set.add(r.date);
    }
    return set.size;
  }, [records]);

  const rows = useMemo(() => {
    const filtered = students.filter(
      (s) => classFilter === 'all' || s.className === classFilter
    );
    return filtered.map((stu) => {
      const stuRecords = records.filter((r) => r.studentId === stu.id);
      const present = stuRecords.filter((r) => r.status === 'present').length;
      const late = stuRecords.filter((r) => r.status === 'late').length;
      const absent = stuRecords.filter((r) => r.status === 'absent').length;
      const leave = stuRecords.filter((r) => r.status === 'leave').length;
      const totalMarked = present + late + absent + leave;
      const effectiveDays = Math.max(distinctDays, totalMarked) - leave;
      const rate =
        effectiveDays > 0 ? Math.min(100, Math.round(((present + late) / effectiveDays) * 100)) : 0;
      const isLow = effectiveDays > 0 && rate < 75;
      return {
        student: stu,
        present,
        late,
        absent,
        leave,
        rate,
        isLow,
      };
    });
  }, [students, classFilter, records, distinctDays]);

  const classSummaries = useMemo(() => {
    const map = new Map<string, { totalRate: number; count: number; low: number }>();
    for (const r of rows) {
      const cur = map.get(r.student.className) || { totalRate: 0, count: 0, low: 0 };
      cur.totalRate += r.rate;
      cur.count += 1;
      if (r.isLow) cur.low += 1;
      map.set(r.student.className, cur);
    }
    return Array.from(map.entries()).map(([cls, data]) => ({
      className: cls,
      count: data.count,
      avgRate: data.count > 0 ? Math.round(data.totalRate / data.count) : 0,
      lowCount: data.low,
    }));
  }, [rows]);

  const lowCount = rows.filter((r) => r.isLow).length;

  const formatBdWaNumber = (mobile: string): string => {
    const digits = mobile.replace(/\D/g, '');
    if (digits.startsWith('880')) return digits;
    if (digits.startsWith('0')) return `88${digits}`;
    return `880${digits}`;
  };

  const handleDownloadCsv = () => {
    const header = [
      'আইডি',
      'নাম',
      'শ্রেণি',
      'বিভাগ',
      'রোল',
      'উপস্থিত',
      'দেরি',
      'অনুপস্থিত',
      'ছুটি',
      'উপস্থিতির হার (%)',
    ];
    const lines = rows.map((r) => [
      r.student.studentCode,
      `"${r.student.name.replace(/"/g, '""')}"`,
      r.student.className,
      r.student.section,
      r.student.roll,
      r.present,
      r.late,
      r.absent,
      r.leave,
      `${r.rate}%`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${institution.name}-মাসিক-রিপোর্ট-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="report-month" className="block text-xs font-medium text-[#57605B]">
            মাস
          </label>
          <input
            id="report-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-white border-2 border-[#1C2420] text-sm font-semibold text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
          />
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <label htmlFor="report-class" className="block text-xs font-medium text-[#57605B]">
            শ্রেণি
          </label>
          <select
            id="report-class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white border border-stone-200/90 text-sm font-medium text-[#1C2420]"
          >
            <option value="all">সব শ্রেণি</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                শ্রেণি {c}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 flex gap-2">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={rows.length === 0}
            className="flex-1 min-h-[46px] px-3 py-2 rounded-xl bg-[#006A4E] hover:bg-[#00553E] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={rows.length === 0}
            className="min-h-[46px] px-3.5 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-[#1C2420] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-[#006A4E]" />
            <span>প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Class-wise summary strip */}
      {classSummaries.length > 1 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {classSummaries.map((cs) => (
            <div
              key={cs.className}
              className="rounded-xl bg-white border border-stone-200/90 p-3 flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-semibold text-[#1C2420]">শ্রেণি {cs.className}</div>
                <div className="text-[11px] text-[#57605B]">
                  {toBengaliDigits(cs.count)} জন
                </div>
              </div>
              <div
                className={`font-mono text-sm font-bold tabular-nums ${
                  cs.avgRate < 75 ? 'text-rose-700' : 'text-[#006A4E]'
                }`}
              >
                {cs.avgRate}%
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#4B5550]">
        <span>
          এই মাসে হাজিরা নেওয়া হয়েছে{' '}
          <strong className="font-mono text-[#1C2420] tabular-nums">{distinctDays}</strong> দিন।
        </span>
        {lowCount > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full">
            <AlertTriangle className="w-3.5 h-3.5" />
            ৭৫%-এর নিচে উপস্থিতি: {toBengaliDigits(lowCount)} জন
          </span>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200/90 p-8 text-center text-sm text-[#57605B]">
          রিপোর্ট লোড হচ্ছে...
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200/90 p-8 text-center text-sm text-[#57605B]">
          এই মাসের জন্য কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/90 divide-y divide-stone-100 overflow-hidden">
          {rows.map(({ student, present, late, absent, leave, rate, isLow }) => {
            const alertMsg = `আসসালামু আলাইকুম। ${institution.name} থেকে জানানো যাচ্ছে যে, ${selectedMonth} মাসে শিক্ষার্থী ${student.name} (শ্রেণি: ${student.className}, রোল: ${student.roll})-এর উপস্থিতির হার ${rate}% (৭৫%-এর নিচে)। অনুগ্রহ করে নিয়মিত বিদ্যালয়ে উপস্থিতি নিশ্চিত করুন।`;
            const waUrl = `https://wa.me/${formatBdWaNumber(student.guardianMobile)}?text=${encodeURIComponent(alertMsg)}`;

            return (
              <div
                key={student.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF7F0]/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-base text-[#1C2420] truncate">
                    {student.name}
                  </div>
                  <div className="text-xs sm:text-sm text-[#57605B] mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>শ্রেণি {student.className}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      উপস্থিত <span className="font-mono tabular-nums">{present}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      দেরি <span className="font-mono tabular-nums">{late}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      অনুপস্থিত <span className="font-mono tabular-nums">{absent}</span>
                    </span>
                    {leave > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          ছুটি <span className="font-mono tabular-nums">{leave}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  {isLow && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-800 inline-flex items-center gap-1.5"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>অভিভাবক সতর্কতা</span>
                    </a>
                  )}
                  <span
                    className={`px-3.5 py-1 rounded-full font-mono text-sm font-bold tabular-nums ${
                      isLow
                        ? 'bg-[#FCE4EA] text-rose-700'
                        : 'bg-[#DCF2EA] text-[#006A4E]'
                    }`}
                  >
                    {rate}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
