import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Headphones,
  PenTool,
  QrCode,
  Settings,
  Share2,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { resizeImageFileToDataUrl } from '../lib/imageUtils';
import { InstitutionPublic } from '../shared/institutionConfig';

export const HELPLINE_URL = 'https://zunaidhosse.github.io/My-contact/';
export const APPS_SHARE_URL = 'https://zunaidhosse.github.io/smart-school-attendance/';

interface QuickSettingsModalProps {
  open: boolean;
  institution: InstitutionPublic;
  onClose: () => void;
  onUpdated: (inst: InstitutionPublic) => void;
  onOpenFullSettings: () => void;
}

export const QuickSettingsModal: React.FC<QuickSettingsModalProps> = ({
  open,
  institution,
  onClose,
  onUpdated,
  onOpenFullSettings,
}) => {
  const [uploadingSig, setUploadingSig] = useState(false);
  const [sigMessage, setSigMessage] = useState<string | null>(null);
  const [showShareQr, setShowShareQr] = useState(false);
  const [shareQrDataUrl, setShareQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!showShareQr || shareQrDataUrl) return;
    let active = true;
    QRCode.toDataURL(APPS_SHARE_URL, {
      width: 320,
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

  if (!open) return null;

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingSig(true);
    setSigMessage(null);
    try {
      const resized = await resizeImageFileToDataUrl(file, 320, 0.9);
      const res = await apiFetch<{ institution: InstitutionPublic }>('/api/institution', {
        method: 'PATCH',
        body: JSON.stringify({ principalSignatureDataUrl: resized }),
      });
      onUpdated(res.institution);
      setSigMessage('প্রিন্সিপালের সিগনেচার সফলভাবে সংরক্ষণ হয়েছে।');
    } catch (err) {
      setSigMessage(
        err instanceof Error ? err.message : 'সিগনেচার আপলোড করা যায়নি।'
      );
    } finally {
      setUploadingSig(false);
    }
  };

  const handleRemoveSignature = async () => {
    setUploadingSig(true);
    setSigMessage(null);
    try {
      const res = await apiFetch<{ institution: InstitutionPublic }>('/api/institution', {
        method: 'PATCH',
        body: JSON.stringify({ principalSignatureDataUrl: null }),
      });
      onUpdated(res.institution);
      setSigMessage('সিগনেচার মুছে ফেলা হয়েছে।');
    } finally {
      setUploadingSig(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SHARE_URL);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadShareQr = () => {
    if (!shareQrDataUrl) return;
    const a = document.createElement('a');
    a.href = shareQrDataUrl;
    a.download = 'smart-school-attendance-qr.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#FAF7F0] rounded-t-3xl sm:rounded-2xl border border-stone-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-[#006A4E] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">কুইক সেটিংস</h2>
              <p className="text-[11px] text-emerald-100">
                সিগনেচার, হেল্প লাইন ও অ্যাপ শেয়ার
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Principal Signature Upload */}
          <div className="bg-white rounded-2xl border border-stone-200/90 p-4 space-y-3">
            <div className="flex items-center gap-2 text-[#006A4E]">
              <PenTool className="w-4 h-4 shrink-0" />
              <h3 className="font-display text-base font-bold text-[#1C2420]">
                প্রিন্সিপালের সিগনেচার আপলোড
              </h3>
            </div>
            <p className="text-xs text-[#57605B]">
              এখানে আপলোড করলে শিক্ষার্থীর আইডি কার্ডে প্রিন্সিপালের স্বাক্ষর স্বয়ংক্রিয়ভাবে যুক্ত হবে।
            </p>

            {institution.principalSignatureDataUrl && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F0] border border-stone-200 px-3 py-2">
                <img
                  src={institution.principalSignatureDataUrl}
                  alt="প্রিন্সিপালের স্বাক্ষর"
                  className="h-11 max-w-[160px] object-contain bg-white rounded border border-stone-200 px-2 py-1"
                />
                <button
                  type="button"
                  onClick={() => void handleRemoveSignature()}
                  disabled={uploadingSig}
                  className="min-h-[34px] px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>সরান</span>
                </button>
              </div>
            )}

            <label className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>
                {uploadingSig
                  ? 'আপলোড হচ্ছে...'
                  : institution.principalSignatureDataUrl
                  ? 'নতুন সিগনেচার পরিবর্তন করুন'
                  : 'সিগনেচারের ছবি আপলোড করুন'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingSig}
                onChange={handleSignatureUpload}
                className="sr-only"
              />
            </label>

            {sigMessage && (
              <div className="rounded-xl bg-[#DCF2EA] border border-[#006A4E]/20 px-3 py-2 text-xs font-medium text-[#00553E]">
                {sigMessage}
              </div>
            )}
          </div>

          {/* 1. Helpline */}
          <a
            href={HELPLINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-white rounded-2xl border border-stone-200/90 hover:border-[#006A4E]/45 p-4 transition-colors"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#DCF2EA] text-[#006A4E] flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#1C2420]">
                    ১. হেল্প লাইন
                  </div>
                  <div className="text-xs text-[#57605B] truncate">
                    যোগাযোগ ও সহায়তার জন্য এখানে ক্লিক করুন
                  </div>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-[#006A4E] shrink-0" />
            </div>
          </a>

          {/* 2. Apps Share QR Code */}
          <div className="bg-white rounded-2xl border border-stone-200/90 p-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowShareQr((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FDF2D6] text-[#9A6B00] flex items-center justify-center shrink-0">
                  <Share2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#1C2420]">
                    ২. Apps Share
                  </div>
                  <div className="text-xs text-[#57605B]">
                    ক্লিক করে অ্যাপ শেয়ারের QR কোড দেখুন
                  </div>
                </div>
              </div>
              <span className="min-h-[34px] px-3 py-1 rounded-full bg-[#006A4E] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0">
                <QrCode className="w-3.5 h-3.5" />
                <span>{showShareQr ? 'লুকান' : 'QR দেখুন'}</span>
              </span>
            </button>

            {showShareQr && (
              <div className="pt-3 border-t border-stone-100 flex flex-col items-center text-center space-y-3">
                <div className="w-48 h-48 rounded-2xl border-2 border-[#006A4E]/30 bg-white p-2 flex items-center justify-center shadow-xs">
                  {shareQrDataUrl ? (
                    <img
                      src={shareQrDataUrl}
                      alt="Smart School Attendance Apps Share QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full bg-stone-100 rounded-xl animate-pulse" />
                  )}
                </div>

                <a
                  href={APPS_SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-mono text-[#006A4E] underline break-all"
                >
                  {APPS_SHARE_URL}
                </a>

                <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#F7F3E8] hover:bg-[#EFE9D8] border border-stone-200 text-xs font-semibold text-[#1C2420] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#006A4E]" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#006A4E]" />
                        <span>লিঙ্ক কপি</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadShareQr}
                    disabled={!shareQrDataUrl}
                    className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>QR ডাউনলোড</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Link to full Settings Tab */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="w-full min-h-[42px] px-4 py-2 rounded-full border border-stone-300 bg-white hover:bg-stone-50 text-xs sm:text-sm font-semibold text-[#1C2420] flex items-center justify-center gap-2 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#006A4E]" />
            <span>প্রতিষ্ঠানের পূর্ণাঙ্গ সেটিংস ও ব্যাকআপ খুলুন</span>
          </button>
        </div>
      </div>
    </div>
  );
};
