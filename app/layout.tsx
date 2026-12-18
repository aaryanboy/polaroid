import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Little Booth — a photobooth for two",
  description:
    "Make playful photo strips together with your favorite person.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
