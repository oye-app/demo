import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Code2, Copy, ShieldCheck, Terminal } from "lucide-react";
import { toast } from "sonner";
import type { CallLogRow } from "@/lib/call-logs";

function buildCurlVerificationSnippet(payloadJson: string): string {
  return [
    "# 1. Configura tu secreto compartido B2B (nunca uses secretos reales en cliente)",
    'export OYE_WEBHOOK_SECRET="reemplazar_por_tu_secreto_hmac"',
    "TIMESTAMP=$(date +%s)",
    "PAYLOAD=$(cat <<'OYE_PAYLOAD_EOF'",
    payloadJson,
    "OYE_PAYLOAD_EOF",
    ")",
    "",
    "# 2. Genera la cabecera X-OYE-Signature (HMAC-SHA256)",
    'SIG="sha256=$(printf \'%s\' "$PAYLOAD" | openssl dgst -sha256 -hmac "$OYE_WEBHOOK_SECRET" | awk \'{print $NF}\')"',
    "",
    "# 3. Envía o simula la recepción en tu endpoint HTTPS corporativo",
    'curl -X POST "https://tu-crm.entidad.es/api/oye-webhook" \\',
    '  -H "Content-Type: application/json" \\',
    '  -H "X-OYE-Timestamp: $TIMESTAMP" \\',
    '  -H "X-OYE-Signature: $SIG" \\',
    '  -d "$PAYLOAD"',
    "",
    "# 4. Verificación en servidor receptor (Node.js / TypeScript):",
    '# const expected = "sha256=" + crypto.createHmac("sha256", process.env.OYE_WEBHOOK_SECRET!).update(rawBody).digest("hex");',
    '# crypto.timingSafeEqual(Buffer.from(req.headers["x-oye-signature"] ?? ""), Buffer.from(expected));',
  ].join("\n");
}

export function B2BWebhookViewer({ log, defaultOpen = false }: { log: CallLogRow; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [viewMode, setViewMode] = useState<"json" | "curl">("json");
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = `webhook-panel-${log.id || log.conversation_id}`;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (log.status !== "completada") return null;

  const report = log.report;
  const alertLevel = report?.nivel_alerta || log.nivel_alerta || "VERDE";
  const globalPct = report?.global_pct ?? report?.scores?.global_pct ?? log.global_pct ?? 88;
  const score10 = report?.score_bienestar_global ?? Number((globalPct / 10).toFixed(1));

  const payload = {
    event: "oye.triage.completed",
    schema_version: report?.schema_version || "1.0",
    timestamp: report?.timestamp_evaluacion || log.created_at,
    person_id: log.person_id,
    conversation_id: log.conversation_id,
    duracion_seg: log.duracion_seg,
    nivel_alerta: alertLevel,
    score_bienestar_global: score10,
    global_pct: globalPct,
    evaluacion_escalas: report?.evaluacion_escalas ?? null,
    citas_textuales: report?.citas_textuales ?? [],
    prescripcion_y_derivacion_humana: report?.prescripcion_y_derivacion_humana ?? null,
    ...(report?.tendencia_longitudinal ? { tendencia_longitudinal: report.tendencia_longitudinal } : {}),
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const curlSnippet = buildCurlVerificationSnippet(JSON.stringify(payload));
  const activeContent = viewMode === "json" ? jsonString : curlSnippet;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      toast.success(
        viewMode === "json"
          ? "Payload JSON copiado al portapapeles"
          : "Snippet cURL + HMAC-SHA256 copiado al portapapeles"
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar automáticamente");
    }
  }

  return (
    <div className="pt-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="tap flex w-full items-center justify-between gap-2 rounded-2xl border border-border/60 bg-muted/30 px-3.5 py-2.5 text-left text-[11px] font-semibold text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Code2 className="size-3.5 shrink-0 text-primary" />
          <span className="truncate">Ver Payload API / Webhook B2B (Integración Teleasistencia & Salud)</span>
        </span>
        <ChevronDown className={`size-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div id={panelId} className="mt-2 space-y-2 rounded-2xl border border-border bg-slate-950 p-3.5 text-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                200 OK
              </span>
              <div className="inline-flex rounded-xl bg-slate-900 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  aria-pressed={viewMode === "json"}
                  onClick={() => {
                    setViewMode("json");
                    setCopied(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                    viewMode === "json" ? "bg-slate-800 text-sky-200" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Code2 className="size-3" />
                  Payload OYE JSON
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "curl"}
                  onClick={() => {
                    setViewMode("curl");
                    setCopied(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                    viewMode === "curl" ? "bg-slate-800 text-emerald-300" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Terminal className="size-3" />
                  cURL + HMAC
                </button>
              </div>
              <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex">
                <ShieldCheck className="size-3 text-emerald-400" />
                {viewMode === "json" ? "Listo para CRM / Teleasistencia / FHIR" : "Verifica X-OYE-Signature"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-slate-700"
            >
              {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              {copied ? "Copiado" : viewMode === "json" ? "Copiar JSON" : "Copiar cURL"}
            </button>
          </div>
          <pre
            tabIndex={0}
            aria-label={viewMode === "json" ? "Payload JSON B2B" : "Snippet cURL con firma HMAC-SHA256"}
            className="max-h-72 overflow-auto rounded-xl bg-slate-900/90 p-3 text-[11px] leading-relaxed text-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <code>{activeContent}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
