/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Subhayatri design tokens
        pine: "#1D7447", // brand, verified, confirm
        "pine-dark": "#0F281E",
        "pine-light": "#268C58",
        marigold: "#F5B419", // highlights, focus ring (decoration)
        "gold-text": "#8A6A1F", // gold on white (accessible text)
        ink: "#0F1E2E", // primary text
        mist: "#F2F4F3", // background
        rhododendron: "#D23A3A", // errors, SOS
        // Back-compat aliases used by existing markup
        primary: "#1D7447",
        "primary-dark": "#0F281E",
        "primary-light": "#268C58",
        accent: "#C5A059", // decoration only — use gold-text for text on light
        "background-light": "#F2F4F3",
        "background-dark": "#131f19",
      },
      fontFamily: {
        sans: ["Anek Latin Variable", "Anek Devanagari Variable", "system-ui", "sans-serif"],
        // Existing markup uses font-display / font-serif; alias both to Anek so
        // nothing collapses to a browser default after dropping Playfair/Jakarta.
        display: ["Anek Latin Variable", "Anek Devanagari Variable", "system-ui", "sans-serif"],
        serif: ["Anek Latin Variable", "Anek Devanagari Variable", "system-ui", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "0.75rem", // 12px controls
        lg: "1rem",
        xl: "1.25rem",
        "2xl": "1.25rem", // 20px sheets
        "3xl": "2.5rem",
        full: "9999px",
      },
      letterSpacing: {
        "widest-heading": "0.15em",
        ultra: "0.25em",
      },
    },
  },
  plugins: [],
};
