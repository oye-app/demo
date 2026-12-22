import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  Globe,
  Lock,
  MoonStar,
  PhoneCall,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { LivePipelineTester } from "@/components/console/live-pipeline-tester";
import { CohortRoiSimulator } from "@/components/enterprise/cohort-roi-simulator";
import {
  COMPETITOR_BENCHMARK_MATRIX,
  PILOT_BLUEPRINT_PHASES,
  buildEnterpriseSampleFhirBundle,
} from "@/lib/enterprise-demo";

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    badge: "analyze-call · GPT-4o",
    title: "Cero alucinaciones clínicas verificadas",
    description:
      "Cada cita textual y recuerdo biográfico extraído se verifica contra el texto literal de la llamada. Guardia clínico ante negaciones para evitar falsos ROJO.",
  },
  {
    icon: Zap,
    badge: "mid-call-alert · < 300 ms",
    title: "Escalado en vivo antes de colgar",
    description:
      "Si el mayor expresa caída, ahogo o dolor torácico durante la llamada, la herramienta registra el incidente al instante y guía a la IA en contención.",
  },
  {
    icon: MoonStar,
    badge: "inbound + sla-watchdog",
    title: "Entrante 24/7 + Horario Silencio Madrid",
    description:
      "Si el mayor llama en cualquier momento, OYE lo reconoce por Caller ID. Además, bloquea reintentos automáticos entre 22:00 y 07:59 (Europe/Madrid).",
  },
  {
    icon: FileCode2,
    badge: "HL7 FHIR R4 + HMAC-SHA256",
    title: "Interoperabilidad EHR y seguridad bancaria",
    description:
      "Bundles FHIR R4 con códigos LOINC (106418-7 UCLA-3 y 48545-8 GDS-5), webhooks firmados HMAC-SHA256 y protección anti-SSRF.",
  },
];

const SECURITY_CONTROLS = [
  "Aislamiento Multi-Tenant con PostgreSQL Row Level Security (is_console_operator)",
  "Bloqueo anti-SSRF en webhooks salientes (rechazo IPv4/IPv6 privadas, loopback y CGNAT)",
  "Separación estricta entre simulaciones de Sandbox (test-only / dry_run) y expedientes reales",
  "5 biomarcadores conversacionales y temporales longitudinales por voz telefónica sin hardware en casa",
];

const TRUST_CENTER_SAFEGUARDS = [
  {
    icon: Scale,
    badge: "RGPD Art. 9 · 17 · 20",
    title: "Consentimiento especial, supresión y portabilidad",
    description:
      "Alta condicionada a consentimiento explícito y revocable (Art. 6 y 9.2.a con registro consent_at, consent_by y consent_version), derecho de supresión/anonimización (Art. 17) y exportación JSON / HL7 FHIR (Art. 20).",
  },
  {
    icon: ShieldCheck,
    badge: "EU AI Act · Art. 50",
    title: "Transparencia de agente automatizado",
    description:
      "Cada llamada informa al inicio de su naturaleza de voz automatizada. Las puntuaciones UCLA-3, GDS-5 y citas textuales son apoyo orientativo al triaje con supervisión humana obligatoria.",
  },
  {
    icon: AlertTriangle,
    badge: "Marco MDR · 112 / 024",
    title: "Alcance preventivo no diagnóstico",
    description:
      "No constituye dispositivo médico certificado bajo el Reglamento (UE) 2017/745 (MDR), no diagnostica ni prescribe y deriva urgencias vitales directamente a 112, 061 o 024.",
  },
  {
    icon: Globe,
    badge: "Residencia UE",
    title: "Twilio EEA y Supabase eu-west-1",
    description:
      "Datos alojados en Supabase (AWS eu-west-1, Irlanda) con cifrado TLS 1.3 en tránsito y AES-256 en reposo, telefonía enrutada por Twilio EEA y aislamiento multi-tenant por org_id y RLS.",
  },
  {
    icon: MoonStar,
    badge: "Europe/Madrid",
    title: "Silencio horario 22:00–07:59",
    description:
      "Bloqueo automático de llamadas rutinarias y reintentos entre las 22:00 y las 07:59 (Europe/Madrid), junto con separación estricta de cohortes de demostración (is_demo = true).",
  },
  {
    icon: Lock,
    badge: "HMAC-SHA256 + Anti-SSRF",
    title: "Integraciones externas verificables",
    description:
      "Webhooks salientes firmados con HMAC-SHA256 para auditoría de integridad en destino y validación anti-SSRF que bloquea IPv4/IPv6 privadas, loopback y rangos CGNAT.",
  },
];

