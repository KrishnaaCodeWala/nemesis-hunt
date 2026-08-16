import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nemesis Hunt",
  description: "Shoot your nemeses. Duck Hunt, but personal.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Western set: Rye = wanted-poster display, Smokum = fat saloon accent,
            Special Elite = distressed typewriter body. Loaded via <link> rather
            than next/font on purpose — see CLAUDE.md. */}
        <link
          href="https://fonts.googleapis.com/css2?family=Rye&family=Smokum&family=Special+Elite&family=Permanent+Marker&family=Rubik:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased text-white overscroll-none min-h-[100dvh]">{children}</body>
    </html>
  );
}
