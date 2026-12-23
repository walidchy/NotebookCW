/** The logo: lines of text with one of them highlighted. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="var(--mark-ground, #12151c)" />
      <path d="M15 19h22M15 46h15" stroke="var(--mark-line, #fff)" strokeWidth="6" strokeLinecap="round" />
      <path d="M15 32.5h34" stroke="#5f8bff" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}
