import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import localFont from "next/font/local";
import "./globals.css";
// Loaded early, with a stand-in of the same width, so the page does not jump.
const face = localFont({ src: "../../node_modules/@fontsource-variable/wix-madefor-display/files/wix-madefor-display-latin-wght-normal.woff2", weight: "400 800", variable: "--face", adjustFontFallback: "Arial" });
export const metadata: Metadata = {
  title: { default: `${product.name}: does the order, the label and the chart say the same thing?`, template: `%s | ${product.name}` },
  description: "For agencies that run small care homes. Threecheck sets the doctor's order, the pharmacy's label and the medicine chart side by side, and shows every difference before the next round.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
};
export const viewport: Viewport = { themeColor: "#0f3d2e" };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en" className={face.variable}><body>{children}</body></html>; }
