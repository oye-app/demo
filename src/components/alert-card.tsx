import { useState } from "react";
import { ChevronDown, KeyRound, Phone, ShieldAlert } from "lucide-react";
import { AlertTimeline } from "./alert-timeline";
import {
  ESCALATE_ONG_MIN,
  MOOD,
  NEED,
  STATUS,
  escalation,
  minutesWaiting,
  timeAgo,
  type Alert,
} from "@/lib/alerts";
import { personDisplayName } from "@/lib/person-presentation";
import { PersonAvatar } from "./person-avatar";

function extractKeyHolder(a: Alert): { label: string; tel: string } | null {
  const candidates = [a.memory_note, ...(a.signals ?? [])].filter(Boolean);
  for (const text of candidates) {
    const m = text.match(/Llave:\s*([^·(\n]+)(?:\(([^)]+)\))?/i);
    if (m) {
      const name = (m[1] || "").trim();
      const telRaw = (m[2] || "").replace(/[^\d+]/g, "");
      if (name || telRaw) {
        return { label: name || "Contacto con llave", tel: telRaw };
      }
    }
  }
  return null;
}

function KeyHolderRow({ keyHolder }: { keyHolder: { label: string; tel: string } }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
      <span className="flex min-w-0 items-center gap-1.5 font-bold text-foreground">
        <KeyRound className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">Llave: {keyHolder.label}</span>
      </span>
      {keyHolder.tel && (
        <a
          href={`tel:${keyHolder.tel}`}
          className="tap inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-2.5 py-1 font-bold text-primary-foreground"
        >
          <Phone className="size-3" aria-hidden="true" /> Llamar
        </a>
      )}
    </div>
  );
}

