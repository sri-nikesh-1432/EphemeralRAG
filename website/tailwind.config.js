/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F8F6F0",
        cream: "#F1EEE5",
        warmwhite: "#FFFEFA",
        stone: "#E7E2D8",
        ink: "#242820",
        secondary: "#6F7168",
        muted: "#92938A",
        garden: "#66836B",
        sage: "#A8B9A2",
        cognac: "#A66F48",
        burgundy: "#713E4B",
        babypink: "#EBCBCB",
        sky: "#B8D1DE",
      },
      fontFamily: {
        serif: ['"Instrument Serif"', "Georgia", "serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
