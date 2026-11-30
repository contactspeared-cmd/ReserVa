import React from 'react';

interface LogoProps {
  light?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ light = false, className = '' }) => {
  return (
    <div className={`flex items-center gap-2.5 font-bold tracking-tight select-none ${className}`}>
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-xs transition ${
          light ? 'bg-white text-[#A6192E]' : 'bg-[#A6192E] text-white'
        }`}
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2L4 6v6c0 5.5 3.5 10.7 8 12 4.5-1.3 8-6.5 8-12V6l-8-4z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </div>
      <div className="flex flex-col text-left leading-tight">
        <span className={`text-base font-extrabold ${light ? 'text-white' : 'text-zinc-900'}`}>
          WMSU <span className="text-[#A6192E]">ReserVa</span>
        </span>
        <span className={`text-[10px] uppercase tracking-wider font-semibold ${light ? 'text-white/70' : 'text-zinc-500'}`}>
          Campus Parking
        </span>
      </div>
    </div>
  );
};
