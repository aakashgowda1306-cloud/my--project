import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GK Academy", template: "%s · GK Academy" },
  description: "An interactive daily textbook across five academic departments, with practice assessments and progress tracking.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
