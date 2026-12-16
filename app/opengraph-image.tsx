import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Hallyu Ready · La marketplace 100 % Hallyu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Image de partage par défaut (réseaux sociaux, messageries) */
export default async function OgImage() {
  const [bold, medium] = await Promise.all([
    readFile(join(process.cwd(), "assets/Pretendard-ExtraBold.woff")),
    readFile(join(process.cwd(), "assets/Pretendard-Medium.woff")),
  ]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FFFFFF", padding: 72, fontFamily: "Pretendard" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 84, height: 84, background: "#E3001B", borderRadius: 12, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>
            <span>한</span>
            <span>류</span>
          </div>
          <div style={{ fontSize: 52, fontWeight: 800, letterSpacing: -2, color: "#111114" }}>hallyu ready</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 800, letterSpacing: -4, lineHeight: 1, color: "#111114" }}>La marketplace</div>
          <div style={{ fontSize: 92, fontWeight: 800, letterSpacing: -4, lineHeight: 1, color: "#E3001B" }}>100 % Hallyu</div>
          <div style={{ fontSize: 32, fontWeight: 500, color: "#6B6B70", marginTop: 28 }}>Photocards, albums, merch K-pop · Paiement bloqué jusqu&apos;à la réception</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: bold, weight: 800, style: "normal" },
        { name: "Pretendard", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
