import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(214 32% 91%)",
      },
      borderRadius: {
        "2xl": "1.125rem",
        "3xl": "1.5rem",
        "4xl": "2rem",
      },
      boxShadow: {
        "glass-sm": "var(--lg-shadow-pill)",
        glass: "var(--lg-shadow-panel)",
        "glass-lg": "var(--lg-shadow-float)",
        "glass-glow": "var(--lg-shadow-glow)",
      },
    },
  },
  plugins: [],
};

export default config;
