export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden
    >
      <path
        d="M6 30 C14 12 34 12 42 30"
        stroke="#E8D3B0"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M10 30 H38"
        stroke="#E8D3B0"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M18 30 C18 22 22 18 24 16 C26 18 30 22 30 30"
        stroke="#F4EFE6"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M24 16 C27 20 31 24 33 30"
        stroke="#F4EFE6"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle className="brand-live-pulse" cx="39.5" cy="12.5" r="2.1" fill="#C9A36A" />
    </svg>
  );
}
