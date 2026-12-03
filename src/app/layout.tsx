import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/StoreProvider";
import { CatalogProvider } from "@/components/CatalogProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { getAllProducts } from "@/lib/catalog";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Panels from "@/components/Panels";
import { SITE_URL, STORE } from "@/lib/config";
import { formatMoney } from "@/lib/format";

const font = Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz", "wdth"], display: "swap", variable: "--font-brand" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "OG Shoeswear by Osama Ghanem | Sneakers and everyday shoes online", template: "%s | OG Shoeswear" },
  description: "Shop sneakers, runners, basketball shoes and kids' shoes from Osama Ghanem Shoeswear. Secure card payments, cash on delivery, fast delivery and free 14-day returns.",
  applicationName: STORE.shortName,
  icons: { icon: "/assets/favicon.png", apple: "/assets/icon-192.png" },
  openGraph: { type: "website", siteName: STORE.name, images: ["/assets/logo.png"] },
  twitter: { card: "summary" }
};

export const viewport: Viewport = { themeColor: "#2B0F9A" };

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
  const products = await getAllProducts();
  return (
    <html lang="en" className={font.variable}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
        <a className="skip-link" href="#main">Skip to content</a>
        <CatalogProvider products={products}>
        <AuthProvider>
        <StoreProvider>
          <div className="promo-bar" role="note">
            <p>Free delivery on orders over {formatMoney(STORE.freeShippingOver)}. Returns are free within 14 days.</p>
          </div>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <Panels />
        </StoreProvider>
        </AuthProvider>
        </CatalogProvider>
      </body>
    </html>
  );
}
