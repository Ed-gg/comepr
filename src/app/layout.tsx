import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { getCurrentProfile } from "@/lib/auth-server";
import { getSiteSettings } from "@/lib/site-settings";
import { buildThemeCssVariables, resolveThemeColors } from "@/lib/theme-presets";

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
  const [profile, siteSettings] = await Promise.all([
    getCurrentProfile(),
    getSiteSettings(),
  ]);

  const { brandHex, visitedHex } = resolveThemeColors(
    siteSettings.theme_preset,
    siteSettings.custom_brand_hex,
    siteSettings.custom_visited_hex
  );
  const themeCss = buildThemeCssVariables(brandHex, visitedHex);
  const showBanner =
    siteSettings.announcement_enabled && Boolean(siteSettings.announcement_text?.trim());
  const safeBannerLink =
    siteSettings.announcement_link &&
    (siteSettings.announcement_link.startsWith("/") ||
      siteSettings.announcement_link.startsWith("https://") ||
      siteSettings.announcement_link.startsWith("http://"))
      ? siteSettings.announcement_link
      : null;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style id="comepr-theme-vars" dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className={`${inter.variable} font-sans min-h-screen flex flex-col`}>
        <ThemeProvider>
          {showBanner && (
            <div className="bg-brand-500 px-4 py-2 text-center text-xs sm:text-sm font-medium text-white border-b-2 border-visited-500">
              {safeBannerLink ? (
                <Link href={safeBannerLink} className="hover:underline">
                  {siteSettings.announcement_text}
                </Link>
              ) : (
                <span>{siteSettings.announcement_text}</span>
              )}
            </div>
          )}
          <Navbar profile={profile} />
          <main className="flex-1">{children}</main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}