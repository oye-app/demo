import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Brain, ChevronDown, History } from "lucide-react";
import { Screen, btn } from "@/components/oye";
import { AlertTimeline } from "@/components/alert-timeline";
import { PersonGate } from "@/components/person-context";
import { personSearch, usePerson } from "@/lib/people";
import { useMe } from "@/lib/auth";
import { MOOD, NEED, STATUS, fmtTime, lonelyLabel, useAlerts, type Alert } from "@/lib/alerts";
import { personDisplayName } from "@/lib/person-presentation";
import { PersonAvatar } from "@/components/person-avatar";
import { useAllCallLogs, type CallLogRow } from "@/lib/call-logs";
import { SituationReportCard } from "@/components/situation-report";
import { useDeviceMode } from "@/lib/device-mode";

export const Route = createFileRoute("/_authenticated/historial")({
  validateSearch: personSearch,
  head: () => ({
    meta: [
      { title: "Historial de llamadas · OYE" },
      {
        name: "description",
        content: "Todas las llamadas de OYE, con su duración y lo que la IA entendió en cada una.",
      },
      { property: "og:title", content: "Historial de llamadas · OYE" },
      { property: "og:description", content: "Cada llamada, con su detalle." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryEntry,
});

function HistoryEntry() {
  const { profile } = useMe();
  const { sid } = usePerson();
  if (profile.persona === "voluntario" && !sid) return <HistoryPage />;
  return (
    <PersonGate privateData={profile.persona !== "voluntario"}>
      <HistoryPage />
    </PersonGate>
  );
}

function formatSec(sec?: number | null): string {
  if (!sec || sec <= 0) return "En curso";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} s`;
  if (s === 0) return `${m} min`;
  return `${m} min ${s} s`;
}

function HistoryPage() {
  const { isDesktop } = useDeviceMode();
  const { profile, user } = useMe();
  const isVolunteer = profile.persona === "voluntario";
  const { data: alerts = [], isLoading: loadingAlerts, error: alertsError } = useAlerts();
  const { sid, person } = usePerson();
  const { data: callLogs = [], isLoading: loadingLogs } = useAllCallLogs(sid, !isVolunteer);
  const [openId, setOpenId] = useState<string>("");
  const autoOpenedRef = useRef(false);

  const title = isVolunteer ? "Mis visitas" : `Llamadas a ${personDisplayName(person?.name ?? "")}`;

  const legacyList = alerts.filter(
    (a) => (!sid || a.senior_id === sid) && (!isVolunteer || a.volunteer_id === user.id),
  );
  const firstCallLogId = callLogs[0]?.id;
  const firstLegacyId = legacyList[0]?.id;

  // Auto-open the most recent call log (or legacy item) once on initial load
  useEffect(() => {
    if (autoOpenedRef.current) return;
    if (firstCallLogId) {
      autoOpenedRef.current = true;
      setOpenId(firstCallLogId);
    } else if (!loadingLogs && firstLegacyId) {
      autoOpenedRef.current = true;
      setOpenId(firstLegacyId);
    }
  }, [firstCallLogId, firstLegacyId, loadingLogs]);

  const hasLogs = callLogs.length > 0;
  const isLoading = loadingLogs || loadingAlerts;

  if (isDesktop) {
    const selectedCall = hasLogs
      ? (callLogs.find((c) => c.id === openId) ?? callLogs[0] ?? null)
      : null;
    const selectedLegacy = !hasLogs
      ? (legacyList.find((a) => a.id === openId) ?? legacyList[0] ?? null)
      : null;

    return (
      <Screen title={title}>
        <h1 className="sr-only">{title}</h1>

        {alertsError && !hasLogs ? (
          <div
            role="alert"
            className="rounded-3xl border border-destructive/30 bg-destructive/10 p-6 text-center text-sm font-semibold text-destructive"
          >
            No se pudo cargar el historial.
          </div>
        ) : isLoading && !hasLogs && !legacyList.length ? (
          <HistoryLoadingSkeleton isDesktop />
        ) : !hasLogs && !legacyList.length ? (
          <EmptyHistoryCard isVolunteer={isVolunteer} />
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 pb-6 lg:grid-cols-[380px_1fr]">
            <aside className="max-h-[78vh] space-y-1.5 overflow-y-auto rounded-3xl border bg-card p-2 shadow-card">
              <h2 className="px-3 pt-2 pb-1 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                {hasLogs
                  ? `Registro de llamadas (${callLogs.length})`
                  : `Historial (${legacyList.length})`}
              </h2>
              {hasLogs
                ? callLogs.map((log) => (
                    <CallLogRowCard
                      key={log.id}
                      log={log}
                      personName={personDisplayName(person?.name ?? log.nombre ?? "Mayor")}
                      open={selectedCall?.id === log.id}
                      compactMaster
                      onToggle={() => setOpenId(log.id)}
                    />
                  ))
                : legacyList.map((a) => (
                    <LegacyCallRow
                      key={a.id}
                      visit={isVolunteer}
                      a={a}
                      open={selectedLegacy?.id === a.id}
                      compactMaster
                      onToggle={() => setOpenId(a.id)}
                    />
                  ))}
            </aside>

            <section className="min-w-0">
              {selectedCall ? (
                <CallLogDetailPanel log={selectedCall} />
              ) : selectedLegacy ? (
                <LegacyCallRow visit={isVolunteer} a={selectedLegacy} open onToggle={() => {}} />
              ) : null}
            </section>
          </div>
        )}
      </Screen>
    );
  }

  return (
    <Screen title={title}>
      <h1 className="sr-only">{title}</h1>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-4">
        {alertsError && !hasLogs ? (
          <div
            role="alert"
            className="rounded-3xl border border-destructive/30 bg-destructive/10 p-5 text-center text-sm font-semibold text-destructive"
          >
            No se pudo cargar el historial.
          </div>
        ) : isLoading && !hasLogs && !legacyList.length ? (
          <HistoryLoadingSkeleton isDesktop={false} />
        ) : !hasLogs && !legacyList.length ? (
          <EmptyHistoryCard isVolunteer={isVolunteer} />
        ) : (
          <>
            {callLogs.map((log) => (
              <CallLogRowCard
                key={log.id}
                log={log}
                personName={personDisplayName(person?.name ?? log.nombre ?? "Mayor")}
                open={openId === log.id}
                onToggle={() => setOpenId(openId === log.id ? "" : log.id)}
              />
            ))}

            {!hasLogs &&
              legacyList.map((a) => (
                <LegacyCallRow
                  key={a.id}
                  visit={isVolunteer}
                  a={a}
                  open={openId === a.id}
                  onToggle={() => setOpenId(openId === a.id ? "" : a.id)}
                />
              ))}
          </>
        )}
      </div>
    </Screen>
  );
}

function CallLogDetailPanel({ log }: { log: CallLogRow }) {
  return (
    <div className="space-y-4">
      {log.status !== "completada" && <h2 className="sr-only">Detalle de la llamada</h2>}
      <SituationReportCard log={log} variant="family-summary" />
      {log.status === "completada" && <SituationReportCard log={log} variant="clinical-only" />}
    </div>
  );
}

function HistoryLoadingSkeleton({ isDesktop }: { isDesktop: boolean }) {
  if (isDesktop) {
    return (
      <div
        role="status"
        aria-label="Cargando historial"
        className="grid grid-cols-1 items-start gap-6 pb-6 lg:grid-cols-[380px_1fr]"
      >
        <span className="sr-only">Cargando historial…</span>
        <div className="space-y-2.5 rounded-3xl border bg-card p-3 shadow-card">
          <div className="mx-2 my-1.5 h-3 w-36 max-w-full rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-2xl p-3">
              <div className="size-10 shrink-0 rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-32 max-w-full rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
                <div className="h-3 w-48 max-w-full rounded-full bg-muted/80 animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4 rounded-3xl border bg-card p-6 shadow-card">
          <div className="h-5 w-44 max-w-full rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="h-16 w-full rounded-2xl bg-muted/70 animate-pulse motion-reduce:animate-none" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 rounded-2xl bg-muted/60 animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div role="status" aria-label="Cargando historial" className="space-y-3">
      <span className="sr-only">Cargando historial…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-3xl border bg-card p-4 shadow-card">
          <div className="size-10 shrink-0 rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-36 max-w-full rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-52 max-w-full rounded-full bg-muted/80 animate-pulse motion-reduce:animate-none" />
            <div className="h-2.5 w-28 max-w-full rounded-full bg-muted/60 animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyHistoryCard({ isVolunteer }: { isVolunteer: boolean }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl border bg-card p-7 text-center shadow-card">
      <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
        <History className="size-6" aria-hidden="true" />
      </div>
      <h2 className="text-base font-extrabold text-foreground">
        {isVolunteer ? "Todavía no hay visitas" : "Todavía no hay llamadas registradas"}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {isVolunteer
          ? "Cuando realices o registres una visita de acompañamiento, aparecerá aquí con su resumen."
          : "Cuando OYE complete una llamada de acompañamiento, verás aquí su resumen, duración y valoración."}
      </p>
    </div>
  );
}

function CallLogRowCard({
  log,
  personName,
  open,
  compactMaster = false,
  onToggle,
}: {
  log: CallLogRow;
  personName: string;
  open: boolean;
  compactMaster?: boolean;
  onToggle: () => void;
}) {
  const d = new Date(log.created_at);
  const day = d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

  const alertBadge =
    log.nivel_alerta === "ROJO"
      ? "bg-destructive text-destructive-foreground"
      : log.nivel_alerta === "AMARILLO"
        ? "border border-amber-300 bg-amber-50 text-amber-800"
        : log.nivel_alerta === "VERDE"
          ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
          : "bg-muted text-muted-foreground";

  const pct = log.global_pct ?? log.report?.global_pct;
  const subtitleText =
    log.report?.home_headline ||
    log.motivo ||
    (log.status === "completada"
      ? "Llamada completada con informe"
      : log.status.replace(/_/g, " "));

  return (
    <article
      className={`overflow-hidden rounded-2xl transition-colors ${
        compactMaster
          ? open
            ? "border border-primary/40 bg-primary/8"
            : "border border-transparent hover:bg-secondary/50"
          : "rounded-3xl bg-card shadow-card"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={compactMaster ? open : undefined}
        aria-expanded={compactMaster ? undefined : open}
        aria-controls={!compactMaster && open ? `call-log-panel-${log.id}` : undefined}
        className="tap flex w-full items-center gap-3 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <PersonAvatar id={log.person_id} name={personName} small />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5 font-bold">
            <span className="truncate">{personName}</span>
            {log.nivel_alerta && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tabular-nums ${alertBadge}`}
              >
                {log.nivel_alerta}
              </span>
            )}
            {pct != null && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-primary">
                {pct}% Bienestar
              </span>
            )}
            {log.status !== "completada" && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-secondary-foreground">
                {log.status.replace(/_/g, " ")}
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-xs font-medium text-foreground/85">
            {subtitleText}
          </span>
          <span className="mt-0.5 block text-[11px] capitalize tabular-nums text-muted-foreground">
            {day} · {time} · {formatSec(log.duracion_seg)}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {!compactMaster && open && (
        <div id={`call-log-panel-${log.id}`} className="animate-rise border-t p-3 pt-3">
          <CallLogDetailPanel log={log} />
        </div>
      )}
    </article>
  );
}

function LegacyCallRow({
  a,
  open,
  onToggle,
  visit = false,
  compactMaster = false,
}: {
  a: Alert;
  visit?: boolean;
  open: boolean;
  compactMaster?: boolean;
  onToggle: () => void;
}) {
  const m = MOOD[a.mood as keyof typeof MOOD] ?? MOOD.bien;
  const d = new Date(a.created_at);
  const day = d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  return (
    <article
      className={`overflow-hidden rounded-2xl transition-colors ${
        compactMaster
          ? open
            ? "border border-primary/40 bg-primary/8"
            : "border border-transparent hover:bg-secondary/50"
          : "rounded-3xl bg-card shadow-card"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={compactMaster ? open : undefined}
        aria-expanded={compactMaster ? undefined : open}
        aria-controls={!compactMaster && open ? `legacy-call-panel-${a.id}` : undefined}
        className="tap flex w-full items-center gap-3 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <PersonAvatar id={a.senior_id} name={a.senior_name} small />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">
            {personDisplayName(a.senior_name)} ·{" "}
            {visit ? STATUS[a.status as keyof typeof STATUS] : m.label}
          </span>
          <span className="block text-xs capitalize tabular-nums text-muted-foreground">
            {day} · {fmtTime(a.created_at)} ·{" "}
            {visit
              ? a.visited_at
                ? `Visita · ${fmtTime(a.visited_at)}`
                : "Visita en curso"
              : a.is_simulated
                ? `${a.duration_min ?? "—"} min estimados · Demo`
                : `${a.duration_min ?? "—"} min`}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {!compactMaster && open && (
        <div
          id={`legacy-call-panel-${a.id}`}
          className="animate-rise space-y-3 border-t px-4 pt-3 pb-4"
        >
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground">
              {NEED[a.need as keyof typeof NEED]}
            </span>
            {a.loneliness_score != null && (
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold tabular-nums">
                {lonelyLabel(a.loneliness_score)} · {a.loneliness_score}/9
              </span>
            )}
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold">
              {STATUS[a.status as keyof typeof STATUS]}
            </span>
          </div>
          {visit && a.senior_id && (
            <Link to="/" search={{ sid: a.senior_id, aid: a.id }} className={btn("ghost", "sm")}>
              Abrir visita
            </Link>
          )}
          <p className="text-sm leading-snug">{a.summary}</p>
          {a.memory_note && (
            <p className="flex gap-2 rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
              <Brain className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {a.memory_note}
            </p>
          )}
          {a.signals.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {a.signals.map((s) => (
                <li key={s} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                  {s}
                </li>
              ))}
            </ul>
          )}
          {a.status !== "closed" && <AlertTimeline a={a} />}
          {a.visit_note && (
            <p className="rounded-xl bg-success/10 p-2.5 text-sm font-semibold">
              {a.volunteer_name}: «{a.visit_note}»
            </p>
          )}
        </div>
      )}
    </article>
  );
}
