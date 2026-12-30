/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#070b14',
        surface1: '#10172a',
        surface2: '#162038',
        disclaimer: '#0d1426',
        iris: '#a78bfa',
        violet: '#7c3aed',
        lavender: '#c4b5fd',
        cyanIris: '#38bdf8',
        mint: '#34d399',
        amberWarn: '#fbbf24',
        roseAlert: '#fb7185',
        // Legacy aliases mapped to Midnight Navy & Electric Iris
        ink: '#070b14',
        navy: '#070b14',
        panel: '#10172a',
        panel2: '#162038',
        soft: '#070b14',
        surface: '#10172a',
        line: 'rgba(148, 163, 184, 0.12)',
        purple: '#7c3aed',
        purpleBright: '#7c3aed',
        purpleTint: 'rgba(167, 139, 250, 0.14)',
        purpleGlow: '#a78bfa',
        slateDark: '#cbd5e1',
        emerald: '#34d399',
        amber: '#fbbf24',
        rose: '#fb7185',
        accent: '#38bdf8',
        accent2: '#a78bfa',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 12px 32px -16px rgba(0,0,0,0.55)',
        hero: '0 20px 48px -14px rgba(109,40,217,0.40)',
      },
    },
  },
  plugins: [],
};
