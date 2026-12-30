import Image from "next/image";
import { OG_IMAGES } from "@/lib/og";
import { Metadata } from "next";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { ContactForm } from "@/components/contact-form";
import { countDeals } from "@/lib/deals";
import { STORE_IDS } from "@/lib/stores";
import { safeJsonLd } from "@/lib/json-ld";

// Refresh roughly hourly so the deal/store counts stay current rather than frozen
// at build time.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "O nama | VrebajPopust",
  description:
    "VrebajPopust svakodnevno pretražuje najveće sportske prodavnice u Srbiji i pronalazi proizvode sa popustima preko 50%.",
  openGraph: {
    title: "O nama | VrebajPopust",
    description:
      "Saznaj više o VrebajPopust - sajtu za praćenje sportskih popusta u Srbiji.",
    type: "website",
    locale: "sr_RS",
    images: OG_IMAGES,
  },
  alternates: {
    canonical: "https://www.vrebajpopust.rs/o-nama",
  },
};

const BENEFITS = [
  ["Ušteda vremena", "Sve ponude na jednom mestu."],
  ["Samo pravi popusti", "Minimum 50% sniženja."],
  ["Uvek sveže", "Ponude ažuriramo svakodnevno."],
  ["Besplatno", "Bez registracije i skrivenih troškova."],
];

export default async function AboutPage() {
  const dealCount = await countDeals();

  // AboutPage structured data
  const aboutSchema = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "O nama - VrebajPopust",
    description: "VrebajPopust svakodnevno pretražuje najveće sportske prodavnice u Srbiji i pronalazi proizvode sa popustima preko 50%.",
    url: "https://www.vrebajpopust.rs/o-nama",
    mainEntity: {
      "@type": "Organization",
      name: "VrebajPopust",
      url: "https://www.vrebajpopust.rs",
      description: "Agregator sportskih popusta u Srbiji",
      foundingDate: "2024",
      areaServed: {
        "@type": "Country",
        name: "Serbia",
      },
    },
  };

  // FAQ structured data
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Kako funkcioniše VrebajPopust?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `Naš sistem svakodnevno automatski pretražuje ${STORE_IDS.length} najvećih sportskih prodavnica u Srbiji i pronalazi proizvode sa popustima preko 50%. Trenutno pratimo preko ${dealCount} aktivnih ponuda.`,
        },
      },
      {
        "@type": "Question",
        name: "Zašto VrebajPopust?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Ušteda vremena - sve ponude na jednom mestu. Samo pravi popusti - minimum 50% sniženja. Svakodnevno ažuriranje - uvek sveže ponude. Besplatno - bez registracije i skrivenih troškova.",
        },
      },
      {
        "@type": "Question",
        name: "Da li je VrebajPopust prodavnica?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "VrebajPopust nije prodavnica - mi samo prikupljamo i prikazujemo ponude iz drugih prodavnica. Sve kupovine se obavljaju direktno na sajtovima prodavnica. Cene i dostupnost proizvoda mogu se promeniti bez prethodne najave.",
        },
      },
    ],
  };

  // Breadcrumb structured data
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
      {
        "@type": "ListItem",
        position: 2,
        name: "O nama",
        item: "https://www.vrebajpopust.rs/o-nama",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(aboutSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />
      <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-950">
        <Header />

        <main className="flex-1">
          <section className="border-b border-gray-200/70 bg-white dark:border-gray-800 dark:bg-gray-950">
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <h1 className="text-balance font-black uppercase leading-[0.92] tracking-[-0.03em] text-gray-900 dark:text-white text-[clamp(3rem,14vw,6.5rem)]">O nama</h1>
                <p className="mt-6 max-w-xl text-xl leading-relaxed text-gray-600 dark:text-gray-300">
                  <strong className="text-gray-900 dark:text-white">VrebajPopust</strong> je besplatan sajt koji pomaže kupcima u Srbiji da
                  pronađu najveće popuste na sportsku opremu, obuću i odeću.
                </p>
              </div>
              <div className="rounded-3xl bg-gray-100 p-8 dark:bg-gray-200">
                <Image src="/logos/vrebajpopust.svg" alt="" width={400} height={400} unoptimized className="mx-auto h-auto w-full max-w-72" />
              </div>
            </div>
          </section>

          <section className="mx-auto max-w-7xl px-4 py-14 sm:py-20">
            <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">Zašto VrebajPopust?</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              {BENEFITS.map(([title, text]) => (
                <li key={title} className="rounded-3xl bg-gray-200/70 p-6 lg:min-h-48 dark:bg-gray-900">
                  <p className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">{title}</p>
                  <p className="mt-2 text-gray-700 dark:text-gray-300">{text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-gray-950 text-white dark:bg-gray-900">
            <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:py-20 md:grid-cols-2 md:gap-16">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Kako funkcionišemo?</h2>
                <p className="mt-4 text-lg leading-relaxed text-gray-300">
                  Naš sistem svakodnevno automatski pretražuje {STORE_IDS.length} najvećih sportskih prodavnica u Srbiji i pronalazi
                  proizvode sa popustima preko 50%. Trenutno pratimo preko {dealCount.toLocaleString("sr-RS")} aktivnih ponuda.
                </p>
              </div>
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Napomena</h2>
                <p className="mt-4 text-lg leading-relaxed text-gray-300">
                  VrebajPopust nije prodavnica - mi samo prikupljamo i prikazujemo ponude iz drugih prodavnica. Sve kupovine se obavljaju
                  direktno na sajtovima prodavnica. Cene i dostupnost proizvoda mogu se promeniti bez prethodne najave.
                </p>
              </div>
            </div>
          </section>

          <section className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">Kontakt</h2>
            <ContactForm />
          </section>
        </main>

        <Footer />
      </div>
    </>
  );
}
