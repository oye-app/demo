import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Check,
  Copy,
  Download,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import {
  BASELINE_BENCHMARKS,
  ENTERPRISE_PRESETS,
  buildEnterpriseProposalMarkdown,
  simulateEnterpriseCohort,
  type BaselineBenchmarkKey,
  type EnterprisePreset,
} from "@/lib/enterprise-demo";

export function CohortRoiSimulator() {
  const [activePresetId, setActivePresetId] = useState<EnterprisePreset["id"]>("teleasistencia");
  const [seniors, setSeniors] = useState<number>(2500);
  const [eeaSharePct, setEeaSharePct] = useState<number>(90);
  const [greenFilterRatePct, setGreenFilterRatePct] = useState<number>(86);
  const [baselineKey, setBaselineKey] = useState<BaselineBenchmarkKey>("telecare_es");
  const [orgName, setOrgName] = useState<string>("Organización Evaluadora");
  const [copiedProposal, setCopiedProposal] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activePreset =
    ENTERPRISE_PRESETS.find((p) => p.id === activePresetId) ?? ENTERPRISE_PRESETS[0]!;

  const sim = useMemo(
    () =>
      simulateEnterpriseCohort({
        seniors,
        eeaSharePct,
        greenFilterRatePct,
        baselineKey,
      }),
    [seniors, eeaSharePct, greenFilterRatePct, baselineKey],
  );

  function applyPreset(preset: EnterprisePreset) {
    setActivePresetId(preset.id);
    setSeniors(preset.seniors);
    setEeaSharePct(preset.eeaSharePct);
    setGreenFilterRatePct(preset.greenFilterRatePct);
    setBaselineKey(preset.baselineKey);
  }

  function handleCopyProposal() {
    const md = buildEnterpriseProposalMarkdown(
      sim,
      activePreset.label,
      orgName.trim() || "Entidad",
    );
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(md)
      .then(() => {
        if (!isMountedRef.current) return;
        setCopiedProposal(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          if (isMountedRef.current) setCopiedProposal(false);
        }, 2200);
      })
      .catch(() => {});
  }

  function handleDownloadProposal() {
    const md = buildEnterpriseProposalMarkdown(
      sim,
      activePreset.label,
      orgName.trim() || "Entidad",
    );
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `oye-propuesta-piloto-${sim.seniors}-mayores.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      id="simulador-roi"
      aria-labelledby="roi-heading"
      className="rounded-3xl border bg-card p-4 sm:p-6 shadow-sm space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-secondary-foreground">
            <Calculator className="size-3.5" aria-hidden="true" />
            Simulador Económico & Operativo de Cohorte
          </div>
          <h2
            id="roi-heading"
            className="text-xl sm:text-2xl font-black tracking-tight text-foreground"
          >
            Calcula el ahorro mensual, la carga humana liberada y el tramo SIP en vivo
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed text-pretty">
            Modelado paramétrico construido sobre los costes unitarios de OYE (Opt B estándar y Opt
            C escala ≥ 2.500 mayores). Cifras de proyección para presupuesto de piloto, separadas
            del consumo real medido en pruebas de producción que mostramos debajo.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-900">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          Modelo Paramétrico Transparente
        </span>
      </div>

      {/* Measured Real Telemetry Strip */}
      <div className="rounded-2xl border border-primary/20 bg-secondary/35 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <p className="text-xs font-extrabold text-foreground">
            Consumo real medido en producción (separado del simulador paramétrico)
          </p>
          <span className="rounded-full bg-card border px-2.5 py-0.5 text-[11px] font-bold text-secondary-foreground">
            Media 103 s / llamada · 51,5 min / mes
          </span>
        </div>
        <dl className="grid gap-2.5 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border bg-card px-3 py-2.5">
            <dt className="text-[11px] font-semibold text-muted-foreground">
              IA real (ElevenLabs + GPT-4o)
            </dt>
            <dd className="mt-0.5 text-base font-black tabular-nums text-foreground">
              ~5,08 <span className="text-[11px] font-bold text-muted-foreground">USD/mes</span>
              <span className="block text-[11px] font-normal text-muted-foreground">
                4,80 USD voz + 0,28 USD análisis
              </span>
            </dd>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
            <dt className="text-[11px] font-semibold text-emerald-900">
              Total con ruta España +34 EEE
            </dt>
            <dd className="mt-0.5 text-base font-black tabular-nums text-emerald-900">
              ~6,00–7,59 <span className="text-[11px] font-bold">USD/mes</span>
              <span className="block text-[11px] font-normal text-emerald-900/90">
                ~5,50–7,30 €/mayor/mes en piloto
              </span>
            </dd>
          </div>
          <div className="rounded-xl border bg-card px-3 py-2.5">
            <dt className="text-[11px] font-semibold text-muted-foreground">
              Total actual con línea +1 prueba
            </dt>
            <dd className="mt-0.5 text-base font-black tabular-nums text-foreground">
              ~14,35 <span className="text-[11px] font-bold text-muted-foreground">USD/mes</span>
              <span className="block text-[11px] font-normal text-muted-foreground">
                Para demos hoy antes de activar +34
              </span>
            </dd>
          </div>
        </dl>
      </div>

      {/* Buyer Presets */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {ENTERPRISE_PRESETS.map((preset) => {
          const isActive =
            activePresetId === preset.id &&
            seniors === preset.seniors &&
            eeaSharePct === preset.eeaSharePct &&
            greenFilterRatePct === preset.greenFilterRatePct &&
            baselineKey === preset.baselineKey;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => applyPreset(preset)}
              className={`rounded-2xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isActive
                  ? "border-primary bg-primary/8 ring-1 ring-primary/30 shadow-xs"
                  : "bg-background hover:bg-secondary/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary-foreground tabular-nums">
                  {preset.seniors.toLocaleString("es-ES")} mayores
                </span>
                <Users className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs font-extrabold text-foreground">{preset.label}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2 text-pretty">
                {preset.summary}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-primary/20 bg-primary/5 p-3 lg:hidden">
        <div>
          <span className="block text-[11px] font-bold text-muted-foreground">
            Coste OYE / Mayor
          </span>
          <span className="text-lg font-black tabular-nums text-primary">
            {sim.costPerSeniorEur.toFixed(2)} €/mes
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-bold text-emerald-900">Ahorro Neto Estimado</span>
          <span className="text-lg font-black tabular-nums text-emerald-800">
            -{sim.savingsPct}%
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[410px_1fr]">
        {/* Controls Column */}
        <div className="min-w-0 rounded-2xl border bg-secondary/25 p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-foreground">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
            Parámetros de tu organización
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between font-bold">
              <label htmlFor="roi-seniors-range">Mayores en seguimiento diario</label>
              <span className="font-black text-secondary-foreground tabular-nums">
                {sim.seniors.toLocaleString("es-ES")} personas
              </span>
            </div>
            <input
              id="roi-seniors-range"
              type="range"
              min={100}
              max={50000}
              step={50}
              value={seniors}
              aria-valuetext={`${sim.seniors.toLocaleString("es-ES")} personas`}
              onChange={(e) => setSeniors(Number(e.target.value))}
              className="h-10 w-full py-2 accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
              <span>100</span>
              <span>2.500 (salto SIP Opt C)</span>
              <span>50.000</span>
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between font-bold">
              <label htmlFor="roi-eea-range">Líneas en España / EEE</label>
              <span className="font-black tabular-nums">{sim.eeaSharePct}%</span>
            </div>
            <input
              id="roi-eea-range"
              type="range"
              min={40}
              max={100}
              step={1}
              value={eeaSharePct}
              aria-valuetext={`${sim.eeaSharePct}%`}
              onChange={(e) => setEeaSharePct(Number(e.target.value))}
              className="h-10 w-full py-2 accent-primary cursor-pointer"
            />
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between font-bold">
              <label htmlFor="roi-green-range">Filtro Verde IA automatizado</label>
              <span className="font-black text-emerald-900 tabular-nums">
                {sim.greenFilterRatePct}%
              </span>
            </div>
            <input
              id="roi-green-range"
              type="range"
              min={70}
              max={92}
              step={1}
              value={greenFilterRatePct}
              aria-valuetext={`${sim.greenFilterRatePct}%`}
              onChange={(e) => setGreenFilterRatePct(Number(e.target.value))}
              className="h-10 w-full py-2 accent-primary cursor-pointer"
            />
          </div>

          <div className="space-y-1.5 text-xs">
            <span id="roi-baseline-label" className="block font-bold">
              Comparar ahorro frente a:
            </span>
            <div
              role="group"
              aria-labelledby="roi-baseline-label"
              className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1"
            >
              {(Object.keys(BASELINE_BENCHMARKS) as BaselineBenchmarkKey[]).map((key) => {
                const b = BASELINE_BENCHMARKS[key];
                const selected = baselineKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setBaselineKey(key)}
                    className={`flex min-h-10 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:bg-secondary"
                    }`}
                  >
                    <span>{b.label}</span>
                    <span className="tabular-nums">{b.monthlyEurPerSenior.toFixed(2)} €</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-bold text-muted-foreground">
              Nombre entidad para dossier descargable
            </span>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Ej. Ayuntamiento / Aseguradora / Fundación"
              className="h-10 w-full rounded-xl border bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        {/* Outputs Column */}
        <div className="min-w-0 flex flex-col justify-between space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border bg-background p-4 space-y-1">
              <p className="text-[11px] font-bold text-muted-foreground">Coste Infra OYE / Mayor</p>
              <p className="text-2xl font-black text-primary tabular-nums">
                {sim.costPerSeniorEur.toFixed(2)} €
              </p>
              <p className="text-[10px] font-semibold text-muted-foreground">{sim.tierLabel}</p>
            </div>

            <div className="rounded-2xl border bg-background p-4 space-y-1">
              <p className="text-[11px] font-bold text-muted-foreground">Inversión Total Mensual</p>
              <p className="text-2xl font-black text-foreground tabular-nums">
                {sim.monthlyOyeCostEur.toLocaleString("es-ES")} €
              </p>
              <p className="text-[10px] text-muted-foreground tabular-nums">
                {sim.annualOyeCostEur.toLocaleString("es-ES")} €/año cohorte
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1">
              <p className="text-[11px] font-bold text-emerald-900">Ahorro Neto Estimado</p>
              <p className="text-2xl font-black text-emerald-900 tabular-nums">
                -{sim.savingsPct}%
              </p>
              <p className="text-[11px] font-bold text-emerald-900 tabular-nums">
                {sim.annualSavingsEur.toLocaleString("es-ES")} €/año vs ref.
              </p>
            </div>

            <div className="rounded-2xl border bg-background p-4 space-y-1">
              <p className="text-[11px] font-bold text-muted-foreground">
                Capacidad Humana Liberada
              </p>
              <p className="text-2xl font-black text-foreground tabular-nums">
                {sim.monthlyHumanHoursSaved.toLocaleString("es-ES")} h
              </p>
              <p className="text-[11px] font-semibold text-secondary-foreground tabular-nums">
                ~{sim.fteEquivalentFreed} jornadas FTE/mes
              </p>
            </div>
          </div>

          <div className="rounded-2xl border bg-background p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-foreground">
                Distribución diaria del Triaje IA ({sim.dailyCallsTotal.toLocaleString("es-ES")}{" "}
                llamadas/día)
              </span>
              <span className="text-[11px] text-muted-foreground">
                Valor tiempo clínico redirigido: ~
                {sim.monthlyHumanValueSavedEur.toLocaleString("es-ES")} €/mes
              </span>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full bg-secondary flex">
              <div
                style={{ width: `${sim.greenFilterRatePct}%` }}
                className="bg-success transition-[width] duration-300 ease-out"
                title={`Filtro Verde IA: ${sim.greenFilterRatePct}%`}
              />
              <div
                style={{ width: `${100 - sim.greenFilterRatePct}%` }}
                className="bg-amber-600 transition-[width] duration-300 ease-out"
                title={`Casos prioritarios para coordinación humana: ${100 - sim.greenFilterRatePct}%`}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-success/10 px-3 py-2 text-emerald-900 font-bold">
                {sim.dailyAutoResolvedGreen.toLocaleString("es-ES")} llamadas/día cerradas en VERDE
                por IA
                <span className="block text-[11px] font-normal text-foreground">
                  Resumen automático a familia + serie UCLA-3/GDS-5 guardada sin tocar carga humana.
                </span>
              </div>
              <div className="rounded-xl bg-amber-500/10 px-3 py-2 text-amber-950 font-bold">
                {sim.dailyHumanPriorityCases.toLocaleString("es-ES")} alertas/día escaladas a Torre
                de Control SLA
                <span className="block text-[11px] font-normal text-foreground">
                  Priorizadas con reloj 30/60m, radar de riesgo, despacho vecinal y recurso de
                  barrio.
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3">
            <p className="text-xs text-muted-foreground">
              Exporta esta estimación lista para dirección financiera, comité médico o licitación
              pública.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyProposal}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-card px-3.5 py-2 text-xs font-bold text-foreground transition-colors hover:bg-secondary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copiedProposal ? (
                  <Check className="size-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                {copiedProposal ? "Propuesta copiada" : "Copiar propuesta (.md)"}
              </button>
              <button
                type="button"
                onClick={handleDownloadProposal}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Descargar Dossier Piloto
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
