import {
  Brain,
  BookOpen,
  MessageSquareQuote,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { CallLogRow } from "@/lib/call-logs";
import {
  buildClinicalChartSeries,
  computePersonalVocalBaseline,
  extractLifeStoryQuotes,
} from "@/lib/console";

export function ClinicalTrajectoryChart({
  seniorName,
  logs,
}: {
  seniorName: string;
  logs: CallLogRow[];
}) {
  const series = buildClinicalChartSeries(logs, 14);
  const vocalBaseline = computePersonalVocalBaseline(logs);
  const quotes = extractLifeStoryQuotes(logs);

  if (series.points.length === 0) {
    return (
      <div className="rounded-3xl border bg-card p-6 text-xs text-muted-foreground">
        Sin suficientes llamadas completadas para generar la gráfica clínica longitudinal de{" "}
        <strong>{seniorName}</strong>.
      </div>
    );
  }

  const W = 640;
  const H = 200;
  const PAD_X = 34;
  const PAD_Y = 22;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2;

  const toX = (idx: number, len: number) =>
    len <= 1 ? PAD_X + plotW / 2 : PAD_X + (idx / (len - 1)) * plotW;
  const toY = (pct: number) => PAD_Y + (1 - Math.max(0, Math.min(100, pct)) / 100) * plotH;

  const globalPath = series.points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${toX(i, series.points.length).toFixed(1)} ${toY(p.globalPct).toFixed(1)}`,
    )
    .join(" ");

  const lexPoints = series.points
    .map((p, i) => (p.lexicalPct !== null ? { idx: i, val: p.lexicalPct } : null))
    .filter((v): v is { idx: number; val: number } => v !== null);

  const lexicalPath = lexPoints
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${toX(p.idx, series.points.length).toFixed(1)} ${toY(p.val).toFixed(1)}`,
    )
    .join(" ");

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-foreground">
              <Brain className="size-4 text-primary" aria-hidden="true" />
              Curva Clínica Multi-Indicador (Últimas {series.points.length} llamadas)
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Comparativa automática entre línea base personal y última llamada (Bienestar Global %
              y Biomarcador Léxico %).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-primary" aria-hidden="true" /> Bienestar
              Global %
            </span>
            {lexPoints.length > 0 && (
              <span className="flex items-center gap-1.5 text-amber-800">
                <span className="h-2 w-4 rounded-full bg-amber-600" aria-hidden="true" /> Riqueza
                Léxica %
              </span>
            )}
          </div>
        </div>

        {/* Baseline vs Latest Delta Tiles */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
          <div className="rounded-2xl border bg-background/70 p-3">
            <span className="block text-[11px] font-semibold text-muted-foreground">
              Línea base inicial
            </span>
            <span className="text-lg font-black tabular-nums">{series.baselineAvgPct ?? "—"}%</span>
          </div>
          <div className="rounded-2xl border bg-background/70 p-3">
            <span className="block text-[11px] font-semibold text-muted-foreground">
              Última llamada
            </span>
            <span className="text-lg font-black tabular-nums">{series.latestPct ?? "—"}%</span>
          </div>
          <div className="rounded-2xl border bg-background/70 p-3">
            <span className="block text-[10px] font-semibold text-muted-foreground">
              Variación vs base
            </span>
            <span
              className={`inline-flex items-center gap-1 text-lg font-black tabular-nums ${
                (series.deltaFromBaseline ?? 0) < -10
                  ? "text-destructive"
                  : (series.deltaFromBaseline ?? 0) >= 0
                    ? "text-emerald-800"
                    : "text-amber-800"
              }`}
            >
              {(series.deltaFromBaseline ?? 0) >= 0 ? (
                <TrendingUp className="size-4" aria-hidden="true" />
              ) : (
                <TrendingDown className="size-4" aria-hidden="true" />
              )}
              {series.deltaFromBaseline !== null
                ? `${series.deltaFromBaseline >= 0 ? "+" : ""}${series.deltaFromBaseline} pts`
                : "—"}
            </span>
          </div>
          <div className="rounded-2xl border bg-background/70 p-3">
            <span className="block text-[11px] font-semibold text-muted-foreground">
              Biomarcador Léxico
            </span>
            <span className="text-lg font-black tabular-nums">
              {vocalBaseline.latestLexicalPct !== null
                ? `${vocalBaseline.latestLexicalPct}%`
                : "En espera audio"}
            </span>
            {vocalBaseline.sampleCount >= 2 && vocalBaseline.baselineLexicalPct !== null && (
              <span
                className={`mt-0.5 block text-[11px] font-bold tabular-nums ${
                  vocalBaseline.driftDetected ? "text-destructive" : "text-muted-foreground"
                }`}
              >
                Base propia {vocalBaseline.baselineLexicalPct}% (
                {(vocalBaseline.deltaLexicalPct ?? 0) > 0
                  ? `+${vocalBaseline.deltaLexicalPct}`
                  : vocalBaseline.deltaLexicalPct}
                {" pts)"}
              </span>
            )}
          </div>
        </div>

        {/* Responsive Crisp SVG Multi-Series Chart */}
        <div
          role="region"
          tabIndex={0}
          aria-label={`Gráfico interactivo de evolución clínica de ${seniorName}`}
          className="overflow-x-auto rounded-2xl border bg-background/50 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-48 w-full min-w-[460px]"
            role="img"
            aria-label={`Evolución clínica de ${seniorName}`}
          >
            {[25, 50, 75, 100].map((grid) => {
              const y = toY(grid);
              return (
                <g key={grid}>
                  <line
                    x1={PAD_X}
                    y1={y}
                    x2={W - PAD_X}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray="3 3"
                  />
                  <text x={4} y={y + 3} fontSize="10" className="fill-muted-foreground">
                    {grid}%
                  </text>
                </g>
              );
            })}

            <path
              d={globalPath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {lexPoints.length > 1 && (
              <path
                d={lexicalPath}
                fill="none"
                stroke="#b45309"
                strokeWidth={2.2}
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
            )}

            {series.points.map((p, i) => {
              const cx = toX(i, series.points.length);
              const cy = toY(p.globalPct);
              const color =
                p.nivelAlerta === "ROJO"
                  ? "#b91c1c"
                  : p.nivelAlerta === "AMARILLO"
                    ? "#b45309"
                    : "#15803d";
              return (
                <g key={p.id}>
                  <circle cx={cx} cy={cy} r={5.5} fill={color} stroke="white" strokeWidth={1.8}>
                    <title>{`${p.fullDate}: ${p.globalPct}% (${p.nivelAlerta})`}</title>
                  </circle>
                  <text
                    x={cx}
                    y={H - 4}
                    textAnchor="middle"
                    fontSize="10"
                    className="fill-muted-foreground"
                  >
                    {p.dateLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <table className="sr-only">
          <caption>Datos de evolución clínica de {seniorName}</caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Bienestar Global</th>
              <th scope="col">Riqueza Léxica</th>
              <th scope="col">Nivel de alerta</th>
            </tr>
          </thead>
          <tbody>
            {series.points.map((p) => (
              <tr key={`sr-${p.id}`}>
                <td>{p.fullDate}</td>
                <td>{p.globalPct}%</td>
                <td>{p.lexicalPct !== null ? `${p.lexicalPct}%` : "Sin dato"}</td>
                <td>{p.nivelAlerta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Life Story & Verbatim Memory Capsule (TapestryAI / Famileo style) */}
      <section className="rounded-3xl border bg-card p-5 shadow-sm space-y-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-foreground">
            <BookOpen className="size-4 text-primary" aria-hidden="true" />
            Cápsula de Historia de Vida & Frases Literales ({quotes.length})
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Recopilación automática de palabras literales y vivencias contadas por {seniorName} para
            reforzar continuidad emocional y compartir con su familia.
          </p>
        </div>

        {quotes.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Aún no hay frases textuales registradas en las llamadas completadas.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {quotes.slice(0, 6).map((q) => (
              <blockquote
                key={q.id}
                className="rounded-2xl border bg-secondary/35 p-3.5 text-xs space-y-1.5"
              >
                <p className="flex items-start gap-1.5 font-semibold italic text-foreground">
                  <MessageSquareQuote
                    className="mt-0.5 size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>«{q.quote}»</span>
                </p>
                {q.memoryHighlight && (
                  <p className="flex items-start gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] font-medium text-amber-950">
                    <Sparkles
                      className="mt-0.5 size-3 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Recuerdo:</strong> {q.memoryHighlight}
                    </span>
                  </p>
                )}
                {q.motivosClinicos.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {q.motivosClinicos.map((slug) => (
                      <span
                        key={slug}
                        className="rounded-full bg-background px-2 py-0.5 text-[11px] font-bold text-foreground/80 border"
                      >
                        #{slug}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11px] font-bold text-muted-foreground">
                  {q.dateLabel} · Nivel {q.alertLevel}
                </p>
              </blockquote>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