export function AlertCard({
  a,
  actions,
  showTranscript = true,
}: {
  a: Alert;
  actions?: React.ReactNode;
  showTranscript?: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const m = MOOD[a.mood as keyof typeof MOOD] ?? MOOD.bien;
  const needLabel = NEED[a.need as keyof typeof NEED] ?? "";
  const detailsPanelId = `alert-details-${a.id}`;
  const keyHolder = extractKeyHolder(a);
  const isRedAlert = (a as Alert & { nivel_alerta?: string }).nivel_alerta === "ROJO";
  const isUrgentMoodVisit =
    a.mood === "bajo" &&
    (a.need === "visita" || a.signals?.some((s) => /ROJO|urgencia/i.test(s))) &&
    a.status !== "closed" &&
    a.status !== "visited";
  const showSafetyBanner = isRedAlert || isUrgentMoodVisit;
  const isUrgent =
    showSafetyBanner ||
    (a.status === "open" &&
      (a.mood === "no_contesta" || minutesWaiting(a.created_at) >= ESCALATE_ONG_MIN));
  const esc = escalation(a);
  const showKeyHolderImmediately =
    Boolean(keyHolder) &&
    !showSafetyBanner &&
    (a.status === "accepted" ||
      a.status === "arrived" ||
      (a.status === "open" && (a.mood === "no_contesta" || esc.level > 0)));
  const showEscalationBanner = esc.level > 0 && Boolean(esc.label || esc.next);
  const hasSecondaryDetails =
    (Boolean(keyHolder) && !showSafetyBanner && !showKeyHolderImmediately) ||
    a.signals.length > 0 ||
    (!showEscalationBanner && Boolean(esc.label || esc.next)) ||
    Boolean(a.family_notified) ||
    a.status !== "closed" ||
    (showTranscript && a.transcript.length > 0);

  return (
    <article className="animate-rise rounded-3xl border bg-card p-5 shadow-card space-y-3">
      {/* 1. Top row: Avatar, Name, Urgency/Need pill, Neighborhood/time ago */}
      <div className="flex items-start gap-3">
        <PersonAvatar id={a.senior_id} name={a.senior_name} small />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className={`size-2.5 shrink-0 rounded-full ${m.dot}`} aria-hidden="true" />
              <span className="sr-only">{m.label}</span>
              <h3 className="truncate text-lg font-extrabold text-foreground">
                {personDisplayName(a.senior_name)}
              </h3>
            </div>
            <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
              {a.neighborhood ? `${a.neighborhood} · ` : ""}
              {timeAgo(a.created_at)}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {isUrgent && (
              <span className="rounded-full bg-destructive px-2.5 py-0.5 text-xs font-bold text-destructive-foreground">
                Urgente
              </span>
            )}
            {needLabel && (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                {needLabel}
              </span>
            )}
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
              {STATUS[a.status as keyof typeof STATUS]}
              {a.volunteer_name ? ` · ${a.volunteer_name}` : ""}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Clear situation summary (never clamp urgent open/no-answer notes; show full when expanded) */}
      {(a.summary || a.memory_note) && (
        <div className="space-y-1">
          {a.summary && (
            <p
              className={`${isUrgent || detailsOpen ? "" : "line-clamp-2 "}text-[0.95rem] leading-snug text-foreground`}
            >
              {a.summary}
            </p>
          )}
          {a.memory_note && (
            <p
              className={`${isUrgent || detailsOpen ? "" : "line-clamp-2 "}text-xs leading-snug text-muted-foreground`}
            >
              {a.memory_note}
            </p>
          )}
        </div>
      )}

      {a.visit_note && (
        <p className="rounded-xl bg-success/10 p-2.5 text-sm font-semibold text-foreground">
          {a.volunteer_name}: «{a.visit_note}»
        </p>
      )}

      {/* 3. SafetyEmergencyBanner immediately when urgent/red */}
      {showSafetyBanner && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-destructive bg-destructive/15 p-3 text-xs text-foreground"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="font-black uppercase tracking-wide text-destructive">
                Protocolo de seguridad prioritaria
              </p>
              <p className="leading-snug text-foreground">
                Aviso orientativo de acompañamiento (no es un diagnóstico médico). Si existe riesgo
                vital, caída o crisis emocional, contacta con emergencias o con la persona con
                llave:
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-1 rounded-xl bg-destructive px-2.5 py-1 font-extrabold text-destructive-foreground hover:bg-destructive/90"
                >
                  <Phone className="size-3" aria-hidden="true" /> 112 · Emergencias
                </a>
                <a
                  href="tel:024"
                  className="inline-flex items-center gap-1 rounded-xl border border-destructive bg-background px-2.5 py-1 font-extrabold text-destructive hover:bg-destructive/10"
                >
                  <Phone className="size-3" aria-hidden="true" /> 024 · Conducta suicida
                </a>
                {keyHolder?.tel ? (
                  <a
                    href={`tel:${keyHolder.tel}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1 font-bold text-primary-foreground hover:bg-primary/90"
                  >
                    <KeyRound className="size-3" aria-hidden="true" /> Llave: {keyHolder.label}
                  </a>
                ) : keyHolder ? (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background/90 px-2.5 py-1 font-bold text-foreground">
                    <KeyRound className="size-3 text-primary" aria-hidden="true" /> Llave:{" "}
                    {keyHolder.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background/90 px-2.5 py-1 font-semibold text-muted-foreground">
                    <KeyRound className="size-3 text-primary" aria-hidden="true" /> O contacto con
                    llave
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Keep keyHolder and urgent SLA escalation visible immediately when needed */}
      {showKeyHolderImmediately && keyHolder && <KeyHolderRow keyHolder={keyHolder} />}

      {showEscalationBanner && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs font-semibold text-destructive"
        >
          {esc.label}
          {esc.label && esc.next ? " · " : ""}
          {esc.next && <span className="font-normal">Si nadie va: {esc.next}</span>}
          {a.family_notified ? " · Familia avisada" : ""}
        </p>
      )}

      {/* 4. Prominent actions right before secondary history */}
      {actions && <div>{actions}</div>}

      {/* 5. Collapsible accordion for keyHolder, signals, escalation, timeline & transcript */}
      {hasSecondaryDetails && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setDetailsOpen((prev) => !prev)}
            aria-expanded={detailsOpen}
            aria-controls={detailsPanelId}
            className="tap flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border bg-muted/40 px-3.5 py-2 text-left text-xs font-bold text-primary transition-colors hover:bg-muted/70"
          >
            <span>Ver contacto con llave, evolución y llamada</span>
            <ChevronDown
              className={`size-4 shrink-0 transition-transform ${detailsOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          {detailsOpen && (
            <div id={detailsPanelId} className="mt-3 space-y-3 border-t pt-3">
              {keyHolder && !showSafetyBanner && !showKeyHolderImmediately && (
                <KeyHolderRow keyHolder={keyHolder} />
              )}

              {a.signals.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {a.signals.map((s) => (
                    <li
                      key={s}
                      className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground"
                    >
                      {s}
                    </li>
                  ))}
                </ul>
              )}

              {!showEscalationBanner && (esc.label || esc.next || a.family_notified) && (
                <p className="rounded-xl bg-muted p-2.5 text-xs font-semibold text-muted-foreground">
                  {esc.label}
                  {esc.label && esc.next ? " · " : ""}
                  {esc.next && <span className="font-normal">Si nadie va: {esc.next}</span>}
                  {(esc.label || esc.next) && a.family_notified ? " · " : ""}
                  {a.family_notified ? "Familia avisada" : ""}
                </p>
              )}

              {a.status !== "closed" && <AlertTimeline a={a} />}

              {showTranscript && a.transcript.length > 0 && (
                <ol className="space-y-1.5 rounded-2xl bg-muted p-3 text-sm">
                  {a.transcript.map((l, i) => (
                    <li key={i}>
                      <strong className={l.who === "oye" ? "text-primary" : "text-foreground"}>
                        {l.who === "oye" ? "OYE" : personDisplayName(a.senior_name)}:
                      </strong>{" "}
                      {l.text}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
