/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'primary': '#1a1a1a',
        'primary-dark': '#0d0d0d',
        'secondary': '#333333',
        'secondary-dark': '#262626',
        'accent': '#a05050',
        'accent-light': '#c07070',
        'accent-dark': '#803030',
        'text': '#e6e6e6',
        'text-dark': '#b3b3b3',
        'text-light': '#ffffff',
      },
    },
  },
  plugins: [],
} 