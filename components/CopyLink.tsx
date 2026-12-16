"use client";

import { useState } from "react";

/** Copie l'adresse courte de la boutique */
export default function CopyLink({ path, color }: { path: string; color?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.origin + path);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          /* presse-papiers indisponible */
        }
      }}
      className="rounded-[10px] border border-line bg-white px-4 py-2.5 text-[14px] font-bold hover:border-ink"
      style={done && color ? { borderColor: color, color } : undefined}
    >
      {done ? "Lien copié ✓" : "Partager ma boutique"}
    </button>
  );
}
