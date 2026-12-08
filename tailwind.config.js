/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
  // Las clases hover: sólo aplican donde hay cursor (con el dedo se quedaban pegadas al último elemento tocado).
  future: { hoverOnlyWhenSupported: true },
}
