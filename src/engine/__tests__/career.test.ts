import { describe, expect, it } from "vitest";
import { races2026, teams } from "@/data/f1Data";
import {
  CREATION_POINTS, CUSTOM_TEAM_ID, advanceSeason, applyDevToTeams, applyLineups, buildCustomTeam, createRace, customTeamCost, defaultCustomSpec,
  initManagement, initPeople, lineup, managementWithCustomTeam, peopleWithCustomTeam, runQualifying, simulateToEnd, staffRatings,
  takeOverTeam, teamOffers, validateCustomSpec, carRankOf, type CustomTeamSpec,
} from "@/engine";
import { entriesFromTeamsForTest } from "./helpers";

describe("own team", () => {
  it("the default team fits in the points and maxing everything doesn't", () => {
    const pool = initPeople(teams, 1).drivers;
    const spec = defaultCustomSpec();
    expect(customTeamCost(spec, pool).left).toBeGreaterThanOrEqual(0);
    expect(validateCustomSpec(spec, pool)).toEqual([]);
    const maxed: CustomTeamSpec = { ...spec, car: { aero: 97, powerUnit: 97, chassis: 97, reliability: 97, pitCrew: 97 }, facilities: { windTunnel: 5, dyno: 5, factory: 5, reliabilityLab: 5, pitTraining: 5 } };
    expect(customTeamCost(maxed, pool).total).toBeGreaterThan(CREATION_POINTS);
    expect(validateCustomSpec(maxed, pool).length).toBeGreaterThan(0);
  });

  it("joins the grid as team 12 with its drivers, staff and facilities, and races", () => {
    let people = initPeople(teams, 5);
    const spec: CustomTeamSpec = { ...defaultCustomSpec(), drivers: [{ kind: "existing", id: "tsu" }, defaultCustomSpec().drivers[1]] };
    const team = buildCustomTeam(spec, people.drivers);
    people = peopleWithCustomTeam(people, spec, team);
    const all = [...teams, team];
    const m = managementWithCustomTeam(initManagement(all, CUSTOM_TEAM_ID, 3), spec);
    expect(lineup(people, CUSTOM_TEAM_ID).sort()).toEqual(["cu-d2", "tsu"]);
    expect(people.drivers.tsu.reserveOf).toBeNull();
    expect(staffRatings(people)[CUSTOM_TEAM_ID].td).toBe(spec.staff.td.rating);
    expect(m.player!.facilities).toEqual(spec.facilities);
    expect(m.player!.budget).toBe(spec.budget);
    const field = applyLineups(applyDevToTeams(all, m), people);
    const entries = entriesFromTeamsForTest(field);
    expect(entries).toHaveLength(24);
    const q = runQualifying(races2026[0], entries, 9);
    expect(q.grid).toHaveLength(24);
    const byId = new Map(entries.map((e) => [e.driver.id, e]));
    const race = simulateToEnd(createRace(races2026[0], q.grid.map((id) => byId.get(id)!), 9, undefined, CUSTOM_TEAM_ID));
    expect(race.finished).toBe(true);
    expect(race.cars.filter((c) => c.entry.team.id === CUSTOM_TEAM_ID)).toHaveLength(2);
    // and the seasons go on
    const next = advanceSeason(people, field, CUSTOM_TEAM_ID, Object.fromEntries(all.map((t) => [t.id, carRankOf(m, t.id)])));
    expect(next.people.season).toBe(people.season + 1);
  });
});

describe("job offers", () => {
  const order = teams.map((t) => t.id);
  const base = { teams: teams.map((t) => ({ id: t.id, name: t.name, hex: t.hex })), budgets: {}, season: 2026 };
  const count = (rank: number, carRank: number) => {
    let n = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const me = order[rank - 1];
      n += teamOffers({ ...base, playerTeamId: me, order, carRank: (id) => (id === me ? carRank : order.indexOf(id) + 1), seed }).offers.length;
    }
    return n / 40;
  };
  it("a champion is wanted by many teams, a 10th place by very few", () => {
    const champ = count(1, 1);
    const tenth = count(10, 10);
    expect(champ).toBeGreaterThan(5);
    expect(tenth).toBeLessThan(1.5);
  });
  it("getting more out of the car than it has counts", () => {
    expect(count(6, 10)).toBeGreaterThan(count(6, 3));
  });
  it("top teams don't call a manager who finished at the back", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const r = teamOffers({ ...base, playerTeamId: order[9], order, carRank: (id) => order.indexOf(id) + 1, seed });
      expect(r.offers.some((o) => o.champRank <= 3)).toBe(false);
    }
  });
  it("taking over another team swaps the economy", () => {
    const m = initManagement(teams, "williams", 2);
    const t = takeOverTeam(m, "ferrari", "Scuderia Ferrari");
    expect(t.player!.teamId).toBe("ferrari");
    expect(t.player!.sponsors).toEqual([]);
    expect(t.aiBudget.williams).toBeGreaterThan(0);
  });
});
