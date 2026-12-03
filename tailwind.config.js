/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'media',

  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],

  theme: {
    extend: {
      colors: {
        background: "#FFFDF7",
        surface: "#FFFFFF",
        accent: "#FFD60A",
        separator: "#E5E5EA",
        "text-secondary": "#8E8E93",
      },

      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "'SF Pro Display'",
          "'SF Pro Text'",
          "sans-serif",
        ],
      },

      borderRadius: {
        "2xl": "16px",
      },
    },
  },

  plugins: [],
};
