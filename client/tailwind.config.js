/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#172B4D',
        navy2: '#1E3A66',
        teal: '#287C78',
        tealDark: '#1F655F',
        warm: '#F8F9F7',
        charcoal: '#242B33',
        slate2: '#687482',
        accent: '#E9A15B',
        success: '#368568',
        line: '#E5E9E7',
        mint: '#EAF3F1',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
