import { Manrope, Sora } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const sora    = Sora({    variable: "--font-sora",    subsets: ["latin"] });

export const metadata = {
  title:       "Aayaam — AI Hospital Triage",
  description: "Smart voice-powered patient triage and priority queuing for Kumaraswamy Hospital",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${manrope.variable} ${sora.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
