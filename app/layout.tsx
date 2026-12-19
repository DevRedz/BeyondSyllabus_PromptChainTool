import type { Metadata } from "next";
import Link from "next/link";
import ThemeSelect from "@/components/theme-select";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prompt Chain Tool · Beyond Syllabus",
  description: "Build and run prompt chains. Superadmins only.",
};

// Applies a saved light/dark choice before first paint.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="top">
          <Link href="/" className="brand">Beyond Syllabus · Prompt Chains</Link>
          <nav className="nav">
            <Link href="/">Chains</Link>
            <Link href="/calls">Consumer calls</Link>
          </nav>
          <ThemeSelect />
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
