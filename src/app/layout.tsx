import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { OA_THEME_CRITICAL_CSS, Shell, THEME_SCRIPT, ThemeToggle } from "@/components/oa/Shell";
import { SelectionProvider } from "@/components/oa/Selection";
import { GlobalSearch } from "@/components/oa/GlobalSearch";
import { Nav } from "@/components/oa/Nav";
import { IconBrandGithub, IconPlus } from "@tabler/icons-react";
import { snapshot } from "@/lib/data";
import { shellCatalog } from "@/lib/views";
import { REPO } from "@/lib/site";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const viewport: Viewport = { colorScheme: "light dark" };

export const metadata: Metadata = {
  title: { default: "Open Analysis", template: "%s · Open Analysis" },
  description: "Open-source AI model rankings across public and community benchmarks. Every score links to its publisher.",
};

function Logo() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2.4" strokeDasharray="33 11" strokeLinecap="round" transform="rotate(-40 10 10)" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
    </svg>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const snap = snapshot();
  const cat = shellCatalog();
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: OA_THEME_CRITICAL_CSS }} />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Shell>
          <SelectionProvider catalog={cat}>
            <header className="oa-header">
              <div className="oa-header-in">
                <Link href="/" className="oa-logo"><Logo />Open Analysis</Link>
                <Nav />
                <div className="oa-header-end">
                  <GlobalSearch />
                  <ThemeToggle />
                  <a href={REPO} className="oa-ibtn" aria-label="Source on GitHub" title="Source on GitHub"><IconBrandGithub size={17} stroke={1.6} /></a>
                  <Link href="/contribute" className="oa-cta"><IconPlus size={15} stroke={2} aria-hidden="true" />Add benchmark</Link>
                </div>
              </div>
            </header>
            {children}
            <footer className="oa-footer">
              <div>
                <span>Data as of {snap.date}</span>
                <Link href="/methodology">Methodology</Link>
                <a href="https://mypriors.com" rel="noreferrer">Priors</a>
                <a href={REPO}>GitHub</a>
                <span>MIT licensed. Results belong to their publishers.</span>
              </div>
            </footer>
          </SelectionProvider>
        </Shell>
      </body>
    </html>
  );
}
