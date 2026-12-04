/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Poppins"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
      },
      colors: {
        bloom: {
          50: '#f0fdf6',
          100: '#dcfce9',
          200: '#bbf7d5',
          300: '#86efb8',
          400: '#4ade94',
          500: '#22c374',
          600: '#16a35d',
          700: '#15804c',
          800: '#166540',
          900: '#145337',
        },
        lavender: {
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
        sunrise: {
          400: '#fb923c',
          500: '#f97316',
        },
        skyglow: {
          400: '#38bdf8',
          500: '#0ea5e9',
        },
      },
      borderRadius: {
        xl2: '1.25rem',
        xl3: '1.75rem',
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(31, 38, 135, 0.15)',
        glow: '0 0 24px rgba(34, 195, 116, 0.35)',
      },
      backgroundImage: {
        'bloom-gradient': 'linear-gradient(135deg, #22c374 0%, #38bdf8 100%)',
        'sunrise-gradient': 'linear-gradient(135deg, #fb923c 0%, #f97316 100%)',
        'lavender-gradient': 'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%)',
      },
      keyframes: {
        floaty: {
          '0%,100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        popIn: {
          '0%': { transform: 'scale(0.85)', opacity: 0 },
          '100%': { transform: 'scale(1)', opacity: 1 },
        },
      },
      animation: {
        floaty: 'floaty 3s ease-in-out infinite',
        popIn: 'popIn 0.25s ease-out',
      },
    },
  },
  plugins: [],
};
