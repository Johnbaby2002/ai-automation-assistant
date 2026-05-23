import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16211f",
        moss: "#496858",
        mint: "#d6eadf",
        coral: "#e7775f",
        gold: "#d69b3d",
        sky: "#7bb3d0"
      },
      boxShadow: {
        soft: "0 14px 40px rgba(22, 33, 31, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
