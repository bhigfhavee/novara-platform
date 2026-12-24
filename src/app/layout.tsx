import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "NOVARA",
    template: "%s | NOVARA",
  },
  description: "A connected platform for useful digital services.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1224" },
  ],
  colorScheme: "light dark",
};

const themeInitialisation = `(function(){try{var t=localStorage.getItem("novara-theme");if(t!=="light"&&t!=="dark"&&t!=="system")t="system";document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="system";}})();`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-theme="system" suppressHydrationWarning>
      <head>
        <Script
          id="novara-theme-initialisation"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeInitialisation }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