export function EnterprisePortal() {
  const [copiedFhir, setCopiedFhir] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const sampleFhir = useMemo(() => buildEnterpriseSampleFhirBundle(), []);
  const formattedFhirJson = useMemo(() => JSON.stringify(sampleFhir, null, 2), [sampleFhir]);

  async function copySampleFhir() {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(formattedFhirJson);
      if (!isMountedRef.current) return;
      setCopiedFhir(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) setCopiedFhir(false);
      }, 2000);
    } catch {
      toast.error("No se pudo copiar automáticamente");
    }
  }

  return (
    <div className="mx-auto max-w-[1380px] space-y-8 overflow-x-hidden px-4 py-6 sm:space-y-10 sm:py-8 md:px-8">
      {/* Executive Hero */}
      <section className="relative overflow-hidden rounded-3xl border bg-card p-5 shadow-sm sm:p-8 lg:p-10">
        <div className="grid gap-6 lg:grid-cols-[1.25fr_420px] lg:items-center lg:gap-8">
          <div className="min-w-0 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-secondary-foreground">
              <Building2 className="size-3.5" aria-hidden="true" />
              OYE Enterprise · 0 € Hardware · Compatible Fijo Analógico
            </span>

            <h1 className="text-3xl font-black tracking-tight text-balance text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              La IA llama cada día. El humano acude cuando hace falta.
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
              Acompañamiento preventivo diario por voz telefónica natural —sin apps, tablets ni
              micrófonos en casa—, triaje clínico con citas literales verificadas y escalado
              priorizado a tu equipo o red vecinal.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#piloto-30d"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-extrabold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PhoneCall className="size-4" aria-hidden="true" />
                Ver Piloto 30 días (690 €)
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
              <Link
                to="/consola"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border bg-background px-5 py-3 text-sm font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                Abrir Consola Operativa
              </Link>
              <a
                href="#sandbox-clinico"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border bg-background px-4 py-3 text-sm font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Activity className="size-4 text-primary" aria-hidden="true" />
                Sandbox GPT-4o
              </a>
            </div>
          </div>

          {/* Technical Verification Quick Card */}
          <aside className="min-w-0 rounded-2xl border border-primary/20 bg-secondary/35 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-secondary-foreground">
                Ficha Técnica & Telemetría
              </span>
              <span className="rounded-full border bg-card px-2.5 py-0.5 text-[11px] font-bold text-foreground">
                Arquitectura Activa
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-[11px] font-semibold text-muted-foreground">
                  Hardware en casa
                </dt>
                <dd className="mt-0.5 text-lg font-black tabular-nums text-foreground">0 €</dd>
              </div>
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-[11px] font-semibold text-muted-foreground">
                  Media llamada real
                </dt>
                <dd className="mt-0.5 text-lg font-black tabular-nums text-secondary-foreground">
                  103 s
                </dd>
              </div>
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-[11px] font-semibold text-muted-foreground">
                  Escalado (diseño)
                </dt>
                <dd className="mt-0.5 text-lg font-black tabular-nums text-foreground">
                  &lt; 300 ms
                </dd>
              </div>
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-[11px] font-semibold text-muted-foreground">
                  Horario silencio
                </dt>
                <dd className="mt-0.5 text-lg font-black tabular-nums text-foreground">22–08 h</dd>
              </div>
            </dl>

            <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
              Acceso evaluador inmediato en <strong className="text-foreground">/consola</strong>{" "}
              para auditar triaje SLA, despacho y exportación{" "}
              <strong className="text-foreground">HL7 FHIR R4</strong>.
            </p>
          </aside>
        </div>
      </section>

      {/* 4 Engineering & Clinical Trust Pillars */}
      <section
        aria-label="Pilares técnicos de confianza"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {TRUST_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <article
              key={pillar.title}
              className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5 shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <span className="truncate rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                  {pillar.badge}
                </span>
              </div>
              <h2 className="text-sm font-extrabold text-foreground">{pillar.title}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">{pillar.description}</p>
            </article>
          );
        })}
      </section>

      {/* Interactive ROI & Cohort Economics Simulator */}
      <CohortRoiSimulator />

      {/* Live Clinical Sandbox + Structural HL7 FHIR R4 Preview */}
      <section
        id="sandbox-clinico"
        aria-labelledby="sandbox-heading"
        className="rounded-3xl border bg-card p-4 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-[11px] font-extrabold text-secondary-foreground">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Auditoría Técnica Directa sin Registro
            </span>
            <h2
              id="sandbox-heading"
              className="text-xl sm:text-2xl font-black tracking-tight text-foreground"
            >
              Prueba el motor clínico GPT-4o en vivo e inspecciona nuestro Bundle HL7 FHIR R4
            </h2>
            <p className="text-xs text-muted-foreground text-pretty">
              Edita cualquier transcripción o usa los casos de negación clínica y deterioro oculto
              para comprobar en tiempo real la extracción de biomarcadores y citas verificadas.
            </p>
          </div>
          <Link
            to="/consola"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-extrabold text-secondary-foreground transition-colors hover:bg-primary/15"
          >
            Abrir Consola Completa →
          </Link>
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <LivePipelineTester publicSafe seniorName="Carmen" />

          {/* Structural FHIR + Security Guardrails */}
          <div className="min-w-0 flex flex-col justify-between rounded-2xl border bg-secondary/20 p-4 space-y-4">
            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Code2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-foreground">
                    Bundle HL7 FHIR R4 (Ejemplo Estructural)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={copySampleFhir}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-secondary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {copiedFhir ? (
                    <Check className="size-3 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3" aria-hidden="true" />
                  )}
                  {copiedFhir ? "JSON copiado" : "Copiar JSON"}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Incluye observaciones codificadas <code>LOINC 106418-7</code> (UCLA-3) y{" "}
                <code>48545-8</code> (GDS-5) listas para historia clínica electrónica o webhook
                HMAC.
              </p>
              <pre
                role="region"
                tabIndex={0}
                aria-label="Ejemplo JSON de Bundle HL7 FHIR R4"
                className="max-h-72 max-w-full overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {formattedFhirJson}
              </pre>
            </div>

            <div className="rounded-xl border bg-card p-3.5 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                <Lock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                Controles CISO / RGPD en Producción
              </p>
              <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                {SECURITY_CONTROLS.map((ctrl) => (
                  <li key={ctrl} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Competitive Matrix */}
      <section
        id="comparativa"
        aria-labelledby="comparativa-heading"
        className="rounded-3xl border bg-card p-4 sm:p-6 shadow-sm space-y-4"
      >
        <div className="space-y-1 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-extrabold text-secondary-foreground">
            Comparativa de Mercado 2026
          </span>
          <h2
            id="comparativa-heading"
            className="text-xl sm:text-2xl font-black tracking-tight text-foreground"
          >
            Por qué OYE supera a teleasistencia clásica, wearables, tablets y monitorización pasiva
          </h2>
          <p className="text-xs text-muted-foreground text-pretty">
            Combinación única: accesibilidad telefónica 100% universal (0 € hardware), IA
            conversacional auditable con biomarcadores, escalado urgente en milisegundos y cierre
            humano vecinal con SLA.
          </p>
        </div>

        {/* Mobile Stacked Cards (replaces horizontal 860px table on phones) */}
        <div className="grid gap-3 md:hidden">
          {COMPETITOR_BENCHMARK_MATRIX.map((row) => (
            <article
              key={row.criterion}
              className="rounded-2xl border bg-background p-3.5 space-y-2"
            >
              <h3 className="text-xs font-extrabold text-foreground">{row.criterion}</h3>
              <div className="rounded-xl bg-primary/8 border border-primary/20 px-3 py-2 text-xs font-extrabold text-secondary-foreground">
                <span className="block text-[11px] uppercase tracking-wider text-secondary-foreground">
                  OYE Platform
                </span>
                {row.oye}
              </div>
              <dl className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div>
                  <dt className="font-bold text-foreground">Tucuvi</dt>
                  <dd className="text-muted-foreground">{row.tucuvi}</dd>
                </div>
                <div>
                  <dt className="font-bold text-foreground">ElliQ</dt>
                  <dd className="text-muted-foreground">{row.elliq}</dd>
                </div>
                <div>
                  <dt className="font-bold text-foreground">Sensi.ai</dt>
                  <dd className="text-muted-foreground">{row.sensi}</dd>
                </div>
                <div>
                  <dt className="font-bold text-foreground">Durcal / Telecross</dt>
                  <dd className="text-muted-foreground">
                    {row.durcal} · {row.telecross}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>

        <div
          role="region"
          tabIndex={0}
          aria-label="Tabla comparativa de competidores B2B"
          className="hidden md:block overflow-x-auto rounded-2xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-secondary/45">
                <th
                  scope="col"
                  className="sticky left-0 z-10 bg-secondary/95 p-3.5 font-extrabold text-foreground backdrop-blur"
                >
                  Criterio Crítico B2B
                </th>
                <th
                  scope="col"
                  className="bg-primary/10 p-3.5 font-black text-secondary-foreground"
                >
                  OYE Platform
                </th>
                <th scope="col" className="p-3.5 font-bold text-muted-foreground">
                  Tucuvi
                </th>
                <th scope="col" className="p-3.5 font-bold text-muted-foreground">
                  ElliQ
                </th>
                <th scope="col" className="p-3.5 font-bold text-muted-foreground">
                  Sensi.ai
                </th>
                <th scope="col" className="p-3.5 font-bold text-muted-foreground">
                  Durcal
                </th>
                <th scope="col" className="p-3.5 font-bold text-muted-foreground">
                  Telecross
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {COMPETITOR_BENCHMARK_MATRIX.map((row) => (
                <tr key={row.criterion} className="hover:bg-secondary/20">
                  <td className="sticky left-0 z-10 bg-card p-3.5 font-bold text-foreground">
                    {row.criterion}
                  </td>
                  <td className="bg-primary/6 p-3.5 font-extrabold text-secondary-foreground">
                    {row.oye}
                  </td>
                  <td className="p-3.5 text-muted-foreground">{row.tucuvi}</td>
                  <td className="p-3.5 text-muted-foreground">{row.elliq}</td>
                  <td className="p-3.5 text-muted-foreground">{row.sensi}</td>
                  <td className="p-3.5 text-muted-foreground">{row.durcal}</td>
                  <td className="p-3.5 text-muted-foreground">{row.telecross}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Trust Center & Cumplimiento Normativo */}
      <section
        id="trust-center"
        aria-labelledby="trust-center-heading"
        className="rounded-3xl border bg-card p-4 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-extrabold text-secondary-foreground">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Trust Center & Cumplimiento Normativo
            </span>
            <h2
              id="trust-center-heading"
              className="text-2xl font-black tracking-tight text-foreground"
            >
              Salvaguardas RGPD, transparencia EU AI Act y residencia de datos en la UE
            </h2>
            <p className="text-xs leading-relaxed text-pretty text-muted-foreground">
              Controles jurídicos, clínicos y de seguridad de la información verificables
              directamente para equipos de Protección de Datos (DPO), CISO, contratación pública y
              auditoría asistencial.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TRUST_CENTER_SAFEGUARDS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-2xl border bg-background p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                    {item.badge}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold text-foreground">{item.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
              </article>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-secondary/25 px-4 py-3 text-xs">
          <p className="text-muted-foreground">
            Documentación normativa pública y verificación de disponibilidad en tiempo real:
          </p>
          <div className="flex flex-wrap items-center gap-2.5 font-bold">
            <Link
              to="/privacidad"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <FileText className="size-3.5 text-primary" aria-hidden="true" />
              Privacidad y RGPD (/privacidad)
            </Link>
            <Link
              to="/terminos"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Scale className="size-3.5 text-primary" aria-hidden="true" />
              Términos y Marco MDR (/terminos)
            </Link>
            <a
              href="/api/health"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Activity className="size-3.5" aria-hidden="true" />
              Endpoint /api/health
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* 30-Day Pilot Blueprint */}
      <section
        id="piloto-30d"
        aria-labelledby="piloto-heading"
        className="rounded-3xl border bg-card p-4 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-extrabold text-foreground">
              <CalendarCheck2 className="size-3.5 text-primary" aria-hidden="true" />
              Despliegue Controlado en 4 Semanas
            </span>
            <h2
              id="piloto-heading"
              className="text-xl sm:text-2xl font-black tracking-tight text-foreground"
            >
              Hoja de ruta estándar para piloto corporativo o municipal de 30 días
            </h2>
          </div>

          <Link
            to="/consola"
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-foreground px-5 py-3 text-xs font-extrabold text-background transition-opacity hover:opacity-90"
          >
            Evaluar Consola Desktop ahora
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Pilot Commercial Offer Cards aligned with Video-First Sales Plan */}
        <div className="grid gap-3 md:grid-cols-3">
          <article className="flex flex-col justify-between rounded-2xl border bg-secondary/25 p-4 space-y-3">
            <div className="space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary-foreground">
                Día 0 · En tu móvil
              </span>
              <h3 className="text-lg font-black tabular-nums text-foreground">
                0 € <span className="text-xs font-bold text-muted-foreground">· 90 segundos</span>
              </h3>
              <p className="text-xs text-muted-foreground text-pretty">
                Recibe una llamada real de OYE sin Zoom ni presentaciones y comprueba el informe
                clínico generado al colgar.
              </p>
            </div>
            <a
              href="mailto:hola@oye.app?subject=Prueba%20de%20llamada%20OYE%20(90%20s)"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Solicitar llamada de prueba
            </a>
          </article>
          <article className="flex flex-col justify-between rounded-2xl border-2 border-primary bg-primary/5 p-4 space-y-3">
            <div className="space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary-foreground">
                Piloto Cerrado · 30 días
              </span>
              <h3 className="text-lg font-black tabular-nums text-foreground">
                690 €{" "}
                <span className="text-xs font-bold text-muted-foreground">
                  · 20 mayores (pago único)
                </span>
              </h3>
              <p className="text-xs text-muted-foreground text-pretty">
                Hasta 600 llamadas al mes (20/día × 30 días) con IA + telefonía, carga CSV + RGPD,
                alertas SLA e informe final exportable (FHIR R4 / CSV). Acreditable al contrato
                anual.
              </p>
            </div>
            <a
              href="mailto:hola@oye.app?subject=Piloto%20OYE%2030%20d%C3%ADas%20(20%20mayores%20-%20690%20%E2%82%AC)"
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Activar piloto de 690 €
            </a>
          </article>
          <article className="flex flex-col justify-between rounded-2xl border bg-secondary/25 p-4 space-y-3">
            <div className="space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary-foreground">
                Piloto Ampliado · 30 días
              </span>
              <h3 className="text-lg font-black tabular-nums text-foreground">
                990 €{" "}
                <span className="text-xs font-bold text-muted-foreground">· hasta 30 mayores</span>
              </h3>
              <p className="text-xs text-muted-foreground text-pretty">
                Cohorte extendida para residencias, SAD y distritos. Incluye activación de
                numeración local española +34 al inicio del piloto comercial.
              </p>
            </div>
            <a
              href="mailto:hola@oye.app?subject=Piloto%20OYE%20Ampliado%20(30%20mayores%20-%20990%20%E2%82%AC)"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Solicitar piloto ampliado
            </a>
          </article>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILOT_BLUEPRINT_PHASES.map((phase) => (
            <div
              key={phase.week}
              className="min-w-0 rounded-2xl border bg-background p-4 space-y-3"
            >
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary-foreground">
                  {phase.week}
                </span>
                <h3 className="mt-0.5 text-sm font-black text-foreground">{phase.title}</h3>
              </div>
              <ul className="space-y-2 text-xs text-muted-foreground">
                {phase.deliverables.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
