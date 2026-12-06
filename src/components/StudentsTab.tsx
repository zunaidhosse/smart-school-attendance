import React, { useMemo, useState } from 'react';
import { Camera, Download, Edit3, FileSpreadsheet, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { resizeImageFileToDataUrl } from '../lib/imageUtils';
import {
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
  getSectionsForClass,
  toBengaliDigits,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface StudentsTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  onRefresh: () => Promise<void>;
}

export const StudentsTab: React.FC<StudentsTabProps> = ({
  institution,
  students,
  onRefresh,
}) => {
  const typeCfg = INSTITUTION_TYPES[institution.type] || INSTITUTION_TYPES.school;
  const classes = typeCfg.classes;

  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [dob, setDob] = useState('');
  const [session, setSession] = useState(institution.academicSession || '2025 – 2026');
  const [className, setClassName] = useState(classes[0] || '৬ষ্ঠ');
  const [section, setSection] = useState(getSectionsForClass(institution.type, classes[0] || '৬ষ্ঠ')[0] || 'সাধারণ');
  const [roll, setRoll] = useState('');
  const [guardianMobile, setGuardianMobile] = useState('');
  const [avatarVariant, setAvatarVariant] = useState<'boy' | 'girl'>('boy');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoFileName, setPhotoFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [updatingPhotoId, setUpdatingPhotoId] = useState<string | null>(null);

  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editSession, setEditSession] = useState('');
  const [editRoll, setEditRoll] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);

  const availableSections = useMemo(
    () => getSectionsForClass(institution.type, className),
    [institution.type, className]
  );

  const handleClassChange = (newClass: string) => {
    setClassName(newClass);
    const secs = getSectionsForClass(institution.type, newClass);
    if (!secs.includes(section)) {
      setSection(secs[0] || 'সাধারণ');
    }
  };

  const handleNewPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFileName(file.name);
    try {
      const resized = await resizeImageFileToDataUrl(file, 360, 0.85);
      setPhotoDataUrl(resized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          name,
          fatherName: fatherName.trim() || undefined,
          dob: dob.trim() || undefined,
          session: session.trim() || undefined,
          className,
          section,
          roll,
          guardianMobile,
          avatarVariant,
          photoDataUrl,
        }),
      });
      setName('');
      setFatherName('');
      setDob('');
      setRoll('');
      setGuardianMobile('');
      setPhotoDataUrl(undefined);
      setPhotoFileName('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'শিক্ষার্থী যোগ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (stu: StudentRecord) => {
    setEditingStudent(stu);
    setEditName(stu.name);
    setEditFatherName(stu.fatherName || '');
    setEditDob(stu.dob || '');
    setEditSession(stu.session || institution.academicSession || '2025 – 2026');
    setEditRoll(stu.roll);
    setEditMobile(stu.guardianMobile);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/students/${editingStudent.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          fatherName: editFatherName.trim(),
          dob: editDob.trim(),
          session: editSession.trim(),
          roll: editRoll.trim(),
          guardianMobile: editMobile.trim(),
        }),
      });
      setEditingStudent(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'তথ্য হালনাগাদ করা যায়নি।');
    } finally {
      setEditSaving(false);
    }
  };

  const handleRowPhotoChange = async (studentId: string, file?: File) => {
    if (!file) return;
    setUpdatingPhotoId(studentId);
    try {
      const resized = await resizeImageFileToDataUrl(file, 360, 0.85);
      await apiFetch(`/api/students/${studentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ photoDataUrl: resized }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি হালনাগাদ করা যায়নি।');
    } finally {
      setUpdatingPhotoId(null);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    try {
      await apiFetch(`/api/students/${studentId}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'শিক্ষার্থী মুছতে সমস্যা হয়েছে।');
    }
  };

  const parsedBulkRows = useMemo(() => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const results: Array<{
      name: string;
      className: string;
      section: string;
      roll: string;
      guardianMobile: string;
      avatarVariant: 'boy' | 'girl';
      fatherName?: string;
      dob?: string;
      session?: string;
    }> = [];
    for (const line of lines) {
      const cols = line.split(/[,\t]+/).map((c) => c.trim());
      if (cols.length < 2) continue;
      // Skip CSV header row
      if (cols[0] === 'নাম' || cols[0].toLowerCase() === 'name') continue;
      const [bName, bClass, bSection, bRoll, bMobile, bGender, bFather, bDob, bSession] =
        cols.length === 2
          ? [cols[0], className, section, cols[1], '01700000000', 'boy', '', '', '']
          : cols.length === 3
          ? [cols[0], cols[1], section, cols[2], '01700000000', 'boy', '', '', '']
          : [
              cols[0],
              cols[1] || className,
              cols[2] || section,
              cols[3] || '1',
              cols[4] || '01700000000',
              cols[5] || 'boy',
              cols[6] || '',
              cols[7] || '',
              cols[8] || '',
            ];
      if (!bName || !bRoll) continue;
      results.push({
        name: bName,
        className: bClass,
        section: bSection,
        roll: bRoll,
        guardianMobile: bMobile,
        avatarVariant: bGender === 'ছাত্রী' || bGender === 'girl' ? 'girl' : 'boy',
        ...(bFather ? { fatherName: bFather } : {}),
        ...(bDob ? { dob: bDob } : {}),
        ...(bSession ? { session: bSession } : {}),
      });
    }
    return results;
  }, [bulkText, className, section]);

  const handleBulkFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBulkText(String(reader.result || ''));
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleDownloadSampleCsv = () => {
    const sample =
      '\uFEFFনাম,শ্রেণি,বিভাগ,রোল,অভিভাবকের মোবাইল,ছাত্র/ছাত্রী\n' +
      `সাকিব আল হাসান,${classes[0] || '৬ষ্ঠ'},${availableSections[0] || 'সাধারণ'},11,01711223344,ছাত্র\n` +
      `তাসনিম তাবাসসুম,${classes[0] || '৬ষ্ঠ'},${availableSections[0] || 'সাধারণ'},12,01811223344,ছাত্রী\n`;
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'নমুনা-শিক্ষার্থী-তালিকা.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkSubmit = async () => {
    if (parsedBulkRows.length === 0) return;
    setBulkBusy(true);
    setBulkMsg(null);
    setError(null);
    try {
      const res = await apiFetch<{ addedCount: number }>('/api/students/bulk', {
        method: 'POST',
        body: JSON.stringify({ students: parsedBulkRows }),
      });
      setBulkText('');
      setBulkMsg(`সফলভাবে ${toBengaliDigits(res.addedCount)} জন শিক্ষার্থী যুক্ত হয়েছে।`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'একসাথে শিক্ষার্থী যোগ করা যায়নি।');
    } finally {
      setBulkBusy(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.roll.toLowerCase().includes(q) ||
        String(s.studentCode).includes(q)
    );
  }, [students, searchQuery]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: New Student Form */}
      <form
        onSubmit={handleAddStudent}
        className="lg:col-span-5 bg-white rounded-2xl border border-stone-200/90 p-5 space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-[#1C2420]">নতুন শিক্ষার্থী</h2>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="stu-name" className="block text-sm font-medium text-[#4B5550]">
            নাম
          </label>
          <input
            id="stu-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="যেমন: ফাহিম রহমান"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="stu-class" className="block text-sm font-medium text-[#4B5550]">
              শ্রেণি
            </label>
            <select
              id="stu-class"
              value={className}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            >
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stu-section" className="block text-sm font-medium text-[#4B5550]">
              বিভাগ
            </label>
            <select
              id="stu-section"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            >
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="stu-roll" className="block text-sm font-medium text-[#4B5550]">
              রোল
            </label>
            <input
              id="stu-roll"
              type="text"
              required
              value={roll}
              onChange={(e) => setRoll(e.target.value)}
              placeholder="যেমন: 7"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#4B5550]">প্রতীক অবতার</label>
            <div className="grid grid-cols-2 gap-1.5 bg-[#F7F3E8] p-1 rounded-xl border border-stone-200/80 min-h-[44px]">
              <button
                type="button"
                onClick={() => setAvatarVariant('boy')}
                className={`rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  avatarVariant === 'boy' ? 'bg-white text-[#006A4E] shadow-xs' : 'text-[#57605B]'
                }`}
              >
                ছাত্র
              </button>
              <button
                type="button"
                onClick={() => setAvatarVariant('girl')}
                className={`rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  avatarVariant === 'girl' ? 'bg-white text-[#006A4E] shadow-xs' : 'text-[#57605B]'
                }`}
              >
                ছাত্রী
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="stu-mobile" className="block text-sm font-medium text-[#4B5550]">
            অভিভাবকের মোবাইল
          </label>
          <input
            id="stu-mobile"
            type="tel"
            value={guardianMobile}
            onChange={(e) => setGuardianMobile(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="stu-father" className="block text-sm font-medium text-[#4B5550]">
            পিতার নাম (আইডি কার্ডের জন্য)
          </label>
          <input
            id="stu-father"
            type="text"
            value={fatherName}
            onChange={(e) => setFatherName(e.target.value)}
            placeholder="যেমন: মোঃ আব্দুল করিম"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="stu-dob" className="block text-sm font-medium text-[#4B5550]">
              জন্মতারিখ
            </label>
            <input
              id="stu-dob"
              type="text"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              placeholder="15-05-2010"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stu-session" className="block text-sm font-medium text-[#4B5550]">
              শিক্ষাবর্ষ
            </label>
            <input
              id="stu-session"
              type="text"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              placeholder="2025 – 2026"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#4B5550]">
            শিক্ষার্থীর ছবি (ঐচ্ছিক)
          </label>
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F3E8] border border-stone-200/80">
            <label className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-[#1C2420] cursor-pointer hover:bg-stone-50 shrink-0">
              ছবি নির্বাচন
              <input
                type="file"
                accept="image/*"
                onChange={handleNewPhotoSelect}
                className="sr-only"
              />
            </label>
            <span className="text-xs text-[#57605B] truncate">
              {photoFileName || 'কোনো ফাইল নির্বাচিত হয়নি'}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[46px] px-7 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          <span>{submitting ? 'যোগ হচ্ছে...' : 'যোগ করুন'}</span>
        </button>
      </form>

      {/* Right: Student Roster */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#1C2420]">
            নিবন্ধিত শিক্ষার্থী ({toBengaliDigits(filteredStudents.length)})
          </h3>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setShowBulk((v) => !v);
                setBulkMsg(null);
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-stone-200/90 hover:bg-[#F3EFE2] text-xs font-semibold text-[#006A4E] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>একসাথে যোগ (CSV)</span>
            </button>
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-[#6B726E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="খুঁজুন..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-white border border-stone-200/90 text-sm text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
              />
            </div>
          </div>
        </div>

        {showBulk && (
          <div className="bg-white rounded-2xl border border-[#006A4E]/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-[#006A4E]">
                  CSV বা তালিকা থেকে একসাথে শিক্ষার্থী ভর্তি
                </h4>
                <p className="text-xs text-[#57605B]">
                  প্রতি লাইনে লিখুন: নাম, শ্রেণি, বিভাগ, রোল, মোবাইল (অথবা CSV ফাইল আপলোড করুন)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#FAF7F0] border border-stone-200 text-xs font-semibold text-[#1C2420] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#006A4E]" />
                  <span>নমুনা CSV</span>
                </button>
                <label className="min-h-[36px] px-3 py-1 rounded-lg bg-[#FAF7F0] border border-stone-200 text-xs font-semibold text-[#1C2420] flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#006A4E]" />
                  <span>ফাইল দিন</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleBulkFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {bulkMsg && (
              <div className="rounded-xl bg-[#DCF2EA] px-3 py-2 text-xs font-medium text-[#00553E]">
                {bulkMsg}
              </div>
            )}

            <textarea
              rows={4}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`উদাহরণ:\nসাকিব আল হাসান, ${classes[0] || '৬ষ্ঠ'}, ${availableSections[0] || 'সাধারণ'}, 11, 01711223344\nতাসনিম তাবাসসুম, ${classes[0] || '৬ষ্ঠ'}, ${availableSections[0] || 'সাধারণ'}, 12, 01811223344, ছাত্রী`}
              className="w-full p-3 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-xs font-mono text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#57605B]">
                শনাক্ত হয়েছে: <strong className="font-mono">{toBengaliDigits(parsedBulkRows.length)}</strong> জন শিক্ষার্থী
              </span>
              <button
                type="button"
                disabled={bulkBusy || parsedBulkRows.length === 0}
                onClick={() => void handleBulkSubmit()}
                className="min-h-[40px] px-5 py-2 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {bulkBusy ? 'যোগ হচ্ছে...' : 'সবাইকে যোগ করুন'}
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-stone-200/90 divide-y divide-stone-100 overflow-hidden">
          {filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#57605B]">
              কোনো শিক্ষার্থী পাওয়া যায়নি। বামের ফর্ম থেকে নতুন শিক্ষার্থী যোগ করুন।
            </div>
          ) : (
            filteredStudents.map((stu) => (
              <div
                key={stu.id}
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF7F0]/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <StudentAvatar
                    photoDataUrl={stu.photoDataUrl}
                    variant={stu.avatarVariant}
                    name={stu.name}
                    sizeClass="w-12 h-12"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-base text-[#1C2420] truncate">
                      {stu.name}
                    </div>
                    <div className="text-xs text-[#57605B] flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                      <span>আইডি {stu.studentCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{stu.className}</span>
                      <span aria-hidden="true">·</span>
                      <span>রোল {stu.roll}</span>
                      <span aria-hidden="true">·</span>
                      <span>{stu.guardianMobile}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(stu)}
                    className="min-h-[38px] px-3 py-1.5 rounded-full border border-stone-200 bg-white hover:bg-[#FAF7F0] text-xs font-semibold text-[#1C2420] flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#006A4E]" />
                    <span>তথ্য</span>
                  </button>

                  <label className="min-h-[38px] px-3 py-1.5 rounded-full border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-[#1C2420] flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5 text-[#006A4E]" />
                    <span>{updatingPhotoId === stu.id ? '...' : 'ছবি'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        void handleRowPhotoChange(stu.id, f);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>

                  {confirmDeleteId === stu.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDeleteStudent(stu.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        নিশ্চিত
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold cursor-pointer"
                      >
                        না
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(stu.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-full border border-stone-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-[#1C2420] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>মুছুন</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Edit Student Details Modal */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingStudent(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-stone-200 p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1C2420]">
                শিক্ষার্থীর তথ্য হালনাগাদ
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#4B5550]">শিক্ষার্থীর নাম</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#4B5550]">পিতার নাম</label>
              <input
                type="text"
                value={editFatherName}
                onChange={(e) => setEditFatherName(e.target.value)}
                placeholder="যেমন: মোঃ আব্দুল করিম"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4B5550]">রোল নম্বর</label>
                <input
                  type="text"
                  required
                  value={editRoll}
                  onChange={(e) => setEditRoll(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200 font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4B5550]">জন্মতারিখ</label>
                <input
                  type="text"
                  value={editDob}
                  onChange={(e) => setEditDob(e.target.value)}
                  placeholder="15-05-2010"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4B5550]">শিক্ষাবর্ষ</label>
                <input
                  type="text"
                  value={editSession}
                  onChange={(e) => setEditSession(e.target.value)}
                  placeholder="2025 – 2026"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200 font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4B5550]">অভিভাবকের মোবাইল</label>
                <input
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200 font-mono text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="min-h-[40px] px-4 py-1.5 rounded-full border border-stone-200 text-xs font-semibold text-[#4B5550] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="min-h-[40px] px-5 py-1.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {editSaving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
