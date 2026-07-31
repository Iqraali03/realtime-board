/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Lora', 'serif'],
      },
      colors: {
        cream: '#FBF4E8',
        clay: {
          50: '#F1E6D3',
          100: '#E4D9C4',
          600: '#3C5048',
          700: '#2C3E3A',
        },
      },
    },
  },
  plugins: [],
}