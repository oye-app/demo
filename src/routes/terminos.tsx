import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, FileCheck2, ArrowLeft, Shield } from "lucide-react";
import { OyeLogo } from "@/components/oye";
import { DeviceModeBadge } from "@/components/device-mode-badge";

export const Route = createFileRoute("/terminos")({
  head: () => ({
    meta: [
      { title: "Términos de Uso y Aviso Clínico (No Médico / MDR) · OYE" },
      {
        name: "description",
        content:
          "Condiciones de servicio, alcance no diagnóstico (MDR / AI Act), horarios silenciosos Europe/Madrid y responsabilidades operativas de entidades usuarias de OYE.",
      },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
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
              to="/privacidad"
              className="inline-flex min-h-10 items-center rounded-xl px-2.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Privacidad RGPD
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950">
            <AlertTriangle className="size-4 text-amber-700" aria-hidden="true" /> Aviso Operativo &
            No Producto Sanitario (MDR UE 2017/745)
          </span>
          <h1 className="text-2xl font-black tracking-tight text-balance md:text-3xl">
            Términos de Servicio, Límites Clínicos y Responsabilidades Operativas
          </h1>
          <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
            El uso de la plataforma OYE, tanto en su modalidad de demostración como en despliegues
            para ONG, aseguradoras y servicios sociales, está sujeto a las siguientes condiciones
            esenciales de seguridad.
          </p>
        </section>

        <section className="space-y-4 rounded-3xl border bg-card p-6 text-sm leading-relaxed text-muted-foreground shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-foreground">
            <FileCheck2 className="size-4 shrink-0 text-primary" aria-hidden="true" /> 1. Naturaleza
            Preventiva No Diagnóstica
          </h2>
          <p>
            OYE es una herramienta de acompañamiento conversacional y coordinación de voluntariado
            vecinal. No constituye un dispositivo médico certificado bajo el Reglamento (UE)
            2017/745 (MDR), no realiza diagnósticos clínicos, no prescribe tratamientos
            farmacológicos ni sustituye a los servicios públicos de teleasistencia o urgencias
            médicas (
            <a href="tel:112" className="font-bold text-foreground underline underline-offset-2">
              112
            </a>{" "}
            /{" "}
            <a href="tel:061" className="font-bold text-foreground underline underline-offset-2">
              061
            </a>{" "}
            /{" "}
            <a href="tel:024" className="font-bold text-foreground underline underline-offset-2">
              024
            </a>
            ).
          </p>

          <h2 className="flex items-center gap-2 pt-2 text-base font-extrabold text-foreground">
            <Shield className="size-4 shrink-0 text-primary" aria-hidden="true" /> 2. Obligaciones
            de Entidades Operadoras (ONG / B2B)
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Acreditar el consentimiento explícito RGPD Art. 9.2(a) antes de cargar padrones o
              activar llamadas periódicas.
            </li>
            <li>
              Verificar por personal humano toda alerta calificada como{" "}
              <strong className="text-foreground">AMARILLO o ROJO</strong> conforme al Protocolo de
              Seguridad Clínica.
            </li>
            <li>
              Respetar el bloqueo nocturno (
              <strong className="text-foreground">
                Quiet Hours 22:00–07:59 hora Europe/Madrid
              </strong>
              ) para llamadas rutinarias.
            </li>
            <li>
              Utilizar los datos de contacto y llaves de emergencia exclusivamente para el cierre
              asistencial autorizado y auditable.
            </li>
          </ul>

          <h2 className="pt-2 text-base font-extrabold text-foreground">
            3. Entorno de Demostración
          </h2>
          <p>
            El modo demostración utiliza perfiles ficticios (
            <code className="rounded bg-secondary px-1 text-foreground">is_demo = true</code>)
            completamente segregados de cualquier cohorte real. Está prohibido introducir datos
            personales reales de terceros en sesiones públicas de demostración.
          </p>
        </section>
      </main>

      <footer className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 border-t px-4 py-5 text-xs text-muted-foreground md:px-8">
        <span className="inline-flex flex-wrap items-center gap-1">
          Contacto legal y cumplimiento:{" "}
          <a
            href="mailto:legal@oye.app"
            className="inline-flex min-h-9 items-center px-1 font-bold text-secondary-foreground underline underline-offset-2"
          >
            legal@oye.app
          </a>
        </span>
        <div className="flex flex-wrap items-center gap-2 font-bold">
          <Link
            to="/privacidad"
            className="inline-flex min-h-10 items-center rounded-lg px-2 text-secondary-foreground underline-offset-2 hover:underline"
          >
            Política de Privacidad y RGPD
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
