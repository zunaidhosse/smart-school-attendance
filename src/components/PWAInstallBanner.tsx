import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'full'
            ? 'w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap'
            : 'min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>অ্যাপ ইনস্টল করুন</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-stone-200 p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[#006A4E]">
                <Smartphone className="w-5 h-5" />
                <h3 className="font-display text-lg font-bold">ফোনে অ্যাপ ইনস্টল করুন</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-[#374151] leading-relaxed list-decimal list-inside">
                <li>
                  Safari ব্রাউজারের নিচের বা উপরের <strong>Share (শেয়ার)</strong> আইকনে ট্যাপ করুন।
                </li>
                <li>
                  নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                </li>
                <li>
                  উপরের <strong>Add</strong> বাটনে ট্যাপ করলেই হোম স্ক্রিনে হাজিরা এআই অ্যাপ যুক্ত হয়ে যাবে।
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-[#374151] leading-relaxed list-decimal list-inside">
                <li>
                  Android Chrome ব্রাউজারের উপরে ডানের <strong>⋮ (থ্রি-ডট)</strong> মেনুতে ট্যাপ করুন।
                </li>
                <li>
                  <strong>Install app</strong> অথবা <strong>Add to Home screen</strong> অপশনে ট্যাপ করুন।
                </li>
                <li>
                  ইনস্টল নিশ্চিত করলে সরাসরি ফোনের অ্যাপ তালিকা থেকে চালাতে পারবেন।
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-full bg-[#F3EFE2] hover:bg-[#EAE3CE] text-[#1C2420] text-sm font-semibold cursor-pointer"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-full bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>অফলাইন মোড — সংরক্ষিত তথ্য দেখানো হচ্ছে</span>
    </div>
  );
};
