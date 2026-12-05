import React from 'react';
import storeLogoUrl from '../assets/sarita-logo.png';

interface BrandMarkProps {
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'h-9 w-9',
}) => (
  <div
    className={`overflow-hidden rounded-full border border-[#E2E8F0] bg-white p-0.5 shadow-sm ${className}`}
  >
    <img
      src={storeLogoUrl}
      alt="Sarita Pharmacy"
      className="h-full w-full rounded-full object-contain"
    />
  </div>
);
