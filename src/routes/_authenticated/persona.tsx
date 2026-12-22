import { createFileRoute, useBlocker, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  KeyRound,
  Pill,
  CalendarDays,
  Cake,
  HeartHandshake,
  Sparkles,
  Download,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { BigButton, Screen, Segmented, btn } from "@/components/oye";
import { WellbeingCard } from "@/components/wellbeing-card";
import { PersonGate } from "@/components/person-context";
import { personSearch, usePerson } from "@/lib/people";
import { useMe } from "@/lib/auth";
import { lonelyLabel, timeAgo, useAlerts } from "@/lib/alerts";
import { useAllCallLogs } from "@/lib/call-logs";
import { supabase } from "@/integrations/supabase/client";
import { personDisplayName } from "@/lib/person-presentation";
import { FamilyWeeklyDigest } from "@/components/family-weekly-digest";
import { useDeviceMode } from "@/lib/device-mode";

export const Route = createFileRoute("/_authenticated/persona")({
  validateSearch: personSearch,
  head: () => ({
    meta: [
      { title: "Ficha de la persona · OYE" },
      {
        name: "description",
        content: "Agenda, contacto con llave y medida de soledad de cada persona mayor.",
      },
      { property: "og:title", content: "Ficha de la persona · OYE" },
      { property: "og:description", content: "Lo que OYE necesita saber para cuidar mejor." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <PersonGate privateData>
      <PersonPage />
    </PersonGate>
  ),
});

function PersonPage() {
  const { isDesktop } = useDeviceMode();
  const { person, sid } = usePerson();
  const [tab, setTab] = useState<"agenda" | "soledad">("agenda");
  const [erasedBypass, setErasedBypass] = useState(false);
  const name = person?.name ?? "";

  if (isDesktop) {
    return (
      <Screen title="Ficha de la persona">
        <div className="space-y-6 pb-6">
          <h1 className="sr-only">Ficha de {name ? personDisplayName(name) : "la persona"}</h1>
          {name ? <WellbeingCard senior={personDisplayName(name)} seniorId={sid} /> : null}
          {name && sid ? (
            <RgpdExportBar
              seniorId={sid}
              name={personDisplayName(name)}
              onBeforeErase={() => setErasedBypass(true)}
            />
          ) : null}
          {!name ? (
            <p className="pt-10 text-center text-muted-foreground">
              Aún no hay personas. Haga una primera llamada.
            </p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2 items-start">
              <div className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Agenda, medicación y contacto con llave
                </h2>
                <Agenda
                  key={`agenda-${sid}`}
                  name={name}
                  seniorId={sid ?? ""}
                  erased={erasedBypass}
                />
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Evolución de soledad UCLA-3 y resumen semanal
                </h2>
                <Loneliness
                  key={`loneliness-${sid}`}
                  name={personDisplayName(name)}
                  seniorId={sid}
                />
              </div>
            </div>
          )}
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Ficha de la persona">
      <h1 className="sr-only">Ficha de {name ? personDisplayName(name) : "la persona"}</h1>
      <Segmented
        ariaLabel="Secciones de la ficha"
        value={tab}
        onChange={setTab}
        items={[
          { k: "agenda", l: "Agenda y llave" },
          { k: "soledad", l: "Soledad y ánimo" },
        ]}
      />
      <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pb-2">
        {name ? <WellbeingCard senior={personDisplayName(name)} seniorId={sid} /> : null}
        {name && sid ? (
          <RgpdExportBar
            seniorId={sid}
            name={personDisplayName(name)}
            onBeforeErase={() => setErasedBypass(true)}
          />
        ) : null}
        {!name ? (
          <p className="pt-10 text-center text-muted-foreground">
            Aún no hay personas. Haga una primera llamada.
          </p>
        ) : tab === "agenda" ? (
          <Agenda key={sid} name={name} seniorId={sid ?? ""} erased={erasedBypass} />
        ) : (
          <Loneliness key={sid} name={personDisplayName(name)} seniorId={sid} />
        )}
      </div>
    </Screen>
  );
}

function Agenda({
  name,
  seniorId,
  erased = false,
}: {
  name: string;
  seniorId: string;
  erased?: boolean;
}) {
  const { user } = useMe();
  const qc = useQueryClient();
  const {
    data,
    isLoading,
    error: loadError,
  } = useQuery({
    queryKey: ["care", user.id, seniorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("senior_care")
        .select("*")
        .eq("senior_id", seniorId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [f, setF] = useState({
    key_contact_name: "",
    key_contact_phone: "",
    meds: "",
    appointments: "",
    birthday: "",
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const empty = {
    key_contact_name: "",
    key_contact_phone: "",
    meds: "",
    appointments: "",
    birthday: "",
  };
  const baseline = data
    ? {
        key_contact_name: data.key_contact_name,
        key_contact_phone: data.key_contact_phone,
        meds: data.meds,
        appointments: data.appointments,
        birthday: data.birthday,
      }
    : empty;
  const dirty = !erased && JSON.stringify(f) !== JSON.stringify(baseline) && !saved;
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: dirty,
    withResolver: true,
  });
  const hydratedSeniorRef = useRef<string | null>(null);
  useEffect(() => {
    if (!data?.id || hydratedSeniorRef.current === seniorId) return;
    hydratedSeniorRef.current = seniorId;
    setF({
      key_contact_name: data.key_contact_name ?? "",
      key_contact_phone: data.key_contact_phone ?? "",
      meds: data.meds ?? "",
      appointments: data.appointments ?? "",
      birthday: data.birthday ?? "",
    });
  }, [data, seniorId]);

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (f.key_contact_phone && !/^[+()\d\s-]{7,24}$/.test(f.key_contact_phone)) {
      toast.error("Revise el teléfono del contacto.");
      return;
    }
    setBusy(true);
    try {
      const clean = Object.fromEntries(
        Object.entries(f).map(([k, v]) => [k, v.trim().slice(0, 300)]),
      ) as typeof f;
      const { error } = data
        ? await supabase.from("senior_care").update(clean).eq("id", data.id)
        : await supabase
            .from("senior_care")
            .insert({ ...clean, senior_id: seniorId, senior_name: name, created_by: user.id });
      if (error) {
        toast.error("No se pudo guardar. Inténtelo otra vez.");
        return;
      }
      toast.success("Guardado. OYE lo tendrá en cuenta en la próxima llamada.");
      setSaved(true);
      await qc.invalidateQueries({ queryKey: ["care", user.id, seniorId] });
      if (blocker.status === "blocked") blocker.proceed();
    } catch {
      toast.error("No se pudo guardar. Inténtelo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  const field = (
    k: keyof typeof f,
    label: string,
    ph: string,
    Icon: typeof Pill,
    type = "text",
  ) => (
    <label className="block">
      <span className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
        <Icon className="size-4 text-primary" aria-hidden="true" />
        {label}
      </span>
      <input
        type={type}
        value={f[k]}
        onChange={(e) => {
          setSaved(false);
          setF({ ...f, [k]: e.target.value });
        }}
        placeholder={ph}
        className="h-12 w-full rounded-xl border bg-card px-3 text-base outline-none focus:ring-2 focus:ring-ring"
      />
    </label>
  );

  if (loadError)
    return (
      <p role="alert" className="text-destructive">
        No se pudo cargar la ficha. Vuelve a intentarlo desde Inicio.
      </p>
    );
  if (isLoading)
    return (
      <div role="status" aria-label="Cargando ficha" className="space-y-3">
        <span className="sr-only">Cargando ficha…</span>
        <div aria-hidden="true" className="space-y-3 rounded-3xl bg-card p-4 shadow-card">
          <div className="h-4 w-56 max-w-full animate-pulse rounded bg-secondary motion-reduce:animate-none" />
          {[0, 1].map((slot) => (
            <div key={slot} className="space-y-1.5">
              <div className="h-4 w-32 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-secondary/70 motion-reduce:animate-none" />
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="space-y-3 rounded-3xl bg-card p-4 shadow-card">
          <div className="h-4 w-52 max-w-full animate-pulse rounded bg-secondary motion-reduce:animate-none" />
          {[0, 1, 2].map((slot) => (
            <div key={slot} className="space-y-1.5">
              <div className="h-4 w-28 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-secondary/70 motion-reduce:animate-none" />
            </div>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="h-14 w-full animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none"
        />
      </div>
    );

  return (
    <form onSubmit={save} className="space-y-3">
      <section className="space-y-3 rounded-3xl bg-card p-4 shadow-card">
        <p className="text-sm font-semibold">
          Si {personDisplayName(name)} no contesta, ¿quién tiene llave?
        </p>
        {field("key_contact_name", "Contacto con llave", "Ej.: Rosa, vecina del 2.º", KeyRound)}
        {field("key_contact_phone", "Teléfono del contacto", "600 000 000", KeyRound, "tel")}
      </section>
      <section className="space-y-3 rounded-3xl bg-card p-4 shadow-card">
        <p className="text-sm font-semibold">Lo que OYE recordará en la llamada</p>
        {field("meds", "Medicación", "Ej.: tensión por la mañana", Pill)}
        {field("appointments", "Citas", "Ej.: médico el jueves 10:00", CalendarDays)}
        {field("birthday", "Cumpleaños", "Ej.: 14 de marzo", Cake)}
      </section>
      <AlertDialog
        open={blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (!open && !busy && blocker.status === "blocked") blocker.reset();
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">Cambios sin guardar</AlertDialogTitle>
            <AlertDialogDescription>
              Tienes modificaciones pendientes en la ficha. Guarda antes de salir para no perderlas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2 pt-2">
            <AlertDialogCancel asChild>
              <button
                type="button"
                disabled={busy}
                onClick={() => blocker.status === "blocked" && blocker.reset()}
                className={btn("ghost")}
              >
                Seguir editando
              </button>
            </AlertDialogCancel>
            <BigButton disabled={busy} onClick={() => void save()}>
              {busy ? "Guardando…" : "Guardar y salir"}
            </BigButton>
            <BigButton
              tone="quiet"
              disabled={busy}
              onClick={() => blocker.status === "blocked" && blocker.proceed()}
            >
              Descartar
            </BigButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <BigButton disabled={busy}>{busy ? "Guardando…" : "Guardar"}</BigButton>
    </form>
  );
}

function Loneliness({ name, seniorId }: { name: string; seniorId?: string | undefined }) {
  const { data: callLogs = [] } = useAllCallLogs(seniorId);
  const { data: alerts = [] } = useAlerts();

  const fromLogs = callLogs
    .filter((l) => l.status === "completada")
    .map((l) => {
      const est = Number(l.report?.evaluacion_escalas?.soledad_ucla?.puntuacion_estimada ?? 3);
      return {
        score: Number.isFinite(est) && est >= 3 ? est : 3,
        at: l.created_at,
        evidence: l.report?.evaluacion_escalas?.soledad_ucla?.evidencia_escuchada,
      };
    });

  const fromAlerts = alerts
    .filter((a) => a.loneliness_score != null)
    .flatMap((a) =>
      a.loneliness_score == null
        ? []
        : [{ score: a.loneliness_score, at: a.created_at, evidence: a.summary }],
    );

  const scored = (fromLogs.length > 0 ? fromLogs : fromAlerts).slice(0, 8);
  const last = scored[0];
  const first = scored.length > 1 ? scored[scored.length - 1] : undefined;
  const max = Math.max(...scored.map((s) => s.score), 9);

  return (
    <div className="space-y-3">
      <section className="rounded-3xl bg-card p-4 shadow-card">
        <div className="flex items-center gap-2">
          <HeartHandshake className="size-5 text-primary" aria-hidden="true" />
          <h2 className="font-extrabold">Cómo se siente {name}</h2>
        </div>
        {last ? (
          <>
            <p className="mt-2 text-2xl font-extrabold">
              {lonelyLabel(last.score)}{" "}
              <span className="text-base font-semibold tabular-nums text-muted-foreground">
                · {last.score}/9 (UCLA-3)
              </span>
            </p>
            {last.evidence && (
              <p className="mt-1 text-xs italic text-muted-foreground">{last.evidence}</p>
            )}
            {first && (
              <p className="mt-1.5 text-sm text-muted-foreground">
                {last.score < first.score
                  ? `Ha mejorado ${first.score - last.score} puntos desde la primera llamada`
                  : last.score > first.score
                    ? "Ha empeorado: conviene más visitas"
                    : "Se mantiene estable en las últimas llamadas"}
              </p>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Aún sin medir. La IA la calcula en la próxima llamada.
          </p>
        )}
      </section>
      {scored.length > 1 && (
        <section
          className="rounded-3xl bg-card p-4 shadow-card"
          aria-label="Evolución de la soledad"
        >
          <p className="mb-3 text-sm font-semibold">
            Evolución por llamada (escala UCLA-3 · menor es mejor)
          </p>
          <div className="flex h-24 items-end gap-2">
            {[...scored].reverse().map((s, i) => (
              <div key={`${s.at}-${i}`} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="text-[11px] font-bold tabular-nums text-muted-foreground">
                  {s.score}/9
                </span>
                <span
                  aria-hidden="true"
                  className={`w-full rounded-t-md ${s.score >= 6 ? "bg-amber-700" : "bg-success"}`}
                  style={{ height: `${Math.max(25, (s.score / max) * 100)}%` }}
                />
              </div>
            ))}
          </div>
        </section>
      )}
      <p className="flex gap-2 rounded-2xl bg-secondary p-3 text-xs text-secondary-foreground">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          La IA la calcula de forma orientativa en cada llamada escuchando cómo habla {name}. Escala
          UCLA-3 (3 a 9): 3–5 sin riesgo de soledad; 6–9 requiere mayor acompañamiento.
        </span>
      </p>
      <FamilyWeeklyDigest seniorName={name} seniorId={seniorId} logs={callLogs} />
    </div>
  );
}

function RgpdExportBar({
  seniorId,
  name,
  onBeforeErase,
  onErased,
}: {
  seniorId: string;
  name: string;
  onBeforeErase?: () => void;
  onErased?: () => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [exporting, setExporting] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [confirmStep, setConfirmStep] = useState<1 | 2>(1);
  const [erasing, setErasing] = useState(false);
  const revokeTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    return () => {
      for (const timer of revokeTimersRef.current) {
        clearTimeout(timer);
      }
      revokeTimersRef.current = [];
    };
  }, []);

  async function handleExport() {
    setExporting(true);
    try {
      const { data, error } = await supabase.rpc(
        "export_senior_rgpd_data" as never,
        {
          _senior_id: seniorId,
        } as never,
      );
      if (error || !data) throw error ?? new Error("Sin datos exportables");
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `oye-rgpd-${name.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      const timer = setTimeout(() => {
        URL.revokeObjectURL(url);
        revokeTimersRef.current = revokeTimersRef.current.filter((entry) => entry !== timer);
      }, 60_000);
      revokeTimersRef.current.push(timer);
      toast.success("Historial RGPD exportado en JSON");
    } catch {
      toast.error("No se pudo exportar el historial RGPD.");
    } finally {
      setExporting(false);
    }
  }

  async function handleErase() {
    setErasing(true);
    try {
      const { data, error } = await supabase.rpc("erase_senior_rgpd_data", {
        _senior_id: seniorId,
      });
      if (error) {
        const msg = error.message || "";
        if (msg.includes("Active visit")) {
          toast.error(
            "Hay una visita voluntaria en curso; finalízala antes de suprimir el expediente.",
          );
        } else if (msg.includes("Protected demo fixture")) {
          toast.error(
            "El perfil de demostración protegida (Carmen/Antonio) no puede suprimirse en el entorno sandbox; puedes probar el borrado creando una persona demo nueva.",
          );
        } else {
          toast.error("No se pudo suprimir el expediente RGPD. Inténtalo de nuevo.");
        }
        return;
      }

      if (data === true) {
        onBeforeErase?.();
        toast.success(`Datos de ${name} suprimidos conforme al Art. 17 RGPD.`);
        setEraseOpen(false);
        setConfirmStep(1);
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["person-options"] }),
          qc.invalidateQueries({ queryKey: ["public-data"] }),
          qc.invalidateQueries({ queryKey: ["call-logs"] }),
          qc.invalidateQueries({ queryKey: ["me"] }),
          qc.invalidateQueries({ queryKey: ["people"] }),
          qc.invalidateQueries({ queryKey: ["call_logs"] }),
          qc.invalidateQueries({ queryKey: ["alerts"] }),
        ]);
        if (onErased) {
          onErased();
        } else {
          await navigate({ to: "/", search: {} });
        }
        return;
      }

      toast.error("No se encontró el expediente para suprimir.");
    } catch {
      toast.error("No se pudo suprimir el expediente RGPD. Inténtalo de nuevo.");
    } finally {
      setErasing(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border bg-card px-4 py-3 text-xs shadow-xs">
      <span className="min-w-0 text-muted-foreground">
        Derechos RGPD <strong className="text-foreground">Art. 17 y Art. 20</strong> ({name})
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={exporting || erasing}
          onClick={() => void handleExport()}
          className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border bg-secondary px-3 py-2 text-left font-bold text-primary hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <Download className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{exporting ? "Exportando…" : "Exportar historial RGPD (JSON)"}</span>
        </button>

        <AlertDialog
          open={eraseOpen}
          onOpenChange={(open) => {
            if (erasing) return;
            setEraseOpen(open);
            if (!open) setConfirmStep(1);
          }}
        >
          <AlertDialogTrigger asChild>
            <button
              type="button"
              disabled={exporting || erasing}
              className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-left font-bold text-destructive hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
            >
              <Trash2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Suprimir datos (Art. 17 RGPD)</span>
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
            {confirmStep === 1 ? (
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
                    Suprimir datos de {name} (Art. 17 RGPD)
                  </AlertDialogTitle>
                  <AlertDialogDescription asChild>
                    <div className="space-y-2 text-left text-sm text-muted-foreground">
                      <p>
                        Esta acción anonimizará y revocará de forma permanente los siguientes datos
                        del expediente:
                      </p>
                      <ul className="list-disc space-y-1 pl-5 text-xs text-foreground">
                        <li>Identidad, teléfono, dirección y notas personales.</li>
                        <li>Ficha de cuidados, medicación, citas y contacto con llave.</li>
                        <li>Transcripciones de llamadas, informes y alertas asociadas.</li>
                        <li>Programación activa de llamadas automáticas y consentimiento.</li>
                      </ul>
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="gap-2 sm:gap-2">
                  <AlertDialogCancel disabled={erasing}>Cancelar</AlertDialogCancel>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={erasing}
                    onClick={() => setConfirmStep(2)}
                  >
                    Continuar con la supresión
                  </Button>
                </AlertDialogFooter>
              </>
            ) : (
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
                    Segunda confirmación obligatoria
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    ¿Confirmas definitivamente la supresión y anonimización de {name}? El expediente
                    dejará de estar activo, se detendrán todas las llamadas programadas y esta
                    operación no se puede deshacer.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="gap-2 sm:gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={erasing}
                    onClick={() => setConfirmStep(1)}
                  >
                    Volver
                  </Button>
                  <AlertDialogCancel disabled={erasing}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={erasing}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={(e) => {
                      e.preventDefault();
                      void handleErase();
                    }}
                  >
                    {erasing ? "Suprimiendo…" : "Sí, suprimir definitivamente"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </>
            )}
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
