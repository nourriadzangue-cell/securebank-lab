/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './layouts/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        coral: {
          DEFAULT: '#F15B43',
          hover: '#E04B33',
          light: '#FDEEEB',
        },
        anthracite: {
          DEFAULT: '#20232B',
          light: '#2B303B',
          dark: '#16181E',
        },
        surface: {
          light: '#F5F5F5',
          border: '#DCDCE5',
          card: '#FFFFFF',
        },
        secondary: {
          DEFAULT: '#667085',
          light: '#98A2B3',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
