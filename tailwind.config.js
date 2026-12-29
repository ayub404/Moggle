/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Surfaces
        surface: '#FFFFFF',
        soft: '#F6F7FB',
        lavender: '#F3F0FF',
        line: '#E2E8F0',
        // Brand: dark blue + purple
        navy: '#0F172A',
        slateDark: '#1E293B',
        indigoDeep: '#1E1B4B',
        purple: '#6D28D9',
        purpleBright: '#7C3AED',
        purpleTint: '#EDE9FE',
        purpleGlow: '#8B5CF6',
        // Status
        emerald: '#10B981',
        amber: '#F59E0B',
        rose: '#F43F5E',
        // Legacy aliases mapped to the new palette
        ink: '#0F172A',
        panel: '#FFFFFF',
        panel2: '#F6F7FB',
        accent: '#7C3AED',
        accent2: '#8B5CF6',
        good: '#10B981',
        warn: '#F59E0B',
        bad: '#F43F5E',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -6px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(15, 23, 42, 0.04)',
        hero: '0 18px 40px -16px rgba(109, 40, 217, 0.45)',
      },
    },
  },
  plugins: [],
};
