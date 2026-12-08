interface MascotProps {
  className?: string;
  animated?: boolean;
}

/**
 * Mascote exclusivo Zumbizinho:
 * Pequeno zumbi verde, olhos grandes e expressivos, costura na cabeça,
 * sorriso simpático com dentinhos, moletom roxo, chapéu de formatura preto e livrinho.
 */
export function ZumbizinhoMascot({ className = 'w-12 h-12', animated = false }: MascotProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${animated ? 'animate-float-gentle' : ''}`}
      aria-hidden="true"
    >
      {/* Graduation Cap */}
      <path d="M22 31L60 17L98 31L60 45L22 31Z" fill="#181826" stroke="#0B1120" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M36 37V48C36 52 47 56 60 56C73 56 84 52 84 48V37" fill="#27273D" stroke="#0B1120" strokeWidth="2.5" />
      {/* Cap Tassel */}
      <path d="M90 34V53" stroke="#A3E635" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="90" cy="55" r="3.5" fill="#84CC16" />

      {/* Purple Hoodie / Body */}
      <path
        d="M27 104C27 86 41 75 60 75C79 75 93 86 93 104V112H27V104Z"
        fill="#5B21B6"
        stroke="#2E1065"
        strokeWidth="2.5"
      />
      <path d="M44 79C50 86 70 86 76 79" stroke="#C4B5FD" strokeWidth="2.5" strokeLinecap="round" />

      {/* Ears */}
      <circle cx="26" cy="60" r="7" fill="#65A30D" stroke="#1E293B" strokeWidth="2.2" />
      <circle cx="94" cy="60" r="7" fill="#65A30D" stroke="#1E293B" strokeWidth="2.2" />

      {/* Zombie Green Head */}
      <rect x="28" y="34" width="64" height="50" rx="24" fill="#84CC16" stroke="#1E293B" strokeWidth="2.5" />

      {/* Forehead Stitches */}
      <path d="M40 42L48 45M43 40L41 47M47 41L45 48" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      <path d="M74 44L81 42" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />

      {/* Big Expressive Eyes */}
      <circle cx="46" cy="58" r="8.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <circle cx="74" cy="58" r="8.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <circle cx="47.5" cy="57.5" r="4.5" fill="#1E1035" />
      <circle cx="75.5" cy="57.5" r="4.5" fill="#1E1035" />
      <circle cx="49" cy="55.5" r="1.7" fill="#FFFFFF" />
      <circle cx="77" cy="55.5" r="1.7" fill="#FFFFFF" />

      {/* Rosy Cheeks */}
      <ellipse cx="36" cy="66" rx="4" ry="2.2" fill="#A3E635" opacity="0.9" />
      <ellipse cx="84" cy="66" rx="4" ry="2.2" fill="#A3E635" opacity="0.9" />

      {/* Cute Smile + Tiny Teeth */}
      <path d="M49 70C53 75 67 75 71 70" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M53 71.5L55 76L57.5 72" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M63 72L65.5 76L67.5 71.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.3" strokeLinejoin="round" />

      {/* Little Book Held in Front */}
      <path d="M39 93L60 98L81 93V112L60 116L39 112V93Z" fill="#EDE9FE" stroke="#2E1065" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M60 98V116" stroke="#7C3AED" strokeWidth="2" />
      <circle cx="49.5" cy="103" r="2.2" fill="#84CC16" />
    </svg>
  );
}

export function CuteBrainIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 7C12.5 7 9.5 9.2 9.2 12.2C6.8 12.8 5.5 15 6 17.5C6.4 19.3 7.8 20.6 9.5 21C10.2 23.2 12.5 24.5 15.2 24.5V7H16Z"
        fill="#F0ABFC"
        stroke="#4C1D95"
        strokeWidth="1.8"
      />
      <path
        d="M16 7C19.5 7 22.5 9.2 22.8 12.2C25.2 12.8 26.5 15 26 17.5C25.6 19.3 24.2 20.6 22.5 21C21.8 23.2 19.5 24.5 16.8 24.5V7H16Z"
        fill="#E879F9"
        stroke="#4C1D95"
        strokeWidth="1.8"
      />
      <circle cx="12.5" cy="16.5" r="1.2" fill="#3B0764" />
      <circle cx="19.5" cy="16.5" r="1.2" fill="#3B0764" />
      <path d="M14 19C15 20.2 17 20.2 18 19" stroke="#3B0764" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function LittleBatIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 14C14 14 12.5 12.5 12 11C9 13.5 4.5 12.5 2 9C4.5 7.5 7 7 9.5 8C10 5.5 11.5 3.5 13 3L14.5 6H17.5L19 3C20.5 3.5 22 5.5 22.5 8C25 7 27.5 7.5 30 9C27.5 12.5 23 13.5 20 11C19.5 12.5 18 14 16 14Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function SlimeDripBar({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 18"
      fill="none"
      preserveAspectRatio="none"
      className={`w-full h-3.5 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M0 0H360V5C348 5 344 14 336 14C328 14 326 5 316 5C302 5 298 16 289 16C280 16 277 5 264 5C244 5 240 12 231 12C222 12 219 5 205 5C184 5 180 17 170 17C160 17 156 5 140 5C118 5 114 13 105 13C96 13 92 5 76 5C56 5 52 15 43 15C34 15 30 5 18 5C9 5 5 8 0 6V0Z"
        fill="#84CC16"
      />
    </svg>
  );
}
