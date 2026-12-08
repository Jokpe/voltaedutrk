import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#20244a",
        cream: "#fffaf2",
        sunshine: "#ffc93c",
        tangerine: "#ff8a4c",
        bubblegum: "#ff6fa5",
        grape: "#7c5cff",
        mint: "#2ec4a6",
        sky: "#4cc9f0",
      },
      fontFamily: {
        playful: ["var(--font-playful)", "Nunito", "ui-rounded", "system-ui", "sans-serif"],
      },
      boxShadow: {
        pop: "0 8px 0 0 rgba(32,36,74,0.12)",
        soft: "0 18px 40px -18px rgba(32,36,74,0.35)",
      },
      borderRadius: {
        blob: "2.5rem",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        wiggle: {
          "0%, 100%": { transform: "rotate(-3deg)" },
          "50%": { transform: "rotate(3deg)" },
        },
      },
      animation: {
        float: "float 4s ease-in-out infinite",
        wiggle: "wiggle 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
