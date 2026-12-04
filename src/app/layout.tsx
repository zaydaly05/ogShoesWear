import type { Metadata, Viewport } from "next";
import { Alexandria, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/StoreProvider";
import { CatalogProvider } from "@/components/CatalogProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { getAllProducts } from "@/lib/catalog";
import { getShippingRates } from "@/lib/shipping";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Panels from "@/components/Panels";
import { SITE_URL, STORE } from "@/lib/config";
import { getI18n, getTheme } from "@/lib/i18n-server";
import { I18nProvider } from "@/components/I18nProvider";
import PageTransition from "@/components/PageTransition";

const font = Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz", "wdth"], display: "swap", variable: "--font-brand" });
const arabic = Alexandria({ subsets: ["arabic"], display: "swap", preload: false, variable: "--font-ar" });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  metadataBase: new URL(SITE_URL),
  title: { default: t.meta.title, template: "%s | OG Shoeswear" },
  description: t.meta.description,
  applicationName: STORE.shortName,
  icons: { icon: "/assets/favicon.png", apple: "/assets/icon-192.png" },
  openGraph: { type: "website", siteName: STORE.name, images: ["/assets/logo.png"] },
  twitter: { card: "summary" },
  // Google Merchant Center / Search Console site check (the code from their HTML-tag option)
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {})
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2B0F9A" },
    { media: "(prefers-color-scheme: dark)", color: "#150B3D" }
  ]
};

const orgLd = {
  "@context": "https://schema.org",
  "@type": "ShoeStore",
  name: STORE.name,
  alternateName: STORE.shortName,
  url: SITE_URL,
  logo: `${SITE_URL}/assets/logo.png`,
  email: STORE.email,
  founder: { "@type": "Person", name: "Osama Ghanem" },
  paymentAccepted: "Cash, Credit Card",
  currenciesAccepted: "EGP",
  areaServed: { "@type": "Country", name: "Egypt" }
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ t, locale, dir, money }, theme] = await Promise.all([getI18n(), getTheme()]);
  const [products, rates] = await Promise.all([getAllProducts(locale), getShippingRates()]);
  const minFee = Math.min(...Object.values(rates));
  return (
    <html lang={locale} dir={dir} data-theme={theme ?? undefined} className={`${font.variable} ${arabic.variable}`} suppressHydrationWarning>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
        <a className="skip-link" href="#main">{t.skip}</a>
        <I18nProvider locale={locale}>
        <CatalogProvider products={products}>
        <AuthProvider>
        <StoreProvider>
          <div className="promo-bar" role="note">
            <p>{t.promo(money(STORE.freeShippingOver))}</p>
          </div>
          <Header />
          <main id="main"><PageTransition>{children}</PageTransition></main>
          <Footer />
          <Panels minFee={minFee} />
        </StoreProvider>
        </AuthProvider>
        </CatalogProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
