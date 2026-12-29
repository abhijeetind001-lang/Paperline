interface PaperlineLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  textClassName?: string;
}

export function PaperlineLogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="paperlineGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#paperlineGrad)" />
      {/* Clean folded document silhouette */}
      <path
        d="M13 10C13 8.89543 13.8954 8 15 8H22.5L29 14.5V30C29 31.1046 28.1046 32 27 32H15C13.8954 32 13 31.1046 13 30V10Z"
        fill="white"
        fillOpacity="0.96"
      />
      {/* Folded corner triangle */}
      <path d="M22.5 8V13C22.5 13.8284 23.1716 14.5 24 14.5H29L22.5 8Z" fill="#C7D2FE" />
      {/* Two crisp aligned editorial lines + accent highlight line */}
      <rect x="16.5" y="18.5" width="9" height="2" rx="1" fill="#4F46E5" />
      <rect x="16.5" y="22.8" width="9" height="2" rx="1" fill="#818CF8" fillOpacity="0.65" />
      <rect x="16.5" y="27.1" width="5.5" height="2" rx="1" fill="#7C3AED" fillOpacity="0.8" />
    </svg>
  );
}

export function PaperlineLogo({
  size = 'md',
  showText = true,
  textClassName = '',
}: PaperlineLogoProps) {
  const iconPx = size === 'sm' ? 28 : size === 'lg' ? 40 : 32;
  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <PaperlineLogoMark size={iconPx} />
      {showText && (
        <span
          className={`font-display ${textSize} font-extrabold tracking-tight leading-none ${textClassName}`}
        >
          Paperline
        </span>
      )}
    </span>
  );
}
