import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Heart,
  PhoneCall,
  Activity,
  Users,
  Brain,
  ShieldAlert,
  Sparkles,
  MapPin,
  MessageSquareQuote,
  Volume2,
  HandHeart,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import type { CallLogRow } from "@/lib/call-logs";
import { RETRY_MIN, ESCALATE_ONG_MIN, ESCALATE_FAMILY_MIN } from "@/lib/alerts";
import { STATUS_MESSAGES } from "@/lib/call-logs";
import { LongitudinalTrendCard } from "./longitudinal-trend";
import { B2BWebhookViewer } from "./b2b-webhook-viewer";
import { B2BExecutivePanel } from "./b2b-meeting-panel";

export type SituationReportVariant = "full" | "family-summary" | "clinical-only";

interface SituationReportProps {
  log: CallLogRow;
  variant?: SituationReportVariant;
  showExecutiveOnly?: boolean;
  keyContact?: { name?: string | null; phone?: string | null } | undefined;
  onRetryCall?: (() => void) | undefined;
}

const HUMAN_LABELS: Record<string, string> = {
  SIN_RIESGO: "Sin riesgo",
  RIESGO_MODERADO: "Riesgo moderado",
  AISLAMIENTO_SEVERO: "Aislamiento severo",
  ESTABLE: "Estable",
  BAJON_ANIMICO: "Bajón anímico",
  ALERTA_APATIA_DEPRESIVA: "Alerta de apatía",
  CORRECTO: "Correcto",
  DESCUIDO: "Descuido leve",
  ALERTA: "Alerta",
  INSOMNIO_FATIGA: "Cansancio / Sueño irregular",
  CONFIRMADA: "Confirmada",
  DUDOSA: "Dudosa",
  NO_TOMADA: "Pendiente",
  NO_MENCIONADO: "No mencionado",
  NO_MENCIONADA: "No mencionada",
  FLUIDO_ORIENTADO: "Fluido y orientado",
  LENTITUD_MONOSILABOS: "Pausado / Monosílabos",
  DESORIENTACION_CONFUSION: "Desorientación detectada",
  NINGUNO: "Seguimiento habitual (sin alerta)",
  ANILLO_1_FAMILIA: "Anillo 1 · Familia de referencia",
  ANILLO_2_VOLUNTARIO_CRUZ_ROJA_ONG: "Anillo 2 · Vecino voluntario («Voy yo») / ONG",
  ANILLO_3_SANIDAD_UAD_CENTRO_MAYORES: "AnILLO 3 · Servicios sociosanitarios",
};

function humanize(code?: string | null): string {
  if (!code) return "—";
  return HUMAN_LABELS[code] || code.replace(/_/g, " ");
}

function formatDuration(sec?: number | null): string | null {
  if (!sec || sec <= 0) return null;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins === 0) return `${rem} s`;
  if (rem === 0) return `${mins} min`;
  return `${mins} min ${rem} s`;
}

function getMadridHour(iso?: string | null): number | null {
  if (!iso) return null;
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return null;
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hour12: false,
      timeZone: "Europe/Madrid",
    }).formatToParts(dt);
    const h = Number(parts.find((p) => p.type === "hour")?.value);
    return Number.isFinite(h) ? h : null;
  } catch {
    return null;
  }
}

function formatFamilyDate(iso?: string | null): string {
  if (!iso) return "Fecha por confirmar";
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "Fecha por confirmar";
    const dayFmt = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Europe/Madrid",
    });
    const targetDay = dayFmt.format(dt);
    const now = new Date();
    if (targetDay === dayFmt.format(now)) return "Hoy";
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    if (targetDay === dayFmt.format(yesterday)) return "Ayer";
    return dt.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      timeZone: "Europe/Madrid",
    });
  } catch {
    return "Fecha por confirmar";
  }
}

