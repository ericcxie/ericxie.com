import CommandPalette from "@/components/CommandPalette/CommandPalette";
import Footer from "@/components/Footer/Footer";
import Header from "@/components/Header/Header";
import { KoiPond } from "@/components/ui/KoiPond";
import { Snowfall } from "@/components/ui/Snowfall";
import { getAllPosts } from "@/lib/blogs";
import { getAllProjects } from "@/lib/projects";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { Analytics } from "@vercel/analytics/react";
import type { Metadata } from "next";
import { Libre_Baskerville } from "next/font/google";
import local from "next/font/local";
import "./globals.css";

const regola = local({
  src: [
    // Same split as benji.org: up to 480 renders Regular, heavier renders Medium.
    { path: "../../public/fonts/RegolaPro-Regular.otf", weight: "100 480" },
    { path: "../../public/fonts/RegolaPro-Medium.otf", weight: "481 900" },
  ],
  variable: "--font-regola",
});

const serif = Libre_Baskerville({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "Eric Xie",
  description: "Engineering student at the University of Waterloo",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const posts = getAllPosts();
  const projects = getAllProjects();
  return (
    // next-themes sets the theme class on <html> before React hydrates
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${regola.className} ${serif.variable} flex min-h-screen flex-col bg-background-light text-sm leading-5 tracking-[-0.0064em] text-text-light-header antialiased [font-weight:460] dark:bg-background-dark dark:text-white`}
      >
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          {/* In zen mode, where the browser can, this is moved into the pond's
              canvas and drawn under the water */}
          <div data-pond-page className="flex min-h-screen flex-grow flex-col">
            <Header />
            <CommandPalette posts={posts} projects={projects} />
            <div
              data-pond-stones
              className="md:pb-30 mx-auto w-full max-w-[700px] flex-grow px-6 pb-20 pt-8 md:px-6 md:pt-12"
            >
              {children}
            </div>
            <Footer />
          </div>
          <Snowfall />
          <KoiPond />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
