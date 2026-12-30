import { ChevronDown } from "lucide-react";

export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // iPads introduce themselves as a Mac, but no Mac has a touch screen.
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

type Device = "ios" | "android" | "desktop";
const currentDevice = (): Device => (isIOS() ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "desktop");

const GUIDES: { device: Device; name: string; intro: string; steps: React.ReactNode[]; trouble: React.ReactNode }[] = [
  {
    device: "ios",
    name: "iPhone i iPad",
    intro: "Apple dozvoljava obaveštenja samo sajtovima koje dodaš na početni ekran. Ništa se ne preuzima iz App Store-a.",
    steps: [
      <>Otvori vrebajpopust.rs u pregledaču <strong>Safari</strong>.</>,
      <>Dodirni <strong>Podeli</strong> (Share), kvadrat sa strelicom nagore. Ako ga ne vidiš, prvo dodirni tri tačke.</>,
      <>Izaberi <strong>Dodaj na početni ekran</strong> (Add to Home Screen), pa <strong>Dodaj</strong> (Add).</>,
      <>Otvori VrebajPopust preko nove ikonice i dodirni zvonce.</>,
      <>Napravi listu, uključi obaveštenja i dodirni <strong>Dozvoli</strong> (Allow).</>,
    ],
    trouble: <>Potreban je iOS 16.4 ili noviji. Ako obaveštenja ne stižu, otvori Podešavanja → Obaveštenja → VrebajPopust i dozvoli ih.</>,
  },
  {
    device: "android",
    name: "Android",
    intro: "Ne moraš ništa da instaliraš.",
    steps: [
      <>Napravi listu i dodirni <strong>Uključi obaveštenja</strong>.</>,
      <>Kad te pregledač pita za dozvolu, dodirni <strong>Dozvoli</strong> (Allow).</>,
      <>Ako želiš ikonicu na telefonu: u Chrome-u otvori meni sa tri tačke i izaberi <strong>Dodaj na početni ekran</strong>.</>,
    ],
    trouble: <>Ako ne stižu, dodirni ikonicu levo od adrese sajta → Dozvole → Obaveštenja, i proveri da su obaveštenja za pregledač uključena u podešavanjima telefona.</>,
  },
  {
    device: "desktop",
    name: "Računar",
    intro: "Radi u pregledačima Chrome, Edge, Firefox i Safari. Ne moraš ništa da instaliraš.",
    steps: [
      <>Napravi listu i klikni <strong>Uključi obaveštenja</strong>.</>,
      <>Pri vrhu prozora pojaviće se pitanje pregledača. Klikni <strong>Dozvoli</strong> (Allow).</>,
      <>Pregledač treba da bude pokrenut da bi obaveštenje stiglo, ali sajt ne mora da bude otvoren.</>,
    ],
    trouble: (
      <>
        Ako je izabrano „Blokiraj“, klikni ikonicu levo od adrese sajta i dozvoli obaveštenja. U pregledaču Brave prvo otvori{" "}
        <strong>brave://settings/privacy</strong> i uključi „Use Google services for push messaging“.
      </>
    ),
  },
];

/** How to turn notifications on, with the visitor's own device first and opened. */
export function DealAlertsHelp() {
  const device = currentDevice();
  const guides = [...GUIDES].sort((a, b) => Number(b.device === device) - Number(a.device === device));
  return (
    <div className="space-y-3">
      {guides.map((g) => (
        <details key={g.device} open={g.device === device} className="group rounded-2xl bg-gray-100 dark:bg-gray-800/60">
          <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-bold text-gray-900 dark:text-white [&::-webkit-details-marker]:hidden">
            {g.name}
            <ChevronDown className="h-5 w-5 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="px-4 pb-4 text-gray-700 dark:text-gray-300">
            <p>{g.intro}</p>
            <ol className="mt-4 space-y-3">
              {g.steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-900 text-sm font-bold text-white dark:bg-white dark:text-gray-900">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 border-t border-gray-300 pt-3 text-sm dark:border-gray-700">{g.trouble}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
