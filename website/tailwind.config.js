/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FAF8F5",
        cream: "#F3EFE8",
        stone: "#E5E0D8",
        ink: "#1E1D1B",
        muted: "#6B6860",
        sage: "#2E5E4E",
        slateaccent: "#2C4A6E",
        maroon: "#7A2E3A",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
