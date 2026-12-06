import React, { useState } from 'react';
import { Building2, LogIn, Sparkles, Upload, UserPlus } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import { resizeImageFileToDataUrl } from '../lib/imageUtils';
import {
  INSTITUTION_TYPES,
  InstitutionPublic,
  InstitutionType,
} from '../shared/institutionConfig';
import { HeritageBanner } from './HeritageVisuals';
import { PWAInstallButton } from './PWAInstallBanner';

interface AuthViewProps {
  onAuthenticated: (institution: InstitutionPublic) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [name, setName] = useState('');
  const [instType, setInstType] = useState<InstitutionType>('school');
  const [address, setAddress] = useState('');
  const [eiin, setEiin] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageFileToDataUrl(file, 260, 0.86);
      setLogoDataUrl(resized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'লোগো আপলোড ব্যর্থ হয়েছে।');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ institution: InstitutionPublic; token: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ mobile: loginMobile, password: loginPassword }),
        }
      );
      setAuthToken(res.token);
      onAuthenticated(res.institution);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ institution: InstitutionPublic; token: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            name,
            type: instType,
            address,
            eiin,
            mobile: regMobile,
            password: regPassword,
            logoDataUrl,
          }),
        }
      );
      setAuthToken(res.token);
      onAuthenticated(res.institution);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'অ্যাকাউন্ট তৈরি ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ institution: InstitutionPublic; token: string }>(
        '/api/auth/demo',
        { method: 'POST' }
      );
      setAuthToken(res.token);
      onAuthenticated(res.institution);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ডেমো চালু করা যায়নি।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Heritage Banner & Feature Overview */}
        <div className="lg:col-span-5 space-y-5">
          <HeritageBanner />

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#006A4E] tracking-tight">
              হাজিরা এআই
            </h1>
            <p className="text-base font-medium text-[#374151]">
              স্কুল, কলেজ ও মাদ্রাসার স্মার্ট হাজিরা
            </p>
            <p className="text-sm text-[#57605B] leading-relaxed">
              দামি মেশিন লাগবে না। একটি মোবাইলেই কিউআর কোড স্ক্যান, মুখ চেনা, বাংলা ভয়েস ঘোষণা ও অভিভাবকের বার্তাসহ পূর্ণাঙ্গ হাজিরা পরিচালনা করুন।
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/90 p-4 space-y-3">
            <p className="text-sm font-semibold text-[#1C2420]">
              এক ক্লিকে নমুনা প্রতিষ্ঠান দেখুন
            </p>
            <p className="text-xs text-[#57605B] leading-relaxed">
              প্রস্তুতকৃত শিক্ষার্থী তালিকা, কিউআর আইডি কার্ড ও মাসিক রিপোর্টসহ জুনায়েদ মাধ্যমিক বিদ্যালয়ের ডেমো চালু করুন।
            </p>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F3EFE2] hover:bg-[#EAE3CE] text-[#006A4E] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">ডেমো প্রতিষ্ঠান দেখুন (জুনায়েদ মাধ্যমিক বিদ্যালয়)</span>
            </button>
            <PWAInstallButton variant="full" />
          </div>
        </div>

        {/* Right column: Login / Register Switch & Card */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#006A4E]">
              আপনার প্রতিষ্ঠানের অ্যাকাউন্ট
            </h2>
            <p className="text-sm text-[#57605B]">
              লগইন করুন অথবা প্রতিষ্ঠানের নাম, ঠিকানা ও ইআইআইএন দিয়ে নতুন অ্যাকাউন্ট চালু করুন।
            </p>
          </div>

          {/* Segmented Toggle */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-[46px] px-4 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#006A4E] text-white shadow-sm'
                  : 'bg-white text-[#1C2420] border border-stone-200 hover:bg-stone-50'
              }`}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">লগইন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[46px] px-4 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#006A4E] text-white shadow-sm'
                  : 'bg-white text-[#1C2420] border border-stone-200 hover:bg-stone-50'
              }`}
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">নতুন অ্যাকাউন্ট</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form
              onSubmit={handleLogin}
              className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <div className="space-y-1.5">
                <label htmlFor="login-mobile" className="block text-sm font-medium text-[#4B5550]">
                  মোবাইল নম্বর
                </label>
                <input
                  id="login-mobile"
                  type="tel"
                  required
                  value={loginMobile}
                  onChange={(e) => setLoginMobile(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-pass" className="block text-sm font-medium text-[#4B5550]">
                  পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                </label>
                <input
                  id="login-pass"
                  type="password"
                  required
                  minLength={6}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="min-h-[46px] px-7 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'প্রবেশ করা হচ্ছে...' : 'লগইন'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegister}
              className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="reg-name" className="block text-sm font-medium text-[#4B5550]">
                    প্রতিষ্ঠানের নাম
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: জুনায়েদ মাধ্যমিক বিদ্যালয়"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-type" className="block text-sm font-medium text-[#4B5550]">
                    প্রতিষ্ঠানের ধরন
                  </label>
                  <select
                    id="reg-type"
                    value={instType}
                    onChange={(e) => setInstType(e.target.value as InstitutionType)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                  >
                    {Object.values(INSTITUTION_TYPES).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.labelBn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-eiin" className="block text-sm font-medium text-[#4B5550]">
                    ইআইআইএন (EIIN) নম্বর (ঐচ্ছিক)
                  </label>
                  <input
                    id="reg-eiin"
                    type="text"
                    value={eiin}
                    onChange={(e) => setEiin(e.target.value)}
                    placeholder="যেমন: 101234"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="reg-addr" className="block text-sm font-medium text-[#4B5550]">
                    ঠিকানা
                  </label>
                  <input
                    id="reg-addr"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="যেমন: বরিশাল ভোলা"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-mobile" className="block text-sm font-medium text-[#4B5550]">
                    মোবাইল নম্বর
                  </label>
                  <input
                    id="reg-mobile"
                    type="tel"
                    required
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-pass" className="block text-sm font-medium text-[#4B5550]">
                    পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30 focus:border-[#006A4E]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-sm font-medium text-[#4B5550]">
                    প্রতিষ্ঠানের লোগো (ঐচ্ছিক)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-sm font-medium text-[#1C2420] flex items-center gap-2 cursor-pointer hover:bg-[#EFE9D8] transition-colors">
                      <Upload className="w-4 h-4 text-[#006A4E]" />
                      <span>লোগো নির্বাচন করুন</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        className="sr-only"
                      />
                    </label>
                    {logoDataUrl ? (
                      <img
                        src={logoDataUrl}
                        alt="লোগো প্রিভিউ"
                        className="w-11 h-11 rounded-lg object-cover border border-stone-200"
                      />
                    ) : (
                      <span className="text-xs text-[#6B726E] flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        ডিফল্ট হিসেবে বাংলাদেশের পতাকা ব্যবহৃত হবে
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="min-h-[46px] px-7 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'তৈরি হচ্ছে...' : 'অ্যাকাউন্ট চালু করুন'}
              </button>
            </form>
          )}

          <p className="text-xs text-[#6B726E] px-1">
            পাসওয়ার্ড ভুলে গেলে ফিরিয়ে আনা যাবে না। লিখে রাখুন।
          </p>
        </div>
      </div>
    </div>
  );
};
