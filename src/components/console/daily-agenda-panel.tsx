import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { computeTodayScheduleCoverage, type ConsoleCensusRow } from "@/lib/console";

type WatchdogSummary = {
  stuck_calls_found: number;
  stuck_calls_healed: number;
  sla_warning_30m: number;
  sla_critical_60m: number;
  no_answer_retry_candidates: number;
  quiet_hours_blocked: boolean;
};

export function DailyAgendaPanel({
  census,
  onInspect,
}: {
  census: ConsoleCensusRow[];
  onInspect: (seniorId: string) => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const agenda = computeTodayScheduleCoverage(census);
  const [bucketFilter, setBucketFilter] = useState<
    "all" | "missed_or_overdue" | "pending_today" | "completed_today" | "paused"
  >("all");
  const [watchdogBusy, setWatchdogBusy] = useState(false);
  const [watchdogSummary, setWatchdogSummary] = useState<WatchdogSummary | null>(null);

  async function runSlaWatchdog() {
    setWatchdogBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        toast.error("Debes iniciar sesión como operador para ejecutar la vigilancia SLA.");
        return;
      }
      const supabaseUrl =
        (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
        "https://lkbplpptjkajtyvcdier.supabase.co";
      const anon = import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      if (anon) headers["apikey"] = anon;

      const res = await fetch(`${supabaseUrl}/functions/v1/sla-watchdog`, {
        method: "POST",
        headers,
        body: JSON.stringify({ heal_stuck_calls: true, dispatch_retries: false }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as WatchdogSummary;
      setWatchdogSummary(data);
      await qc.invalidateQueries({ queryKey: ["console"] });
      toast.success(
        data.stuck_calls_healed > 0
          ? `Watchdog SLA: ${data.stuck_calls_healed} llamada(s) recuperadas`
          : "Watchdog SLA ejecutado · Sin llamadas colgadas",
      );
    } catch {
      toast.error("No se pudo ejecutar el Watchdog SLA");
    } finally {
      setWatchdogBusy(false);
    }
  }

  const badgeStyle = {
    completed_today: "bg-emerald-100 text-emerald-900",
    missed_or_overdue: "bg-destructive/15 text-destructive",
    pending_today: "bg-primary/15 text-primary",
    paused: "bg-muted text-foreground/80",
  } as const;

  const badgeLabel = {
    completed_today: "Llamada hoy OK",
    missed_or_overdue: "Atención / Retraso",
    pending_today: "Pendiente hoy",
    paused: "En pausa",
  } as const;

  const visibleEntries =
    bucketFilter === "all"
      ? agenda.entries
      : agenda.entries.filter((entry) => entry.bucket === bucketFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-black text-foreground">
            Monitor de Agenda Diaria · {agenda.madridDateKey}
          </h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            Control horario (Madrid, hora actual {String(agenda.madridHour).padStart(2, "0")}:00 h)
            para garantizar cero puntos ciegos diarios.
          </p>
        </div>

        <button
          type="button"
          disabled={watchdogBusy}
          onClick={() => void runSlaWatchdog()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-card px-3.5 py-2 text-xs font-bold text-foreground shadow-xs hover:bg-secondary disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
        >
          {watchdogBusy ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
          )}
          Auditar &amp; Sanear SLA
        </button>
      </div>

      {watchdogSummary && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs tabular-nums">
          <span className="font-bold text-primary">Watchdog SLA activo:</span>
          <span>
            Colgadas saneadas: <strong>{watchdogSummary.stuck_calls_healed}</strong>
          </span>
          <span>
            · SLA &gt;30m: <strong>{watchdogSummary.sla_warning_30m}</strong>
          </span>
          <span>
            · SLA &gt;60m: <strong>{watchdogSummary.sla_critical_60m}</strong>
          </span>
          <span>
            · Rellamadas elegibles: <strong>{watchdogSummary.no_answer_retry_candidates}</strong>
          </span>
          {watchdogSummary.quiet_hours_blocked && (
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold">
              Horario silencio nocturno activo
            </span>
          )}
        </div>
      )}

      <div
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 text-xs"
        role="group"
        aria-label="Filtrar agenda por estado"
      >
        <button
          type="button"
          aria-pressed={bucketFilter === "missed_or_overdue"}
          onClick={() =>
            setBucketFilter((prev) => (prev === "missed_or_overdue" ? "all" : "missed_or_overdue"))
          }
          className={`rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            bucketFilter === "missed_or_overdue"
              ? "border-destructive bg-destructive/15 ring-1 ring-destructive/40"
              : "border-destructive/30 bg-destructive/10 hover:bg-destructive/15"
          }`}
        >
          <span className="flex items-center gap-1.5 font-bold text-destructive">
            <AlertCircle className="size-4" aria-hidden="true" /> Incidencia / Vencidas
          </span>
          <p className="mt-1.5 text-3xl font-black tabular-nums text-destructive">
            {agenda.overdueCount}
          </p>
        </button>
        <button
          type="button"
          aria-pressed={bucketFilter === "pending_today"}
          onClick={() =>
            setBucketFilter((prev) => (prev === "pending_today" ? "all" : "pending_today"))
          }
          className={`rounded-2xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            bucketFilter === "pending_today"
              ? "border-primary bg-primary/10 ring-1 ring-primary/30"
              : "bg-card hover:bg-secondary/40"
          }`}
        >
          <span className="flex items-center gap-1.5 font-bold text-primary">
            <Clock className="size-4" aria-hidden="true" /> Pendientes hoy
          </span>
          <p className="mt-1.5 text-3xl font-black tabular-nums text-primary">
            {agenda.pendingCount}
          </p>
        </button>
        <button
          type="button"
          aria-pressed={bucketFilter === "completed_today"}
          onClick={() =>
            setBucketFilter((prev) => (prev === "completed_today" ? "all" : "completed_today"))
          }
          className={`rounded-2xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            bucketFilter === "completed_today"
              ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-400"
              : "bg-card hover:bg-secondary/40"
          }`}
        >
          <span className="flex items-center gap-1.5 font-bold text-emerald-800">
            <CheckCircle2 className="size-4" aria-hidden="true" /> Completadas hoy
          </span>
          <p className="mt-1.5 text-3xl font-black tabular-nums text-emerald-800">
            {agenda.completedCount}
          </p>
        </button>
        <button
          type="button"
          aria-pressed={bucketFilter === "paused"}
          onClick={() => setBucketFilter((prev) => (prev === "paused" ? "all" : "paused"))}
          className={`rounded-2xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            bucketFilter === "paused"
              ? "border-primary bg-secondary ring-1 ring-primary/30"
              : "bg-card hover:bg-secondary/40"
          }`}
        >
          <span className="flex items-center gap-1.5 font-bold text-muted-foreground">
            <PauseCircle className="size-4" aria-hidden="true" /> En pausa / Vacaciones
          </span>
          <p className="mt-1.5 text-3xl font-black tabular-nums text-foreground">
            {agenda.pausedCount}
          </p>
        </button>
      </div>

      {bucketFilter !== "all" && (
        <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2 text-xs">
          <span className="font-semibold text-foreground">
            Mostrando: <strong>{badgeLabel[bucketFilter]}</strong> ({visibleEntries.length})
          </span>
          <button
            type="button"
            onClick={() => setBucketFilter("all")}
            className="min-h-8 rounded-lg px-2.5 font-bold text-primary hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Ver todas
          </button>
        </div>
      )}

      {/* Mobile stacked agenda cards */}
      <div className="space-y-2.5 md:hidden">
        {visibleEntries.length === 0 ? (
          <p className="rounded-3xl border bg-card p-6 text-center text-sm text-muted-foreground">
            No hay personas en este estado ahora mismo.
          </p>
        ) : (
          visibleEntries.map(({ row, bucket, scheduledHour, reason }) => (
            <article
              key={row.senior_id}
              className="space-y-2.5 rounded-3xl border bg-card p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">
                    {row.name}
                    {row.age ? `, ${row.age}` : ""}
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {row.neighborhood || "Chamberí"} ·{" "}
                    {bucket === "paused"
                      ? "Sin hora"
                      : `${String(scheduledHour).padStart(2, "0")}:00 h`}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeStyle[bucket]}`}
                >
                  {badgeLabel[bucket]}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{reason}</p>
              <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onInspect(row.senior_id)}
                  aria-label={`Expediente de ${row.name}`}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-secondary px-3 text-xs font-bold text-primary hover:bg-secondary/80"
                >
                  Expediente
                </button>
                <button
                  type="button"
                  onClick={() => void navigate({ to: "/llamada", search: { sid: row.senior_id } })}
                  aria-label={`Llamar a ${row.name}`}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                >
                  <PhoneCall className="size-3.5" aria-hidden="true" /> Llamar
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop tabular agenda */}
      <div
        role="region"
        tabIndex={0}
        aria-label="Agenda diaria de llamadas"
        className="hidden overflow-x-auto rounded-3xl border bg-card shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:block"
      >
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-secondary/70 text-[11px] font-bold uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3">
                Persona
              </th>
              <th scope="col" className="px-3 py-3">
                Barrio
              </th>
              <th scope="col" className="px-3 py-3">
                Hora prevista
              </th>
              <th scope="col" className="px-3 py-3">
                Estado del día
              </th>
              <th scope="col" className="px-3 py-3">
                Detalle
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibleEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No hay personas en este estado ahora mismo.
                </td>
              </tr>
            ) : (
              visibleEntries.map(({ row, bucket, scheduledHour, reason }) => (
                <tr key={row.senior_id} className="hover:bg-secondary/35">
                  <td className="px-4 py-3 font-bold">
                    {row.name}
                    {row.age ? `, ${row.age}` : ""}
                  </td>
                  <td className="px-3 py-3">{row.neighborhood || "Chamberí"}</td>
                  <td className="px-3 py-3 font-mono font-bold tabular-nums">
                    {bucket === "paused" ? "—" : `${String(scheduledHour).padStart(2, "0")}:00 h`}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeStyle[bucket]}`}
                    >
                      {badgeLabel[bucket]}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">{reason}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspect(row.senior_id)}
                        aria-label={`Expediente de ${row.name}`}
                        className="inline-flex min-h-9 items-center rounded-xl bg-secondary px-3 py-1.5 text-xs font-bold text-primary hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Expediente
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void navigate({ to: "/llamada", search: { sid: row.senior_id } })
                        }
                        aria-label={`Llamar a ${row.name}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <PhoneCall className="size-3.5" aria-hidden="true" /> Llamar
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
