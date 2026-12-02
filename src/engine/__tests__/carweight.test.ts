import { describe, expect, it } from "vitest";
import { races2026, teams, teamInfo } from "@/data/f1Data";
import { basePace, megaPrepCost, MEGA_PREP_MAX } from "@/engine";

describe("car vs driver", () => {
  it("the car makes most of the difference: a top driver in the slowest car is slower than a weak driver in the fastest", () => {
    const sorted = [...teams].sort((a, b) => b.pace - a.pace);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const strong = { ...best.drivers[0], pace: 95 };
    const weak = { ...best.drivers[0], pace: 80 };
    const track = races2026[0].track;
    const topDriverSlowCar = basePace({ driver: strong, team: teamInfo(worst) }, track);
    const weakDriverFastCar = basePace({ driver: weak, team: teamInfo(best) }, track);
    expect(topDriverSlowCar).toBeGreaterThan(weakDriverFastCar);
    // between team-mates (same car) the driver still matters
    expect(basePace({ driver: strong, team: teamInfo(best) }, track)).toBeLessThan(weakDriverFastCar);
  });
  it("each phase of the next-generation programme costs more", () => {
    for (let s = 2; s <= MEGA_PREP_MAX; s++) expect(megaPrepCost(s)).toBeGreaterThan(megaPrepCost(s - 1));
  });
});
