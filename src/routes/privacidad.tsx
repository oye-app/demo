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
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 font-black text-foreground">
            <OyeLogo />
          </Link>
          <div className="flex items-center gap-3 text-xs font-bold">
            <DeviceModeBadge />
            <Link to="/terminos" className="text-muted-foreground hover:text-foreground">
              Términos y Aviso Clínico
            </Link>
            <Link
              to="/empresas"
              className="inline-flex items-center gap-1 rounded-xl border bg-background px-3 py-1.5 text-foreground hover:bg-secondary"
            >
              <ArrowLeft className="size-3.5" /> Portal B2B
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:px-8 md:py-10">
        <section className="rounded-3xl border bg-card p-6 shadow-sm md:p-8 space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
            <ShieldCheck className="size-4" /> RGPD (UE) 2016/679 · Categoría Especial Art. 9 · LOPDGDD
          </span>
          <h1 className="text-2xl font-black tracking-tight md:text-3xl">
            Política de Privacidad y Protección de Datos de OYE
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            OYE ofrece acompañamiento telefónico preventivo contra la soledad no deseada en personas mayores. Dado que las conversaciones y cuestionarios de seguimiento pueden reflejar indicadores de estado anímico, rutinas de medicación y autocuidado, tratamos la privacidad con estándares de categoría especial de salud bajo supervisión humana continua.
          </p>
          <p className="text-xs font-semibold text-muted-foreground">
            Última actualización operativa: Diciembre 2026 · Versión cláusula: <code className="rounded bg-secondary px-1.5 py-0.5">rgpd-v1</code>
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border bg-card p-5 space-y-2 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Lock className="size-4 text-primary" /> 1. Base Jurídica y Consentimiento (Art. 6 y 9.2.a)
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ninguna persona mayor puede ser incorporada al servicio productivo ni recibir llamadas automatizadas sin consentimiento previo, explícito, informado y revocable registrado con fecha y origen (<code className="bg-secondary px-1">consent_at</code>, <code className="bg-secondary px-1">consent_by</code>, <code className="bg-secondary px-1">consent_version</code>).
            </p>
          </div>
          <div className="rounded-3xl border bg-card p-5 space-y-2 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <FileText className="size-4 text-primary" /> 2. Minimización y Aislamiento Multi-Tenant
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Las entidades sociales, ayuntamientos y aseguradoras operan en entornos estrictamente aislados mediante <code className="bg-secondary px-1">org_id</code> y Row Level Security (RLS) en base de datos. Los datos anónimos o públicos no tienen acceso a registros privados (<code className="bg-secondary px-1">call_logs</code>, <code className="bg-secondary px-1">alerts</code>, <code className="bg-secondary px-1">seniors</code>).
            </p>
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-6 space-y-4 shadow-sm text-xs leading-relaxed text-muted-foreground">
          <h2 className="text-base font-extrabold text-foreground">3. Subencargados de Tratamiento y Residencia de Datos</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong className="text-foreground">Base de datos y autenticación:</strong> Supabase (AWS <code className="bg-secondary px-1">eu-west-1</code> Irlanda, cifrado TLS 1.3 en tránsito y AES-256 en reposo).</li>
            <li><strong className="text-foreground">Voz conversacional e IA clínica de apoyo:</strong> ElevenLabs y OpenAI bajo acuerdos DPA y políticas de cero retención/no entrenamiento con datos de llamadas reales en entornos productivos contratados.</li>
            <li><strong className="text-foreground">Telefonía y despliegue web:</strong> Twilio / Proveedor SIP habilitado y Vercel Serverless (EU/Edge).</li>
          </ul>

          <h2 className="pt-2 text-base font-extrabold text-foreground">4. Transparencia AI Act (UE) Art. 50 y Límite Clínico</h2>
          <p>
            El agente telefónico OYE informa al inicio de la interacción de su naturaleza automatizada. Los índices UCLA-3, Yesavage GDS-5 y biomarcadores lingüísticos generados son <strong className="text-foreground">estimaciones orientativas de apoyo al triaje social</strong> y nunca sustituyen un diagnóstico médico profesional. Ante riesgo vital o caída aguda, el usuario debe contactar directamente con <strong className="text-foreground">112 / 061 / 024</strong>.
          </p>

          <h2 className="pt-2 text-base font-extrabold text-foreground">5. Plazos de Conservación y Derechos ARSO+ / Portabilidad (Art. 15–22)</h2>
          <p>
            Las personas usuarias y tutores autorizados pueden solicitar acceso, rectificación, limitación, portabilidad estructurada en formato JSON/FHIR (Art. 20, disponible en la ficha de la persona o consola ONG) y supresión/anonimización inmediata (Art. 17) escribiendo al Delegado de Protección de Datos en <strong className="text-foreground">privacidad@oye.app</strong> o ejecutando la exportación desde su espacio autorizado.
          </p>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <PhoneCall className="size-3.5 text-primary" /> Urgencias sanitarias en España: <strong className="text-foreground">112</strong> · Conducta suicida: <strong className="text-foreground">024</strong>
          </span>
          <div className="flex items-center gap-4 font-bold">
            <Link to="/terminos" className="text-primary hover:underline">
              Ver Términos y Aviso Legal
            </Link>
            <Link to="/consola" className="hover:text-foreground">
              Consola ONG
            </Link>
            <Link to="/bienvenida" className="hover:text-foreground">
              Acceso Familia / Voluntario
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
