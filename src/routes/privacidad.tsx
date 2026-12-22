import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Lock, FileText, ArrowLeft, PhoneCall } from "lucide-react";
import { OyeLogo } from "@/components/oye";
import { DeviceModeBadge } from "@/components/device-mode-badge";

export const Route = createFileRoute("/privacidad")({
  head: () => ({
    meta: [
      { title: "Política de Privacidad y RGPD Art. 9 · OYE" },
      {
        name: "description",
        content:
          "Información transparente sobre tratamiento de datos de salud y voz (RGPD Art. 6 y 9), subencargados UE, transparencia IA Act y ejercicio de derechos ARSO+ en OYE.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b bg-card/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            aria-label="Inicio OYE"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg font-black text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <OyeLogo />
          </Link>
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
            <DeviceModeBadge compact />
            <Link
              to="/terminos"
              className="inline-flex min-h-10 items-center rounded-xl px-2.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Términos y Aviso Clínico
            </Link>
            <Link
              to="/empresas"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Portal B2B
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-4xl space-y-6 px-4 py-8 focus:outline-none md:px-8 md:py-10"
      >
        <section className="space-y-3 rounded-3xl border bg-card p-6 shadow-sm md:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-secondary-foreground">
            <ShieldCheck className="size-4" aria-hidden="true" /> RGPD (UE) 2016/679 · Categoría
            Especial Art. 9 · LOPDGDD
          </span>
          <h1 className="text-2xl font-black tracking-tight text-balance md:text-3xl">
            Política de Privacidad y Protección de Datos de OYE
          </h1>
          <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
            OYE ofrece acompañamiento telefónico preventivo contra la soledad no deseada en personas
            mayores. Dado que las conversaciones y cuestionarios de seguimiento pueden reflejar
            indicadores de estado anímico, rutinas de medicación y autocuidado, tratamos la
            privacidad con estándares de categoría especial de salud bajo supervisión humana
            continua.
          </p>
          <p className="text-xs font-semibold text-muted-foreground">
            Última actualización operativa: Diciembre 2026 · Versión cláusula:{" "}
            <code className="rounded bg-secondary px-1.5 py-0.5 text-foreground">rgpd-v1</code>
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-3xl border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Lock className="size-4 shrink-0 text-primary" aria-hidden="true" /> 1. Base Jurídica
              y Consentimiento (Art. 6 y 9.2.a)
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Ninguna persona mayor puede ser incorporada al servicio productivo ni recibir llamadas
              automatizadas sin consentimiento previo, explícito, informado y revocable registrado
              con fecha y origen (
              <code className="rounded bg-secondary px-1 text-foreground">consent_at</code>,{" "}
              <code className="rounded bg-secondary px-1 text-foreground">consent_by</code>,{" "}
              <code className="rounded bg-secondary px-1 text-foreground">consent_version</code>).
            </p>
          </div>
          <div className="space-y-2 rounded-3xl border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" /> 2.
              Minimización y Aislamiento Multi-Tenant
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Las entidades sociales, ayuntamientos y aseguradoras operan en entornos estrictamente
              aislados mediante{" "}
              <code className="rounded bg-secondary px-1 text-foreground">org_id</code> y Row Level
              Security (RLS) en base de datos. Los datos anónimos o públicos no tienen acceso a
              registros privados (
              <code className="rounded bg-secondary px-1 text-foreground">call_logs</code>,{" "}
              <code className="rounded bg-secondary px-1 text-foreground">alerts</code>,{" "}
              <code className="rounded bg-secondary px-1 text-foreground">seniors</code>).
            </p>
          </div>
        </section>

        <section className="space-y-4 rounded-3xl border bg-card p-6 text-sm leading-relaxed text-muted-foreground shadow-sm">
          <h2 className="text-base font-extrabold text-foreground">
            3. Subencargados de Tratamiento y Residencia de Datos
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-foreground">Base de datos y autenticación:</strong> Supabase
              (AWS <code className="rounded bg-secondary px-1 text-foreground">eu-west-1</code>{" "}
              Irlanda, cifrado TLS 1.3 en tránsito y AES-256 en reposo).
            </li>
            <li>
              <strong className="text-foreground">Voz conversacional e IA clínica de apoyo:</strong>{" "}
              ElevenLabs y OpenAI bajo acuerdos DPA y políticas de cero retención/no entrenamiento
              con datos de llamadas reales en entornos productivos contratados.
            </li>
            <li>
              <strong className="text-foreground">Telefonía y despliegue web:</strong> Twilio /
              Proveedor SIP habilitado y Vercel Serverless (EU/Edge).
            </li>
          </ul>

          <h2 className="pt-2 text-base font-extrabold text-foreground">
            4. Transparencia AI Act (UE) Art. 50 y Límite Clínico
          </h2>
          <p>
            El agente telefónico OYE informa al inicio de la interacción de su naturaleza
            automatizada. Los índices UCLA-3, Yesavage GDS-5 y biomarcadores lingüísticos generados
            son{" "}
            <strong className="text-foreground">
              estimaciones orientativas de apoyo al triaje social
            </strong>{" "}
            y nunca sustituyen un diagnóstico médico profesional. Ante riesgo vital o caída aguda,
            el usuario debe contactar directamente con{" "}
            <a href="tel:112" className="font-bold text-foreground underline underline-offset-2">
              112
            </a>
            ,{" "}
            <a href="tel:061" className="font-bold text-foreground underline underline-offset-2">
              061
            </a>{" "}
            o{" "}
            <a href="tel:024" className="font-bold text-foreground underline-offset-2">
              024
            </a>
            .
          </p>

          <h2 className="pt-2 text-base font-extrabold text-foreground">
            5. Plazos de Conservación y Derechos ARSO+ / Portabilidad (Art. 15–22)
          </h2>
          <p>
            Las personas usuarias y tutores autorizados pueden solicitar acceso, rectificación,
            limitación, portabilidad estructurada en formato JSON/FHIR (Art. 20, disponible en la
            ficha de la persona o consola ONG) y supresión/anonimización inmediata (Art. 17)
            escribiendo al Delegado de Protección de Datos en{" "}
            <a
              href="mailto:privacidad@oye.app"
              className="font-bold text-primary underline underline-offset-2"
            >
              privacidad@oye.app
            </a>{" "}
            o ejecutando la exportación desde su espacio autorizado.
          </p>
        </section>
      </main>

      <footer className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 border-t px-4 py-5 text-xs text-muted-foreground md:px-8">
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <PhoneCall className="size-3.5 text-primary" aria-hidden="true" /> Urgencias sanitarias en
          España:{" "}
          <a
            href="tel:112"
            className="inline-flex min-h-8 items-center px-1 font-bold text-foreground underline underline-offset-2 hover:text-primary"
          >
            112
          </a>{" "}
          · Conducta suicida:{" "}
          <a
            href="tel:024"
            className="inline-flex min-h-8 items-center px-1 font-bold text-foreground underline underline-offset-2 hover:text-primary"
          >
            024
          </a>
        </span>
        <div className="flex flex-wrap items-center gap-2 font-bold">
          <Link
            to="/terminos"
            className="inline-flex min-h-10 items-center rounded-lg px-2 text-secondary-foreground underline-offset-2 hover:underline"
          >
            Ver Términos y Aviso Legal
          </Link>
          <Link
            to="/consola"
            className="inline-flex min-h-10 items-center rounded-lg px-2 hover:text-foreground"
          >
            Consola ONG
          </Link>
          <Link
            to="/bienvenida"
            className="inline-flex min-h-10 items-center rounded-lg px-2 hover:text-foreground"
          >
            Acceso Familia / Voluntario
          </Link>
        </div>
      </footer>
    </div>
  );
}
