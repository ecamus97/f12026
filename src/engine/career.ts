// The manager's career: building a brand-new team, and job offers from other teams at the end of a season.
import type { Driver, Team } from "@/data/f1Data";
import { STAFF_ROLES, type StaffRole } from "@/data/peopleData";
import { createRng } from "./rng";
import {
  carPace, startBudget, type FacilityKey, type ManagementState,
} from "./management";
import { FIRST_SEASON, marketValue, staffSalary, type DriverRecord, type PeopleState, type StaffRecord } from "./people";

export const CUSTOM_TEAM_ID = "custom";

// ---------------------------------------------------------------------------
// Custom team
// ---------------------------------------------------------------------------

export type CrestShape = "shield" | "circle" | "hexagon" | "diamond" | "wing";

export type TeamLogoSpec =
  | { kind: "crest"; shape: CrestShape; text: string; icon: string; pattern: "solid" | "split" | "stripe" | "chevron" }
  | { kind: "image"; dataUrl: string };

export interface NewDriverSpec {
  name: string;
  shortName: string;
  number: number;
  nationality: string; // flag emoji
  age: number;
  pace: number;
  racecraft: number;
  defending: number;
  consistency: number;
  tyreMgmt: number;
  potential: number;
}

export type DriverChoice = { kind: "existing"; id: string } | { kind: "new"; driver: NewDriverSpec };

export interface CustomTeamSpec {
  name: string;
  shortName: string; // 3 letters
  hex: string; // main colour
  hex2: string; // second colour (logo, details)
  logo: TeamLogoSpec;
  car: { aero: number; powerUnit: number; chassis: number; reliability: number; pitCrew: number };
  facilities: Record<FacilityKey, number>;
  drivers: [DriverChoice, DriverChoice];
  staff: Record<StaffRole, { name: string; rating: number }>;
  budget: number; // M USD to start with
}

/** Points to share out when building a team. */
export const CREATION_POINTS = 120;

export const LIMITS = {
  carMain: [80, 97] as [number, number], // aero, engine, chassis
  carOther: [80, 97] as [number, number], // reliability, pit crew
  facility: [1, 5] as [number, number],
  staff: [60, 95] as [number, number],
  driverPace: [68, 93] as [number, number],
  driverOther: [65, 95] as [number, number],
  age: [17, 38] as [number, number],
  budget: [15, 120] as [number, number],
};

const r1 = (x: number) => Math.round(x * 10) / 10;

/** What a driver costs out of the creation points (their pace above all). */
export function driverCost(d: Pick<NewDriverSpec, "pace" | "racecraft" | "defending" | "consistency" | "tyreMgmt" | "potential" | "age">) {
  const others = (d.racecraft + d.defending + d.consistency + d.tyreMgmt) / 4;
  const growth = d.age <= 25 ? Math.max(0, d.potential - d.pace) * 0.25 : 0;
  return r1(Math.max(0, (d.pace - 74) * 1.5 + (others - 74) * 1.2 + growth));
}

export function existingDriverSpec(d: DriverRecord, season: number): NewDriverSpec {
  return {
    name: d.name, shortName: d.shortName, number: d.number, nationality: d.nationality, age: season - d.birthYear,
    pace: d.pace, racecraft: d.racecraft, defending: d.defending, consistency: d.consistency, tyreMgmt: d.tyreMgmt, potential: d.potential,
  };
}

