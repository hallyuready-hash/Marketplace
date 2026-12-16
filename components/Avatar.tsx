/* eslint-disable @next/next/no-img-element */
/** Photo de profil ronde, ou initiale sur fond neutre */
export default function Avatar({ src, name, size = 40, className = "" }: { src?: string | null; name: string; size?: number; className?: string }) {
  const initial = name.replace(/^@/, "").slice(0, 1).toUpperCase();
  return src ? (
    <img src={src} alt="" width={size} height={size} className={`shrink-0 rounded-full object-cover ${className}`} style={{ width: size, height: size }} />
  ) : (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-ink font-bold text-white ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {initial}
    </span>
  );
}
