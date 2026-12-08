import React from 'react';

export const BRAND_LOGO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-06_at_11.05.15_PM_dad8a69f.jpeg';

export function BrandLogoMark({
  size = 'sm',
  showFullLockup = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showFullLockup?: boolean;
}) {
  if (showFullLockup) {
    const dim =
      size === 'lg' ? 'w-56 h-56' : size === 'md' ? 'w-40 h-40' : 'w-24 h-24';
    return (
      <div
        className={`${dim} overflow-hidden rounded-sm bg-[#0E0E0E] border border-[#D4AF7C]/30 shrink-0`}
      >
        <img
          src={BRAND_LOGO_SRC}
          alt="T.AI STUDIO — Create Smarter. Create More."
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const boxSize = size === 'lg' ? 'w-12 h-12' : size === 'md' ? 'w-10 h-10' : 'w-8 h-8';
  return (
    <div
      className={`${boxSize} overflow-hidden rounded-sm bg-[#0E0E0E] border border-[#D4AF7C]/35 shrink-0`}
    >
      <img
        src={BRAND_LOGO_SRC}
        alt="T.AI STUDIO monogram"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-[50%_20%] scale-[1.75]"
      />
    </div>
  );
}
