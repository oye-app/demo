import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Smartphone, Sparkles } from "lucide-react";
import { OyeLogo } from "@/components/oye";
import { EnterprisePortal } from "@/components/enterprise/enterprise-portal";
import { DeviceModeBadge } from "@/components/device-mode-badge";

const ENTERPRISE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://demo-pi-rose-73.vercel.app/#organization",
      name: "OYE",
      url: "https://demo-pi-rose-73.vercel.app",
      description:
        "Plataforma de acompañamiento telefónico preventivo por voz IA y coordinación vecinal verificable para personas mayores.",
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "privacy",
          email: "privacidad@oye.app",
          availableLanguage: ["es"],
        },
        {
          "@type": "ContactPoint",
          contactType: "legal",
          email: "legal@oye.app",
          availableLanguage: ["es"],
        },
      ],
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://demo-pi-rose-73.vercel.app/empresas#software",
      name: "OYE Platform",
      applicationCategory: "HealthApplication",
      operatingSystem: "Web, Telefonía fija y móvil",
      inLanguage: "es",
      url: "https://demo-pi-rose-73.vercel.app/empresas",
      publisher: {
        "@id": "https://demo-pi-rose-73.vercel.app/#organization",
      },
      description:
        "Acompañamiento telefónico diario por voz IA sin hardware en el hogar, triaje preventivo con citas verificadas, interoperabilidad HL7 FHIR R4 y torre de control SLA con cierre vecinal.",
      featureList: [
        "Llamadas telefónicas diarias por voz natural sin hardware ni aplicación para el mayor",
        "Escalado urgente en vivo y guardia clínica ante negaciones",
        "Interoperabilidad HL7 FHIR R4 con códigos LOINC 106418-7 (UCLA-3) y 48545-8 (GDS-5)",
        "Webhooks salientes firmados con HMAC-SHA256 y protección anti-SSRF",
        "Bloqueo automático en horario silencioso 22:00-07:59 (Europe/Madrid)",
      ],
    },
  ],
} as const;

export const Route = createFileRoute("/empresas")({
  head: () => ({
    meta: [
      { title: "OYE Empresas & AAPP · Demo Desktop, ROI y Arquitectura Clínica" },
      {
        name: "description",
        content:
          "Portal B2B desktop para aseguradoras, teleasistencia, ayuntamientos y ONG: simulador ROI de cohorte, Sandbox GPT-4o anti-alucinación, HL7 FHIR R4 y acceso directo a Consola.",
      },
      {
        property: "og:title",
        content: "OYE Empresas & AAPP · Demo Desktop, ROI y Arquitectura Clínica",
      },
      {
        property: "og:description",
        content:
          "Portal B2B para aseguradoras, teleasistencia, ayuntamientos y ONG: simulador ROI, Sandbox GPT-4o, HL7 FHIR R4 y Trust Center normativo UE.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://demo-pi-rose-73.vercel.app/empresas" },
    ],
    links: [{ rel: "canonical", href: "https://demo-pi-rose-73.vercel.app/empresas" }],
  }),
  component: EmpresasRoute,
});

