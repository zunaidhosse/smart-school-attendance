import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, ImageUp, ScanFace, Sparkles, UserCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { resizeImageFileToDataUrl } from '../lib/imageUtils';
import { playChime } from '../lib/voice';
import {
  AttendanceRecord,
  INSTITUTION_TYPES,
  InstitutionPublic,
  StudentRecord,
  toBengaliDigits,
} from '../shared/institutionConfig';
import { StudentAvatar } from './HeritageVisuals';

interface FaceRecognitionTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  todayDate: string;
  onRefresh: () => Promise<void>;
  onSpeak: (text: string) => void;
  onGoToStudents: () => void;
}

export const FaceRecognitionTab: React.FC<FaceRecognitionTabProps> = ({
  institution,
  students,
  todayDate,
  onRefresh,
  onSpeak,
  onGoToStudents,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [classFilter, setClassFilter] = useState<string>('all');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [matchResult, setMatchResult] = useState<{
    matched: boolean;
    message: string;
    student?: StudentRecord;
    record?: AttendanceRecord;
  } | null>(null);

  const classes = INSTITUTION_TYPES[institution.type]?.classes || [];

  const enrolledWithPhotos = useMemo(
    () =>
      students.filter(
        (s) => Boolean(s.photoDataUrl) && (classFilter === 'all' || s.className === classFilter)
      ),
    [students, classFilter]
  );

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('এই ব্রাউজারে ক্যামেরা সুবিধা পাওয়া যায়নি। ছবি আপলোড করে মুখ যাচাই করুন।');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError('ক্যামেরা চালু করা যায়নি। অনুমতি দিন অথবা নিচ থেকে ছবি আপলোড করুন।');
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const sendFrameForMatching = async (imageBase64: string) => {
    setAnalyzing(true);
    setMatchResult(null);
    try {
      const res = await apiFetch<{
        matched: boolean;
        confidence: number;
        reasonBn: string;
        record: AttendanceRecord;
        student: StudentRecord;
      }>('/api/attendance/face-recognize', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64,
          className: classFilter === 'all' ? '' : classFilter,
          date: todayDate,
        }),
      });

      const statusBn = res.record.status === 'late' ? 'দেরিতে উপস্থিত' : 'উপস্থিত';
      playChime(res.record.status === 'late' ? 'warning' : 'success');
      onSpeak(
        `${statusBn}! ${res.student.name}, শ্রেণি ${res.student.className}, রোল ${res.student.roll}`
      );
      setMatchResult({
        matched: true,
        message: `${statusBn} (${res.record.time}) · ${res.reasonBn}`,
        student: res.student,
        record: res.record,
      });
      await onRefresh();
    } catch (err) {
      playChime('error');
      const msg = err instanceof Error ? err.message : 'মুখ শনাক্ত করা যায়নি।';
      onSpeak('মুখ মেলেনি, আবার চেষ্টা করুন।');
      setMatchResult({
        matched: false,
        message: msg,
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCaptureAndMatch = () => {
    const video = videoRef.current;
    if (!video || !cameraActive) return;
    const canvas = document.createElement('canvas');
    const maxW = 540;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    void sendFrameForMatching(dataUrl);
  };

  const handleUploadPhotoMatch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 540, 0.85);
      await sendFrameForMatching(dataUrl);
    } catch (err) {
      setMatchResult({
        matched: false,
        message: err instanceof Error ? err.message : 'ছবি প্রক্রিয়াকরণ করা যায়নি।',
      });
    }
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1C2420]">
              এআই মুখ চেনা হাজিরা
            </h2>
            <p className="text-xs text-[#57605B]">
              ক্যামেরার দিকে তাকালেই নিবন্ধিত ছবির সাথে মিলিয়ে স্বয়ংক্রিয় হাজিরা
            </p>
          </div>
          <select
            aria-label="শ্রেণি নির্বাচন"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7F3E8] border border-stone-200/80 text-xs font-semibold text-[#1C2420]"
          >
            <option value="all">সব শ্রেণি</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                শ্রেণি {c}
              </option>
            ))}
          </select>
        </div>

        {/* Camera Frame */}
        <div className="relative rounded-2xl overflow-hidden bg-[#111815] aspect-[4/3] sm:aspect-video flex items-center justify-center border border-stone-200">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {cameraActive ? (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-44 h-56 sm:w-52 sm:h-64 rounded-[48%] border-2 border-dashed border-emerald-400/90" />
            </div>
          ) : (
            <div className="text-center p-6 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-emerald-300 flex items-center justify-center mx-auto">
                <ScanFace className="w-7 h-7" />
              </div>
              <p className="text-sm text-stone-200 max-w-xs mx-auto">
                ক্যামেরা চালু করে শিক্ষার্থীর মুখ বৃত্তের ভেতরে রাখুন, অথবা একটি ছবি আপলোড করে যাচাই করুন।
              </p>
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
            <>
              <button
                type="button"
                onClick={handleCaptureAndMatch}
                disabled={analyzing || enrolledWithPhotos.length === 0}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#006A4E] hover:bg-[#00553E] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{analyzing ? 'মুখ মেলানো হচ্ছে...' : 'মুখ চিনে হাজিরা দিন'}</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[44px] px-4 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <CameraOff className="w-4 h-4" />
                <span>বন্ধ</span>
              </button>
            </>
          )}

          <label className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#F7F3E8] hover:bg-[#EFE9D8] border border-stone-200 text-sm font-semibold text-[#1C2420] flex items-center gap-2 cursor-pointer transition-colors">
            <ImageUp className="w-4 h-4 text-[#006A4E]" />
            <span>{analyzing ? 'যাচাই চলছে...' : 'ছবি দিয়ে যাচাই'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={analyzing}
              onChange={handleUploadPhotoMatch}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Right: Enrolled photo count + Result */}
      <div className="lg:col-span-5 space-y-4">
        {matchResult && (
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              matchResult.matched
                ? 'bg-white border-[#006A4E]/30'
                : 'bg-rose-50 border-rose-200'
            }`}
          >
            <div className="flex items-start gap-3">
              {matchResult.matched ? (
                <CheckCircle2 className="w-6 h-6 text-[#006A4E] shrink-0 mt-0.5" />
              ) : (
                <ScanFace className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h3
                  className={`font-display text-base font-bold ${
                    matchResult.matched ? 'text-[#006A4E]' : 'text-rose-800'
                  }`}
                >
                  {matchResult.matched ? 'মুখ শনাক্ত হয়েছে' : 'শনাক্ত করা যায়নি'}
                </h3>
                <p className="text-sm text-[#374151] mt-0.5">{matchResult.message}</p>
              </div>
            </div>

            {matchResult.student && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF7F0] border border-stone-200/80">
                <StudentAvatar
                  photoDataUrl={matchResult.student.photoDataUrl}
                  variant={matchResult.student.avatarVariant}
                  name={matchResult.student.name}
                  sizeClass="w-14 h-14"
                />
                <div>
                  <div className="font-bold text-[#1C2420]">{matchResult.student.name}</div>
                  <div className="text-xs text-[#57605B]">
                    শ্রেণি {matchResult.student.className} · রোল {matchResult.student.roll}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#1C2420] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#006A4E]" />
              ছবিযুক্ত নিবন্ধিত শিক্ষার্থী
            </span>
            <span className="font-mono text-sm font-bold text-[#006A4E] tabular-nums">
              {toBengaliDigits(enrolledWithPhotos.length)} জন
            </span>
          </div>

          {enrolledWithPhotos.length === 0 ? (
            <div className="rounded-xl bg-[#FAF7F0] border border-stone-200/80 p-3.5 space-y-2.5">
              <p className="text-xs text-[#57605B] leading-relaxed">
                মুখ চেনা ব্যবহার করতে শিক্ষার্থীদের প্রোফাইলে ছবি থাকা প্রয়োজন। "শিক্ষার্থী" ট্যাবে গিয়ে প্রতিটি শিক্ষার্থীর ছবি আপলোড করুন।
              </p>
              <button
                type="button"
                onClick={onGoToStudents}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#006A4E] text-white text-xs font-semibold cursor-pointer"
              >
                শিক্ষার্থী তালিকায় যান
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
              {enrolledWithPhotos.slice(0, 8).map((s) => (
                <div key={s.id} className="text-center space-y-1">
                  <StudentAvatar
                    photoDataUrl={s.photoDataUrl}
                    variant={s.avatarVariant}
                    name={s.name}
                    sizeClass="w-14 h-14 mx-auto"
                  />
                  <div className="text-[11px] font-medium text-[#1C2420] truncate">{s.name}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
