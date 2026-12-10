import type { Metadata } from "next";
import "./globals.css";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: siteConfig.title || siteConfig.name,
  description: siteConfig.description,
};

// 在 React 注水前同步设置主题 class 与 color-scheme，避免深浅主题闪烁与原生控件失配。
const themeScript = `(function(){try{var t=localStorage.getItem('subtitle-theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="relative min-h-screen selection:bg-teal-500/25 selection:text-teal-950 dark:selection:bg-teal-400/30 dark:selection:text-teal-50">
        {/* 液态玻璃环境光折射层：为半透明材质提供柔和的体积色散与景深层次 */}
        <div aria-hidden="true" className="liquid-ambient">
          <div className="liquid-orb liquid-orb-1" />
          <div className="liquid-orb liquid-orb-2" />
          <div className="liquid-orb liquid-orb-3" />
          <div className="liquid-grid-sheen" />
        </div>
        {children}
      </body>
    </html>
  );
}
