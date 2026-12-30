import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cartonix Packaging Copilot",
  description: "Generative packaging engineering and visualizer dashboard",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-[100dvh] antialiased">
      <body className="h-[100dvh] overflow-hidden bg-[#faf9f9] text-[#1f1f1f] font-sans selection:bg-[#c2e2fd] selection:text-[#000000]">
        {children}
      </body>
    </html>
  );
}
