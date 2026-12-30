/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        pixel: ['"Silkscreen"', '"Press Start 2P"', 'monospace'],
        retro: ['"VT323"', 'monospace'],
        ui: ['"Nunito"', 'system-ui', 'sans-serif'],
      },
      colors: {
        moss: {
          50: '#f2f9ef',
          100: '#deefd7',
          300: '#9cd28a',
          500: '#4e9b47',
          700: '#2d6331',
          900: '#162b1c',
          950: '#0d1911',
        },
        parchment: {
          100: '#fdf6e3',
          200: '#f3e3be',
          300: '#dfca98',
          800: '#3c2b1e',
          900: '#231811',
        },
        sun: {
          300: '#ffe285',
          400: '#f7c548',
          500: '#e09d24',
        },
      },
    },
  },
  plugins: [],
};
