import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BigButton, Chip } from "@/components/oye";
import type { Alert } from "@/lib/alerts";

const NOTES = [
  "Está bien",
  "Hemos charlado",
  "Hemos dado un paseo",
  "Necesita volver a ver a alguien",
];

const SUCCESS_FEEDBACK: Record<
  "accept_alert" | "arrive_alert" | "release_alert" | "complete_alert",
  string
> = {
  accept_alert: "Visita asignada. Gracias por acercarte.",
  arrive_alert: "Llegada confirmada.",
  release_alert: "Aviso liberado para otro vecino.",
  complete_alert: "Visita cerrada y comunicada a la familia.",
};

/** The volunteer's next step for an alert: Voy yo → He llegado → Visita hecha. */
export function VisitActions({
  a,
  userId,
  busyElsewhere = false,
}: {
  a: Alert;
  userId: string;
  busyElsewhere?: boolean;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [note, setNote] = useState("");
  const mine = a.volunteer_id === userId;

  async function run(fn: "accept_alert" | "arrive_alert" | "release_alert" | "complete_alert") {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      const { data, error } =
        fn === "complete_alert"
          ? await supabase.rpc(fn, { _id: a.id, _note: note })
          : await supabase.rpc(fn, { _id: a.id });
      if (error || !data) {
        setMsg(
          fn === "accept_alert"
            ? "Otro vecino ya va, o ya tiene una visita en curso."
            : "No se pudo guardar. Inténtelo otra vez.",
        );
        return;
      }
      toast.success(SUCCESS_FEEDBACK[fn]);
      await qc.invalidateQueries({ queryKey: ["alerts"] });
    } catch {
      setMsg("Error de conexión. Inténtelo de nuevo en unos segundos.");
    } finally {
      setBusy(false);
    }
  }

  if (a.status === "open") {
    if (busyElsewhere)
      return (
        <p className="text-center text-sm text-muted-foreground">
          Termine su visita en curso para aceptar otra.
        </p>
      );
    return (
      <div className="space-y-2">
        <BigButton type="button" onClick={() => run("accept_alert")} disabled={busy}>
          {busy ? "Asignando visita…" : "Voy yo"}
        </BigButton>
        {msg && (
          <p role="alert" className="text-center text-sm font-medium text-destructive">
            {msg}
          </p>
        )}
      </div>
    );
  }
  if (!mine) return null;
  if (a.status === "accepted") {
    return (
      <div className="space-y-2">
        <BigButton type="button" onClick={() => run("arrive_alert")} disabled={busy}>
          {busy ? "Confirmando llegada…" : "He llegado"}
        </BigButton>
        <BigButton
          type="button"
          tone="quiet"
          size="sm"
          onClick={() => run("release_alert")}
          disabled={busy}
        >
          No puedo ir, que vaya otro
        </BigButton>
        {msg && (
          <p role="alert" className="text-center text-sm font-medium text-destructive">
            {msg}
          </p>
        )}
      </div>
    );
  }
  if (a.status === "arrived") {
    return (
      <div className="space-y-2.5">
        <p className="text-sm font-semibold text-foreground/85">
          ¿Cómo ha ido? (lo verá la familia)
        </p>
        <div role="group" aria-label="Resumen breve de la visita" className="flex flex-wrap gap-2">
          {NOTES.map((n) => (
            <Chip key={n} selected={note === n} onClick={() => setNote(note === n ? "" : n)}>
              {n}
            </Chip>
          ))}
        </div>
        <BigButton
          type="button"
          tone="success"
          onClick={() => run("complete_alert")}
          disabled={busy}
        >
          {busy ? "Cerrando visita…" : "Visita hecha"}
        </BigButton>
        {msg && (
          <p role="alert" className="text-center text-sm font-medium text-destructive">
            {msg}
          </p>
        )}
      </div>
    );
  }
  return null;
}
