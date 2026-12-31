import { expect, it } from "vitest";
import { COUNTS, judge, MEDS, OFTEN, sameOrNot } from "../../src/product/bench.ts";
it("answers every paper a visitor can make on the home page", () => {
  let n = 0;
  for (const [med, m] of MEDS.entries()) for (const dose of m.order) for (const often of OFTEN.keys()) for (const other of [false, true]) for (const tablet of m.tablets) for (const count of COUNTS) for (const labelOften of OFTEN.keys()) for (const chartDose of m.order) for (const chartOften of OFTEN.keys()) {
    const j = judge({ med, dose, often, other, tablet, count, labelOften, chartDose, chartOften }), label = !other && tablet * count === dose && often === labelOften, chart = chartDose === dose && often === chartOften;
    if ((j.label === "agree") !== label || (j.chart === "agree") !== chart || (j.state === "agree") !== (label && chart) || (j.state === "agree") !== !j.says.length) throw new Error(`${JSON.stringify(j)}`);
    n++;
  }
  expect(n).toBeGreaterThan(10_000);
});
it("judges the pairs on the website", () => expect(sameOrNot().map((x) => x.state)).toEqual(["agree", "agree", "agree", "mismatch", "mismatch", "mismatch"]));
