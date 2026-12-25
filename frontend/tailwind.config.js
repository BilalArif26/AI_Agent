/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Google Sans"', "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        gemini: {
          bg: "#131314",
          surface: "#1E1F20",
          elevated: "#282A2C",
          hover: "#333537",
          border: "#3C4043",
          subtle: "#2C2E30",
          text: "#E3E3E3",
          muted: "#9AA0A6",
          accent: "#8AB4F8",
        },
      },
      animation: {
        "fade-in": "fadeIn 0.25s ease-out",
        "slide-up": "slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
        "pulse-soft": "pulseSoft 1.8s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px) scale(0.985)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "0.45" },
          "50%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
