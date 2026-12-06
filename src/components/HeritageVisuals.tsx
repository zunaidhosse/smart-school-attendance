import React from 'react';

export const BangladeshFlag: React.FC<{ className?: string }> = ({ className = 'w-11 h-7' }) => (
  <svg
    viewBox="0 0 60 36"
    className={className}
    role="img"
    aria-label="বাংলাদেশের পতাকা"
  >
    <rect width="60" height="36" rx="4" fill="#006A4E" />
    <circle cx="27" cy="18" r="10.5" fill="#F42A41" />
  </svg>
);

export const HeritageBanner: React.FC = () => (
  <div className="w-full rounded-2xl overflow-hidden border border-[#006A4E]/15 bg-gradient-to-b from-[#FAF3D9] to-[#F4ECC8]">
    <svg
      viewBox="0 0 800 160"
      className="w-full h-24 sm:h-28 md:h-32 block"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="বাংলাদেশি শিক্ষা প্রতিষ্ঠানের প্রতীকী চিত্র"
    >
      <defs>
        <linearGradient id="bannerBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDF8E4" />
          <stop offset="100%" stopColor="#F3E9BE" />
        </linearGradient>
      </defs>
      <rect width="800" height="160" fill="url(#bannerBg)" />

      {/* Ground strip */}
      <rect x="0" y="138" width="800" height="22" fill="#E8DA9E" />
      <rect x="0" y="138" width="800" height="5" fill="#006A4E" />

      {/* Schoolhouse on the left */}
      <g transform="translate(55, 22)">
        {/* Flag pole */}
        <line x1="70" y1="0" x2="70" y2="40" stroke="#004D38" strokeWidth="2.5" />
        <rect x="70" y="2" width="30" height="18" rx="1.5" fill="#006A4E" />
        <circle cx="83" cy="11" r="5" fill="#F42A41" />
        {/* Roof */}
        <polygon points="0,72 70,38 140,72" fill="#F5C33B" stroke="#004D38" strokeWidth="3" strokeLinejoin="round" />
        {/* Walls */}
        <rect x="14" y="72" width="112" height="44" fill="#FFFFFF" stroke="#004D38" strokeWidth="3" />
        {/* Door */}
        <rect x="57" y="85" width="26" height="31" fill="#006A4E" rx="1" />
      </g>

      {/* Shaheed Minar & Rising Sun in center */}
      <g transform="translate(290, 14)">
        <circle cx="110" cy="60" r="46" fill="#F42A41" />
        {/* Side pillars */}
        <polygon points="34,116 44,72 56,72 48,116" fill="#004D38" />
        <polygon points="58,116 66,56 79,56 73,116" fill="#004D38" />
        <polygon points="147,116 141,56 154,56 162,116" fill="#004D38" />
        <polygon points="172,116 164,72 176,72 186,116" fill="#004D38" />
        {/* Main center structure */}
        <path
          d="M84 116 L84 36 L110 28 L136 36 L136 116 Z"
          fill="#004D38"
        />
        <rect x="97" y="42" width="6" height="74" fill="#006A4E" />
        <rect x="117" y="42" width="6" height="74" fill="#006A4E" />
        {/* Base steps */}
        <rect x="6" y="114" width="208" height="10" fill="#004D38" rx="1.5" />
      </g>

      {/* Open book & pencil on right */}
      <g transform="translate(590, 74)">
        {/* Open book */}
        <path d="M0,12 L48,4 L48,52 L0,60 Z" fill="#FFFFFF" stroke="#004D38" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M96,12 L48,4 L48,52 L96,60 Z" fill="#FFFFFF" stroke="#004D38" strokeWidth="2.8" strokeLinejoin="round" />
        <line x1="12" y1="24" x2="36" y2="20" stroke="#004D38" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="12" y1="35" x2="36" y2="31" stroke="#004D38" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="60" y1="20" x2="84" y2="24" stroke="#004D38" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="60" y1="31" x2="84" y2="35" stroke="#004D38" strokeWidth="2.2" strokeLinecap="round" />

        {/* Pencil */}
        <g transform="translate(120, -4) rotate(22)">
          <rect x="0" y="6" width="10" height="48" fill="#E6C229" stroke="#004D38" strokeWidth="2.5" rx="1.5" />
          <polygon points="0,6 5,-4 10,6" fill="#F4EFE0" stroke="#004D38" strokeWidth="2" />
          <circle cx="5" cy="-2" r="1.5" fill="#004D38" />
        </g>
      </g>
    </svg>
  </div>
);

export const StudentAvatar: React.FC<{
  photoDataUrl?: string;
  variant?: 'boy' | 'girl';
  name: string;
  sizeClass?: string;
}> = ({ photoDataUrl, variant = 'boy', name, sizeClass = 'w-14 h-14' }) => {
  if (photoDataUrl) {
    return (
      <img
        src={photoDataUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeClass} object-cover rounded-xl border border-[#006A4E]/25 bg-[#F4F8F6] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl border border-[#006A4E]/25 overflow-hidden shrink-0 flex items-end justify-center ${
        variant === 'girl' ? 'bg-[#FDF5DC]' : 'bg-[#E3F1EC]'
      }`}
    >
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        {variant === 'girl' ? (
          <>
            <circle cx="40" cy="36" r="18" fill="#1F2421" />
            <circle cx="40" cy="38" r="13" fill="#B88764" />
            <path d="M27,34 Q40,22 53,34 Q49,25 40,25 Q31,25 27,34 Z" fill="#1F2421" />
            <circle cx="35.5" cy="37" r="1.4" fill="#1F2421" />
            <circle cx="44.5" cy="37" r="1.4" fill="#1F2421" />
            <path d="M36,43 Q40,46 44,43" fill="none" stroke="#6E3B2E" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="35" y="49" width="10" height="10" fill="#B88764" />
            <path d="M18,80 C18,62 62,62 62,80 Z" fill="#FFFFFF" stroke="#006A4E" strokeWidth="2.2" />
          </>
        ) : (
          <>
            <rect x="35" y="48" width="10" height="12" fill="#B88764" />
            <circle cx="40" cy="37" r="13" fill="#B88764" />
            <path d="M26,33 C26,20 54,20 54,33 Z" fill="#1F2421" />
            <circle cx="35.5" cy="37" r="1.4" fill="#1F2421" />
            <circle cx="44.5" cy="37" r="1.4" fill="#1F2421" />
            <path d="M36,43 Q40,46 44,43" fill="none" stroke="#6E3B2E" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M18,80 C18,62 62,62 62,80 Z" fill="#FFFFFF" stroke="#006A4E" strokeWidth="2.2" />
          </>
        )}
      </svg>
    </div>
  );
};
