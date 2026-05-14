import type { Config } from "tailwindcss";

// 기획서 8.4 디자인 토큰을 Tailwind 클래스에서 사용할 수 있도록 등록한다.
const config: Config = {
  theme: {
    extend: {
      colors: {
        geo: {
          bg: "#f4f5f7",
          card: "#ffffff",
          ink: "#1a1d23",
          must: { bg: "#fee2e2", text: "#dc2626" },
          recommend: { bg: "#fef9c3", text: "#b45309" },
          enhance: { bg: "#dbeafe", text: "#1d4ed8" },
          current: { bg: "#fff5f5", border: "#fecaca" },
          improved: { bg: "#f0fdf4", border: "#bbf7d0" },
          link: { bg: "#f0f4ff", border: "#c7d7f9" },
        },
      },
      fontFamily: {
        sans: ["Noto Sans KR", "Arial", "Helvetica", "sans-serif"],
        mono: ["JetBrains Mono", "Courier New", "monospace"],
      },
    },
  },
};

export default config;
