import { OG_IMAGES } from "@/lib/og";
import { Metadata } from "next";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CookiePreferences } from "@/components/cookie-preferences";
import { safeJsonLd } from "@/lib/json-ld";

export const metadata: Metadata = {
  title: "Politika privatnosti | VrebajPopust",
  description:
    "Politika privatnosti sajta VrebajPopust - kako prikupljamo i koristimo vaše podatke.",
  openGraph: {
    title: "Politika privatnosti | VrebajPopust",
    description: "Politika privatnosti sajta VrebajPopust.",
    type: "website",
    locale: "sr_RS",
    images: OG_IMAGES,
  },
  robots: {
    index: false, // Legal pages don't need to rank - saves crawl budget
    follow: true,
  },
  alternates: {
    canonical: "https://www.vrebajpopust.rs/privatnost",
  },
};

export default function PrivacyPage() {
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
        name: "Politika privatnosti",
        item: "https://www.vrebajpopust.rs/privatnost",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />
      <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-950">
        <Header />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:py-20">
        <article>
          <h1 className="text-balance font-black uppercase leading-[0.92] tracking-[-0.03em] text-gray-900 dark:text-white mb-10 text-4xl sm:text-6xl">
            Politika privatnosti
          </h1>

          <div className="prose prose-gray max-w-none text-gray-600 dark:text-gray-300">
            <p className="mb-4">
              Poslednje ažuriranje: {new Date().toLocaleDateString("sr-RS")}
            </p>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Uvod
            </h2>
            <p className="mb-4">
              VrebajPopust poštuje vašu privatnost. Ova politika privatnosti
              objašnjava kako prikupljamo, koristimo i štitimo informacije kada
              posetite naš sajt.
            </p>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Podaci koje prikupljamo
            </h2>
            <p className="mb-4">
              VrebajPopust ne zahteva registraciju niti prikuplja lične podatke
              poput imena, email adrese ili broja telefona. Međutim, automatski
              prikupljamo određene tehničke podatke:
            </p>
            <ul className="list-disc list-inside space-y-2 mb-4">
              <li>IP adresa (anonimizovana)</li>
              <li>Tip pretraživača i uređaja</li>
              <li>Stranice koje posećujete na našem sajtu</li>
              <li>Vreme i datum posete</li>
            </ul>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Google Analytics
            </h2>
            <p className="mb-4">
              Koristimo Google Analytics za analizu posećenosti sajta. Google
              Analytics koristi kolačiće za prikupljanje anonimnih statističkih
              podataka o tome kako posetioci koriste naš sajt. Ovi podaci nam
              pomažu da poboljšamo korisničko iskustvo.
            </p>
            <p className="mb-4">
              Možete onemogućiti Google Analytics kolačiće putem podešavanja
              vašeg pretraživača ili instaliranjem{" "}
              <a
                href="https://tools.google.com/dlpage/gaoptout"
                target="_blank"
                rel="noopener noreferrer"
                className="text-red-500 hover:text-red-600"
              >
                Google Analytics Opt-out dodatka
              </a>
              .
            </p>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Kolačići
            </h2>
            <p className="mb-4">
              Naš sajt koristi kolačiće za analitiku. Kolačići su male tekstualne
              datoteke koje se čuvaju na vašem uređaju. Pri prvoj poseti sajtu,
              tražimo vaš pristanak za korišćenje analitičkih kolačića.
            </p>
            <p className="mb-4">
              Možete promeniti svoju odluku u bilo kom trenutku:
            </p>
            <CookiePreferences />

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Linkovi ka drugim sajtovima
            </h2>
            <p className="mb-4">
              Naš sajt sadrži linkove ka sajtovima prodavnica (Djak Sport, Sport
              Vision, itd.). Kada kliknete na proizvod, bićete
              preusmereni na sajt prodavnice koja ima sopstvenu politiku
              privatnosti. Nismo odgovorni za sadržaj ili prakse privatnosti tih
              sajtova.
            </p>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Vaša prava
            </h2>
            <p className="mb-4">Imate pravo da:</p>
            <ul className="list-disc list-inside space-y-2 mb-4">
              <li>Zatražite informacije o podacima koje imamo o vama</li>
              <li>Zatražite brisanje vaših podataka</li>
              <li>Onemogućite kolačiće putem podešavanja pretraživača</li>
            </ul>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Kontakt
            </h2>
            <p className="mb-4">
              Kontakt email za pitanja o privatnosti je trenutno u pripremi.
            </p>

            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white mt-12 mb-4">
              Izmene politike
            </h2>
            <p>
              Zadržavamo pravo da ažuriramo ovu politiku privatnosti u bilo kom
              trenutku. Sve izmene će biti objavljene na ovoj stranici.
            </p>
          </div>
        </article>
      </main>

        <Footer />
      </div>
    </>
  );
}
