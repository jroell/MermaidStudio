export function Logo({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0E6F69" />
      <path
        d="M16 27c-.6-5-1-7.6-1.8-10.2C10.6 16.6 6.2 14 5 6.5c5.2.4 9.2 2.6 11 6.6 1.8-4 5.8-6.2 11-6.6-1.2 7.5-5.6 10.1-9.2 10.3C17 19.4 16.6 22 16 27Z"
        fill="#FFC72C"
      />
    </svg>
  );
}
