import type { Config } from "tailwindcss";

export default {
  content: ["src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#f0f4ff",
          100: "#dbe4ff",
          200: "#bac8ff",
          300: "#91a7ff",
          400: "#6977ff",
          500: "#4c6ef5",
          600: "#3b5bdb",
          700: "#364fc7",
          800: "#2b3990",
          900: "#1d2d6a",
        },
        surface: {
          DEFAULT: "rgba(255, 255, 255, 0.72)",
          dark: "rgba(30, 30, 30, 0.72)",
        },
        accent: {
          DEFAULT: "#4c6ef5",
          hover: "#3b5bdb",
        },
      },
      fontFamily: {
        sans: [
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: ["Cascadia Code", "Consolas", "monospace"],
      },
      backdropBlur: {
        acrylic: "40px",
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-out",
        "slide-up": "slideUp 0.2s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
