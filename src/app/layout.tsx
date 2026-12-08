import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jokpe EduTrk — Learn Together, Beyond Your School",
  description:
    "A colourful school management platform for the Ghana Education Service structure, built around the Volta Region.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-playful antialiased">{children}</body>
    </html>
  );
}
