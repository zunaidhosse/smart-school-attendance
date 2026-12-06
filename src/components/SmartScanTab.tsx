import React, { useState } from 'react';
import { Camera, ScanFace } from 'lucide-react';
import { InstitutionPublic, StudentRecord } from '../shared/institutionConfig';
import { FaceRecognitionTab } from './FaceRecognitionTab';
import { QrScannerTab } from './QrScannerTab';

interface SmartScanTabProps {
  institution: InstitutionPublic;
  students: StudentRecord[];
  todayDate: string;
  onRefresh: () => Promise<void>;
  onSpeak: (text: string) => void;
  onGoToStudents: () => void;
}

export const SmartScanTab: React.FC<SmartScanTabProps> = ({
  institution,
  students,
  todayDate,
  onRefresh,
  onSpeak,
  onGoToStudents,
}) => {
  const [mode, setMode] = useState<'qr' | 'face'>('qr');

  return (
    <div className="space-y-4">
      {/* Unified Mode Switcher inside single Scan / Face tab */}
      <div className="bg-white rounded-2xl border border-stone-200/90 p-2 sm:p-2.5 inline-flex flex-wrap items-center gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setMode('qr')}
          className={`min-h-[42px] px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            mode === 'qr'
              ? 'bg-[#006A4E] text-white shadow-xs'
              : 'bg-[#FAF7F0] text-[#1C2420] hover:bg-[#EFE9D8]'
          }`}
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>কিউআর কোড স্ক্যান</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('face')}
          className={`min-h-[42px] px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            mode === 'face'
              ? 'bg-[#006A4E] text-white shadow-xs'
              : 'bg-[#FAF7F0] text-[#1C2420] hover:bg-[#EFE9D8]'
          }`}
        >
          <ScanFace className="w-4 h-4 shrink-0" />
          <span>মুখ চেনা হাজিরা</span>
        </button>
      </div>

      {mode === 'qr' ? (
        <QrScannerTab
          institution={institution}
          students={students}
          todayDate={todayDate}
          onRefresh={onRefresh}
          onSpeak={onSpeak}
        />
      ) : (
        <FaceRecognitionTab
          institution={institution}
          students={students}
          todayDate={todayDate}
          onRefresh={onRefresh}
          onSpeak={onSpeak}
          onGoToStudents={onGoToStudents}
        />
      )}
    </div>
  );
};
