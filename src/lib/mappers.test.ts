import { describe, it, expect } from "vitest";
import { mapCategory } from "./category-mapper";
import { mapGender, extractGenderFromNameUrl } from "./gender-mapper";

describe("mapCategory", () => {
  it("maps footwear keywords to obuca paths", () => {
    expect(mapCategory("Nike Patike Air Max")).toBe("obuca/patike");
    expect(mapCategory("Kožne cipele")).toBe("obuca/cipele");
    expect(mapCategory("Zimske čizme")).toBe("obuca/cizme");
    expect(mapCategory("Kopačke za fudbal")).toBe("obuca/kopacke");
  });

  it("excludes false-match traps (insoles, headbands)", () => {
    expect(mapCategory("Ulošci za patike")).toBeNull();
  });

  it("does not classify clothing with 'sneaker' in the name as footwear", () => {
    // "Sneaker" + a clothing keyword must NOT resolve to obuca/patike
    expect(mapCategory("Sneaker majica")).not.toBe("obuca/patike");
  });

  it("files tracksuit bottoms (\"donji deo\") under trenerke, not underwear", () => {
    expect(mapCategory("Muška trenerka donji deo Nike Tech")).toBe("odeca/trenerke");
    expect(mapCategory("RANG Donji deo stefan M")).toBe("odeca/trenerke");
    expect(mapCategory("HUMMEL DONJI VEŠ BOXER")).toBe("odeca/donji-ves");
    expect(
      mapCategory("Ženska trenerka donji deo Tamira3 https://www.intersport.rs/aktivni-ves/zenska-trenerka-donji-deo-tamira3.html")
    ).toBe("odeca/trenerke");
    expect(mapCategory("Muške bokserice 3 pack")).toBe("odeca/donji-ves");
  });

  it("files shoe bags under bags, not shoes", () => {
    expect(mapCategory("Unisex torba adidas Tiro L shoebag")).toBe("oprema/torbe");
  });
});

describe("mapCategory: the shop's own word decides", () => {
  it.each([
    ["PUMA Čarape CUSHIONED SNEAKER 3P UNISEX", "oprema/carape"],
    ["Unisex kačket Puma Ess running 5 panel cap", "oprema/kape"],
    ["LA TERRA Haljina daniela dress W", "odeca/haljine"],
    ["RANG Duks sylvester M", "odeca/duksevi"],
    ["PUMA Donji deo trenerke evostripe high-waist pants W", "odeca/trenerke"],
    ["Only Plavi Ženski Bikini Donji Deo", "odeca/kupaci"],
    ["KRONOS Aktivni ves donji deo WOMENS SKI UNDERWEAR PANTS", "odeca/donji-ves"],
    ["JOMA MAJICA RUNNING CITY MAN", "odeca/majice"],
    ["UHL LOPTA TOP TRAINING SYNERGY", "oprema/lopte"],
    ["Ženska majica Puma Low Impact Bra", "odeca/topovi"],
    ["Torba za patike", "oprema/torbe"],
    ["Ženski top za trening Energetics Gigina w /fitnes-majica/zenski-top", "odeca/topovi"],
    ["Adidas Hoops High Top muške patike", "obuca/patike"],
  ])("%s", (name, category) => expect(mapCategory(name)).toBe(category));

  it("leaves shoe care uncategorized", () => {
    expect(mapCategory("Sredstvo za održavanje obuće Dfns Footwear cleaner")).toBeNull();
    expect(mapCategory("ŠTUCNE I KOSTOBRANI Nike muški kostobrani")).toBeNull();
  });
});

describe("mapGender", () => {
  it("reads children's names and is not fooled by parts of words", () => {
    expect(mapGender("Dečije kopačke Puma Future 8")).toBe("deciji");
    expect(mapGender("Muški šorc za kupanje Arena Fundamentals")).toBe("muski");
  });

  it("detects men / women / kids", () => {
    expect(mapGender("Muška majica")).toBe("muski");
    expect(mapGender("Ženske patike")).toBe("zenski");
    expect(mapGender("Junior patike")).toBe("deciji");
  });
  it("returns null when no gender is present", () => {
    expect(mapGender("Obična lopta")).toBeNull();
  });
});

describe("extractGenderFromNameUrl", () => {
  it("defaults to unisex when nothing matches", () => {
    expect(extractGenderFromNameUrl("Univerzalna kapa", "")).toBe("unisex");
  });
  it("picks up gender from the name", () => {
    expect(extractGenderFromNameUrl("Muške patike", "")).toBe("muski");
  });
});
