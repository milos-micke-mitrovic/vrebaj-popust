import { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { HeroBanner } from "@/components/hero-banner";
import { TopDealsCarousel } from "@/components/top-deals-carousel";
import { StoresCarousel } from "@/components/stores-carousel";
import { PopularCategories } from "@/components/popular-categories";
import { TelegramCTA } from "@/components/telegram-cta";
import { DealAlertsCTA } from "@/components/deal-alerts";
import { FAQSection } from "@/components/faq-section";
import { ScrollReveal } from "@/components/scroll-reveal";
import { getAllDealsAsync, STORE_INFO } from "@/lib/deals";
import { Store } from "@/types/deal";
import { safeJsonLd } from "@/lib/json-ld";

// Revalidate every 5 minutes
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Popusti preko 50% na patike i sportsku opremu | VrebajPopust",
  description:
    "Najveći popusti i akcije preko 50% na patike, sportsku odeću i opremu na jednom mestu. Pratimo Djak Sport, Sport Vision, Intersport, N Sport, Buzz i Tref Sport. Ažurirano svakog dana.",
  keywords: [
    "popusti",
    "akcije",
    "sniženja",
    "srbija",
    "sportska oprema",
    "patike",
    "djak sport",
    "sport vision",
    "online kupovina",
  ],
  openGraph: {
    title: "Popusti preko 50% na patike i sportsku opremu | VrebajPopust",
    description:
      "Pronađi najveće popuste i akcije preko 50% na sportsku opremu, patike i odeću u Srbiji.",
    type: "website",
    locale: "sr_RS",
  },
};

// Round to nearest 1000 for cleaner display (e.g., 4315 → 4000)
function roundToThousand(n: number): number {
  return Math.floor(n / 1000) * 1000;
}


export default async function Home() {
  const deals = await getAllDealsAsync();
  const stores = Object.keys(STORE_INFO) as Store[];
  const totalDeals = deals.length;
  const displayCount = roundToThousand(totalDeals);

  // Get top 10 deals by discount for carousel
  const topDeals = [...deals]
    .sort((a, b) => b.discountPercent - a.discountPercent)
    .slice(0, 10);

  // WebSite structured data
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "VrebajPopust",
    description: "Pronađi najveće sportske popuste preko 50% u Srbiji",
    url: "https://www.vrebajpopust.rs",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: "https://www.vrebajpopust.rs/ponude?q={search_term_string}",
      },
      "query-input": "required name=search_term_string",
    },
  };

  // FAQ structured data - must match visible FAQSection component
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Šta je VrebajPopust?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "VrebajPopust je sajt koji prati cene u najvećim sportskim prodavnicama u Srbiji i prikazuje samo proizvode sa popustom preko 50%. Pomažemo vam da pronađete najbolje ponude bez pretrage više sajtova.",
        },
      },
      {
        "@type": "Question",
        name: "Koje prodavnice pratite?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Pratimo 6 najvećih sportskih prodavnica: Djak Sport, Sport Vision, N Sport, Buzz Sneakers, Intersport i Tref Sport. Svi proizvodi se ažuriraju svakodnevno.",
        },
      },
      {
        "@type": "Question",
        name: "Kako da kupim proizvod?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Kada pronađete proizvod koji vam se sviđa, kliknite na dugme \"Kupi\" i bićete preusmereni direktno na sajt prodavnice gde možete završiti kupovinu po prikazanoj ceni.",
        },
      },
      {
        "@type": "Question",
        name: "Da li su cene pouzdane?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Da, cene se automatski ažuriraju svakodnevno direktno sa sajtova prodavnica. Prikazujemo originalnu cenu, cenu na popustu i procenat uštede.",
        },
      },
      {
        "@type": "Question",
        name: "Mogu li sačuvati omiljene ponude?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Da, kliknite na ikonu srca na bilo kom proizvodu da ga dodate u omiljene. Vaše liste se čuvaju lokalno u pretraživaču i možete im pristupiti bilo kada.",
        },
      },
      {
        "@type": "Question",
        name: "Zašto samo popusti preko 50%?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Fokusiramo se na najveće uštede. Umesto da prikazujemo hiljade proizvoda sa malim popustima, biramo samo one gde stvarno možete značajno uštedeti - minimum duplo jeftinije od originalne cene.",
        },
      },
    ],
  };

  // OfferCatalog schema - shows we aggregate deals
  const offerCatalogSchema = {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name: "VrebajPopust - Katalog sportskih popusta",
    description: `Preko ${displayCount} proizvoda sa popustima preko 50% iz ${stores.length} sportskih prodavnica u Srbiji`,
    url: "https://www.vrebajpopust.rs/ponude",
    numberOfItems: totalDeals,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    provider: {
      "@type": "Organization",
      name: "VrebajPopust",
      url: "https://www.vrebajpopust.rs",
    },
  };

  // BreadcrumbList schema for homepage
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Početna",
        item: "https://www.vrebajpopust.rs",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(offerCatalogSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />

      <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-950">
        <Header />

        <main>
          <HeroBanner totalDeals={totalDeals} storeCount={stores.length} topDeals={topDeals} />

        {/* Top Deals Carousel */}
        <TopDealsCarousel deals={topDeals} />

        {/* Stores Carousel */}
        <ScrollReveal>
          <StoresCarousel stores={stores} />
        </ScrollReveal>

        {/* Popular Categories - Internal Links for SEO */}
        <ScrollReveal>
          <PopularCategories />
        </ScrollReveal>

        {/* Targeted push alerts - retention / return visitors */}
        <ScrollReveal>
          <DealAlertsCTA />
        </ScrollReveal>

        {/* Telegram channel CTA - retention / return visitors */}
        <ScrollReveal>
          <TelegramCTA />
        </ScrollReveal>

        {/* FAQ Section */}
        <ScrollReveal>
          <FAQSection />
        </ScrollReveal>

        {/* CTA */}
        <section className="px-4 py-14">
          <ScrollReveal>
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gray-900 px-6 py-14 text-center dark:bg-gray-900 dark:ring-1 dark:ring-white/10">
              <div aria-hidden className="absolute -top-24 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full bg-red-500/25 blur-3xl" />
              <h2 className="relative text-2xl font-bold tracking-tight text-white sm:text-3xl">Spreman da uštediš?</h2>
              <p className="relative mx-auto mt-3 max-w-xl text-gray-300">
                Pregledaj sve aktivne ponude i pronađi savršen proizvod po sniženoj ceni.
              </p>
              <Link
                href="/ponude"
                className="relative mt-8 inline-block rounded-full bg-white px-8 py-3.5 font-semibold text-gray-900 transition-colors hover:bg-gray-100"
              >
                Pregledaj ponude →
              </Link>
            </div>
          </ScrollReveal>
        </section>
        </main>

        <Footer />
      </div>
    </>
  );
}
