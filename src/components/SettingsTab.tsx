import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Database,
  Download,
  ExternalLink,
  Headphones,
  LogOut,
  Phone,
  QrCode,
  Rocket,
  RotateCcw,
  Save,
  Share2,
  Smartphone,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { resizeImageFileToDataUrl } from '../lib/imageUtils';
import {
  INSTITUTION_TYPES,
  InstitutionPublic,
  InstitutionType,
} from '../shared/institutionConfig';
import { PWAInstallButton } from './PWAInstallBanner';
import { APPS_SHARE_URL, HELPLINE_URL } from './QuickSettingsModal';

interface SettingsTabProps {
  institution: InstitutionPublic;
  onUpdated: (inst: InstitutionPublic) => void;
  onLogout: () => Promise<void>;
  onDataRestored?: () => Promise<void>;
}

interface BackupPayload {
  exportedAt?: string;
  version?: number;
  students: unknown[];
  attendance: unknown[];
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  institution,
  onUpdated,
  onLogout,
  onDataRestored,
}) => {
  const [name, setName] = useState(institution.name);
  const [type, setType] = useState<InstitutionType>(institution.type);
  const [address, setAddress] = useState(institution.address);
  const [eiin, setEiin] = useState(institution.eiin);
  const [lateCutoffTime, setLateCutoffTime] = useState(institution.lateCutoffTime);
  const [voiceEnabled, setVoiceEnabled] = useState(institution.voiceEnabled);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(institution.logoDataUrl);
  const [motto, setMotto] = useState(institution.motto || '');
  const [academicSession, setAcademicSession] = useState(
    institution.academicSession || '2025 – 2026'
  );
  const [email, setEmail] = useState(institution.email || '');
  const [website, setWebsite] = useState(institution.website || '');
  const [principalSignatureDataUrl, setPrincipalSignatureDataUrl] = useState<string | undefined>(
    institution.principalSignatureDataUrl
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    payload: BackupPayload;
  } | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showShareQr, setShowShareQr] = useState(false);
  const [shareQrDataUrl, setShareQrDataUrl] = useState('');

  useEffect(() => {
    setPrincipalSignatureDataUrl(institution.principalSignatureDataUrl);
  }, [institution.principalSignatureDataUrl]);

  useEffect(() => {
    if (!showShareQr || shareQrDataUrl) return;
    let active = true;
    QRCode.toDataURL(APPS_SHARE_URL, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#004D32', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setShareQrDataUrl(url);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [showShareQr, shareQrDataUrl]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const resized = await resizeImageFileToDataUrl(file, 260, 0.86);
    setLogoDataUrl(resized);
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const resized = await resizeImageFileToDataUrl(file, 320, 0.9);
    setPrincipalSignatureDataUrl(resized);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await apiFetch<{ institution: InstitutionPublic }>('/api/institution', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          type,
          address,
          eiin,
          motto,
          academicSession,
          email,
          website,
          lateCutoffTime,
          voiceEnabled,
          logoDataUrl: logoDataUrl ?? null,
          principalSignatureDataUrl: principalSignatureDataUrl ?? null,
        }),
      });
      onUpdated(res.institution);
      setSavedMsg('প্রতিষ্ঠানের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    setBackupFeedback(null);
    try {
      const data = await apiFetch<BackupPayload>('/api/institution/backup');
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = new Date().toISOString().slice(0, 10);
      const safeName = institution.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'hajira';
      a.href = url;
      a.download = `${safeName}-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupFeedback({
        type: 'success',
        text: `ব্যাকআপ ডাউনলোড হয়েছে (${data.students.length} জন শিক্ষার্থী, ${data.attendance.length} টি হাজিরা রেকর্ড)।`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ব্যাকআপ ডাউনলোড করা যায়নি।',
      });
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupFeedback(null);
    setPendingRestore(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.attendance)) {
        setBackupFeedback({
          type: 'error',
          text: 'সঠিক হাজিরা এআই ব্যাকআপ JSON ফাইল নির্বাচন করুন।',
        });
        return;
      }

      setPendingRestore({
        fileName: file.name,
        payload: {
          exportedAt: parsed.exportedAt,
          version: parsed.version,
          students: parsed.students,
          attendance: parsed.attendance,
        },
      });
    } catch {
      setBackupFeedback({
        type: 'error',
        text: 'JSON ফাইলটি পড়া যায়নি। অনুগ্রহ করে সঠিক ব্যাকআপ ফাইল দিন।',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    setBackupFeedback(null);
    try {
      const res = await apiFetch<{ studentsCount: number; attendanceCount: number }>(
        '/api/institution/restore',
        {
          method: 'POST',
          body: JSON.stringify({
            students: pendingRestore.payload.students,
            attendance: pendingRestore.payload.attendance,
          }),
        }
      );
      setPendingRestore(null);
      await onDataRestored?.();
      setBackupFeedback({
        type: 'success',
        text: `রিস্টোর সম্পন্ন: ${res.studentsCount} জন শিক্ষার্থী ও ${res.attendanceCount} টি হাজিরার রেকর্ড পুনরুদ্ধার হয়েছে।`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ব্যাকআপ রিস্টোর করা যায়নি।',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Settings Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white rounded-2xl border border-stone-200/90 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#1C2420]">প্রতিষ্ঠানের সেটিংস</h2>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="min-h-[38px] px-4 py-1.5 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-800 flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লগআউট</span>
          </button>
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-[#DCF2EA] border border-[#006A4E]/20 px-4 py-2.5 text-sm text-[#00553E] font-medium">
            {savedMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="set-name" className="block text-sm font-medium text-[#4B5550]">
              প্রতিষ্ঠানের নাম
            </label>
            <input
              id="set-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-type" className="block text-sm font-medium text-[#4B5550]">
              প্রতিষ্ঠানের ধরন
            </label>
            <select
              id="set-type"
              value={type}
              onChange={(e) => setType(e.target.value as InstitutionType)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420]"
            >
              {Object.values(INSTITUTION_TYPES).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.labelBn}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-eiin" className="block text-sm font-medium text-[#4B5550]">
              ইআইআইএন (EIIN)
            </label>
            <input
              id="set-eiin"
              type="text"
              value={eiin}
              onChange={(e) => setEiin(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 font-mono text-[#1C2420]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="set-addr" className="block text-sm font-medium text-[#4B5550]">
              ঠিকানা
            </label>
            <input
              id="set-addr"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-cutoff" className="block text-sm font-medium text-[#4B5550]">
              দেরির সময়সীমা (এই সময়ের পর দেরি)
            </label>
            <input
              id="set-cutoff"
              type="time"
              value={lateCutoffTime}
              onChange={(e) => setLateCutoffTime(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 font-mono text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#4B5550]">বাংলা ভয়েস ঘোষণা</span>
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                voiceEnabled
                  ? 'bg-[#DCF2EA] border-[#006A4E]/30 text-[#006A4E]'
                  : 'bg-[#F7F3E8] border-stone-200 text-[#57605B]'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              <span>{voiceEnabled ? 'ভয়েস চালু আছে' : 'ভয়েস বন্ধ আছে'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-motto" className="block text-sm font-medium text-[#4B5550]">
              আইডি কার্ডের স্লোগান / মটো
            </label>
            <input
              id="set-motto"
              type="text"
              value={motto}
              onChange={(e) => setMotto(e.target.value)}
              placeholder="Learn • Practice • Excel"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-sm text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-session" className="block text-sm font-medium text-[#4B5550]">
              চলতি শিক্ষাবর্ষ (Session)
            </label>
            <input
              id="set-session"
              type="text"
              value={academicSession}
              onChange={(e) => setAcademicSession(e.target.value)}
              placeholder="2025 – 2026"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 font-mono text-sm text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-email" className="block text-sm font-medium text-[#4B5550]">
              প্রতিষ্ঠানের ইমেইল (Email)
            </label>
            <input
              id="set-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="info@madrasa.org"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 font-mono text-sm text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-website" className="block text-sm font-medium text-[#4B5550]">
              ওয়েবসাইট (Website)
            </label>
            <input
              id="set-website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="www.madrasa.org"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 font-mono text-sm text-[#1C2420]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#4B5550]">প্রতিষ্ঠানের লোগো</span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200 text-xs font-semibold text-[#1C2420] flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#006A4E]" />
                <span>লোগো পরিবর্তন</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
              </label>
              {logoDataUrl && (
                <>
                  <img
                    src={logoDataUrl}
                    alt="লোগো"
                    className="w-10 h-10 rounded-lg object-cover border border-stone-200"
                  />
                  <button
                    type="button"
                    onClick={() => setLogoDataUrl(undefined)}
                    className="text-xs text-rose-700 hover:underline cursor-pointer"
                  >
                    সরান
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#4B5550]">অধ্যক্ষের স্বাক্ষর (Principal Signature)</span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200 text-xs font-semibold text-[#1C2420] flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#006A4E]" />
                <span>স্বাক্ষরের ছবি দিন</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSignatureUpload}
                  className="sr-only"
                />
              </label>
              {principalSignatureDataUrl && (
                <>
                  <img
                    src={principalSignatureDataUrl}
                    alt="অধ্যক্ষের স্বাক্ষর"
                    className="h-9 max-w-[110px] object-contain rounded border border-stone-200 bg-white px-1"
                  />
                  <button
                    type="button"
                    onClick={() => setPrincipalSignatureDataUrl(undefined)}
                    className="text-xs text-rose-700 hover:underline cursor-pointer"
                  >
                    সরান
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-7 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}</span>
        </button>
      </form>

      {/* Right Column: Backup/Restore & Upcoming Features */}
      <div className="lg:col-span-5 space-y-5">
        {/* Data Backup & Restore */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-[#006A4E]">
            <Database className="w-5 h-5" />
            <h3 className="font-display text-lg font-bold">ডেটা ব্যাকআপ ও রিস্টোর</h3>
          </div>
          <p className="text-xs text-[#57605B] leading-relaxed">
            সব শিক্ষার্থী ও হাজিরার সম্পূর্ণ তথ্য JSON ফাইল হিসেবে সংরক্ষণ করুন অথবা পুরোনো ব্যাকআপ ফাইল থেকে পুনরুদ্ধার করুন।
          </p>

          {backupFeedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                backupFeedback.type === 'success'
                  ? 'bg-[#DCF2EA] border-[#006A4E]/20 text-[#00553E]'
                  : 'bg-[#FBE4E7] border-[#F42A41]/25 text-[#A51D31]'
              }`}
            >
              {backupFeedback.text}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void handleDownloadBackup()}
              disabled={downloadingBackup}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingBackup ? 'তৈরি হচ্ছে...' : 'ব্যাকআপ ডাউনলোড (JSON)'}</span>
            </button>

            <label className="min-h-[44px] px-4 py-2 rounded-full border border-stone-300 bg-[#FAF7F0] hover:bg-[#F1ECE0] text-[#1C2420] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
              <RotateCcw className="w-4 h-4 text-[#006A4E]" />
              <span>ব্যাকআপ ফাইল রিস্টোর</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleSelectBackupFile}
                className="sr-only"
              />
            </label>
          </div>

          {pendingRestore && (
            <div className="rounded-xl bg-[#FDF2D6] border border-[#C68A12]/30 p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-[#7A5200]">
                ফাইল পাওয়া গেছে: <span className="font-mono">{pendingRestore.fileName}</span>
              </div>
              <div className="text-xs text-[#6B4800] tabular-nums">
                শিক্ষার্থী {pendingRestore.payload.students.length} জন ও হাজিরা রেকর্ড{' '}
                {pendingRestore.payload.attendance.length} টি। রিস্টোর করলে বর্তমান শিক্ষার্থী ও হাজিরার তালিকা এই ব্যাকআপ দিয়ে প্রতিস্থাপিত হবে।
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmRestore()}
                  disabled={restoring}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {restoring ? 'রিস্টোর হচ্ছে...' : 'হ্যাঁ, রিস্টোর নিশ্চিত করুন'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  disabled={restoring}
                  className="min-h-[38px] px-4 py-1.5 rounded-full border border-stone-300 bg-white text-xs font-semibold text-[#4B5550] cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Upcoming Features */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#006A4E]">
            <Rocket className="w-5 h-5" />
            <h3 className="font-display text-lg font-bold">শীঘ্রই আসছে</h3>
          </div>
          <p className="text-xs text-[#57605B] leading-relaxed">
            হাজিরা এআই প্ল্যাটফর্মে পরবর্তী সংস্করণে যুক্ত হতে যাওয়া সুবিধাসমূহ:
          </p>

          <div className="space-y-3">
            <div className="rounded-xl bg-[#FAF7F0] border border-stone-200/80 p-3.5 flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-[#006A4E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-[#1C2420]">স্বয়ংক্রিয় এসএমএস গেটওয়ে</div>
                <div className="text-xs text-[#57605B] mt-0.5">
                  শিক্ষার্থী কার্ড স্ক্যান করার সাথে সাথেই অভিভাবকের ফোনে স্বয়ংক্রিয় বাংলা এসএমএস পৌঁছে যাবে।
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF7F0] border border-stone-200/80 p-3.5 flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#006A4E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-[#1C2420]">অনুপস্থিত হলে এআই ফোন কল</div>
                <div className="text-xs text-[#57605B] mt-0.5">
                  নির্ধারিত সময়ের মধ্যে স্ক্যান না করলে এআই বাংলা কণ্ঠে অভিভাবককে ফোন কল করে জানাবে।
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF7F0] border border-stone-200/80 p-3.5 flex items-start gap-3">
              <Users className="w-5 h-5 text-[#006A4E] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-[#1C2420]">একাধিক ফোনে একসাথে ব্যবহার</div>
                <div className="text-xs text-[#57605B] mt-0.5">
                  প্রতিষ্ঠানের সব শ্রেণি শিক্ষক একই সাথে নিজ নিজ মোবাইল থেকে তাৎক্ষণিক হাজিরা নিতে পারবেন।
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-stone-100 space-y-2">
            <p className="text-xs text-[#57605B]">
              মোবাইলের হোম স্ক্রিনে সরাসরি অ্যাপ হিসেবে ব্যবহার করতে নিচের বাটনে ট্যাপ করুন:
            </p>
            <PWAInstallButton variant="full" />
          </div>
        </div>

        {/* Helpline & Apps Share */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-3">
          <h3 className="font-display text-lg font-bold text-[#1C2420]">সহায়তা ও অ্যাপ শেয়ার</h3>

          <a
            href={HELPLINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F0] hover:bg-[#F1ECE0] border border-stone-200/80 p-3.5 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Headphones className="w-5 h-5 text-[#006A4E] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#1C2420]">১. হেল্প লাইন</div>
                <div className="text-xs text-[#57605B] truncate">যোগাযোগ করতে ক্লিক করুন</div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-[#006A4E] shrink-0" />
          </a>

          <div className="rounded-xl bg-[#FAF7F0] border border-stone-200/80 p-3.5 space-y-3">
            <button
              type="button"
              onClick={() => setShowShareQr((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Share2 className="w-5 h-5 text-[#9A6B00] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1C2420]">২. Apps Share</div>
                  <div className="text-xs text-[#57605B]">অ্যাপ শেয়ারের QR কোড দেখুন</div>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#006A4E] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0">
                <QrCode className="w-3.5 h-3.5" />
                <span>{showShareQr ? 'লুকান' : 'QR দেখুন'}</span>
              </span>
            </button>

            {showShareQr && (
              <div className="pt-2 border-t border-stone-200/70 flex flex-col items-center text-center space-y-2">
                {shareQrDataUrl && (
                  <img
                    src={shareQrDataUrl}
                    alt="Apps Share QR Code"
                    className="w-40 h-40 rounded-xl bg-white p-1.5 border border-stone-200 object-contain"
                  />
                )}
                <a
                  href={APPS_SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-mono text-[#006A4E] underline break-all"
                >
                  {APPS_SHARE_URL}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
