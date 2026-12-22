import { useMemo, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { parseSeniorCsv, SAMPLE_BARRIO_CSV } from "@/lib/console";

const MAX_IMPORT_ROWS = 500;
const MAX_CSV_BYTES = 2 * 1024 * 1024;

export function BatchImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [rgpdConsentConfirmed, setRgpdConsentConfirmed] = useState(false);

  const parsed = useMemo(
    () => (raw.trim() ? parseSeniorCsv(raw) : { rows: [], warnings: [] }),
    [raw],
  );
  const rowsToImport = parsed.rows.slice(0, MAX_IMPORT_ROWS);

  function handleClose() {
    if (busy) return;
    setRgpdConsentConfirmed(false);
    onClose();
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) {
      toast.error("El archivo CSV supera el límite de 2 MB.");
      e.target.value = "";
      return;
    }
    const text = await file.text();
    setRaw(text);
  }

  async function handleImport() {
    if (busy || rowsToImport.length === 0 || !rgpdConsentConfirmed) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("console_batch_upsert_seniors", {
        _rows: rowsToImport as never,
      });
      const summary = data?.[0];
      if (error || !summary) {
        throw error ?? new Error("Importación rechazada o sin organización autorizada.");
      }
      toast.success(
        `Importación completada: ${summary.inserted_count} altas · ${summary.updated_count} actualizadas`,
      );
      await qc.invalidateQueries({ queryKey: ["console"] });
      await qc.invalidateQueries({ queryKey: ["people"] });
      setRaw("");
      setRgpdConsentConfirmed(false);
      onClose();
    } catch {
      toast.error(
        "No se pudo completar la carga en lote. Verifica permisos de coordinación, consentimiento y formato.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) handleClose();
      }}
    >
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden rounded-3xl p-0">
        <div className="border-b px-6 py-4 pr-12">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <DialogTitle className="text-lg font-extrabold text-foreground">
                Alta Masiva de Personas Mayores (CSV / Excel)
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Carga hasta 500 mayores por lote con medicación, citas y vecino con llave. Admite
                punto y coma (;) o coma (,).
              </DialogDescription>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/15 focus-within:ring-2 focus-within:ring-ring">
              <Upload className="size-3.5" aria-hidden="true" />
              Subir archivo .CSV
              <input
                type="file"
                accept=".csv,.txt"
                disabled={busy}
                className="sr-only"
                onChange={(e) => void handleFile(e)}
              />
            </label>
            <button
              type="button"
              onClick={() => setRaw(SAMPLE_BARRIO_CSV)}
              className="min-h-10 rounded-xl border border-border bg-secondary/70 px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cargar plantilla de barrio (3 mayores ejemplo)
            </button>
            {raw && (
              <button
                type="button"
                onClick={() => setRaw("")}
                className="min-h-10 rounded-xl px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Limpiar
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="batch-csv-input"
              className="mb-1 block text-xs font-bold text-muted-foreground"
            >
              Pega aquí filas desde Excel o CSV (nombre;edad;telefono;barrio;familia;llave;
              telefono_llave;medicacion;citas)
            </label>
            <textarea
              id="batch-csv-input"
              rows={6}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={SAMPLE_BARRIO_CSV}
              className="w-full rounded-2xl border bg-background p-3 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {parsed.warnings.length > 0 && (
            <div
              role="status"
              className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
            >
              <p className="mb-1 flex items-center gap-1.5 font-bold text-amber-900">
                <AlertCircle className="size-4 text-amber-700" aria-hidden="true" /> Avisos de
                validación ({parsed.warnings.length})
              </p>
              <ul className="list-disc space-y-0.5 pl-4">
                {parsed.warnings.slice(0, 6).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {parsed.rows.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="size-4" aria-hidden="true" /> Vista previa:{" "}
                {parsed.rows.length} personas listas para importar
              </p>
              <div
                role="region"
                tabIndex={0}
                aria-label="Vista previa de personas a importar"
                className="max-h-52 overflow-auto rounded-2xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-secondary text-[11px] font-bold uppercase text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2">
                        Nombre
                      </th>
                      <th scope="col" className="px-3 py-2">
                        Edad
                      </th>
                      <th scope="col" className="px-3 py-2">
                        Teléfono
                      </th>
                      <th scope="col" className="px-3 py-2">
                        Barrio
                      </th>
                      <th scope="col" className="px-3 py-2">
                        Llave
                      </th>
                      <th scope="col" className="px-3 py-2">
                        Medicación
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {parsed.rows.slice(0, 20).map((r, i) => (
                      <tr key={`${r.name}-${i}`} className="bg-card">
                        <td className="px-3 py-1.5 font-bold">{r.name}</td>
                        <td className="px-3 py-1.5 tabular-nums">{r.age ?? "—"}</td>
                        <td className="px-3 py-1.5 font-mono">{r.phone || "—"}</td>
                        <td className="px-3 py-1.5">{r.neighborhood}</td>
                        <td className="px-3 py-1.5">{r.key_contact_name || "—"}</td>
                        <td className="max-w-44 truncate px-3 py-1.5">{r.meds || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex items-start gap-2.5 rounded-2xl border border-primary/25 bg-primary/5 p-3 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={rgpdConsentConfirmed}
                  onChange={(e) => setRgpdConsentConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 rounded border-primary accent-primary"
                />
                <span>
                  Confirmo como coordinador/a que la entidad cuenta con{" "}
                  <strong>consentimiento explícito RGPD Art. 9.2(a)</strong> e información previa de
                  las personas mayores o tutores para recibir llamadas automatizadas de seguimiento
                  preventivo.
                </span>
              </label>
            </div>
          )}
          {parsed.rows.length > MAX_IMPORT_ROWS && (
            <p
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950"
            >
              Se detectaron {parsed.rows.length} filas. Este lote importará las primeras{" "}
              {MAX_IMPORT_ROWS}; divide el archivo para cargar el resto.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t bg-secondary/30 px-6 py-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            className="min-h-10 rounded-xl border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-secondary disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy || rowsToImport.length === 0 || !rgpdConsentConfirmed}
            onClick={() => void handleImport()}
            className="min-h-10 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {busy ? "Importando…" : `Importar ${rowsToImport.length} personas`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
