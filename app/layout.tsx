import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Online Photobooth — Long Distance Edition",
  description:
    "A two-person online photobooth for long-distance couples. Virtual backgrounds, Snapchat filters, cute stickers, and custom photobooth strips.",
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
