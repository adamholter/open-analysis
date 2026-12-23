import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { IconBrandGithub } from "@tabler/icons-react";
import { GlobalSearch } from "@/components/oa/GlobalSearch";
import { Nav } from "@/components/oa/Nav";
import { THEME_SCRIPT, ThemeToggle } from "@/components/oa/Theme";
import { snapshot } from "@/lib/data";
import { date } from "@/lib/format";
import { REPO } from "@/lib/site";
import "./lab-colors.css";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });

export const viewport: Viewport = { colorScheme: "light dark" };

export const metadata: Metadata = {
  title: { default: "Open Analysis", template: "%s · Open Analysis" },
  description: "Open-source AI model rankings across public and community benchmarks. Every score links to its publisher.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>
        <header className="oa-header">
          <div>
            <Link href="/" className="oa-logo">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2.4" strokeDasharray="33 11" strokeLinecap="round" transform="rotate(-40 10 10)" /><circle cx="10" cy="10" r="2.2" fill="currentColor" /></svg>
              Open Analysis
            </Link>
            <Nav />
            <GlobalSearch />
            <ThemeToggle />
            <a href={REPO} className="oa-ibtn" aria-label="Source on GitHub" title="Source on GitHub"><IconBrandGithub size={18} stroke={1.6} /></a>
          </div>
        </header>
        {children}
        <footer className="oa-footer">
          <div>
            <span>Data from <a href="https://mypriors.com">Priors</a>, {date(snapshot().date)}</span>
            <Link href="/methodology">Methods</Link>
            <Link href="/contribute">Add a benchmark</Link>
            <a href={REPO}>GitHub</a>
            <span>MIT licensed. Results belong to their publishers.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
