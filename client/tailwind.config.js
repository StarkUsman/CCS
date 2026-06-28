/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7ee',
          100: '#d6ecd7',
          500: '#2e7d32',
          600: '#276a2a',
          700: '#1f5422',
        },
      },
    },
  },
  plugins: [],
};