/** Cost of every part of the team; the total must stay within CREATION_POINTS. */
export function customTeamCost(spec: CustomTeamSpec, pool?: Record<string, DriverRecord>) {
  const c = spec.car;
  const car = (c.aero - 82) * 2.2 + (c.powerUnit - 82) * 2.2 + (c.chassis - 82) * 2.2 + (c.reliability - 85) * 0.8 + (c.pitCrew - 85) * 0.8;
  const facilities = Object.values(spec.facilities).reduce((a, l) => a + (l - 2) * 4, 0);
  const staff = STAFF_ROLES.reduce((a, r) => a + (spec.staff[r].rating - 70) * (r === "td" || r === "tp" ? 0.5 : 0.35), 0);
  const drivers = spec.drivers.reduce((a, ch) => {
    if (ch.kind === "new") return a + driverCost(ch.driver);
    const d = pool?.[ch.id];
    return a + (d ? driverCost(existingDriverSpec(d, FIRST_SEASON)) : 0);
  }, 0);
  const budget = (spec.budget - 30) * 0.4;
  const parts = { car: r1(car), facilities: r1(facilities), staff: r1(staff), drivers: r1(drivers), budget: r1(budget) };
  const total = r1(parts.car + parts.facilities + parts.staff + parts.drivers + parts.budget);
  return { ...parts, total, left: r1(CREATION_POINTS - total) };
}

const STAFF_NAMES: Record<StaffRole, string> = {
  tp: "Jefe de equipo", td: "Director técnico", aero: "Jefe de aerodinámica", pu: "Jefe de motor", sport: "Director deportivo", race: "Jefe de pista",
};

/** A sensible starting point: a new midfield-to-back team. */
export function defaultCustomSpec(): CustomTeamSpec {
  return {
    name: "Nueva Escudería",
    shortName: "NUE",
    hex: "#14b8a6",
    hex2: "#f8fafc",
    logo: { kind: "crest", shape: "shield", text: "NE", icon: "⚡", pattern: "split" },
    car: { aero: 87, powerUnit: 87, chassis: 87, reliability: 88, pitCrew: 88 },
    facilities: { windTunnel: 2, dyno: 2, factory: 2, reliabilityLab: 2, pitTraining: 2 },
    drivers: [
      { kind: "new", driver: { name: "Tomás Rojas", shortName: "ROJ", number: 41, nationality: "🇨🇱", age: 24, pace: 80, racecraft: 79, defending: 78, consistency: 79, tyreMgmt: 78, potential: 85 } },
      { kind: "new", driver: { name: "Joaquín Benítez", shortName: "BEN", number: 42, nationality: "🇦🇷", age: 21, pace: 78, racecraft: 77, defending: 76, consistency: 77, tyreMgmt: 77, potential: 88 } },
    ],
    staff: Object.fromEntries(STAFF_ROLES.map((r) => [r, { name: STAFF_NAMES[r], rating: 74 }])) as CustomTeamSpec["staff"],
    budget: 35,
  };
}

/** Problems that stop the team from being created (empty = ok). */
export function validateCustomSpec(spec: CustomTeamSpec, pool: Record<string, DriverRecord>): string[] {
  const out: string[] = [];
  if (!spec.name.trim()) out.push("Ponle nombre al equipo");
  if (!/^[A-Z0-9]{3}$/.test(spec.shortName)) out.push("La sigla debe tener 3 letras");
  const cost = customTeamCost(spec, pool);
  if (cost.left < 0) out.push(`Te pasaste por ${(-cost.left).toFixed(1)} puntos`);
  const ids = spec.drivers.map((d) => (d.kind === "existing" ? d.id : d.driver.name));
  if (ids[0] === ids[1]) out.push("Elige dos pilotos distintos");
  for (const ch of spec.drivers) {
    if (ch.kind === "new") {
      if (!ch.driver.name.trim()) out.push("Falta el nombre de un piloto");
      if (!/^[A-Z]{3}$/.test(ch.driver.shortName)) out.push(`La sigla de ${ch.driver.name || "un piloto"} debe tener 3 letras`);
    } else if (!pool[ch.id]) out.push("Un piloto elegido ya no está disponible");
  }
  return out;
}

