import { useState } from "react";
import { ChevronDown, KeyRound, Phone, ShieldAlert } from "lucide-react";
import { AlertTimeline } from "./alert-timeline";
import { MOOD, NEED, STATUS, escalation, timeAgo, type Alert } from "@/lib/alerts";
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

export function AlertCard({ a, actions, showTranscript = true }: { a: Alert; actions?: React.ReactNode; showTranscript?: boolean }) {
  const [open, setOpen] = useState(false);
  const m = MOOD[a.mood as keyof typeof MOOD] ?? MOOD.bien;
  const needLabel = NEED[a.need as keyof typeof NEED] ?? "";
  const transcriptPanelId = `alert-transcript-${a.id}`;
  const keyHolder = extractKeyHolder(a);
  const isRedAlert = (a as Alert & { nivel_alerta?: string }).nivel_alerta === "ROJO";
  const isUrgentMoodVisit =
    a.mood === "bajo" &&
    (a.need === "visita" || a.signals?.some((s) => /ROJO|urgencia/i.test(s))) &&
    a.status !== "closed" &&
    a.status !== "visited";
  const showSafetyBanner = isRedAlert || isUrgentMoodVisit;

  return (
    <article className="animate-rise rounded-3xl bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <PersonAvatar id={a.senior_id} name={a.senior_name} small />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`size-2.5 shrink-0 rounded-full ${m.dot}`} aria-hidden="true" />
            <span className="sr-only">{m.label}</span>
            <h3 className="truncate text-lg font-extrabold">{personDisplayName(a.senior_name)}</h3>
          </div>
          {needLabel && <p className="text-sm font-semibold text-primary">{needLabel}</p>}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.created_at)}</span>
      </div>
      {a.summary && <p className="mt-2 text-[0.95rem] leading-snug text-foreground">{a.summary}</p>}
      {a.memory_note && <p className="mt-1.5 text-sm text-muted-foreground">{a.memory_note}</p>}
      {showSafetyBanner && (
        <div
          role="alert"
          className="mt-3 rounded-2xl border-2 border-destructive bg-destructive/15 p-3 text-xs text-foreground"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="font-black uppercase tracking-wide text-destructive">
                Protocolo de seguridad prioritaria
              </p>
              <p className="leading-snug text-foreground">
                Aviso orientativo de acompañamiento (no es un diagnóstico médico). Si existe riesgo vital, caída o crisis emocional, contacta con emergencias o con la persona con llave:
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-1 rounded-xl bg-destructive px-2.5 py-1 font-extrabold text-destructive-foreground hover:bg-destructive/90"
                >
                  <Phone className="size-3" /> 112 · Emergencias
                </a>
                <a
                  href="tel:024"
                  className="inline-flex items-center gap-1 rounded-xl border border-destructive bg-background px-2.5 py-1 font-extrabold text-destructive hover:bg-destructive/10"
                >
                  <Phone className="size-3" /> 024 · Conducta suicida
                </a>
                {keyHolder?.tel ? (
                  <a
                    href={`tel:${keyHolder.tel}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1 font-bold text-primary-foreground hover:bg-primary/90"
                  >
                    <KeyRound className="size-3" /> Llave: {keyHolder.label}
                  </a>
                ) : keyHolder ? (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background/90 px-2.5 py-1 font-bold text-foreground">
                    <KeyRound className="size-3 text-primary" /> Llave: {keyHolder.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background/90 px-2.5 py-1 font-semibold text-muted-foreground">
                    <KeyRound className="size-3 text-primary" /> O contacto con llave
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {keyHolder && !showSafetyBanner && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
          <span className="flex items-center gap-1.5 font-bold text-foreground">
            <KeyRound className="size-3.5 shrink-0 text-primary" />
            Llave: {keyHolder.label}
          </span>
          {keyHolder.tel && (
            <a
              href={`tel:${keyHolder.tel}`}
              className="tap inline-flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1 font-bold text-primary-foreground"
            >
              <Phone className="size-3" /> Llamar
            </a>
          )}
        </div>
      )}
      {a.signals.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {a.signals.map((s) => <li key={s} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">{s}</li>)}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {STATUS[a.status as keyof typeof STATUS]}{a.volunteer_name ? ` · ${a.volunteer_name}` : ""}{a.family_notified ? " · Familia avisada" : ""}
      </p>
      {(() => { const e = escalation(a); return e.label || e.next ? (
        <p className={`mt-2 rounded-xl p-2.5 text-sm font-semibold ${e.level ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
          {e.label}{e.label && e.next ? " · " : ""}{e.next && <span className="font-normal">Si nadie va: {e.next}</span>}
        </p>) : null; })()}
      {a.visit_note && <p className="mt-2 rounded-xl bg-success/10 p-2.5 text-sm font-semibold">{a.volunteer_name}: «{a.visit_note}»</p>}
      {a.status !== "closed" && <AlertTimeline a={a} />}
      {actions && <div className="mt-4">{actions}</div>}
      {showTranscript && a.transcript.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={transcriptPanelId}
            className="mt-3 flex items-center gap-1 text-sm font-semibold text-primary"
          >
            {open ? "Ocultar llamada" : "Ver la llamada"} <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ol id={transcriptPanelId} className="mt-2 space-y-1.5 rounded-2xl bg-muted p-3 text-sm">
              {a.transcript.map((l, i) => (
                <li key={i}><strong className={l.who === "oye" ? "text-primary" : "text-foreground"}>{l.who === "oye" ? "OYE" : personDisplayName(a.senior_name)}:</strong> {l.text}</li>
              ))}
            </ol>
          )}
        </>
      )}
    </article>
  );
}
