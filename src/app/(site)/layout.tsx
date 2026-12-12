import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BannerBar } from "@/components/site/BannerBar";
import { getSiteChrome } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { settings, logoUrl, banners } = await getSiteChrome();
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:bg-or focus:px-4 focus:py-2 focus:text-noir">
        Aller au contenu
      </a>
      <BannerBar banners={banners} info={settings.general.infoMessage || undefined} />
      <Header logoUrl={logoUrl} />
      <main id="contenu">{children}</main>
      <Footer settings={settings} logoUrl={logoUrl} />
    </>
  );
}
