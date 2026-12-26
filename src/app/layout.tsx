import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "ComePR — Discover & Journal Puerto Rico's Best Restaurants",
    template: "%s | ComePR",
  },
  description:
    "Explore restaurants across all 78 municipalities of Puerto Rico, track places you've visited, build custom lists, and maintain your personal food journal.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let profile: Profile | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      profile = data as Profile | null;
    }
  } catch {
    // Allows app to render gracefully if env vars aren't configured yet
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans min-h-screen flex flex-col`}>
        <ThemeProvider>
          <Navbar profile={profile} />
          <main className="flex-1">{children}</main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}