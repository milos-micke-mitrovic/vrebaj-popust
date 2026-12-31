import { describe, expect, it } from "vitest";
import { normalizeSizes } from "./ingest-db";

describe("normalizeSizes", () => {
  it.each([
    [["371/3"], ["37", "38"]],
    [["41.1/3"], ["41", "42"]],
    [["38 2/3"], ["38", "39"]],
    [["3536"], ["35", "36"]],
    [["1012"], ["10", "11", "12"]],
    [["I (35-38)"], ["35", "36", "37", "38"]],
    [["42.5"], ["42", "43"]],
    [["S/M"], ["S", "M"]],
    [["SM", "m", "XXL"], ["S", "M", "XXL"]],
    [["PLAVA, Size: 98"], ["98"]],
    [["S, Boja: CRVENA"], ["S"]],
    [["China, Distributer: X"], []],
    [["BV", "UNSZ", "ONE SIZE"], []],
    [["128", "164", "7-8g."], ["128", "164", "7-8g."]],
  ])("%j", (raw, expected) => expect(normalizeSizes(raw)).toEqual(expected));
});
