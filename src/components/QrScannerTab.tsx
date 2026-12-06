import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Maximize2,
  Minimize2,
  ShieldAlert,
  ShieldCheck,
  TestTube2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { playChime } from '../lib/voice';
import {
  AttendanceRecord,
  InstitutionPublic,
  StudentRecord,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface QrScannerTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  todayDate: string;
  onRefresh: () => Promise<void>;
  onSpeak: (text: string) => void;
}

interface ScanResultState {
  type: 'success' | 'forged' | 'error';
  message: string;
  student?: StudentRecord;
  record?: AttendanceRecord;
  rawText?: string;
}

export const QrScannerTab: React.FC<QrScannerTabProps> = ({
  institution,
  students,
  todayDate,
  onRefresh,
  onSpeak,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResultState | null>(null);
  const [manualQrInput, setManualQrInput] = useState('');
  const [kioskMode, setKioskMode] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    if (!kioskMode) return;
    const timer = setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('bn-BD', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [kioskMode]);

  useEffect(() => {
    if (!kioskMode || !scanResult) return;
    const t = setTimeout(() => {
      setScanResult(null);
    }, 3400);
    return () => clearTimeout(t);
  }, [kioskMode, scanResult]);

  const verifyQrPayload = useCallback(
    async (qrText: string) => {
      const now = Date.now();
      if (lastScanRef.current.text === qrText && now - lastScanRef.current.at < 2600) {
        return;
      }
      lastScanRef.current = { text: qrText, at: now };

      setVerifying(true);
      try {
        const res = await apiFetch<{
          verified: boolean;
          record: AttendanceRecord;
          student: StudentRecord;
        }>('/api/attendance/qr-scan', {
          method: 'POST',
          body: JSON.stringify({ qrText, date: todayDate }),
        });

        const statusBn = res.record.status === 'late' ? 'দেরিতে উপস্থিত' : 'উপস্থিত';
        playChime(res.record.status === 'late' ? 'warning' : 'success');
        onSpeak(
          `${statusBn}! ${res.student.name}, শ্রেণি ${res.student.className}, রোল ${res.student.roll}`
        );

        setScanResult({
          type: 'success',
          message: `${statusBn} নিশ্চিত হয়েছে (${res.record.time})`,
          student: res.student,
          record: res.record,
          rawText: qrText,
        });
        await onRefresh();
      } catch (err) {
        const errorObj = err as Error & { forged?: boolean };
        playChime('error');
        const msg = errorObj.message || 'কিউআর কার্ড যাচাই ব্যর্থ হয়েছে।';
        onSpeak(
          errorObj.forged
            ? 'সতর্কতা! নকল বা অন্য প্রতিষ্ঠানের কার্ড ধরা পড়েছে।'
            : 'কার্ড যাচাই করা যায়নি।'
        );
        setScanResult({
          type: errorObj.forged ? 'forged' : 'error',
          message: msg,
          rawText: qrText,
        });
      } finally {
        setVerifying(false);
      }
    },
    [todayDate, onRefresh, onSpeak]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const scanFrameLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (w > 0 && h > 0) {
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
          if (decoded && decoded.data) {
            void verifyQrPayload(decoded.data);
          }
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrameLoop);
  }, [verifyQrPayload]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('এই ব্রাউজারে ক্যামেরা সুবিধা পাওয়া যায়নি। নিচের ছবি আপলোড ব্যবহার করুন।');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrameLoop);
    } catch {
      setCameraError(
        'ক্যামেরা চালু করা যায়নি (অনুমতি দেওয়া হয়নি বা ক্যামেরা সংযুক্ত নেই)। কার্ডের ছবি আপলোড করে স্ক্যান করতে পারেন।'
      );
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleImageFileScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, img.width, img.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded && decoded.data) {
          void verifyQrPayload(decoded.data);
        } else {
          playChime('error');
          setScanResult({
            type: 'error',
            message: 'ছবিতে কোনো স্পষ্ট কিউআর কোড পাওয়া যায়নি।',
          });
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSimulateValidCard = () => {
    if (students.length === 0) return;
    const sample = students[0];
    void verifyQrPayload(sample.qrPayload);
  };

  const handleSimulateForgedCard = () => {
    const forgedPayload = [
      'হাজিরা এআই আইডি কার্ড',
      `প্রতিষ্ঠান: ${institution.name}`,
      'নাম: নকল শিক্ষার্থী',
      'শ্রেণি: ৯ম (সাধারণ)',
      'রোল: 99 | আইডি: 101',
      `HAJIRA1|${institution.id}|101|99|FAKE9999SIGNATURE`,
    ].join('\n');
    void verifyQrPayload(forgedPayload);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Camera & Upload Scanner */}
      <div
        className={
          kioskMode
            ? 'fixed inset-0 z-50 bg-[#0A1410] text-white p-4 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto'
            : 'lg:col-span-7 bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 space-y-4'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={`font-display text-lg font-bold ${kioskMode ? 'text-white text-xl' : 'text-[#1C2420]'}`}>
              {kioskMode ? `${institution.name} — গেট কিয়স্ক মোড` : 'কিউআর কোড স্ক্যানার'}
            </h2>
            <p className={`text-xs ${kioskMode ? 'text-emerald-200/80' : 'text-[#57605B]'}`}>
              গোপন ডিজিটাল সংকেত যাচাই করে উপস্থিতি ও দেরি স্বয়ংক্রিয়ভাবে নির্ণয় করে
            </p>
          </div>
          <div className="flex items-center gap-2">
            {kioskMode && (
              <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums bg-white/10 px-3 py-1.5 rounded-full">
                {clockText}
              </span>
            )}
            <span
              className={`text-xs font-medium px-3 py-1 rounded-full whitespace-nowrap ${
                kioskMode ? 'bg-emerald-900/80 text-emerald-200' : 'text-[#006A4E] bg-[#DCF2EA]'
              }`}
            >
              সময়সীমা: {institution.lateCutoffTime}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = !kioskMode;
                setKioskMode(next);
                if (next && !cameraActive) {
                  void startCamera();
                }
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                kioskMode
                  ? 'bg-white text-[#006A4E] hover:bg-stone-100'
                  : 'bg-[#F3EFE2] text-[#1C2420] hover:bg-[#EAE3CE]'
              }`}
            >
              {kioskMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{kioskMode ? 'সাধারণ মোড' : 'গেট কিয়স্ক'}</span>
            </button>
          </div>
        </div>

        {/* Camera Viewport */}
        <div
          className={`relative rounded-2xl overflow-hidden bg-[#111815] flex items-center justify-center border ${
            kioskMode ? 'flex-1 min-h-[300px] border-emerald-500/30' : 'aspect-[4/3] sm:aspect-video border-stone-200'
          }`}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {cameraActive ? (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-52 h-52 sm:w-64 sm:h-64 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          ) : (
            <div className="text-center p-6 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-emerald-300 flex items-center justify-center mx-auto">
                <Camera className="w-7 h-7" />
              </div>
              <p className="text-sm text-stone-200 max-w-xs mx-auto">
                শিক্ষার্থীর আইডি কার্ড ক্যামেরার সামনে ধরুন অথবা কার্ডের ছবি আপলোড করুন।
              </p>
            </div>
          )}

          {/* Kiosk Live Scan Overlay */}
          {kioskMode && scanResult && (
            <div className="absolute inset-x-4 bottom-4 z-10 flex justify-center">
              <div
                className={`w-full max-w-md rounded-2xl p-4 shadow-2xl border flex items-center gap-3.5 ${
                  scanResult.type === 'success'
                    ? 'bg-emerald-950/95 border-emerald-400 text-white'
                    : 'bg-rose-950/95 border-rose-400 text-white'
                }`}
              >
                {scanResult.student ? (
                  <StudentAvatar
                    photoDataUrl={scanResult.student.photoDataUrl}
                    variant={scanResult.student.avatarVariant}
                    name={scanResult.student.name}
                    sizeClass="w-14 h-14"
                  />
                ) : (
                  <ShieldAlert className="w-10 h-10 text-rose-300 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold truncate">
                    {scanResult.student ? scanResult.student.name : 'নকল কার্ড সতর্কতা!'}
                  </div>
                  <div className="text-xs text-emerald-200">{scanResult.message}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900">
            {cameraError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>ক্যামেরা চালু করুন</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <CameraOff className="w-4 h-4" />
              <span>ক্যামেরা বন্ধ করুন</span>
            </button>
          )}

          {!kioskMode && (
            <label className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#F7F3E8] hover:bg-[#EFE9D8] border border-stone-200 text-sm font-semibold text-[#1C2420] flex items-center gap-2 cursor-pointer transition-colors">
              <ImageUp className="w-4 h-4 text-[#006A4E]" />
              <span>ছবি থেকে স্ক্যান</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFileScan}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {/* Manual / Anti-Forgery Test Tools */}
        <div className="pt-3 border-t border-stone-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#57605B]">
              কার্ড যাচাই ও নকল প্রতিরোধ পরীক্ষা
            </span>
            <div className="flex flex-wrap gap-2">
              {students.length > 0 && (
                <button
                  type="button"
                  onClick={handleSimulateValidCard}
                  disabled={verifying}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#DCF2EA] hover:bg-[#C8EADF] text-xs font-semibold text-[#006A4E] flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>আসল কার্ড পরীক্ষা</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSimulateForgedCard}
                disabled={verifying}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-800 flex items-center gap-1.5 cursor-pointer"
              >
                <TestTube2 className="w-3.5 h-3.5" />
                <span>নকল কার্ড পরীক্ষা</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={manualQrInput}
              onChange={(e) => setManualQrInput(e.target.value)}
              placeholder="কিউআর কোডের লেখা পেস্ট করে যাচাই করুন..."
              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-xs font-mono text-[#1C2420] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
            />
            <button
              type="button"
              onClick={() => manualQrInput.trim() && void verifyQrPayload(manualQrInput.trim())}
              disabled={verifying || !manualQrInput.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-[#006A4E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              যাচাই
            </button>
          </div>
        </div>
      </div>

      {/* Right: Scan Verification Output */}
      <div className="lg:col-span-5 space-y-4">
        {scanResult ? (
          <div
            className={`rounded-2xl border p-5 space-y-4 ${
              scanResult.type === 'success'
                ? 'bg-white border-[#006A4E]/30'
                : 'bg-rose-50 border-rose-300'
            }`}
          >
            <div className="flex items-start gap-3">
              {scanResult.type === 'success' ? (
                <CheckCircle2 className="w-7 h-7 text-[#006A4E] shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h3
                  className={`font-display text-lg font-bold ${
                    scanResult.type === 'success' ? 'text-[#006A4E]' : 'text-rose-800'
                  }`}
                >
                  {scanResult.type === 'success'
                    ? 'যাচাইকৃত আইডি কার্ড'
                    : scanResult.type === 'forged'
                    ? 'নকল কার্ড সতর্কতা!'
                    : 'স্ক্যান ব্যর্থ'}
                </h3>
                <p className="text-sm text-[#374151] mt-0.5">{scanResult.message}</p>
              </div>
            </div>

            {scanResult.student && (
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#FAF7F0] border border-stone-200/80">
                <StudentAvatar
                  photoDataUrl={scanResult.student.photoDataUrl}
                  variant={scanResult.student.avatarVariant}
                  name={scanResult.student.name}
                  sizeClass="w-16 h-16"
                />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-display text-lg font-bold text-[#1C2420] truncate">
                    {scanResult.student.name}
                  </div>
                  <div className="text-sm text-[#57605B]">
                    শ্রেণি {scanResult.student.className} · {scanResult.student.section}
                  </div>
                  <div className="text-xs font-mono text-[#374151] tabular-nums">
                    রোল: {scanResult.student.roll} · আইডি: {scanResult.student.studentCode}
                  </div>
                </div>
              </div>
            )}

            {scanResult.rawText && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 text-xs text-[#4B5550] whitespace-pre-line font-mono break-all">
                {scanResult.rawText}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#006A4E] font-semibold text-sm">
              <ShieldCheck className="w-5 h-5" />
              <span>নকল কার্ড প্রতিরোধ ও স্বয়ংক্রিয় সময় যাচাই</span>
            </div>
            <ul className="space-y-2 text-sm text-[#4B5550] leading-relaxed">
              <li>
                ১. প্রতিটি কার্ডে প্রতিষ্ঠানের গোপন HMAC স্বাক্ষর যুক্ত থাকে, তাই অন্য স্কুল বা এডিট করা কার্ড স্ক্যান করলেই ধরা পড়ে।
              </li>
              <li>
                ২. নির্ধারিত সময় ({institution.lateCutoffTime}) পার হলে শিক্ষার্থীকে নিজে থেকেই "দেরি" হিসেবে চিহ্নিত করে।
              </li>
              <li>
                ৩. যেকোনো সাধারণ ফোনের ক্যামেরায় কিউআর স্ক্যান করলেও শিক্ষার্থীর নাম, শ্রেণি ও রোল দেখা যায়।
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
