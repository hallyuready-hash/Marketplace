import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Identité « sceau coréen » : papier hanji, encre, rouge cachet
        hanji: "#FFFFFF", // fond de page (papier)
        surface: "#FFFFFF", // champs, barres
        card: "#FFFFFF", // cartes et panneaux
        muted: "#F4F4F5", // survols, fonds secondaires
        line: "#EBEBEB", // filets et bordures
        ink: "#111111", // texte principal (encre)
        stone: "#767676", // texte secondaire
        seal: "#E3001B", // rouge cachet (couleur de marque)
        alert: "#E3001B", // alertes, comebacks
        jade: "#1F7A5A", // échanges, validations
        price: "#111111", // prix
        cobalt: "#2D4FA3",
        pink: "#C2457A",
        violet: "#6B4FA0",
      },
      fontFamily: {
        hangul: ['"Black Han Sans"', "sans-serif"],
        body: ['"Pretendard Variable"', "Pretendard", "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
      boxShadow: {
        plate: "none",
        glow: "none",
        "glow-sm": "0 0 0 3px rgba(17,17,17,.08)",
        "glow-red": "none",
        "glow-jade": "none",
      },
      aspectRatio: {
        pc: "55 / 85",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
      animation: {
        marquee: "marquee 32s linear infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
