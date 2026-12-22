import { useEffect, useRef, useState } from "react";
import { Check, Code2, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { buildFhirR4Bundle, buildNativeTriagePayload, type ConsoleCensusRow } from "@/lib/console";

export function FhirViewerCard({ census }: { census: ConsoleCensusRow[] }) {
  const [selectedId, setSelectedId] = useState(census[0]?.senior_id ?? "");
  const [format, setFormat] = useState<"native" | "fhir">("fhir");
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const row = census.find((r) => r.senior_id === selectedId) ?? census[0] ?? null;
  const payload = row
    ? format === "fhir"
      ? buildFhirR4Bundle(row)
      : buildNativeTriagePayload(row)
    : null;
  const jsonText = payload ? JSON.stringify(payload, null, 2) : "";

  if (!row || !payload) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(jsonText);
      if (!isMountedRef.current) return;
      setCopied(true);
      toast.success(format === "fhir" ? "Bundle FHIR R4 copiado" : "Webhook JSON OYE copiado");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) setCopied(false);
      }, 2000);
    } catch {
      toast.error("No se pudo copiar el JSON");
    }
  }

  function handleDownload() {
    if (!row) return;
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug =
      row.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || "senior";
    a.href = url;
    a.download = format === "fhir" ? `oye-${slug}.fhir.json` : `oye-${slug}-webhook.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <section className="rounded-3xl border bg-card p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-foreground">
            <Code2 className="size-4 text-primary" aria-hidden="true" />
            Estándar Interoperabilidad B2B (Webhook CRM / HL7 FHIR R4)
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Inspecciona, descarga o copia el JSON real de este expediente (el envío de pruebas HMAC
            se gestiona en Auditoría de Webhooks).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Persona para payload B2B"
            value={row.senior_id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 rounded-xl border bg-background px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {census.map((c) => (
              <option key={c.senior_id} value={c.senior_id}>
                {c.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Formato de payload"
            className="inline-flex rounded-xl border bg-secondary p-1 text-xs font-bold"
          >
            <button
              type="button"
              aria-pressed={format === "fhir"}
              onClick={() => setFormat("fhir")}
              className={`min-h-9 rounded-lg px-2.5 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${format === "fhir" ? "bg-card text-secondary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
            >
              FHIR R4 Bundle
            </button>
            <button
              type="button"
              aria-pressed={format === "native"}
              onClick={() => setFormat("native")}
              className={`min-h-9 rounded-lg px-2.5 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${format === "native" ? "bg-card text-secondary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
            >
              Webhook OYE JSON
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border bg-background px-3 py-1.5 text-xs font-bold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {format === "fhir" ? ".fhir.json" : ".json"}
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {copied ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>

      <pre
        role="region"
        tabIndex={0}
        aria-label={`Payload JSON ${format === "fhir" ? "HL7 FHIR R4" : "Webhook OYE"} de ${row.name}`}
        className="max-h-72 overflow-auto rounded-2xl border bg-slate-950 p-4 font-mono text-[11px] text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <code>{jsonText}</code>
      </pre>
    </section>
  );
}
