/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--brand-primary)',
          secondary: 'var(--brand-secondary)',
          accent: 'var(--brand-accent)',
        },
        theme: {
          dark: '#0A1828',     // Main Background Dark Blue
          teal: '#178582',     // Primary Accent Teal
          gold: '#BFA181',     // Secondary Accent Gold
          text: '#EAEAEA',     // Light Text
          card: 'rgba(10, 24, 40, 0.88)', // Card BG
        }
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'sans-serif'],
      }
    },
  },
  plugins: [],
}