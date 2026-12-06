import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Hand,
  ScanFace,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import { AuthView } from './components/AuthView';
import { BangladeshFlag, HeritageBanner } from './components/HeritageVisuals';
import { IdCardsTab } from './components/IdCardsTab';
import { MonthlyReportTab } from './components/MonthlyReportTab';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { QuickSettingsModal } from './components/QuickSettingsModal';
import { RollCallTab } from './components/RollCallTab';
import { SettingsTab } from './components/SettingsTab';
import { SmartScanTab } from './components/SmartScanTab';
import { StudentsTab } from './components/StudentsTab';
import { TodayAttendanceTab } from './components/TodayAttendanceTab';
import { apiFetch, setAuthToken } from './lib/api';
import { speakBengali } from './lib/voice';
import {
  AttendanceRecord,
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
} from './shared/institutionConfig';

type TabId =
  | 'today'
  | 'smart-scan'
  | 'students'
  | 'rollcall'
  | 'report'
  | 'cards'
  | 'settings';

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [institution, setInstitution] = useState<InstitutionPublic | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('today');

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [bottomSettingsPhase, setBottomSettingsPhase] = useState<'visible' | 'fading' | 'hidden'>(
    'visible'
  );

  useEffect(() => {
    if (checkingSession || !institution) return;
    if (bottomSettingsPhase === 'hidden') return;

    if (bottomSettingsPhase === 'fading') {
      const fadeTimer = setTimeout(() => {
        setBottomSettingsPhase('hidden');
      }, 500);
      return () => clearTimeout(fadeTimer);
    }

    if (quickSettingsOpen) return;

    const countdownTimer = setTimeout(() => {
      setBottomSettingsPhase('fading');
    }, 5000);
    return () => clearTimeout(countdownTimer);
  }, [checkingSession, institution, bottomSettingsPhase, quickSettingsOpen]);

  const handleSpeak = useCallback(
    (text: string) => {
      setVoiceBanner(text);
      speakBengali(text, institution?.voiceEnabled ?? true);
    },
    [institution?.voiceEnabled]
  );

  const loadWorkspaceData = useCallback(async (dateStr: string) => {
    const [stuRes, attRes] = await Promise.all([
      apiFetch<{ students: StudentRecord[] }>('/api/students'),
      apiFetch<{ attendance: AttendanceRecord[] }>(`/api/attendance?date=${dateStr}`),
    ]);
    setStudents(stuRes.students);
    setAttendance(attRes.attendance);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<{ institution: InstitutionPublic | null; token?: string }>('/api/auth/me')
      .then((res) => {
        if (!active) return;
        if (res.institution) {
          if (res.token) setAuthToken(res.token);
          setInstitution(res.institution);
        }
      })
      .catch(() => {
        // Not logged in
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!institution) return;
    void loadWorkspaceData(selectedDate);
  }, [institution, selectedDate, loadWorkspaceData]);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setInstitution(null);
    setStudents([]);
    setAttendance([]);
    setActiveTab('today');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <BangladeshFlag className="w-12 h-8 mx-auto" />
          <p className="font-display text-lg font-semibold text-[#006A4E]">
            হাজিরা এআই লোড হচ্ছে...
          </p>
        </div>
      </div>
    );
  }

  if (!institution) {
    return (
      <>
        <AuthView
          onAuthenticated={(inst) => {
            setInstitution(inst);
            setActiveTab('today');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const instTypeLabel = INSTITUTION_TYPES[institution.type]?.labelBn || 'শিক্ষা প্রতিষ্ঠান';
  const currentMonth = selectedDate.slice(0, 7);

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'today', label: 'আজকের হাজিরা', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
    {
      id: 'smart-scan',
      label: 'স্ক্যান ও মুখ চেনা',
      icon: <ScanFace className="w-4 h-4 shrink-0" />,
    },
    { id: 'students', label: 'শিক্ষার্থী', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
    { id: 'rollcall', label: 'রোল কল', icon: <Hand className="w-4 h-4 shrink-0" /> },
    { id: 'report', label: 'মাসিক রিপোর্ট', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'cards', label: 'কার্ড', icon: <CreditCard className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: 'সেটিংস', icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  const mobileQuickTabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'today', label: 'হাজিরা', icon: <ClipboardList className="w-5 h-5" /> },
    { id: 'smart-scan', label: 'স্ক্যান ও মুখ', icon: <ScanFace className="w-5 h-5" /> },
    { id: 'rollcall', label: 'রোল কল', icon: <Hand className="w-5 h-5" /> },
    { id: 'cards', label: 'কার্ড', icon: <CreditCard className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F0] pb-20 md:pb-10">
      {/* Top Heritage Flag Bar */}
      <div className="w-full h-1.5 flex">
        <div className="w-[72%] bg-[#006A4E]" />
        <div className="w-[28%] bg-[#F42A41]" />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 space-y-4">
        {/* Institution Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            {institution.logoDataUrl ? (
              <img
                src={institution.logoDataUrl}
                alt={institution.name}
                className="w-12 h-12 rounded-xl object-cover border border-stone-200 bg-white shrink-0"
              />
            ) : (
              <BangladeshFlag className="w-12 h-8 shrink-0 mt-1 sm:mt-0" />
            )}
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#006A4E] leading-tight truncate">
                {institution.name}
              </h1>
              <div className="text-xs sm:text-sm text-[#57605B] flex flex-wrap items-center gap-1.5 mt-0.5">
                <span>{instTypeLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{institution.address}</span>
                {institution.eiin && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">EIIN {institution.eiin}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{institution.mobile}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center no-print">
            <PWAInstallButton />
            <label htmlFor="active-date" className="sr-only">
              তারিখ নির্বাচন
            </label>
            <input
              id="active-date"
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-stone-200/90 font-mono text-xs sm:text-sm text-[#374151] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            />
          </div>
        </header>

        {/* Heritage Illustration Banner */}
        <div className="no-print">
          <HeritageBanner />
        </div>

        {/* Navigation Tab Bar */}
        <nav
          aria-label="প্রধান মেনু"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 no-print"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#006A4E] text-white shadow-xs'
                    : 'bg-white text-[#1C2420] border border-stone-200/90 hover:bg-[#F3EFE2]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bengali Voice Announcement Caption Bar */}
        {voiceBanner && (
          <div className="no-print rounded-xl bg-[#DCF2EA] border border-[#006A4E]/25 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[#00553E] min-w-0">
              <Volume2 className="w-4 h-4 shrink-0 text-[#006A4E]" />
              <span className="font-medium leading-snug">{voiceBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setVoiceBanner(null)}
              aria-label="বার্তা বন্ধ করুন"
              className="p-1 rounded-lg hover:bg-[#006A4E]/10 text-[#00553E] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active View Content */}
        <main className="pt-1">
          {activeTab === 'today' && (
            <TodayAttendanceTab
              institution={institution}
              students={students}
              attendance={attendance}
              todayDate={selectedDate}
              onRefresh={() => loadWorkspaceData(selectedDate)}
              onSpeak={handleSpeak}
            />
          )}

          {activeTab === 'smart-scan' && (
            <SmartScanTab
              institution={institution}
              students={students}
              todayDate={selectedDate}
              onRefresh={() => loadWorkspaceData(selectedDate)}
              onSpeak={handleSpeak}
              onGoToStudents={() => setActiveTab('students')}
            />
          )}

          {activeTab === 'students' && (
            <StudentsTab
              institution={institution}
              students={students}
              onRefresh={() => loadWorkspaceData(selectedDate)}
            />
          )}

          {activeTab === 'rollcall' && (
            <RollCallTab
              institution={institution}
              students={students}
              attendance={attendance}
              todayDate={selectedDate}
              onRefresh={() => loadWorkspaceData(selectedDate)}
              onSpeak={handleSpeak}
            />
          )}

          {activeTab === 'report' && (
            <MonthlyReportTab
              institution={institution}
              students={students}
              initialMonth={currentMonth}
            />
          )}

          {activeTab === 'cards' && (
            <IdCardsTab institution={institution} students={students} />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              institution={institution}
              onUpdated={(updated) => setInstitution(updated)}
              onLogout={handleLogout}
              onDataRestored={() => loadWorkspaceData(selectedDate)}
            />
          )}
        </main>
      </div>

      {/* Desktop/Tablet Bottom-Left Settings Button (Auto-hides after 5s per session) */}
      {bottomSettingsPhase !== 'hidden' && (
        <button
          type="button"
          onClick={() => {
            setBottomSettingsPhase('visible');
            setQuickSettingsOpen(true);
          }}
          aria-label="সেটিংস খুলুন"
          className={`no-print hidden md:inline-flex fixed bottom-5 left-5 z-40 min-h-[46px] px-4 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold items-center gap-2 shadow-lg border border-white/20 cursor-pointer transition-all duration-500 ease-out ${
            bottomSettingsPhase === 'fading'
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>সেটিংস</span>
        </button>
      )}

      {/* Mobile Bottom Thumb-Zone Quick Nav (Leftmost Settings auto-hides after 5s per session) */}
      <div
        className={`no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 grid h-15 ${
          bottomSettingsPhase === 'hidden' ? 'grid-cols-4' : 'grid-cols-5'
        }`}
      >
        {bottomSettingsPhase !== 'hidden' && (
          <button
            type="button"
            onClick={() => {
              setBottomSettingsPhase('visible');
              setQuickSettingsOpen(true);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer transition-all duration-500 ease-out ${
              bottomSettingsPhase === 'fading'
                ? 'opacity-0 pointer-events-none'
                : 'opacity-100'
            } ${
              quickSettingsOpen || activeTab === 'settings' ? 'text-[#006A4E]' : 'text-[#57605B]'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="truncate max-w-full px-1">সেটিংস</span>
          </button>
        )}

        {mobileQuickTabs.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                active ? 'text-[#006A4E]' : 'text-[#57605B]'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </div>

      <QuickSettingsModal
        open={quickSettingsOpen}
        institution={institution}
        onClose={() => setQuickSettingsOpen(false)}
        onUpdated={(updated) => setInstitution(updated)}
        onOpenFullSettings={() => setActiveTab('settings')}
      />
      <OfflineIndicator />
    </div>
  );
}