/** The team as the simulation sees it. */
export function buildCustomTeam(spec: CustomTeamSpec, pool: Record<string, DriverRecord>): Team {
  const c = spec.car;
  const drivers: Driver[] = spec.drivers.map((ch, i) => {
    if (ch.kind === "existing") {
      const d = pool[ch.id];
      return { id: d.id, name: d.name, shortName: d.shortName, number: d.number, nationality: d.nationality, pace: d.pace, racecraft: d.racecraft, defending: d.defending, consistency: d.consistency, tyreMgmt: d.tyreMgmt };
    }
    const n = ch.driver;
    return { id: `cu-d${i + 1}`, name: n.name, shortName: n.shortName, number: n.number, nationality: n.nationality, pace: n.pace, racecraft: n.racecraft, defending: n.defending, consistency: n.consistency, tyreMgmt: n.tyreMgmt };
  });
  const pace = carPace({ aero: c.aero, powerUnit: c.powerUnit, chassis: c.chassis, reliability: c.reliability, pitCrew: c.pitCrew });
  return {
    id: CUSTOM_TEAM_ID,
    name: spec.name.trim(),
    shortName: spec.shortName,
    hex: spec.hex,
    pace,
    reliability: c.reliability,
    pitCrew: c.pitCrew,
    aero: c.aero,
    powerUnit: c.powerUnit,
    chassis: c.chassis,
    budgetBase: pace,
    drivers,
  };
}

/** Contracts for the new team's drivers and staff. */
export function peopleWithCustomTeam(p: PeopleState, spec: CustomTeamSpec, team: Team): PeopleState {
  const drivers = { ...p.drivers };
  const season = p.season;
  spec.drivers.forEach((ch, i) => {
    const id = team.drivers[i].id;
    if (ch.kind === "existing") {
      const d = drivers[id];
      drivers[id] = {
        ...d, status: "active", contract: { teamId: team.id, salary: marketValue(d, season), until: season + 1 }, nextContract: null,
        series: undefined, juniorTeam: undefined, reserveOf: null, reserveSalary: undefined, reserveUntil: undefined,
      };
    } else {
      const n = ch.driver;
      const rec: DriverRecord = {
        ...team.drivers[i], birthYear: season - n.age, potential: Math.max(n.pace, n.potential), contract: null, nextContract: null,
        status: "active", origin: "Escudería propia", f1Seasons: 0,
      };
      rec.contract = { teamId: team.id, salary: marketValue(rec, season), until: season + 1 };
      drivers[id] = rec;
    }
  });
  const staff: Record<string, StaffRecord> = { ...p.staff };
  STAFF_ROLES.forEach((role, i) => {
    const s = spec.staff[role];
    staff[`cu-${role}`] = {
      id: `cu-${role}`, name: s.name.trim() || STAFF_NAMES[role], role, rating: s.rating, nationality: "🏳️", teamId: team.id,
      salary: staffSalary(role, s.rating), until: season + 2, fictional: true, birthYear: season - 40 - i * 2,
    };
  });
  return { ...p, drivers, staff };
}

/** The player's economy after creating the team: facilities and money as configured. */
export function managementWithCustomTeam(m: ManagementState, spec: CustomTeamSpec): ManagementState {
  const p = m.player;
  if (!p) return m;
  return {
    ...m,
    player: {
      ...p,
      budget: spec.budget,
      facilities: { ...spec.facilities },
      ledger: [{ race: 0, concept: "Capital inicial de la escudería", amount: spec.budget, category: "initial" }],
    },
    inbox: [{ race: 0, tone: "info" as const, text: `Nace ${spec.name}: el equipo número 12 de la parrilla. Tienes US$ ${spec.budget} M para desarrollar el auto.` }, ...m.inbox.slice(1)],
  };
}

// ---------------------------------------------------------------------------
// Job offers at the end of the season
// ---------------------------------------------------------------------------

export interface TeamOffer {
  teamId: string;
  teamName: string;
  hex: string;
  champRank: number; // where that team finished
  carRank: number;
  budget: number; // what you'd have to work with
  pitch: string; // what they say
}

/**
 * Which teams want you: it depends on where you finished and how much you got out of your car.
 * A champion is wanted by almost everyone; a 10th place, by almost nobody (and only by the small teams).
 */
