export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2 28 11 16 30 4 11Z" fill="#0f766e" />
      <path d="M16 2 22 11 16 30 10 11Z" fill="#14b8a6" />
      <path d="M4 11h24" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
    </svg>
  );
}