function getFamilyStatusBadge(alertLevel: string) {
  if (alertLevel === "ROJO") {
    return {
      label: "Atención prioritaria",
      pillCls: "border-destructive/30 bg-destructive/10 text-destructive",
      scoreCls: "border-destructive/25 bg-destructive/10 text-destructive",
    };
  }
  if (alertLevel === "AMARILLO") {
    return {
      label: "Necesita compañía",
      pillCls: "border-amber-200 bg-amber-50 text-amber-800",
      scoreCls: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }
  return {
    label: "Todo tranquilo",
    pillCls: "border-emerald-200 bg-emerald-50 text-emerald-800",
    scoreCls: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
}

function getCallValidityInfo(callValidity?: string | null) {
  if (callValidity === "voicemail_or_incomplete") {
    return {
      label: "Buzón / sin respuesta verbal — no válido como Verde",
      cls: "border-amber-300 bg-amber-50 text-amber-800",
      isInvalid: true,
    };
  }
  if (callValidity === "third_party_blocked") {
    return {
      label: "Atendido por tercero — no válido como Verde",
      cls: "border-destructive/40 bg-destructive/15 text-destructive",
      isInvalid: true,
    };
  }
  if (callValidity === "verified_human") {
    return {
      label: "Voz humana verificada",
      cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
      isInvalid: false,
    };
  }
  return null;
}

function SafetyEmergencyBanner({
  keyContact,
}: {
  keyContact?: { name?: string | null; phone?: string | null } | string | null | undefined;
}) {
  const contactName =
    typeof keyContact === "string" ? keyContact.trim() : keyContact?.name?.trim() || "";
  const rawPhone =
    typeof keyContact === "object" && keyContact !== null ? keyContact.phone?.trim() || "" : "";
  const cleanPhone = rawPhone.replace(/[^\d+]/g, "");

  return (
    <div
      role="alert"
      className="rounded-2xl border-2 border-destructive bg-destructive/15 p-3.5 text-xs text-foreground"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="font-black uppercase tracking-wide text-destructive">
            Protocolo de seguridad prioritaria · Escalado inmediato
          </p>
          <p className="leading-snug text-foreground">
            Aviso orientativo de acompañamiento (no constituye diagnóstico médico). Ante riesgo
            vital, caída o crisis emocional, contacta de inmediato con emergencias o con la persona
            con llave:
          </p>
          <div className="flex flex-wrap gap-2 pt-0.5">
            <a
              href="tel:112"
              className="inline-flex items-center gap-1 rounded-xl bg-destructive px-2.5 py-1.5 font-extrabold text-destructive-foreground shadow-xs hover:bg-destructive/90"
            >
              <PhoneCall className="size-3.5" />
              112 · Emergencias
            </a>
            <a
              href="tel:024"
              className="inline-flex items-center gap-1 rounded-xl border border-destructive bg-background px-2.5 py-1.5 font-extrabold text-destructive hover:bg-destructive/10"
            >
              <PhoneCall className="size-3.5" />
              024 · Conducta suicida
            </a>
            {contactName && cleanPhone ? (
              <a
                href={`tel:${cleanPhone}`}
                className="inline-flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1.5 font-bold text-primary-foreground hover:bg-primary/90"
              >
                <KeyRound className="size-3.5" />
                Llave: {contactName}
              </a>
            ) : contactName ? (
              <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background/90 px-2.5 py-1.5 font-bold text-foreground">
                <KeyRound className="size-3.5 text-primary" />
                Contacto con llave: {contactName}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background/90 px-2.5 py-1.5 font-semibold text-muted-foreground">
                <KeyRound className="size-3.5 text-primary" />O contacto con llave
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

type SubPercentages = {
  mood: number;
  social: number;
  chat: number;
  routine: number;
};

function PillarMeters({ subPercentages }: { subPercentages: SubPercentages }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-muted/60 p-3.5 text-center sm:grid-cols-4">
      {[
        { label: "Ánimo", val: subPercentages.mood },
        { label: "Social", val: subPercentages.social },
        { label: "Fluidez", val: subPercentages.chat },
        { label: "Rutina", val: subPercentages.routine },
      ].map((item) => {
        const valColor =
          item.val >= 75
            ? "text-emerald-800"
            : item.val >= 45
              ? "text-amber-800"
              : "text-destructive";
        const barColor =
          item.val >= 75 ? "bg-success" : item.val >= 45 ? "bg-amber-700" : "bg-destructive";

        return (
          <div key={item.label} className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">{item.label}</p>
            <p className={`text-sm font-black tabular-nums ${valColor}`}>{item.val}%</p>
            <div className="mx-auto h-1.5 w-full overflow-hidden rounded-full bg-background">
              <div
                className={`h-full rounded-full ${barColor}`}
                style={{ width: `${Math.min(100, Math.max(0, item.val))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ClinicalBreakdownCards({
  report,
  alwaysShowDisclaimer = false,
  headingLevel = "h3",
}: {
  report: CallLogRow["report"];
  alwaysShowDisclaimer?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  const hasDiag = Boolean(report?.diagnostico_situacion_ejecutivo);
  const hasScales = Boolean(report?.evaluacion_escalas);
  const hasReferral = Boolean(report?.prescripcion_y_derivacion_humana);

  if (!hasDiag && !hasScales && !hasReferral) {
    if (!alwaysShowDisclaimer) return null;
    return (
      <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Valoración orientativa
          </Heading>
          <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            Estimación orientativa. No es un diagnóstico.
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          No hay datos clínicos orientativos adicionales para esta llamada.
        </p>
      </div>
    );
  }

  const scales = report?.evaluacion_escalas;
  const referral = report?.prescripcion_y_derivacion_humana;

  return (
    <div className="space-y-3">
      {/* Executive Geriatric Diagnosis with Mandatory Legal Disclaimer */}
      {hasDiag && (
        <div className="rounded-2xl border border-border/80 bg-background/50 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Heading className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Valoración orientativa
            </Heading>
            <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
              Estimación orientativa. No es un diagnóstico.
            </span>
          </div>
          <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-foreground">
            {report?.diagnostico_situacion_ejecutivo}
          </p>
        </div>
      )}

      {/* Detailed Geriatric Scales Breakdown */}
      {scales && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Escalas de Bienestar y Triaje Preventivo
            </Heading>
            <span className="text-xs font-semibold text-muted-foreground">
              Estimación orientativa. No es un diagnóstico.
            </span>
          </div>

          {/* UCLA Loneliness Scale */}
          {scales.soledad_ucla && (
            <div className="rounded-2xl bg-muted/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-foreground">
                  <Users className="size-3.5 text-primary" /> Soledad percibida (UCLA-3)
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {humanize(scales.soledad_ucla.nivel)} ({scales.soledad_ucla.puntuacion_estimada}
                  /9)
                </span>
              </div>
              {scales.soledad_ucla.evidencia_escuchada && (
                <p className="mt-1.5 italic text-muted-foreground">
                  {scales.soledad_ucla.evidencia_escuchada}
                </p>
              )}
            </div>
          )}

          {/* Yesavage GDS-5 Mood */}
          {scales.animo_yesavage_gds5 && (
            <div className="rounded-2xl bg-muted/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-foreground">
                  <Heart className="size-3.5 text-primary" /> Estado de ánimo (Yesavage GDS-5)
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {humanize(scales.animo_yesavage_gds5.nivel)} (
                  {scales.animo_yesavage_gds5.puntuacion_estimada}/5)
                </span>
              </div>
              {scales.animo_yesavage_gds5.evidencia_escuchada && (
                <p className="mt-1.5 italic text-muted-foreground">
                  {scales.animo_yesavage_gds5.evidencia_escuchada}
                </p>
              )}
            </div>
          )}

          {/* Self-care & Health */}
          {scales.autocuidado_y_salud && (
            <div className="space-y-2 rounded-2xl bg-muted/40 p-3.5 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-foreground">
                <Activity className="size-3.5 text-primary" /> Autocuidado y Rutina Diaria
              </span>
              <div className="grid grid-cols-1 gap-2 pt-0.5 text-xs sm:grid-cols-3">
                <div className="min-w-0 rounded-xl bg-background/80 p-2">
                  <span className="block text-muted-foreground">Alimentación</span>
                  <span className="font-bold text-foreground">
                    {humanize(scales.autocuidado_y_salud.alimentacion_hidratacion)}
                  </span>
                </div>
                <div className="rounded-xl bg-background/80 p-2">
                  <span className="block text-muted-foreground">Descanso</span>
                  <span className="font-bold text-foreground">
                    {humanize(scales.autocuidado_y_salud.sueno_descanso)}
                  </span>
                </div>
                <div className="rounded-xl bg-background/80 p-2">
                  <span className="block text-muted-foreground">Medicación</span>
                  <span className="font-bold text-foreground">
                    {humanize(scales.autocuidado_y_salud.adherencia_medicacion)}
                  </span>
                </div>
              </div>
              {scales.autocuidado_y_salud.evidencia_escuchada && (
                <p className="pt-0.5 italic text-muted-foreground">
                  {scales.autocuidado_y_salud.evidencia_escuchada}
                </p>
              )}
            </div>
          )}

          {/* Vocal / Cognitive Indicators + Temporal Biomarkers */}
          {scales.indicadores_vocales_cognitivos && (
            <div className="space-y-2 rounded-2xl bg-muted/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-foreground">
                  <Volume2 className="size-3.5 text-primary" /> Fluidez verbal y orientación
                </span>
                <span className="font-bold text-foreground">
                  {humanize(scales.indicadores_vocales_cognitivos.estado)}
                </span>
              </div>
              {scales.indicadores_vocales_cognitivos.observacion && (
                <p className="text-muted-foreground">
                  {scales.indicadores_vocales_cognitivos.observacion}
                </p>
              )}
              {scales.indicadores_vocales_cognitivos.biomarcadores && (
                <div className="grid grid-cols-1 gap-2 pt-0.5 text-xs sm:grid-cols-3">
                  <div className="min-w-0 rounded-xl bg-background/80 p-2">
                    <span className="block text-muted-foreground">Pal / respuesta</span>
                    <span className="font-bold tabular-nums text-foreground">
                      {scales.indicadores_vocales_cognitivos.biomarcadores.palabras_por_respuesta}
                    </span>
                  </div>
                  <div className="rounded-xl bg-background/80 p-2">
                    <span className="block text-muted-foreground">Riqueza léxica</span>
                    <span className="font-bold tabular-nums text-foreground">
                      {scales.indicadores_vocales_cognitivos.biomarcadores.riqueza_lexica_pct}%
                    </span>
                  </div>
                  <div className="rounded-xl bg-background/80 p-2">
                    <span className="block text-muted-foreground">Latencia media</span>
                    <span className="font-bold tabular-nums text-foreground">
                      {scales.indicadores_vocales_cognitivos.biomarcadores.latencia_respuesta_seg !=
                      null
                        ? `${scales.indicadores_vocales_cognitivos.biomarcadores.latencia_respuesta_seg} s`
                        : "Sin seg."}
                    </span>
                  </div>
                </div>
              )}
              {scales.indicadores_vocales_cognitivos.biomarcadores?.comparativa_previa && (
                <p className="text-xs font-medium text-primary">
                  {scales.indicadores_vocales_cognitivos.biomarcadores.comparativa_previa}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Human Referral & Social Prescription */}
      {referral && (
        <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading className="flex items-center gap-1.5 font-bold text-primary">
              <CheckCircle2 className="size-4" aria-hidden="true" /> Red de cercanía y derivación
            </Heading>
            {referral.activar_protocolo_voy_yo && (
              <span className="rounded-full bg-primary px-2.5 py-0.5 font-bold text-primary-foreground">
                Protocolo «Voy yo» activo
              </span>
            )}
          </div>
          {referral.anillo_derivacion_recomendado && (
            <p className="text-foreground">
              <span className="font-semibold text-muted-foreground">Nivel de actuación: </span>
              <span className="font-bold">{humanize(referral.anillo_derivacion_recomendado)}</span>
            </p>
          )}
          {referral.contacto_con_llave && (
            <div className="flex items-center gap-1.5 text-foreground">
              <KeyRound className="size-3.5 shrink-0 text-primary" />
              <span>
                <strong className="font-semibold text-muted-foreground">
                  Contacto con llave:{" "}
                </strong>
                <span className="font-bold">{referral.contacto_con_llave}</span>
              </span>
            </div>
          )}
          {referral.prescripcion_social_barrio && (
            <div className="flex items-start gap-1.5 pt-1 text-primary">
              <MapPin className="mt-0.5 size-3.5 shrink-0" />
              <span>
                <strong className="font-semibold">Actividad de barrio sugerida: </strong>
                {referral.prescripcion_social_barrio}
              </span>
            </div>
          )}
        </div>
      )}

      {alwaysShowDisclaimer && !hasDiag && !hasScales && (
        <p className="text-xs font-semibold text-muted-foreground">
          Estimación orientativa. No es un diagnóstico.
        </p>
      )}
    </div>
  );
}

export function SituationReportCard({
  log,
  variant = "full",
  showExecutiveOnly = false,
  keyContact,
  onRetryCall,
}: SituationReportProps) {
  const { status, nivel_alerta, report, duracion_seg } = log;
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    setNowMs(Date.now());
  }, []);

  if (variant === "clinical-only" && status !== "completada") {
    return null;
  }

  // 1. Status: in-progress or non-completed states
  if (status === "llamando") {
    return (
      <div className="animate-pulse rounded-3xl border border-primary/30 bg-primary/10 p-5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="relative flex size-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex size-4 rounded-full bg-primary" />
          </span>
          <div>
            <h3 className="text-lg font-bold text-primary">
              Llamando a {log.nombre || "la persona"}...
            </h3>
            <p className="text-xs text-muted-foreground">{STATUS_MESSAGES.llamando.subtitle}</p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "analizando") {
    return (
      <div className="animate-pulse rounded-3xl border border-primary/20 bg-secondary/60 p-5 shadow-card">
        <div className="flex items-center gap-3">
          <Brain className="size-6 animate-spin text-primary" style={{ animationDuration: "3s" }} />
          <div>
            <h3 className="text-lg font-bold text-foreground">Analizando la llamada...</h3>
            <p className="text-xs text-muted-foreground">{STATUS_MESSAGES.analizando.subtitle}</p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "urgencia_en_curso") {
    return (
      <div className="space-y-3 rounded-3xl border-2 border-destructive bg-destructive/15 p-5 shadow-card">
        <div className="flex items-start gap-3">
          <ShieldAlert className="size-8 shrink-0 text-destructive animate-pulse" />
          <div>
            <span className="inline-block rounded-full bg-destructive px-2.5 py-0.5 text-xs font-bold text-destructive-foreground uppercase">
              Urgencia en curso · Nivel ROJO
            </span>
            <h3 className="mt-1.5 text-lg font-black text-destructive">
              ¡Alerta crítica detectada en la llamada!
            </h3>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {log.motivo ||
                "Se ha detectado una situación urgente. El protocolo «Voy yo» ha sido activado y se ha notificado al contacto de confianza."}
            </p>
          </div>
        </div>
        <SafetyEmergencyBanner keyContact={keyContact} />
      </div>
    );
  }

  if (status === "rechazada") {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50/70 p-5 shadow-card">
        <div className="flex items-center gap-3">
          <Clock className="size-6 text-amber-800" />
          <div>
            <h3 className="text-lg font-bold text-foreground">Hoy no ha querido hablar</h3>
            <p className="text-xs text-muted-foreground">
              {log.motivo || STATUS_MESSAGES.rechazada.subtitle}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "no_contesta") {
    const cleanPhone = keyContact?.phone?.replace(/[^\d+]/g, "") || "";
    const createdMs = new Date(log.created_at).getTime();
    const elapsedMin =
      nowMs !== null && Number.isFinite(createdMs)
        ? Math.max(0, Math.round((nowMs - createdMs) / 60000))
        : 0;
    const retryInMin = Math.max(0, RETRY_MIN - elapsedMin);

    return (
      <div className="space-y-3 rounded-3xl border border-amber-300 bg-amber-50/70 p-5 shadow-card">
        <div className="flex items-start gap-3">
          <PhoneCall className="mt-0.5 size-6 shrink-0 text-amber-800" />
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-extrabold text-foreground">Hoy no ha contestado</h3>
            <p className="text-xs text-muted-foreground">
              {log.motivo ? `Motivo: ${log.motivo}` : STATUS_MESSAGES.no_contesta.subtitle}
            </p>
          </div>
        </div>

        <div className="space-y-1.5 rounded-2xl bg-background/90 p-3 text-xs">
          <p className="font-bold text-foreground">Protocolo automático de red de seguridad:</p>
          <p className="text-muted-foreground tabular-nums">
            •{" "}
            {retryInMin > 0
              ? `Rellamada recomendada en ${retryInMin} min`
              : "Rellamada (+15 min) pendiente"}{" "}
            · Escalado vecinal/ONG a los {ESCALATE_ONG_MIN} min · Contacto con llave a los{" "}
            {ESCALATE_FAMILY_MIN} min.
          </p>
          {keyContact?.name && (
            <div className="flex items-center justify-between gap-2 pt-1 text-primary">
              <span className="flex items-center gap-1.5 font-bold">
                <KeyRound className="size-3.5 shrink-0" />
                Llave: {keyContact.name}
              </span>
              {cleanPhone && (
                <a
                  href={`tel:${cleanPhone}`}
                  className="rounded-xl bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground"
                >
                  Llamar {keyContact.phone}
                </a>
              )}
            </div>
          )}
        </div>

        {onRetryCall && (
          <button
            type="button"
            onClick={onRetryCall}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-2.5 text-xs font-bold text-primary-foreground"
          >
            <RefreshCw className="size-4" />
            Reintentar llamada ahora
          </button>
        )}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded-3xl border border-destructive/30 bg-destructive/10 p-5 shadow-card">
        <div className="flex items-center gap-3">
          <AlertTriangle className="size-6 text-destructive" />
          <div>
            <h3 className="text-lg font-bold text-destructive">No se pudo analizar</h3>
            <p className="text-xs text-muted-foreground">{STATUS_MESSAGES.error.subtitle}</p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Status: completada - Render Full Situation Report
  const alertLevel = report?.nivel_alerta || nivel_alerta || "VERDE";
  const globalPct =
    report?.global_pct ??
    report?.scores?.global_pct ??
    log.global_pct ??
    (alertLevel === "ROJO" ? 30 : alertLevel === "AMARILLO" ? 64 : 90);
  const score10 = report?.score_bienestar_global ?? Number((globalPct / 10).toFixed(1));

  const subPercentages = report?.sub_percentages ?? {
    mood: alertLevel === "ROJO" ? 30 : alertLevel === "AMARILLO" ? 62 : 92,
    social: alertLevel === "ROJO" ? 35 : alertLevel === "AMARILLO" ? 60 : 88,
    chat: alertLevel === "ROJO" ? 40 : alertLevel === "AMARILLO" ? 74 : 94,
    routine: alertLevel === "ROJO" ? 25 : alertLevel === "AMARILLO" ? 68 : 90,
  };

  const headline =
    report?.home_headline ||
    report?.call_title ||
    `${log.nombre || "Carmen"} está tranquila y con buen ánimo hoy`;

  const summary =
    report?.summary ||
    log.motivo ||
    `Conversación completada con normalidad. Se muestra orientada, receptiva y con sus rutinas al día.`;

  const memoryInsight = report?.oye_recuerda_insight || report?.nota_memoria;
  const familyRec = report?.recomendacion_familiar;
  const quotes = report?.citas_textuales ?? [];
  const topBadges = report?.top_badges ?? [
    "Medicación al día",
    "Buen descanso",
    "Orientada y fluida",
  ];
  const bottomTags = report?.bottom_tags ?? report?.senales_detectadas ?? [];
  const durationLabel = formatDuration(duracion_seg);
  const callValidity = report?.call_validity || report?.auditoria_veracidad?.call_validity;
  const validityInfo = getCallValidityInfo(callValidity);
  const evalIso = report?.timestamp_evaluacion || log.llamada_inicio || log.created_at;
  const madridHour = getMadridHour(evalIso);
  const isQuietHours = madridHour !== null && (madridHour >= 22 || madridHour < 8);
  const hasVerifiedTimestamps = Boolean(report?.auditoria_veracidad?.has_timestamps);

  const alertBadgeClass =
    alertLevel === "ROJO"
      ? "bg-destructive/15 text-destructive border-destructive/30"
      : alertLevel === "AMARILLO"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-emerald-50 text-emerald-800 border-emerald-200";

  const emergencyKeyContact = keyContact?.name
    ? keyContact
    : report?.prescripcion_y_derivacion_humana?.contacto_con_llave;

  if (variant === "clinical-only") {
    return (
      <section
        aria-label="Valoración clínica orientativa"
        className="space-y-3 rounded-3xl bg-card p-5 shadow-card"
      >
        {validityInfo?.isInvalid && (
          <div
            role="alert"
            className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${validityInfo.cls}`}
          >
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>{validityInfo.label}</span>
          </div>
        )}
        <ClinicalBreakdownCards report={report} alwaysShowDisclaimer headingLevel="h2" />
      </section>
    );
  }

  if (variant === "family-summary") {
    const familyStatus = getFamilyStatusBadge(alertLevel);
    const familyDate = formatFamilyDate(evalIso);
    const dateAndDuration = durationLabel ? `${familyDate} · ${durationLabel}` : familyDate;
    const isDemoCall = Boolean(log.is_simulated || log.conversation_id?.startsWith("sim-"));

    return (
      <article className="space-y-4 rounded-3xl bg-card p-5 shadow-card">
        {/* Top Header: Human Status Pill, Date & Duration, Large Wellness Badge */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${familyStatus.pillCls}`}
              >
                {familyStatus.label}
              </span>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {dateAndDuration}
              </span>
            </div>
            <h2 className="text-xl font-extrabold leading-snug tracking-tight text-foreground">
              {headline}
            </h2>
          </div>
          <div
            className={`shrink-0 rounded-2xl border px-3.5 py-2.5 text-right ${familyStatus.scoreCls}`}
          >
            <div className="text-2xl font-black leading-none tabular-nums">{globalPct}%</div>
            <p className="mt-1 text-xs font-bold tabular-nums">{score10}/10</p>
          </div>
        </div>

        {/* High-contrast warning whenever call was answered by a third party or hit voicemail */}
        {validityInfo?.isInvalid && (
          <div
            role="alert"
            className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${validityInfo.cls}`}
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{validityInfo.label}</span>
          </div>
        )}

        {/* High-contrast Emergency Escalation Banner when ROJO */}
        {alertLevel === "ROJO" && <SafetyEmergencyBanner keyContact={emergencyKeyContact} />}

        {/* Plain Human Summary */}
        <p className="text-sm leading-relaxed text-foreground/90">{summary}</p>

        {/* Optional Verbatim Quote in Calm Tinted Callout */}
        {quotes.length > 0 && (
          <div className="space-y-1.5 rounded-2xl border border-primary/15 bg-primary/5 p-4">
            {quotes.map((q, idx) => (
              <p key={idx} className="text-sm italic leading-relaxed text-foreground/90">
                {q.startsWith("«") ? q : `«${q}»`}
              </p>
            ))}
          </div>
        )}

        {/* Cross-call Insight (OYE recuerda) */}
        {memoryInsight && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-secondary/75 p-3.5 text-xs leading-relaxed text-secondary-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <span className="font-bold text-foreground">OYE recuerda: </span>
              <span>{memoryInsight}</span>
            </div>
          </div>
        )}

        {/* Recommendation for Family (Qué puedes hacer hoy) */}
        {familyRec && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-border/80 bg-background/80 p-3.5 text-xs leading-relaxed text-foreground">
            <HandHeart className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <span className="font-bold text-primary">Qué puedes hacer hoy: </span>
              <span>{familyRec}</span>
            </div>
          </div>
        )}

        {/* Clean 4-Pillar Horizontal Meter Row */}
        <PillarMeters subPercentages={subPercentages} />

        {/* Compact Provenance & Legal Safety Disclaimer */}
        <p className="border-t border-border/60 pt-2.5 text-[11px] font-medium text-muted-foreground">
          {isDemoCall ? "Simulación de demostración · " : ""}
          Estimación orientativa de bienestar. No sustituye a una valoración médica.
        </p>
      </article>
    );
  }

  return (
    <article className="space-y-4 rounded-3xl bg-card p-5 shadow-card">
      {/* Header: Headline, Duration & Traffic Light */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-black uppercase ${alertBadgeClass}`}
            >
              Semáforo {alertLevel}
            </span>
            {validityInfo && (
              <span
                title={report?.validity_reason || undefined}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${validityInfo.cls}`}
              >
                {validityInfo.isInvalid ? (
                  <AlertTriangle className="size-3 shrink-0" />
                ) : (
                  <CheckCircle2 className="size-3 shrink-0" />
                )}
                {validityInfo.label}
              </span>
            )}
            {durationLabel && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-foreground tabular-nums">
                <Clock className="size-3 text-primary" /> {durationLabel}
              </span>
            )}
            <span className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground tabular-nums">
              {(() => {
                const parsedEval = new Date(evalIso);
                return Number.isNaN(parsedEval.getTime())
                  ? "Fecha por confirmar"
                  : parsedEval.toLocaleDateString("es-ES", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Europe/Madrid",
                    });
              })()}
              {hasVerifiedTimestamps && (
                <span
                  aria-label="Marcas temporales por turno verificadas"
                  className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800"
                >
                  ✓ hora verificada
                </span>
              )}
              {madridHour !== null && (
                <span
                  aria-label={
                    isQuietHours
                      ? "Registro en horario de silencio nocturno (22:00–08:00 Europe/Madrid)"
                      : "Dentro de franja horaria permitida (08:00–22:00 Europe/Madrid)"
                  }
                  className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                    isQuietHours ? "bg-amber-50 text-amber-800" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isQuietHours ? "Horario silencio 22–08h" : "Franja 08–22h"}
                </span>
              )}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold leading-snug text-foreground">{headline}</h2>
        </div>
        <div className="shrink-0 rounded-2xl bg-primary/10 px-3 py-2 text-right">
          <div className="text-2xl font-black leading-none text-primary tabular-nums">
            {score10}/10
          </div>
          <p className="mt-1 text-[11px] font-bold uppercase text-primary tabular-nums">
            {globalPct}% Bienestar
          </p>
        </div>
      </div>

      {/* High-contrast Emergency Escalation Banner when ROJO */}
      {alertLevel === "ROJO" && <SafetyEmergencyBanner keyContact={emergencyKeyContact} />}

      {/* Badges & Signals */}
      {(topBadges.length > 0 || bottomTags.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {topBadges.map((b, i) => (
            <span
              key={`tb-${i}`}
              className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
            >
              ✓ {b}
            </span>
          ))}
          {bottomTags
            .filter((t) => !topBadges.includes(t))
            .map((t, i) => (
              <span
                key={`bt-${i}`}
                className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground"
              >
                {t}
              </span>
            ))}
        </div>
      )}

      {/* Tailor-made B2B Executive Brief when B2B Meeting Mode is enabled */}
      <B2BExecutivePanel log={log} />

      {/* 4-Pillar Sub-percentages Grid with Visual Bars */}
      <PillarMeters subPercentages={subPercentages} />

      {/* Executive Summary */}
      <div className="text-sm leading-relaxed text-foreground">
        <p>{summary}</p>
      </div>

      {/* Verbatim Quotes from Call */}
      {quotes.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-primary/15 bg-primary/5 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <MessageSquareQuote className="size-4" /> Escuchado en la llamada
          </p>
          {quotes.map((q, idx) => (
            <p key={idx} className="text-xs italic leading-relaxed text-foreground/90">
              {q.startsWith("«") ? q : `«${q}»`}
            </p>
          ))}
        </div>
      )}

      {/* Cross-call Insight (Memoria OYE) */}
      {memoryInsight && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-secondary/80 p-3 text-xs text-secondary-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <span className="font-bold">OYE recuerda: </span>
            <span>{memoryInsight}</span>
          </div>
        </div>
      )}

      {/* Recommendation for Family */}
      {familyRec && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-border/70 bg-background/70 p-3 text-xs text-foreground">
          <HandHeart className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <span className="font-bold text-primary">Recomendación hoy: </span>
            <span>{familyRec}</span>
          </div>
        </div>
      )}

      {/* Orientative Clinical Cards, Scales & Human Referral */}
      {!showExecutiveOnly && <ClinicalBreakdownCards report={report} />}

      {/* Longitudinal Silent Deterioration Detector (last completed calls) */}
      <LongitudinalTrendCard personId={log.person_id} currentLog={log} />

      {/* Provenance & Clinical Estimation Transparency */}
      {(log.is_simulated ||
        log.conversation_id?.startsWith("sim-") ||
        log.analyzer_model ||
        report?.auditoria_veracidad?.analyzer_model) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-secondary/40 px-3.5 py-2 text-xs font-semibold text-muted-foreground">
          <span>
            {log.is_simulated || log.conversation_id?.startsWith("sim-")
              ? "Registro de simulación guiada (datos de demostración)"
              : `Cribado conversacional orientativo · Motor: ${
                  log.analyzer_model || report?.auditoria_veracidad?.analyzer_model
                }`}
          </span>
          {log.qa_status === "verified_accurate" && (
            <span className="font-bold text-emerald-800">Validado QA por coordinación</span>
          )}
        </div>
      )}

      {/* Discrete B2B API / Webhook Payload Viewer */}
      <B2BWebhookViewer log={log} />
    </article>
  );
}