function EmpresasRoute() {
  return (
    <div className="min-h-dvh bg-secondary/35 text-foreground flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ENTERPRISE_JSON_LD) }}
      />

      {/* Desktop Sticky Enterprise Header */}
      <header className="sticky top-0 z-30 border-b bg-card/95 px-4 py-2.5 backdrop-blur md:px-8 print:hidden">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/empresas"
              aria-label="Inicio OYE Empresas"
              className="inline-flex min-h-10 shrink-0 items-center rounded-lg text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <OyeLogo />
            </Link>
            <span className="hidden items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-secondary-foreground sm:inline-flex">
              <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="xl:hidden">Enterprise</span>
              <span className="hidden xl:inline">
                Enterprise · Teleasistencia · Aseguradoras · AAPP
              </span>
            </span>
          </div>

          <nav
            aria-label="Secciones Enterprise"
            className="hidden items-center gap-1 whitespace-nowrap text-xs font-bold text-muted-foreground xl:flex"
          >
            <a
              href="#simulador-roi"
              className="inline-flex min-h-10 items-center rounded-lg px-2.5 transition-colors hover:bg-secondary/70 hover:text-foreground"
            >
              Simulador ROI
            </a>
            <a
              href="#sandbox-clinico"
              className="inline-flex min-h-10 items-center rounded-lg px-2.5 transition-colors hover:bg-secondary/70 hover:text-foreground"
            >
              Sandbox GPT-4o & FHIR
            </a>
            <a
              href="#comparativa"
              className="inline-flex min-h-10 items-center rounded-lg px-2.5 transition-colors hover:bg-secondary/70 hover:text-foreground"
            >
              Comparativa Global
            </a>
            <a
              href="#trust-center"
              className="inline-flex min-h-10 items-center rounded-lg px-2.5 transition-colors hover:bg-secondary/70 hover:text-foreground"
            >
              Trust Center
            </a>
            <a
              href="#piloto-30d"
              className="inline-flex min-h-10 items-center rounded-lg px-2.5 transition-colors hover:bg-secondary/70 hover:text-foreground"
            >
              Piloto 30 Días
            </a>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <DeviceModeBadge compact />
            <Link
              to="/bienvenida"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border bg-background px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-secondary"
            >
              <Smartphone className="size-3.5" aria-hidden="true" />
              App Móvil
            </Link>
            <Link
              to="/consola"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span className="sm:hidden">Consola ONG</span>
              <span className="hidden sm:inline">Consola Operativa ONG</span>
            </Link>
          </div>
        </div>
        <nav
          aria-label="Accesos rápidos Enterprise"
          className="mx-auto mt-2 flex max-w-[1380px] gap-1.5 overflow-x-auto pb-0.5 text-xs font-bold text-muted-foreground xl:hidden"
        >
          <a
            href="#simulador-roi"
            className="inline-flex min-h-9 shrink-0 items-center rounded-full border bg-background px-3 transition-colors hover:bg-secondary hover:text-foreground"
          >
            Simulador ROI
          </a>
          <a
            href="#sandbox-clinico"
            className="inline-flex min-h-9 shrink-0 items-center rounded-full border bg-background px-3 transition-colors hover:bg-secondary hover:text-foreground"
          >
            Sandbox GPT-4o
          </a>
          <a
            href="#comparativa"
            className="inline-flex min-h-9 shrink-0 items-center rounded-full border bg-background px-3 transition-colors hover:bg-secondary hover:text-foreground"
          >
            Comparativa
          </a>
          <a
            href="#trust-center"
            className="inline-flex min-h-9 shrink-0 items-center rounded-full border bg-background px-3 transition-colors hover:bg-secondary hover:text-foreground"
          >
            Trust Center
          </a>
          <a
            href="#piloto-30d"
            className="inline-flex min-h-9 shrink-0 items-center rounded-full border bg-background px-3 transition-colors hover:bg-secondary hover:text-foreground"
          >
            Piloto 30 Días
          </a>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <EnterprisePortal />
      </main>

      <footer className="border-t bg-card px-4 py-6 md:px-8">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <p className="text-pretty">
            <strong className="text-foreground">OYE Platform</strong> · Voz telefónica universal sin
            hardware · Triaje clínico + cierre vecinal verificable.
          </p>
          <div className="flex flex-wrap items-center gap-1.5 font-bold print:hidden">
            <Link
              to="/consola"
              className="inline-flex min-h-10 items-center rounded-lg px-2 text-secondary-foreground underline-offset-2 hover:underline"
            >
              Entrar a Consola de Coordinación
            </Link>
            <Link
              to="/bienvenida"
              className="inline-flex min-h-10 items-center rounded-lg px-2 hover:text-foreground"
            >
              Acceso Familia / Voluntario
            </Link>
            <Link
              to="/privacidad"
              className="inline-flex min-h-10 items-center rounded-lg px-2 hover:text-foreground"
            >
              Privacidad y RGPD
            </Link>
            <Link
              to="/terminos"
              className="inline-flex min-h-10 items-center rounded-lg px-2 hover:text-foreground"
            >
              Términos y Aviso Clínico
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
