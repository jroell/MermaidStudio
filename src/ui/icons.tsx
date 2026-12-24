import type { ReactNode } from 'react';

function Icon({ size, stroke, children }: { size: number; stroke: number; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const MoonIcon = () => (
  <Icon size={18} stroke={1.6}>
    <path d="M16.5 12.3A7 7 0 0 1 7.7 3.5a7 7 0 1 0 8.8 8.8Z" />
  </Icon>
);

export const SunIcon = () => (
  <Icon size={18} stroke={1.6}>
    <circle cx="10" cy="10" r="3.4" />
    <path d="M10 2v1.6M10 16.4V18M2 10h1.6M16.4 10H18M4.3 4.3l1.2 1.2M14.5 14.5l1.2 1.2M15.7 4.3l-1.2 1.2M5.5 14.5l-1.2 1.2" />
  </Icon>
);

export const PlusIcon = () => (
  <Icon size={16} stroke={2}>
    <path d="M10 4v12M4 10h12" />
  </Icon>
);

export const MinusIcon = () => (
  <Icon size={16} stroke={2}>
    <path d="M4 10h12" />
  </Icon>
);

export const ChevronIcon = () => (
  <Icon size={14} stroke={2.4}>
    <path d="m4.5 7.5 5.5 5.5 5.5-5.5" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon size={18} stroke={1.8}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);
