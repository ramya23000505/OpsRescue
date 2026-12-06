/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        carbonBlue: '#0f62fe',
        carbonCanvas: '#ffffff',
        carbonSurface: '#f4f4f4',
        carbonInk: '#161616',
      },
    },
  },
  plugins: [],
};