export function teamOffers(opts: {
  playerTeamId: string;
  order: string[]; // constructors' championship, 1st to last
  carRank: (teamId: string) => number;
  teams: { id: string; name: string; hex: string }[];
  budgets: Record<string, number>;
  season: number;
  titles?: number; // constructors' titles of the manager
  seed: number;
}): { reputation: number; offers: TeamOffer[] } {
  const n = opts.order.length;
  const myRank = opts.order.indexOf(opts.playerTeamId) + 1 || n;
  const myCar = opts.carRank(opts.playerTeamId);
  // 0..10 scale: the finishing position, plus credit for beating what the car allowed
  const reputation = Math.max(0, Math.min(12, (n + 1 - myRank) * (10 / n) + (myCar - myRank) * 0.6 + (opts.titles ?? 0) * 0.8));
  const rng = createRng((opts.seed ^ Math.imul(opts.season, 2654435761)) >>> 0);
  const offers: TeamOffer[] = [];
  for (const id of opts.order) {
    if (id === opts.playerTeamId) continue;
    const rank = opts.order.indexOf(id) + 1;
    const prestige = (n + 1 - rank) * (10 / n); // 10 for the champion team, ~1 for the last
    // even a happy team may not have the job open
    const vacancy = rng.chance(rank <= 3 ? 0.55 : 0.75);
    const want = reputation + rng.gauss() * 0.8 - prestige;
    if (!vacancy || want < -0.4) continue;
    const t = opts.teams.find((x) => x.id === id);
    const car = opts.carRank(id);
    const pitch =
      rank <= 3
        ? "Queremos volver a pelear el campeonato y creemos que eres la persona indicada."
        : car < rank
          ? "Tenemos un auto mejor que nuestros resultados: necesitamos a alguien que lo saque adelante."
          : rank >= n - 2
            ? "Es un proyecto a largo plazo: te damos libertad total para reconstruir el equipo."
            : "Buscamos dar el salto a la zona alta y tu trabajo nos convenció.";
    offers.push({ teamId: id, teamName: t?.name ?? id, hex: t?.hex ?? "#888", champRank: rank, carRank: car, budget: Math.round(opts.budgets[id] ?? 40), pitch });
  }
  return { reputation: r1(reputation), offers: offers.sort((a, b) => a.champRank - b.champRank) };
}

const startFacility = (pace: number) => (pace >= 92 ? 4 : pace >= 85 ? 3 : 2);

/**
 * The player takes over another team: their old team goes back to being run by the AI (with the money
 * that was left), and the new one is run with its own budget and facilities.
 */
export function takeOverTeam(m: ManagementState, newTeamId: string, newTeamName: string): ManagementState {
  const p = m.player;
  if (!p || p.teamId === newTeamId) return m;
  const pace = carPace(m.dev[newTeamId]);
  const budget = Math.max(startBudget(pace), Math.round(m.aiBudget[newTeamId] ?? startBudget(pace)));
  const lvl = startFacility(pace);
  return {
    ...m,
    aiBudget: { ...m.aiBudget, [p.teamId]: Math.max(20, Math.round(p.budget)), [newTeamId]: budget },
    player: {
      ...p,
      teamId: newTeamId,
      budget,
      facilities: { windTunnel: lvl, dyno: lvl, factory: lvl, reliabilityLab: lvl, pitTraining: lvl },
      facilityWork: null,
      projects: [],
      sponsors: [],
      partLevels: {},
      failures: {},
      megaPrep: 0,
      ledger: [{ race: 0, concept: `Presupuesto de ${newTeamName}`, amount: budget, category: "initial" }],
    },
    inbox: [...m.inbox, { race: 0, tone: "good" as const, text: `Llegas a ${newTeamName}: tienes US$ ${budget} M para desarrollar el auto. Revisa los patrocinadores disponibles.` }].slice(-60),
  };
}
