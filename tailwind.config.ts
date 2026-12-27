import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "rgb(var(--brand-50) / <alpha-value>)",
          100: "rgb(var(--brand-100) / <alpha-value>)",
          200: "rgb(var(--brand-200) / <alpha-value>)",
          300: "rgb(var(--brand-300) / <alpha-value>)",
          400: "rgb(var(--brand-400) / <alpha-value>)",
          500: "rgb(var(--brand-500) / <alpha-value>)",
          600: "rgb(var(--brand-600) / <alpha-value>)",
          700: "rgb(var(--brand-700) / <alpha-value>)",
          800: "rgb(var(--brand-800) / <alpha-value>)",
          900: "rgb(var(--brand-900) / <alpha-value>)",
        },
        visited: {
          50: "rgb(var(--visited-50) / <alpha-value>)",
          100: "rgb(var(--visited-100) / <alpha-value>)",
          200: "rgb(var(--visited-200) / <alpha-value>)",
          300: "rgb(var(--visited-300) / <alpha-value>)",
          400: "rgb(var(--visited-400) / <alpha-value>)",
          500: "rgb(var(--visited-500) / <alpha-value>)",
          600: "rgb(var(--visited-600) / <alpha-value>)",
          700: "rgb(var(--visited-700) / <alpha-value>)",
          800: "rgb(var(--visited-800) / <alpha-value>)",
          900: "rgb(var(--visited-900) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;