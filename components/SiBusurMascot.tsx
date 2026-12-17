import React from 'react';

interface SvgMarkProps {
  className?: string;
}

/**
 * Bespoke PP Bumi Mas / Beras Busur emblem:
 * Golden paddy-stalk bow launching a crisp harvest grain on a Deep Forest Emerald crest.
 */
export function BerasBusurLogoMark({ className = 'w-10 h-10' }: SvgMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Beras Busur PP Bumi Mas"
    >
      <rect width="64" height="64" rx="14" fill="#064E3B" />
      <rect x="2.5" y="2.5" width="59" height="59" rx="11.5" stroke="#D97706" strokeOpacity="0.45" strokeWidth="1.5" />
      {/* Golden paddy bow arc */}
      <path
        d="M19 48C14 36 16 20 29 14"
        stroke="#FCD34D"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M19 48L29 14"
        stroke="#FCD34D"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeDasharray="2 3"
      />
      {/* Small paddy leaf ticks on the bow */}
      <path d="M16 34L11 31" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 25L14 21" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M23 18L21 13" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      {/* Crisp white rice grain arrow */}
      <path
        d="M23 36L45 22"
        stroke="#F8F7F2"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse
        cx="45"
        cy="22"
        rx="7.5"
        ry="4.2"
        transform="rotate(-32 45 22)"
        fill="#F8F7F2"
        stroke="#FCD34D"
        strokeWidth="1.8"
      />
      {/* Base harvest hill accent */}
      <path
        d="M24 50C31 45 42 45 50 50"
        stroke="#10B981"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Original Banyuwangi mascot "Si Busur":
 * Golden paddy grain guardian wearing an emerald East Java Udeng headband and holding a golden miniature bow.
 */
export function SiBusurMascot({ className = 'w-14 h-14' }: SvgMarkProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label='Maskot "Si Busur" Beras Busur Banyuwangi'
    >
      <rect width="96" height="96" rx="18" fill="#FEF3C7" />
      <circle cx="48" cy="52" r="36" fill="#FFFBEB" />

      {/* Golden miniature bow (Busur) on left */}
      <path
        d="M21 70C12 53 14 35 26 24"
        stroke="#D97706"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M21 70L26 24" stroke="#B45309" strokeWidth="1.5" strokeDasharray="2 2" />
      {/* Mini grain arrow tip */}
      <path d="M16 48L31 45" stroke="#064E3B" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="32" cy="45" rx="4" ry="2.4" transform="rotate(-12 32 45)" fill="#FFFFFF" stroke="#064E3B" strokeWidth="1.5" />

      {/* Golden paddy grain character body */}
      <ellipse
        cx="52"
        cy="54"
        rx="21"
        ry="27"
        fill="#FCD34D"
        stroke="#064E3B"
        strokeWidth="3.2"
      />
      {/* Warm inner grain belly highlight */}
      <ellipse cx="52" cy="61" rx="12" ry="14" fill="#FEF3C7" fillOpacity="0.85" />

      {/* Emerald East Java Udeng Banyuwangi headband */}
      <path
        d="M32 39C38 29 66 29 72 39L70 46C61 42 43 42 34 46L32 39Z"
        fill="#065F46"
        stroke="#064E3B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Udeng front fold knot & gold trim */}
      <path d="M35 42C44 38 60 38 69 42" stroke="#FCD34D" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M52 27L58 34L52 38L46 34L52 27Z"
        fill="#064E3B"
        stroke="#FCD34D"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Friendly eyes & warm smile */}
      <circle cx="45" cy="53" r="2.8" fill="#064E3B" />
      <circle cx="59" cy="53" r="2.8" fill="#064E3B" />
      <circle cx="44" cy="52" r="0.9" fill="#FFFFFF" />
      <circle cx="58" cy="52" r="0.9" fill="#FFFFFF" />
      <path
        d="M46 60C49 64 55 64 58 60"
        stroke="#064E3B"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Rosy warm paddy cheeks */}
      <circle cx="40" cy="57" r="2.6" fill="#F59E0B" fillOpacity="0.45" />
      <circle cx="64" cy="57" r="2.6" fill="#F59E0B" fillOpacity="0.45" />

      {/* Waving hand on right */}
      <path
        d="M72 56C78 52 82 47 80 42"
        stroke="#064E3B"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="80" cy="41" r="3.5" fill="#FCD34D" stroke="#064E3B" strokeWidth="2.2" />
    </svg>
  );
}
