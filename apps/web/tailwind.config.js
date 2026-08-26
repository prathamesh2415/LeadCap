/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: "#f6f7f9",
          card: "#ffffff",
          muted: "#eef1f5",
        },
        slate: {
          ink: "#1c2430",
          body: "#3d4a5c",
          soft: "#6b7a8d",
          line: "#dde3eb",
          faint: "#f0f3f7",
        },
        brand: {
          DEFAULT: "#0f6e56",
          soft: "#e6f4ef",
          deep: "#0a5240",
        },
        up: {
          DEFAULT: "#0d7a4f",
          soft: "#e8f7ef",
        },
        down: {
          DEFAULT: "#c0392b",
          soft: "#fdecea",
        },
        warn: {
          DEFAULT: "#b7791f",
          soft: "#fef6e7",
        },
        // legacy aliases used in a few places
        ink: {
          50: "#f6f7f9",
          100: "#eef1f5",
          200: "#dde3eb",
          500: "#6b7a8d",
          700: "#3d4a5c",
          900: "#1c2430",
          950: "#121820",
        },
        sea: {
          400: "#1a8f6e",
          500: "#0f6e56",
          600: "#0a5240",
        },
        signal: {
          green: "#0d7a4f",
          yellow: "#b7791f",
          orange: "#c45c26",
          red: "#c0392b",
        },
        terminal: {
          bg: "#f6f7f9",
          panel: "#ffffff",
          raised: "#f0f3f7",
          border: "#dde3eb",
          line: "#eef1f5",
          muted: "#6b7a8d",
          soft: "#3d4a5c",
          text: "#1c2430",
          dim: "#8a97a8",
        },
        bid: {
          DEFAULT: "#0d7a4f",
          dim: "#e8f7ef",
          text: "#0d7a4f",
        },
        ask: {
          DEFAULT: "#c0392b",
          dim: "#fdecea",
          text: "#c0392b",
        },
        amber: {
          DEFAULT: "#b7791f",
          dim: "#fef6e7",
          text: "#b7791f",
        },
        cyan: {
          DEFAULT: "#0f6e56",
          dim: "#e6f4ef",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui"],
        display: ["var(--font-display)", "Georgia", "serif"],
        mono: ["var(--font-sans)", "ui-sans-serif", "system-ui"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28,36,48,0.04), 0 8px 24px rgba(28,36,48,0.04)",
      },
      backgroundImage: {
        desk: "linear-gradient(180deg, #f8fafb 0%, #f3f5f8 100%)",
        scan: "none",
      },
    },
  },
  plugins: [],
};
