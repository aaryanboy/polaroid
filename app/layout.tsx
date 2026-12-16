import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Online Photobooth — Long Distance Edition",
  description:
    "A two-person online photobooth with virtual backgrounds, face and body-tracked AR effects, cute stickers, and custom photo strips.",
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
