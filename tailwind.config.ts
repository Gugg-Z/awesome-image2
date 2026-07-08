import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#101828",
        mist: "#FAFBFF",
        line: "rgba(0,0,0,.06)",
        brand: {
          50: "#F0F2FF",
          100: "#E3E7FF",
          500: "#5B6CFF",
          600: "#4857E8",
          700: "#3742C9"
        },
        ocean: {
          500: "#00D4FF",
          600: "#11A7E8"
        },
        violet: {
          500: "#7B5CFA",
          600: "#6848E8"
        },
        success: {
          500: "#3DD68C"
        },
        warning: {
          500: "#FFB84D"
        }
      },
      boxShadow: {
        soft: "0 12px 40px rgba(0,0,0,.08)",
        premium: "0 24px 80px rgba(91,108,255,.18)"
      }
    }
  },
  plugins: []
};

export default config;
