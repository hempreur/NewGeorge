import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        noir: "#000000",
        anthracite: { DEFAULT: "#1c1c1f", light: "#2a2a2e", line: "#34343a" },
        or: { DEFAULT: "#c9a24a", clair: "#e6c977", fonce: "#8c6a24", pale: "#efe0b5" },
        creme: { DEFAULT: "#f2ede3", dim: "#cfc8ba" },
        cendre: "#8f8a80",
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ['"Manrope Variable"', "system-ui", "sans-serif"],
        brand: ["Cinzel", "Georgia", "serif"],
        script: ['"Great Vibes"', "cursive"],
      },
      maxWidth: { prose: "68ch" },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "logo-in": {
          "0%": { opacity: "0", transform: "scale(.94)", filter: "blur(6px)" },
          "100%": { opacity: "1", transform: "scale(1)", filter: "blur(0)" },
        },
        draw: { to: { strokeDashoffset: "0" } },
        sheen: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
      },
      animation: {
        "fade-in": "fade-in .8s ease both",
        "logo-in": "logo-in 1.6s cubic-bezier(.2,.7,.2,1) .5s both",
        draw: "draw 2.4s cubic-bezier(.5,0,.2,1) both",
        sheen: "sheen 6s linear infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
