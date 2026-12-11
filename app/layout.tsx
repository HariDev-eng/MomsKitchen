import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Amma's Kitchen", description: "Simple meal accounts for Amma's Kitchen" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
