import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ImagePlus, Palette, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { teams as defaultTeams } from "@/data/f1Data";
import { NAME_POOLS } from "@/data/names";
import { STAFF_ROLES, STAFF_ROLE_INFO } from "@/data/peopleData";
import {
  AREA_INFO, CREATION_POINTS, FACILITY_INFO, LIMITS, carPace, customTeamCost, defaultCustomSpec, driverCost, existingDriverSpec, f1Ready,
  initPeople, marketValue, startBudget, validateCustomSpec,
  type CrestShape, type CustomTeamSpec, type DriverChoice, type FacilityKey, type NewDriverSpec, type TeamLogoSpec,
} from "@/engine";
import { EXTRA_DRIVERS } from "@/data/peopleData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { CarSilhouette, CustomCrest } from "./visuals";
import { cn } from "@/lib/utils";

type Tab = "id" | "car" | "facilities" | "drivers" | "staff" | "budget";

const TABS: { k: Tab; label: string }[] = [
  { k: "id", label: "Identidad" },
  { k: "car", label: "Auto" },
  { k: "facilities", label: "Instalaciones" },
  { k: "drivers", label: "Pilotos" },
  { k: "staff", label: "Dirección" },
  { k: "budget", label: "Presupuesto" },
];

const PALETTE = ["#14b8a6", "#ef4444", "#f97316", "#facc15", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7", "#ec4899", "#f8fafc", "#111827", "#9ca3af"];
const ICONS = ["", "⚡", "🔥", "🦅", "🐺", "🦁", "🐉", "⭐", "🏁", "🌊", "❄️", "☀️", "🛡️", "👑", "🚀"];
const SHAPES: CrestShape[] = ["shield", "circle", "hexagon", "diamond", "wing"];
const PATTERNS: { k: "solid" | "split" | "stripe" | "chevron"; label: string }[] = [
  { k: "solid", label: "Liso" },
  { k: "split", label: "Mitades" },
  { k: "stripe", label: "Franjas" },
  { k: "chevron", label: "Chevron" },
];
const FLAGS = Object.keys(NAME_POOLS);
const FAC_KEYS: FacilityKey[] = ["windTunnel", "dyno", "factory", "reliabilityLab", "pitTraining"];
const CAR_KEYS = ["aero", "powerUnit", "chassis", "reliability", "pitCrew"] as const;

const up3 = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);

/** Shrink an uploaded image so the save stays small. */
function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const size = 160;
        const k = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function Field({ label, value, cost, children }: { label: string; value?: ReactNode; cost?: number; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="flex items-baseline gap-2">
          {value != null && <b className="font-display text-base">{value}</b>}
          {cost != null && <span className={cn("tabular-nums text-[11px]", cost > 0 ? "text-amber-300" : cost < 0 ? "text-green-400" : "text-muted-foreground")}>{cost > 0 ? `${cost.toFixed(1)} pts` : cost < 0 ? `+${(-cost).toFixed(1)} pts` : "gratis"}</span>}
        </span>
      </div>
      {children}
    </div>
  );
}

function Range({ value, min, max, step = 1, onChange }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return <Slider value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} />;
}

