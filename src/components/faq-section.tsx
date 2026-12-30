"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { STORE_IDS, storeNameList } from "@/lib/stores";

interface FAQItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FAQItem[] = [
  {
    question: "Šta je VrebajPopust?",
    answer:
      "VrebajPopust je sajt koji prati cene u najvećim sportskim prodavnicama u Srbiji i prikazuje samo proizvode sa popustom preko 50%. Pomažemo vam da pronađete najbolje ponude bez pretrage više sajtova.",
  },
  {
    question: "Koje prodavnice pratite?",
    answer:
      `Pratimo ${STORE_IDS.length} najvećih sportskih prodavnica: ${storeNameList()}. Svi proizvodi se ažuriraju svakodnevno.`,
  },
  {
    question: "Kako da kupim proizvod?",
    answer:
      "Kada pronađete proizvod koji vam se sviđa, kliknite na dugme \"Kupi\" i bićete preusmereni direktno na sajt prodavnice gde možete završiti kupovinu po prikazanoj ceni.",
  },
  {
    question: "Da li su cene pouzdane?",
    answer:
      "Da, cene se automatski ažuriraju svakodnevno direktno sa sajtova prodavnica. Prikazujemo originalnu cenu, cenu na popustu i procenat uštede.",
  },
  {
    question: "Mogu li sačuvati omiljene ponude?",
    answer:
      "Da, kliknite na ikonu srca na bilo kom proizvodu da ga dodate u omiljene. Vaše liste se čuvaju lokalno u pretraživaču i možete im pristupiti bilo kada.",
  },
  {
    question: "Zašto samo popusti preko 50%?",
    answer:
      "Fokusiramo se na najveće uštede. Umesto da prikazujemo hiljade proizvoda sa malim popustima, biramo samo one gde stvarno možete značajno uštedeti - minimum duplo jeftinije od originalne cene.",
  },
];

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleItem = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="bg-white py-14 sm:py-20 dark:bg-gray-900/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl dark:text-white">Česta pitanja</h2>
          <p className="mt-2 text-gray-600 dark:text-gray-400">Sve što treba da znate o VrebajPopust</p>
        </div>

        <div className="divide-y divide-gray-200 border-y border-gray-200 dark:divide-gray-800 dark:border-gray-800">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={item.question}>
                <button
                  onClick={() => toggleItem(index)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-lg font-medium text-gray-900 dark:text-white"
                >
                  {item.question}
                  <Plus className={`h-5 w-5 shrink-0 text-gray-500 transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`} aria-hidden />
                </button>
                <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <p className="overflow-hidden leading-relaxed text-gray-600 dark:text-gray-400">
                    {item.answer}
                    <span className="block h-5" aria-hidden />
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
