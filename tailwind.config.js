/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#1D74F9',
          indigo: '#434AFA',
          purple: '#A811F7',
        },
      },
    },
  },
  plugins: [],
};
