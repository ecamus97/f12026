import { useState } from "react";
import { motion } from "framer-motion";
import { Gavel, Landmark, Check, X, Minus, Scale, Sparkles, ChevronDown, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Team } from "@/data/f1Data";
import { describeRules, rulesFor, tally, pendingMega, megaPrepCost, MEGA_PREP_MAX, type RuleProposal, type RuleSet, type Vote } from "@/engine";
import { CircuitOutline, SectionTitle } from "./visuals";
import { raceById } from "@/data/calendar";
import { cn } from "@/lib/utils";

const VOTE_INFO: Record<Vote, { label: string; icon: typeof Check; cls: string; bar: string }> = {
  for: { label: "A favor", icon: Check, cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40", bar: "bg-emerald-500" },
  abstain: { label: "Abstención", icon: Minus, cls: "bg-zinc-500/15 text-zinc-300 border-zinc-500/40", bar: "bg-zinc-500" },
  against: { label: "En contra", icon: X, cls: "bg-red-500/15 text-red-300 border-red-500/40", bar: "bg-red-500" },
};

export function RulesView({
  season, rules, proposals, teams, playerTeamId, onVote, megaPrep = 0, megaBlock = null, onInvestMega,
}: {
  megaPrep?: number;
  megaBlock?: string | null; // why the player can't invest now
  onInvestMega?: () => void;
  season: number;
  rules: RuleSet;
  proposals: RuleProposal[];
  teams: Team[];
  playerTeamId: string | null;
  onVote: (id: string, vote: Vote) => void;
}) {
  const current = proposals.filter((p) => p.season === season).sort((a, b) => b.round - a.round);
  const pending = current.filter((p) => p.status === "pending");
  const decided = current.filter((p) => p.status !== "pending");
  const next = rulesFor(season + 1, rules, proposals);
  const nowRows = describeRules(rules);
  const nextRows = describeRules(next);
  const past = proposals.filter((p) => p.season < season).sort((a, b) => b.season - a.season || b.round - a.round);
  const years = [...new Set(past.map((p) => p.season))].sort((a, b) => b - a);
  const [year, setYear] = useState<number | "all">(years[0] ?? "all");
  const [kind, setKind] = useState<"all" | "fia" | "vote">("all");
  const shown = past.filter((p) => (year === "all" || p.season === year) && (kind === "all" || p.by === kind));

  return (
    <div className="space-y-6">
      <div className="panel panel-accent overflow-hidden p-5 md:p-6 relative">
        <Landmark className="absolute -right-6 -bottom-8 w-48 h-48 text-primary/10" />
        <p className="tv-label text-muted-foreground">Consejo Mundial · Comisión de F1</p>
        <h1 className="font-display text-4xl md:text-5xl mt-1">Reglamento {season}</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
          Durante la temporada la FIA impone cambios y los 11 jefes de equipo votan propuestas. Todo lo aprobado entra en vigor la temporada
          siguiente; los cambios técnicos modifican el rendimiento de los autos (se ve en el gráfico de desarrollo). Una propuesta se aprueba si tiene más votos a favor que en contra; cada equipo vota según le conviene. Hay anuncios después
          de las rondas 6, 10 y 17.
        </p>
      </div>

      {(() => {
        const mega = pendingMega(season, proposals);
        if (!mega) return null;
        return (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="panel overflow-hidden border-amber-400/60 shadow-[0_0_60px_-20px_rgba(251,191,36,0.6)]">
            <div className="bg-amber-400 text-black px-5 py-2 flex items-center gap-2 clip-slant w-fit pr-10">
              <Sparkles className="w-4 h-4" />
              <span className="tv-label">Nueva generación de autos · {mega.effective}</span>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <div className="font-display text-2xl md:text-3xl">{mega.title}</div>
                <p className="text-sm text-muted-foreground mt-1">{mega.desc}</p>
              </div>
              <div className="grid md:grid-cols-[1fr_auto] gap-4 items-center">
                <div className="space-y-2">
                  <div className="tv-label text-muted-foreground">Programa auto {mega.effective}</div>
                  <div className="flex gap-1.5">
                    {Array.from({ length: MEGA_PREP_MAX }, (_, i) => (
                      <span key={i} className={cn("h-3 flex-1 rounded-sm", i < megaPrep ? "bg-amber-400" : "bg-white/10")} />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Fases: {Array.from({ length: MEGA_PREP_MAX }, (_, i) => `US$ ${megaPrepCost(i + 1)} M`).join(" → ")} (cada una más cara que la anterior) y
                    cada una mejora el punto de partida del auto nuevo en las tres áreas. Lo
                    que gastes acá no va al auto actual: es una apuesta al futuro. Los rivales con más presupuesto también se preparan.
                  </p>
                </div>
                <Button className="font-display" disabled={!!megaBlock || !onInvestMega} onClick={onInvestMega}>
                  {megaPrep >= MEGA_PREP_MAX ? "Programa completo" : `Invertir fase ${megaPrep + 1} · US$ ${megaPrepCost(megaPrep + 1)} M`}
                </Button>
              </div>
              {megaBlock && megaPrep < MEGA_PREP_MAX && <div className="text-xs text-amber-300">{megaBlock}</div>}
            </div>
          </motion.div>
        );
      })()}

      {pending.map((p) => (
        <motion.div
          key={p.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="panel overflow-hidden border-primary/50 shadow-[0_0_60px_-20px_hsl(var(--primary)/0.7)]"
        >
          <div className="bg-primary text-primary-foreground px-5 py-2 flex items-center gap-2 clip-slant w-fit pr-10">
            <Gavel className="w-4 h-4" />
            <span className="tv-label">Votación abierta · tu voto</span>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <div className="font-display text-2xl md:text-3xl">{p.title}</div>
              <p className="text-sm text-muted-foreground mt-1">{p.desc}</p>
              <ImpactChip p={p} />
              <p className="text-xs text-muted-foreground mt-1">
                Aplica desde {p.effective}. Si no votas antes de la próxima carrera, tu voto cuenta como abstención.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 md:gap-3">
              {(["for", "abstain", "against"] as Vote[]).map((v) => {
                const I = VOTE_INFO[v].icon;
                return (
                  <button
                    key={v}
                    onClick={() => onVote(p.id, v)}
                    className={cn("rounded-xl border-2 py-4 flex flex-col items-center gap-1 transition-transform hover:scale-[1.03]", VOTE_INFO[v].cls)}
                  >
                    <I className="w-6 h-6" />
                    <span className="font-display text-base md:text-lg">{VOTE_INFO[v].label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>
      ))}

      {decided.length > 0 && (
        <div className="space-y-3">
          <SectionTitle>Decisiones de esta temporada</SectionTitle>
          {decided.map((p) => (
            <ProposalCard key={p.id} p={p} teams={teams} playerTeamId={playerTeamId} />
          ))}
        </div>
      )}
      {current.length === 0 && (
        <div className="panel p-5 text-sm text-muted-foreground">Todavía no hay propuestas esta temporada. La FIA anunciará su primer cambio después de la ronda 6.</div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <RulesTable title={`En vigor · ${season}`} rows={nowRows} />
        <RulesTable title={`Próxima temporada · ${season + 1}`} rows={nextRows} compare={nowRows} />
      </div>

      {past.length > 0 && (
        <div className="space-y-3">
          <SectionTitle right={`${shown.length} cambio${shown.length === 1 ? "" : "s"}`}>Historial</SectionTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap rounded-md border border-white/10 overflow-hidden text-xs">
              {years.map((y) => (
                <button key={y} onClick={() => setYear(y)} className={cn("px-3 py-1.5 font-racing", year === y ? "bg-primary text-primary-foreground" : "hover:bg-white/5")}>
                  {y}
                </button>
              ))}
              <button onClick={() => setYear("all")} className={cn("px-3 py-1.5", year === "all" ? "bg-primary text-primary-foreground" : "hover:bg-white/5")}>
                Todos
              </button>
            </div>
            <div className="flex rounded-md border border-white/10 overflow-hidden text-xs">
              {(
                [
                  ["all", "Todo"],
                  ["fia", "Decretos FIA"],
                  ["vote", "Votaciones"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} onClick={() => setKind(k)} className={cn("px-3 py-1.5", kind === k ? "bg-white/15" : "hover:bg-white/5 text-muted-foreground")}>
                  {l}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-muted-foreground">Toca un cambio para ver el detalle y el voto de cada equipo.</span>
          </div>
          {shown.map((p) => (
            <ProposalCard key={p.id} p={p} teams={teams} playerTeamId={playerTeamId} collapsible />
          ))}
          {!shown.length && <div className="panel p-4 text-sm text-muted-foreground">No hay cambios con ese filtro.</div>}
        </div>
      )}
    </div>
  );
}

const EFFECT_LABEL = { aero: "Aerodinámica", powerUnit: "Unidad de potencia", chassis: "Chasis" } as const;

/** Rules that change the cars' ratings when they come into force. */
function ImpactChip({ p }: { p: RuleProposal }) {
  if (p.calendar) {
    const add = p.calendar.add ? raceById(p.calendar.add) : undefined;
    const rem = p.calendar.remove ? raceById(p.calendar.remove) : undefined;
    return (
      <div className="mt-2 space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/40 bg-sky-400/10 px-2 py-1 text-[11px] text-sky-200">
          🗓️ Cambia el calendario de {p.effective}
        </span>
        <div className="flex flex-wrap gap-3">
          {rem && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 flex items-center gap-2">
              <CircuitOutline raceId={rem.id} className="h-14 w-14 text-red-300" width={14} />
              <div className="text-xs">
                <div className="tv-label text-red-300">Sale</div>
                <div className="font-semibold">{rem.flag} {rem.name}</div>
                <div className="text-muted-foreground">{rem.circuit}</div>
              </div>
            </div>
          )}
          {add && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2 flex items-center gap-2">
              <CircuitOutline raceId={add.id} className="h-14 w-14 text-emerald-300" width={14} />
              <div className="text-xs">
                <div className="tv-label text-emerald-300">Entra</div>
                <div className="font-semibold">{add.flag} {add.name}</div>
                <div className="text-muted-foreground">{add.circuit} · {add.track.laps} vueltas</div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
  const label = p.effect ? EFFECT_LABEL[p.effect] : p.key === "budgetCap" && p.patch.budgetCap ? "Aero, motor y chasis de los equipos de adelante" : null;
  if (!label) return null;
  return (
    <span className="inline-flex mt-2 items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[11px] text-amber-200">
      ⚙️ Cambia el rendimiento de los autos en {p.effective}: {label}
    </span>
  );
}

function RulesTable({ title, rows, compare }: { title: string; rows: ReturnType<typeof describeRules>; compare?: ReturnType<typeof describeRules> }) {
  return (
    <div className="panel p-4 space-y-2">
      <div className="flex items-center gap-2">
        <Scale className="w-4 h-4 text-primary" />
        <span className="font-display text-lg">{title}</span>
      </div>
      <div className="divide-y divide-white/5">
        {rows.map((r, i) => {
          const changedNow = compare && compare[i].value !== r.value;
          return (
            <div key={r.label} className={cn("flex items-center justify-between gap-3 py-2 text-sm", changedNow && "text-primary")}>
              <span className={cn("text-muted-foreground", changedNow && "text-primary/80")}>{r.label}</span>
              <span className="text-right font-semibold">
                {r.value}
                {changedNow && <span className="ml-2 tv-label rounded bg-primary text-primary-foreground px-1.5 py-0.5">nuevo</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProposalCard({
  p, teams, playerTeamId, compact: compactProp, collapsible,
}: {
  p: RuleProposal;
  teams: Team[];
  playerTeamId: string | null;
  compact?: boolean;
  collapsible?: boolean; // history: compact until clicked
}) {
  const [open, setOpen] = useState(false);
  const compact = collapsible ? !open : compactProp;
  const fia = p.by === "fia";
  const ok = p.status === "approved" || p.status === "decreed";
  const n = tally(p.votes);
  const total = Math.max(1, n.for + n.against + n.abstain);
  return (
    <div
      className={cn("panel p-4 space-y-3", collapsible && "cursor-pointer hover:border-white/20", p.mega && "border-amber-400/50")}
      onClick={collapsible ? () => setOpen((o) => !o) : undefined}
    >
      <div className="flex flex-wrap items-start gap-3">
        <span className={cn("tv-label rounded px-2 py-1", p.mega ? "bg-amber-400/20 text-amber-300" : fia ? "bg-sky-500/20 text-sky-300" : "bg-white/10 text-foreground")}>
          {p.mega ? "Nueva generación" : fia ? "Decreto FIA" : "Votación"} · {p.season} R{p.round}
        </span>
        <div className="flex-1 min-w-[200px]">
          <div className="font-display text-xl flex items-center gap-2">
            {p.title}
            {p.revert && (
              <span className="inline-flex items-center gap-1 tv-label rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-muted-foreground" title={`Deshace un cambio vigente desde ${p.revert}`}>
                <Undo2 className="w-3 h-3" /> revierte {p.revert}
              </span>
            )}
          </div>
          {!compact && <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>}
          {!compact && <ImpactChip p={p} />}
        </div>
        <span
          className={cn(
            "font-display text-sm px-3 py-1 rounded clip-slant-both",
            ok ? "bg-emerald-500 text-black" : "bg-red-500 text-white",
          )}
        >
          {p.status === "decreed" ? "Impuesto" : ok ? "Aprobado" : "Rechazado"} · {p.effective}
        </span>
        {collapsible && <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform mt-1", open && "rotate-180")} />}
      </div>
      {p.votes && (
        <>
          <div className="flex h-3 rounded-full overflow-hidden bg-white/5">
            {(["for", "abstain", "against"] as Vote[]).map((v) => (
              <motion.div
                key={v}
                className={VOTE_INFO[v].bar}
                initial={{ width: 0 }}
                animate={{ width: `${(n[v] / total) * 100}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            ))}
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-emerald-300">{n.for} a favor</span>
            <span className="text-zinc-400">{n.abstain} abstenciones</span>
            <span className="text-red-300">{n.against} en contra</span>
          </div>
          {!compact && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {teams.map((t, i) => {
                const v = p.votes![t.id] ?? "abstain";
                const I = VOTE_INFO[v].icon;
                return (
                  <motion.div
                    key={t.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={cn(
                      "flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
                      VOTE_INFO[v].cls,
                      t.id === playerTeamId && "ring-1 ring-primary",
                    )}
                  >
                    <span className="h-4 w-1 rounded-full" style={{ backgroundColor: t.hex }} />
                    <span className="flex-1 truncate text-foreground">{t.shortName ?? t.name}</span>
                    <I className="w-3.5 h-3.5" />
                  </motion.div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