export function CustomTeamCreator({ onCreate, onCancel }: { onCreate: (spec: CustomTeamSpec) => void; onCancel: () => void }) {
  const [spec, setSpec] = useState<CustomTeamSpec>(defaultCustomSpec);
  const [tab, setTab] = useState<Tab>("id");
  const fileRef = useRef<HTMLInputElement>(null);
  // drivers without a seat when the game starts (the same in every new game)
  const pool = useMemo(() => {
    const all = initPeople(defaultTeams, 1).drivers;
    const ids = new Set(EXTRA_DRIVERS.map((e) => e.id));
    return Object.fromEntries(Object.entries(all).filter(([id, d]) => ids.has(id) && (d.status === "free" || f1Ready(d))));
  }, []);
  const cost = customTeamCost(spec, pool);
  const errors = validateCustomSpec(spec, pool);
  const set = (patch: Partial<CustomTeamSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const setLogo = (patch: Partial<Extract<TeamLogoSpec, { kind: "crest" }>>) =>
    setSpec((s) => ({ ...s, logo: s.logo.kind === "crest" ? { ...s.logo, ...patch } : { kind: "crest", shape: "shield", text: s.shortName.slice(0, 2), icon: "", pattern: "split", ...patch } }));
  const pace = carPace({ ...spec.car });
  const gridRank = 1 + defaultTeams.filter((t) => t.pace > pace).length;
  const pct = Math.min(100, (cost.total / CREATION_POINTS) * 100);

  return (
    <div className="space-y-5">
      {/* header: preview + points */}
      <div className="panel overflow-hidden">
        <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${spec.hex}, ${spec.hex2})` }} />
        <div className="p-4 md:p-5 grid md:grid-cols-[auto_1fr_minmax(260px,340px)] gap-5 items-center">
          <CustomCrest logo={spec.logo} hex={spec.hex} hex2={spec.hex2} name={spec.name} className="h-24 w-24" />
          <div className="min-w-0">
            <p className="tv-label text-primary">Escudería propia · equipo 12</p>
            <h2 className="font-display text-3xl md:text-4xl truncate" style={{ color: spec.hex }}>
              {spec.name || "Sin nombre"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {spec.shortName} · auto {pace.toFixed(1)} (sería P{gridRank} de 12) · US$ {spec.budget} M
            </p>
            <CarSilhouette color={spec.hex} accent={spec.hex2} className="w-full max-w-sm h-auto mt-2" />
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="tv-label text-muted-foreground">Puntos de creación</span>
              <span className={cn("font-display text-2xl tabular-nums", cost.left < 0 && "text-red-400")}>
                {cost.total.toFixed(0)} <span className="text-sm text-muted-foreground">/ {CREATION_POINTS}</span>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div className={cn("h-full", cost.left < 0 ? "bg-red-500" : "bg-primary")} style={{ width: `${pct}%` }} />
            </div>
            <div className="grid grid-cols-5 gap-1 text-center text-[10px]">
              {(
                [
                  ["Auto", cost.car],
                  ["Instal.", cost.facilities],
                  ["Pilotos", cost.drivers],
                  ["Direcc.", cost.staff],
                  ["Dinero", cost.budget],
                ] as [string, number][]
              ).map(([l, v]) => (
                <div key={l} className="rounded bg-black/30 py-1">
                  <div className="text-muted-foreground">{l}</div>
                  <div className="font-mono">{v.toFixed(0)}</div>
                </div>
              ))}
            </div>
            <p className={cn("text-[11px]", cost.left < 0 ? "text-red-300" : "text-muted-foreground")}>
              {cost.left >= 0 ? `Te quedan ${cost.left.toFixed(1)} puntos` : `Te pasaste por ${(-cost.left).toFixed(1)} puntos`}
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-1 rounded-lg bg-muted/40 p-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={cn("flex-1 min-w-[96px] rounded-md py-2 text-xs font-racing", tab === t.k ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="panel p-4 md:p-5">
        {tab === "id" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <Field label="Nombre del equipo">
                <Input value={spec.name} maxLength={28} onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="Sigla (3 letras)">
                <Input value={spec.shortName} onChange={(e) => set({ shortName: up3(e.target.value) })} className="w-28 font-racing" />
              </Field>
              {(["hex", "hex2"] as const).map((k) => (
                <Field key={k} label={k === "hex" ? "Color principal" : "Color secundario"}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PALETTE.map((c) => (
                      <button
                        key={c}
                        onClick={() => set({ [k]: c } as Partial<CustomTeamSpec>)}
                        className={cn("h-7 w-7 rounded-full border-2", spec[k] === c ? "border-white scale-110" : "border-white/10")}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                    <input type="color" value={spec[k]} onChange={(e) => set({ [k]: e.target.value } as Partial<CustomTeamSpec>)} className="h-8 w-10 rounded bg-transparent cursor-pointer" title="Otro color" />
                  </div>
                </Field>
              ))}
            </div>
            <div className="space-y-4">
              <div className="flex gap-1 rounded-md bg-muted/40 p-1 w-fit">
                <button onClick={() => setLogo({})} className={cn("px-3 py-1 rounded text-xs", spec.logo.kind === "crest" ? "bg-background" : "text-muted-foreground")}>
                  Escudo
                </button>
                <button onClick={() => fileRef.current?.click()} className={cn("px-3 py-1 rounded text-xs flex items-center gap-1", spec.logo.kind === "image" ? "bg-background" : "text-muted-foreground")}>
                  <ImagePlus className="w-3.5 h-3.5" /> Subir imagen
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) set({ logo: { kind: "image", dataUrl: await readLogo(f) } });
                  }}
                />
              </div>
              {spec.logo.kind === "crest" ? (
                <>
                  <Field label="Forma">
                    <div className="flex gap-2">
                      {SHAPES.map((sh) => (
                        <button key={sh} onClick={() => setLogo({ shape: sh })} className={cn("rounded-lg border p-1", spec.logo.kind === "crest" && spec.logo.shape === sh ? "border-primary bg-primary/10" : "border-border")}>
                          <CustomCrest logo={{ ...(spec.logo as Extract<TeamLogoSpec, { kind: "crest" }>), shape: sh, text: "", icon: "" }} hex={spec.hex} hex2={spec.hex2} className="h-10 w-10" />
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Diseño">
                    <div className="flex flex-wrap gap-1.5">
                      {PATTERNS.map((pt) => (
                        <button key={pt.k} onClick={() => setLogo({ pattern: pt.k })} className={cn("rounded-md border px-3 py-1 text-xs", spec.logo.kind === "crest" && spec.logo.pattern === pt.k ? "border-primary bg-primary/10" : "border-border text-muted-foreground")}>
                          {pt.label}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Letras (hasta 3)">
                    <Input value={spec.logo.text} onChange={(e) => setLogo({ text: up3(e.target.value) })} className="w-28 font-racing" />
                  </Field>
                  <Field label="Ícono">
                    <div className="flex flex-wrap gap-1">
                      {ICONS.map((ic) => (
                        <button key={ic || "none"} onClick={() => setLogo({ icon: ic })} className={cn("h-8 w-8 rounded-md border text-base", spec.logo.kind === "crest" && spec.logo.icon === ic ? "border-primary bg-primary/10" : "border-border")}>
                          {ic || "—"}
                        </button>
                      ))}
                    </div>
                  </Field>
                </>
              ) : (
                <div className="flex items-center gap-3 text-sm">
                  <CustomCrest logo={spec.logo} hex={spec.hex} hex2={spec.hex2} className="h-20 w-20" />
                  <div className="space-y-2">
                    <p className="text-muted-foreground text-xs">Se guarda achicado (160 px) dentro de la partida.</p>
                    <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                      Cambiar imagen
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "car" && (
          <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
            {CAR_KEYS.map((k) => {
              const main = k === "aero" || k === "powerUnit" || k === "chassis";
              const [lo, hi] = main ? LIMITS.carMain : LIMITS.carOther;
              const v = spec.car[k];
              const best = Math.max(...defaultTeams.map((t) => (t as unknown as Record<string, number>)[k] ?? t.pace));
              return (
                <Field key={k} label={AREA_INFO[k].label} value={v} cost={main ? (v - 82) * 2.2 : (v - 85) * 0.8}>
                  <Range value={v} min={lo} max={hi} onChange={(x) => set({ car: { ...spec.car, [k]: x } })} />
                  <p className="text-[11px] text-muted-foreground">
                    {AREA_INFO[k].desc} Mejor de la parrilla: {best.toFixed(0)}.
                  </p>
                </Field>
              );
            })}
            <div className="rounded-lg border border-white/10 bg-black/20 p-3 text-xs space-y-1 self-start">
              <div className="tv-label text-muted-foreground">Ritmo del auto</div>
              <div className="font-display text-3xl">{pace.toFixed(1)}</div>
              <div className="text-muted-foreground">
                Sería el P{gridRank} de 12. Referencia: {[...defaultTeams].sort((a, b) => b.pace - a.pace).filter((_, i) => i % 3 === 0).map((t) => `${t.shortName} ${t.pace.toFixed(0)}`).join(" · ")}
              </div>
            </div>
          </div>
        )}

        {tab === "facilities" && (
          <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
            {FAC_KEYS.map((k) => {
              const lvl = spec.facilities[k];
              return (
                <Field key={k} label={FACILITY_INFO[k].label} value={`Nivel ${lvl}`} cost={(lvl - 2) * 4}>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((l) => (
                      <button
                        key={l}
                        onClick={() => set({ facilities: { ...spec.facilities, [k]: l } })}
                        className={cn("flex-1 h-8 rounded-md border text-xs font-racing", l <= lvl ? "bg-primary/80 border-primary text-primary-foreground" : "border-border text-muted-foreground")}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{FACILITY_INFO[k].desc}</p>
                </Field>
              );
            })}
          </div>
        )}

        {tab === "drivers" && (
          <div className="grid lg:grid-cols-2 gap-6">
            {spec.drivers.map((ch, i) => (
              <DriverSeat
                key={i}
                seat={i}
                choice={ch}
                pool={pool}
                taken={spec.drivers[1 - i]}
                onChange={(c) => {
                  const drivers = [...spec.drivers] as CustomTeamSpec["drivers"];
                  drivers[i] = c;
                  set({ drivers });
                }}
              />
            ))}
          </div>
        )}

        {tab === "staff" && (
          <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
            {STAFF_ROLES.map((r) => {
              const st = spec.staff[r];
              const k = r === "td" || r === "tp" ? 0.5 : 0.35;
              return (
                <Field key={r} label={STAFF_ROLE_INFO[r].label} value={st.rating} cost={(st.rating - 70) * k}>
                  <div className="flex items-center gap-3">
                    <Input value={st.name} maxLength={30} onChange={(e) => set({ staff: { ...spec.staff, [r]: { ...st, name: e.target.value } } })} className="h-8 text-xs w-44" />
                    <Range value={st.rating} min={LIMITS.staff[0]} max={LIMITS.staff[1]} onChange={(x) => set({ staff: { ...spec.staff, [r]: { ...st, rating: x } } })} />
                  </div>
                  <p className="text-[11px] text-muted-foreground">{STAFF_ROLE_INFO[r].effect}</p>
                </Field>
              );
            })}
          </div>
        )}

        {tab === "budget" && (
          <div className="max-w-xl space-y-4">
            <Field label="Dinero para empezar (I+D, instalaciones, sueldos)" value={`US$ ${spec.budget} M`} cost={(spec.budget - 30) * 0.4}>
              <Range value={spec.budget} min={LIMITS.budget[0]} max={LIMITS.budget[1]} step={5} onChange={(x) => set({ budget: x })} />
            </Field>
            <p className="text-xs text-muted-foreground">
              Referencia: un equipo con tu auto empezaría con unos US$ {startBudget(pace)} M. Más dinero permite desarrollar más rápido, pero
              cuesta puntos que podrías poner en el auto o en los pilotos.
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onCancel}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Volver a los equipos
        </Button>
        <div className="flex items-center gap-3">
          {errors.length > 0 && <span className="text-xs text-red-300">{errors[0]}</span>}
          <Button size="lg" disabled={errors.length > 0} onClick={() => onCreate(spec)} className="font-display">
            <Sparkles className="w-4 h-4 mr-1" /> Crear equipo y empezar
          </Button>
        </div>
      </div>
    </div>
  );
}

function DriverSeat({
  seat, choice, pool, taken, onChange,
}: {
  seat: number;
  choice: DriverChoice;
  pool: Record<string, import("@/engine").DriverRecord>;
  taken: DriverChoice;
  onChange: (c: DriverChoice) => void;
}) {
  const [lastNew, setLastNew] = useState<NewDriverSpec>(choice.kind === "new" ? choice.driver : defaultCustomSpec().drivers[seat].kind === "new" ? (defaultCustomSpec().drivers[seat] as { driver: NewDriverSpec }).driver : (null as never));
  const list = Object.values(pool).sort((a, b) => b.pace - a.pace);
  const d = choice.kind === "new" ? choice.driver : null;
  const setD = (patch: Partial<NewDriverSpec>) => {
    const next = { ...d!, ...patch };
    if (next.potential < next.pace) next.potential = next.pace;
    setLastNew(next);
    onChange({ kind: "new", driver: next });
  };
  const cost = choice.kind === "new" ? driverCost(choice.driver) : pool[choice.id] ? driverCost(existingDriverSpec(pool[choice.id], 2026)) : 0;
  return (
    <div className="rounded-lg border border-white/10 p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="font-display text-lg">Piloto {seat + 1}</div>
        <span className="text-[11px] text-amber-300 tabular-nums">{cost.toFixed(1)} pts</span>
      </div>
      <div className="flex gap-1 rounded-md bg-muted/40 p-1 w-fit">
        <button onClick={() => onChange({ kind: "new", driver: lastNew })} className={cn("px-3 py-1 rounded text-xs", choice.kind === "new" ? "bg-background" : "text-muted-foreground")}>
          Crear piloto
        </button>
        <button
          onClick={() => {
            const first = list.find((x) => !(taken.kind === "existing" && taken.id === x.id));
            if (first) onChange({ kind: "existing", id: first.id });
          }}
          className={cn("px-3 py-1 rounded text-xs", choice.kind === "existing" ? "bg-background" : "text-muted-foreground")}
        >
          Fichar uno sin equipo
        </button>
      </div>
      {d ? (
        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_80px_70px] gap-2">
            <Input value={d.name} maxLength={28} onChange={(e) => setD({ name: e.target.value })} placeholder="Nombre" />
            <Input value={d.shortName} onChange={(e) => setD({ shortName: up3(e.target.value).replace(/[0-9]/g, "") })} className="font-racing" placeholder="SIG" />
            <Input type="number" min={1} max={99} value={d.number} onChange={(e) => setD({ number: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} />
          </div>
          <div className="flex flex-wrap gap-1">
            {FLAGS.map((f) => (
              <button key={f} onClick={() => setD({ nationality: f })} className={cn("h-7 w-7 rounded text-base", d.nationality === f ? "bg-primary/30 ring-1 ring-primary" : "opacity-60 hover:opacity-100")}>
                {f}
              </button>
            ))}
          </div>
          <Field label="Edad" value={`${d.age} años`}>
            <Range value={d.age} min={LIMITS.age[0]} max={LIMITS.age[1]} onChange={(x) => setD({ age: x })} />
          </Field>
          {(
            [
              ["pace", "Ritmo", LIMITS.driverPace],
              ["racecraft", "Ataque", LIMITS.driverOther],
              ["defending", "Defensa", LIMITS.driverOther],
              ["consistency", "Constancia", LIMITS.driverOther],
              ["tyreMgmt", "Neumáticos", LIMITS.driverOther],
            ] as [keyof NewDriverSpec, string, [number, number]][]
          ).map(([k, label, [lo, hi]]) => (
            <Field key={k} label={label} value={d[k] as number}>
              <Range value={d[k] as number} min={lo} max={hi} onChange={(x) => setD({ [k]: x } as Partial<NewDriverSpec>)} />
            </Field>
          ))}
          <Field label={d.age <= 25 ? "Potencial (hasta dónde puede crecer)" : "Potencial (ya no crece mucho a esta edad)"} value={d.potential}>
            <Range value={d.potential} min={d.pace} max={97} onChange={(x) => setD({ potential: x })} />
          </Field>
          <p className="text-[11px] text-muted-foreground">Sueldo estimado: US$ {marketValue({ ...d, id: "x", birthYear: 2026 - d.age } as never, 2026).toFixed(1)} M/año.</p>
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto divide-y divide-white/5 rounded-md border border-white/5">
          {list.map((x) => {
            const sel = choice.kind === "existing" && choice.id === x.id;
            const busy = taken.kind === "existing" && taken.id === x.id;
            return (
              <button
                key={x.id}
                disabled={busy}
                onClick={() => onChange({ kind: "existing", id: x.id })}
                className={cn("w-full flex items-center gap-2 px-3 py-2 text-left text-sm", sel ? "bg-primary/15" : "hover:bg-white/5", busy && "opacity-40")}
              >
                {sel ? <Check className="w-4 h-4 text-primary" /> : <span className="w-4" />}
                <span className="flex-1 truncate">
                  {x.nationality} {x.name}
                  <span className="text-[11px] text-muted-foreground"> · {2026 - x.birthYear} años · {x.origin}</span>
                </span>
                <span className="text-xs tabular-nums">Ritmo {x.pace.toFixed(0)}</span>
                <span className="text-[11px] text-amber-300 tabular-nums w-14 text-right">{driverCost(existingDriverSpec(x, 2026)).toFixed(1)} pts</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Change the colours of your own team at any time (car, logo and the game's theme). */
export function TeamColorsDialog({
  hex, hex2, logo, name, onSave,
}: { hex: string; hex2: string; logo: TeamLogoSpec; name: string; onSave: (hex: string, hex2: string) => void }) {
  const [open, setOpen] = useState(false);
  const [c1, setC1] = useState(hex);
  const [c2, setC2] = useState(hex2);
  const row = (value: string, set: (v: string) => void) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {PALETTE.map((c) => (
        <button key={c} onClick={() => set(c)} className={cn("h-7 w-7 rounded-full border-2", value === c ? "border-white scale-110" : "border-white/10")} style={{ backgroundColor: c }} title={c} />
      ))}
      <input type="color" value={value} onChange={(e) => set(e.target.value)} className="h-8 w-10 rounded bg-transparent cursor-pointer" title="Otro color" />
    </div>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setC1(hex);
          setC2(hex2);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs">
          <Palette className="w-3.5 h-3.5 mr-1" /> Colores
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Colores de {name}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-4">
          <CustomCrest logo={logo} hex={c1} hex2={c2} name={name} className="h-16 w-16 shrink-0" />
          <CarSilhouette color={c1} accent={c2} className="flex-1 h-auto" />
        </div>
        <div className="space-y-3">
          <Field label="Color principal">{row(c1, setC1)}</Field>
          <Field label="Color secundario">{row(c2, setC2)}</Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              onSave(c1, c2);
              setOpen(false);
            }}
          >
            Guardar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
