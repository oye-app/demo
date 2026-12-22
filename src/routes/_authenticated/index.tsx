import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import {
  Building2,
  ChevronRight,
  ChevronLeft,
  ClipboardList,
  History,
  Phone,
  Settings2,
  Plus,
  Users,
  ShieldAlert,
  Clock,
} from "lucide-react";
import { Screen, Segmented, BigButton } from "@/components/oye";
import { AlertCard } from "@/components/alert-card";
import { WellbeingCard } from "@/components/wellbeing-card";
import { PersonGate } from "@/components/person-context";
import { personSearch, usePerson, usePeople } from "@/lib/people";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMe } from "@/lib/auth";
import { MOOD, NEED, minutesWaiting, useAlerts, waitLabel, type Alert } from "@/lib/alerts";
import { VisitActions } from "@/components/visit-actions";
import { PersonAvatar } from "@/components/person-avatar";
import { personDisplayName } from "@/lib/person-presentation";
import { personRequestSchema } from "@/lib/person-request";
import { addPerson } from "@/lib/person.functions";
import { useAllCallLogs, useLatestCallLog } from "@/lib/call-logs";
import { SituationReportCard } from "@/components/situation-report";
import { LongitudinalTrendCard } from "@/components/longitudinal-trend";
import { FamilyWeeklyDigest } from "@/components/family-weekly-digest";
import { useDeviceMode } from "@/lib/device-mode";

export const Route = createFileRoute("/_authenticated/")({
  validateSearch: personSearch,
  head: () => ({
    meta: [
      { title: "OYE · La IA llama. El humano acude." },
      {
        name: "description",
        content:
          "OYE llama cada día a las personas mayores que viven solas. Si algo va mal, avisa a un vecino y a la familia.",
      },
      { property: "og:title", content: "OYE · La IA llama. El humano acude." },
      {
        property: "og:description",
        content: "Una llamada al día para mayores que viven solos. Sin app.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const { profile } = useMe();
  const { sid, person } = usePerson();
  if (sid)
    return (
      <PersonGate>
        <Screen>
          {profile.persona === "voluntario" ? (
            <SelectedVisit />
          ) : (
            person && (
              <FamilyHome senior={personDisplayName(person.name)} relation={person.relation} />
            )
          )}
        </Screen>
      </PersonGate>
    );
  return (
    <Screen>
      <p className="pt-1 text-sm text-muted-foreground">Hola, {profile.full_name.split(" ")[0]}</p>
      {profile.persona === "ong" ? <NgoHome /> : <PeopleSelector />}
    </Screen>
  );
}

function PeopleSelector() {
  const { profile, user } = useMe();
  const navigate = useNavigate();
  const add = useServerFn(addPerson);
  const { isDesktop } = useDeviceMode();
  const { data: membership, isPending: checkingDemo } = useQuery({
    queryKey: ["demo-membership", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demo_members")
        .select("kind")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const immediate = membership?.kind === "familia" || membership?.kind === "ong";
  const { data: people = [], isPending, error } = usePeople();
  const { data: alerts = [] } = useAlerts(true);
  const { data: allCallLogs = [] } = useAllCallLogs(undefined, profile.persona !== "voluntario");
  const qc = useQueryClient();
  const [tab, setTab] = useState("open");
  const [lastId, setLastId] = useState("");
  useEffect(() => {
    setLastId(sessionStorage.getItem(`oye-person-${user.id}`) ?? "");
  }, [user.id]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [requestError, setRequestError] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: requests = [] } = useQuery({
    queryKey: ["links", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("person_links")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "pending");
      if (error) throw error;
      return data ?? [];
    },
  });
  const volunteer = profile.persona === "voluntario";
  const visits = alerts.filter((a) => a.volunteer_id === user.id);
  const opportunities = alerts
    .filter((a) => a.status === "open")
    .sort(
      (a, b) =>
        Number(b.mood === "no_contesta") - Number(a.mood === "no_contesta") ||
        +new Date(a.created_at) - +new Date(b.created_at),
    );
  const list = volunteer
    ? tab === "open"
      ? opportunities
      : visits
    : [...people].sort((a, b) => {
        const urgent = (id: string) =>
          allCallLogs.some((c) => c.person_id === id && c.status === "urgencia_en_curso") ||
          alerts.some((x) => x.senior_id === id && x.status === "open")
            ? 1
            : 0;
        return urgent(b.id) - urgent(a.id) || a.name.localeCompare(b.name);
      });

  async function request(e: React.FormEvent) {
    e.preventDefault();
    setRequestError("");
    const parsed = personRequestSchema.safeParse({
      requested_name: name,
      relation,
      requested_phone: phone,
      requested_age: age,
    });
    if (!parsed.success) {
      setRequestError(parsed.error.issues[0]?.message ?? "Revise los datos");
      return;
    }
    setBusy(true);
    try {
      if (immediate) {
        const result = await add({ data: parsed.data });
        await qc.invalidateQueries({ queryKey: ["people", user.id] });
        toast.success("Persona añadida correctamente");
        await navigate({ to: "/", search: { sid: result.id } });
      } else {
        const { error } = await supabase
          .from("person_links")
          .insert({ user_id: user.id, ...parsed.data });
        if (error) throw error;
        await qc.invalidateQueries({ queryKey: ["links"] });
        toast.success("Solicitud enviada para revisión");
      }
      setAdding(false);
      setName("");
      setRelation("");
      setPhone("");
      setAge("");
    } catch {
      toast.error(immediate ? "No se pudo añadir la persona." : "No se pudo enviar la solicitud.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">{volunteer ? "Personas" : "Mis personas"}</h1>
        {isDesktop && !volunteer && !adding && (
          <button
            type="button"
            disabled={checkingDemo}
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="size-4" />
            Añadir persona
          </button>
        )}
      </div>
      {volunteer && (
        <div className="mt-3 max-w-lg">
          <Segmented
            value={tab}
            onChange={setTab}
            items={[
              { k: "open", l: "Avisos para ti", n: opportunities.length },
              { k: "mine", l: "Mis visitas", n: visits.length },
            ]}
          />
        </div>
      )}
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto pb-3">
        {isPending && (
          <div
            role="status"
            aria-label="Cargando personas"
            className={isDesktop ? "grid gap-3 md:grid-cols-2" : "space-y-3"}
          >
            <span className="sr-only">Cargando…</span>
            {[0, 1, 2].map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="flex min-h-24 items-center gap-3 rounded-2xl border bg-card p-4 shadow-xs"
              >
                <div className="size-12 shrink-0 animate-pulse rounded-full bg-secondary motion-reduce:animate-none" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-36 max-w-full animate-pulse rounded bg-secondary motion-reduce:animate-none" />
                  <div className="h-3 w-48 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
                </div>
                <div className="h-6 w-20 max-w-full shrink-0 animate-pulse rounded-full bg-secondary motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="py-8 text-center text-destructive">
            No se pudieron cargar las personas.
          </p>
        )}
        <ul className={isDesktop ? "grid gap-3 md:grid-cols-2" : "space-y-2.5"}>
          {list.map((item) => {
            const isAlert = "senior_id" in item;
            const id = isAlert ? item.senior_id : item.id;
            if (!id) return null;
            const label = personDisplayName(isAlert ? item.senior_name : item.name);
            const latestCall = allCallLogs.find((c) => c.person_id === id);
            const latestAlert = isAlert ? item : alerts.find((a) => a.senior_id === id);

            let badgeLabel = "Sin llamadas";
            let badgeClass = "bg-muted text-muted-foreground";
            let isUrgent = false;

            if (!isAlert && latestCall) {
              if (latestCall.status === "llamando") {
                badgeLabel = "Llamando…";
                badgeClass = "bg-primary text-primary-foreground";
              } else if (latestCall.status === "analizando") {
                badgeLabel = "Analizando…";
                badgeClass = "bg-primary/15 text-primary";
              } else if (latestCall.status === "urgencia_en_curso") {
                badgeLabel = "Urgente";
                badgeClass = "bg-destructive text-destructive-foreground";
                isUrgent = true;
              } else if (latestCall.status === "completada") {
                const pct = latestCall.global_pct ?? latestCall.report?.global_pct;
                if (latestCall.nivel_alerta === "ROJO") {
                  badgeLabel = "Urgente";
                  badgeClass = "bg-destructive text-destructive-foreground";
                  isUrgent = true;
                } else if (latestCall.nivel_alerta === "AMARILLO") {
                  badgeLabel = "Agradece compañía";
                  badgeClass = "bg-warning text-warning-foreground";
                } else {
                  badgeLabel = pct ? `Bien · ${pct}%` : "Bien";
                  badgeClass = "bg-success/15 text-success";
                }
              } else if (latestCall.status === "no_contesta") {
                badgeLabel = "No contesta";
                badgeClass = "bg-destructive/15 text-destructive";
              } else if (latestCall.status === "rechazada") {
                badgeLabel = "Pospuesta";
                badgeClass = "bg-warning/20 text-warning-foreground";
              }
            } else if (latestAlert) {
              const alertWait = minutesWaiting(latestAlert.created_at);
              const alertUrgent =
                latestAlert.status === "open" &&
                (alertWait >= URGENT_MIN || latestAlert.mood === "no_contesta");
              if (latestAlert.status === "visited") {
                badgeLabel = "Acompañada";
                badgeClass = "bg-success/15 text-success";
              } else if (latestAlert.status === "accepted") {
                badgeLabel = "En camino";
                badgeClass = "bg-primary text-primary-foreground";
              } else if (latestAlert.status === "arrived") {
                badgeLabel = "En visita";
                badgeClass = "bg-primary/15 text-primary";
              } else if (latestAlert.status === "open") {
                isUrgent = alertUrgent;
                badgeLabel = alertUrgent ? "Urgente" : "Necesita atención";
                badgeClass = alertUrgent
                  ? "bg-destructive text-destructive-foreground"
                  : "bg-warning/20 text-warning-foreground";
              } else {
                badgeLabel = "Bien";
                badgeClass = "bg-success/15 text-success";
              }
            }

            const alertWait = isAlert ? minutesWaiting(item.created_at) : 0;
            const needLabel = isAlert ? (NEED[item.need as keyof typeof NEED] ?? "") : "";

            return (
              <li key={item.id}>
                <Link
                  to="/"
                  search={{ sid: id, aid: isAlert ? item.id : undefined }}
                  onClick={() => sessionStorage.setItem(`oye-person-${user.id}`, id)}
                  className={`tap flex h-full min-h-22 items-center gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-primary/40 ${
                    isUrgent ? "border-destructive/40" : ""
                  } ${lastId === id ? "ring-1 ring-primary/30" : ""}`}
                >
                  <PersonAvatar id={id} name={label} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-lg font-bold text-foreground">{label}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                    </span>
                    {!isAlert && item.relation && (
                      <span className="block truncate text-xs font-medium text-muted-foreground">
                        {item.relation}
                      </span>
                    )}
                    {isAlert && (
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
                        {needLabel && (
                          <span className="font-semibold text-primary">{needLabel}</span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3 shrink-0" aria-hidden="true" />
                          {item.neighborhood || "Barrio"} · {waitLabel(alertWait)}
                        </span>
                      </span>
                    )}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
        {!isPending && !error && !list.length && (
          <div className="rounded-3xl border bg-card p-8 text-center shadow-xs space-y-3">
            <Users className="mx-auto size-9 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-extrabold text-foreground">
                {volunteer
                  ? "No hay avisos pendientes en esta vista"
                  : "Aún no tienes personas vinculadas"}
              </p>
              <p className="mx-auto max-w-sm text-xs text-muted-foreground">
                {volunteer
                  ? "Cuando una persona mayor necesite compañía o no conteste la llamada diaria, aparecerá aquí al instante."
                  : "Añade a tu familiar para programar su llamada diaria automática con IA y recibir resúmenes tras cada conversación."}
              </p>
            </div>
            {!volunteer && !adding && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  disabled={checkingDemo}
                  onClick={() => setAdding(true)}
                  className="tap inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50"
                >
                  <Plus className="size-4" />
                  Añadir persona ahora
                </button>
              </div>
            )}
          </div>
        )}
        {!volunteer &&
          !immediate &&
          requests.map((r) => (
            <p key={r.id} className="mt-2 rounded-xl bg-muted p-3 text-sm">
              <b>{r.requested_name}</b> · Pendiente de aprobación
            </p>
          ))}
        {adding && (
          <form onSubmit={request} className="mt-4 space-y-3">
            <label className="block text-sm font-semibold">
              Nombre completo
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border bg-card px-3"
              />
            </label>
            <label className="block text-sm font-semibold">
              Teléfono de la persona
              <input
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border bg-card px-3"
              />
            </label>
            <label className="block text-sm font-semibold">
              Edad
              <input
                type="number"
                inputMode="numeric"
                required
                min={0}
                max={120}
                step={1}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border bg-card px-3"
              />
            </label>
            <label className="block text-sm font-semibold">
              Vínculo
              <input
                required
                maxLength={60}
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border bg-card px-3"
              />
            </label>
            {requestError && (
              <p role="alert" className="text-sm text-destructive">
                {requestError}
              </p>
            )}
            <BigButton disabled={busy || checkingDemo}>
              {busy ? "Guardando…" : immediate ? "Guardar" : "Enviar solicitud"}
            </BigButton>
            <BigButton tone="quiet" disabled={busy} onClick={() => setAdding(false)}>
              Cancelar
            </BigButton>
          </form>
        )}
      </div>
      {!isDesktop && !volunteer && !adding && (
        <BigButton tone="ghost" disabled={checkingDemo} onClick={() => setAdding(true)}>
          <Plus className="size-5" />
          Añadir persona
        </BigButton>
      )}
    </>
  );
}

function SelectedVisit() {
  const { user } = useMe();
  const { aid, sid } = Route.useSearch();
  const { data: all = [] } = useAlerts(true);
  const active = all.find(
    (a) => a.volunteer_id === user.id && ["accepted", "arrived"].includes(a.status),
  );
  const alert = aid
    ? (all.find((a) => a.id === aid) ?? all.find((a) => a.senior_id === sid && a.status === "open"))
    : (all.find((a) => a.senior_id === sid && a.status === "open") ??
      all.find((a) => a.senior_id === sid) ??
      all[0]);

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
      <h1 className="sr-only">Detalle del aviso</h1>
      <h2 className="sr-only">Tarjeta de seguimiento</h2>
      <Link
        to="/"
        className="tap inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-primary hover:underline"
      >
        <ChevronLeft className="size-4" />
        Volver a la lista de avisos
      </Link>
      {alert ? (
        <AlertCard
          a={alert}
          showTranscript={true}
          actions={
            <VisitActions
              a={alert}
              userId={user.id}
              busyElsewhere={!!active && active.id !== alert.id}
            />
          }
        />
      ) : (
        <p className="py-8 text-center text-muted-foreground">
          Este aviso ya no está disponible o ha sido atendido.
        </p>
      )}
    </div>
  );
}

function CallCta({ label = "Llamar ahora" }: { label?: string }) {
  const { sid } = usePerson();
  return (
    <Link
      to="/llamada"
      search={{ sid }}
      className="tap flex items-center gap-4 rounded-3xl bg-primary p-4 text-primary-foreground shadow-cta"
    >
      <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-primary-foreground text-primary">
        <span className="animate-ring motion-reduce:animate-none absolute inset-0 rounded-full bg-primary-foreground" />
        <Phone className="relative size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-bold">{label}</span>
        <span className="block text-sm text-primary-foreground">
          Llamada telefónica real · Análisis con IA
        </span>
      </span>
    </Link>
  );
}

function FamilyHome({ senior, relation }: { senior: string; relation: string }) {
  const { isDesktop } = useDeviceMode();
  const { data = [] } = useAlerts();
  const { sid } = usePerson();
  const navigate = useNavigate();
  const { data: latestLog } = useLatestCallLog(sid);
  const { data: care } = useQuery({
    queryKey: ["care-summary", sid],
    enabled: !!sid,
    queryFn: async () => {
      if (!sid) return null;
      const { data } = await supabase
        .from("senior_care")
        .select("key_contact_name, key_contact_phone, meds, appointments")
        .eq("senior_id", sid)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });
  const [tab, setTab] = useState<"hoy" | "evolucion" | "detalle">("hoy");

  const mine = data.filter((a) => a.senior_id === sid);
  const last = mine[0];

  let title = "Aún no hay llamadas";
  let tone = "bg-muted";
  let statusSubtitle = "Pulsa «Llamar ahora» para iniciar la primera llamada diaria.";

  if (latestLog) {
    switch (latestLog.status) {
      case "llamando":
        title = `Llamando a ${senior}...`;
        tone = "bg-primary animate-pulse motion-reduce:animate-none";
        statusSubtitle = "Marcando el teléfono...";
        break;
      case "analizando":
        title = `Analizando la llamada de ${senior}...`;
        tone = "bg-primary animate-pulse motion-reduce:animate-none";
        statusSubtitle = "Procesando informe con IA...";
        break;
      case "urgencia_en_curso":
        title = `Urgencia en curso con ${senior}`;
        tone = "bg-destructive animate-ping motion-reduce:animate-none";
        statusSubtitle = "Alerta crítica detectada durante la llamada";
        break;
      case "completada":
        title = latestLog.report?.home_headline || `${senior} está bien`;
        tone =
          latestLog.nivel_alerta === "ROJO"
            ? "bg-destructive"
            : latestLog.nivel_alerta === "AMARILLO"
              ? "bg-warning"
              : "bg-success";
        statusSubtitle = latestLog.report?.summary || "";
        break;
      case "rechazada":
        title = "Hoy no ha querido hablar";
        tone = "bg-warning";
        statusSubtitle = "La persona declinó hablar en este momento";
        break;
      case "no_contesta":
        title = "Hoy no ha contestado";
        tone = "bg-destructive";
        statusSubtitle = latestLog.motivo
          ? `Motivo: ${latestLog.motivo}`
          : "Sin respuesta o buzón de voz";
        break;
      case "error":
        title = "No se pudo analizar la llamada";
        tone = "bg-destructive";
        statusSubtitle = "Intenta realizar una nueva llamada más tarde.";
        break;
    }
  } else if (last) {
    title =
      last.status === "visited"
        ? `${senior} está acompañada`
        : last.status === "accepted"
          ? `${last.volunteer_name} va de camino`
          : last.status === "arrived"
            ? `${last.volunteer_name} está con ${senior}`
            : last.status === "open"
              ? last.mood === "no_contesta"
                ? `${senior} no contesta`
                : `${senior} necesita a alguien`
              : `${senior} está bien`;
    tone =
      last.status === "open"
        ? (MOOD[last.mood as keyof typeof MOOD]?.dot ?? "bg-warning")
        : last.status === "closed" || last.status === "visited"
          ? "bg-success"
          : "bg-primary";
    statusSubtitle = last.summary || "";
  }

  const isUrgent = latestLog?.status === "urgencia_en_curso";

  const urgentBanner = isUrgent ? (
    <section
      role="alert"
      className="animate-pulse motion-reduce:animate-none rounded-3xl border-2 border-destructive bg-destructive/15 p-4 shadow-card"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 size-7 shrink-0 text-red-800" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-black text-red-800">Alerta crítica: Urgencia en curso</h2>
          <p className="mt-1 text-xs font-semibold text-foreground">
            Se ha alertado al contacto de confianza y activado el protocolo de cercanía. Contacte
            inmediatamente con {senior}.
          </p>
        </div>
      </div>
    </section>
  ) : null;

  const keyContact = care
    ? { name: care.key_contact_name, phone: care.key_contact_phone }
    : undefined;

  const fallbackStatusCard = (
    <section aria-live="polite" className="rounded-3xl border bg-card p-5 shadow-card space-y-2">
      <div className="flex items-center gap-3">
        <span className={`size-4 shrink-0 rounded-full ${tone}`} aria-hidden="true" />
        <h2 className="text-xl font-extrabold leading-tight text-foreground">{title}</h2>
      </div>
      {statusSubtitle && <p className="text-sm text-foreground/90">{statusSubtitle}</p>}
      {last && (
        <p className="text-xs text-muted-foreground tabular-nums">
          {new Date(last.created_at).toLocaleString("es-ES", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      )}
    </section>
  );

  const fichaCard = (
    <Link
      to="/persona"
      search={{ sid }}
      className="tap flex min-h-14 items-center gap-3 rounded-2xl border bg-card p-3.5 shadow-xs transition-colors hover:border-primary/40"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10">
        <ClipboardList className="size-5 text-primary" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-primary">
          Ficha de {senior} {relation ? `(${relation})` : ""}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          Contacto con llave, medicación, citas y evolución
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-6">
      <h1 className="sr-only">Resumen de {senior}</h1>

      {urgentBanner}

      <div className={isDesktop ? "flex items-center justify-between gap-4" : "space-y-2.5"}>
        <div className="min-w-0 flex-1">
          <CallCta label={`Llamar a ${senior} ahora`} />
        </div>
        <Link
          to="/persona"
          search={{ sid }}
          className={`tap inline-flex min-h-11 items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-2 text-xs font-bold text-primary shadow-xs transition-colors hover:border-primary/40 ${
            isDesktop ? "shrink-0" : "w-full"
          }`}
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Ficha y agenda{relation ? ` · ${relation}` : ""}</span>
          </span>
          <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className={isDesktop ? "max-w-md" : undefined}>
        <Segmented
          ariaLabel="Secciones de seguimiento familiar"
          value={tab}
          onChange={setTab}
          items={[
            { k: "hoy", l: "Hoy" },
            { k: "evolucion", l: "Evolución" },
            { k: "detalle", l: "Detalle" },
          ]}
        />
      </div>

      {tab === "hoy" && (
        <div
          className={isDesktop ? "grid items-start gap-4 lg:grid-cols-[1.2fr_0.8fr]" : "space-y-3"}
        >
          <div className="min-w-0">
            {latestLog && latestLog.status !== "completada" && (
              <h2 className="sr-only">Estado de la última llamada</h2>
            )}
            {latestLog ? (
              <SituationReportCard
                log={latestLog}
                variant="family-summary"
                keyContact={keyContact}
                onRetryCall={() => void navigate({ to: "/llamada", search: { sid } })}
              />
            ) : (
              fallbackStatusCard
            )}
          </div>
          <div className="space-y-3">
            <FamilyWeeklyDigest seniorName={senior} seniorId={sid} compact />
            {fichaCard}
          </div>
        </div>
      )}

      {tab === "evolucion" && (
        <div className={isDesktop ? "grid items-start gap-4 lg:grid-cols-2" : "space-y-3"}>
          <WellbeingCard senior={senior} seniorId={sid} />
          <div className="space-y-3">
            <h2 className="sr-only">Tendencia longitudinal y resumen familiar</h2>
            {latestLog && <LongitudinalTrendCard personId={sid} currentLog={latestLog} />}
            <FamilyWeeklyDigest seniorName={senior} seniorId={sid} />
          </div>
        </div>
      )}

      {tab === "detalle" && (
        <div className="space-y-3">
          {latestLog?.status === "completada" ? (
            <SituationReportCard
              log={latestLog}
              variant="clinical-only"
              keyContact={keyContact}
              onRetryCall={() => void navigate({ to: "/llamada", search: { sid } })}
            />
          ) : (
            <section className="rounded-3xl border bg-card p-6 text-center shadow-xs space-y-1.5">
              <p className="text-base font-extrabold text-foreground">
                Sin informe clínico detallado todavía
              </p>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                Cuando {senior} complete una llamada, aquí aparecerán las escalas geriátricas
                orientativas y los indicadores de conversación.
              </p>
            </section>
          )}

          <Link
            to="/historial"
            search={{ sid }}
            className="tap flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <History className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-primary">
                  Ver historial completo de llamadas
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  Consulta todas las llamadas anteriores y su detalle
                </span>
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}

const waited = (a: Alert) => Math.round((Date.now() - new Date(a.created_at).getTime()) / 60000);
const URGENT_MIN = 30;

function NgoHome() {
  const { isDesktop } = useDeviceMode();
  const { data: people = [] } = usePeople();
  const { data = [] } = useAlerts(true);
  const { data: allCallLogs = [] } = useAllCallLogs();
  const { user } = useMe();
  const [tab, setTab] = useState<"open" | "accepted" | "visited" | "seniors">("open");
  const today = data.filter(
    (a) => new Date(a.created_at).toDateString() === new Date().toDateString(),
  );
  const open = data
    .filter((a) => a.status === "open")
    .sort(
      (x, y) =>
        Number(y.mood === "no_contesta") - Number(x.mood === "no_contesta") ||
        +new Date(x.created_at) - +new Date(y.created_at),
    );
  const accepted = data.filter((a) => a.status === "accepted" || a.status === "arrived");
  const visited = today.filter((a) => a.status === "visited");
  const active = data.find(
    (a) => a.volunteer_id === user.id && (a.status === "accepted" || a.status === "arrived"),
  );
  const urgent = open.filter((a) => waited(a) >= URGENT_MIN || a.mood === "no_contesta").length;
  const tabs = [
    { k: "open" as const, l: "Sin atender", n: open.length },
    { k: "accepted" as const, l: "En camino", n: accepted.length },
    { k: "visited" as const, l: "Hechas hoy", n: visited.length },
    { k: "seniors" as const, l: "Personas", n: people.length },
  ];
  const list = tab === "open" ? open : tab === "accepted" ? accepted : visited;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-extrabold">Panel de coordinación</h1>
          <p className="text-xs font-semibold text-muted-foreground">
            Red de Cuidados Comunitarios
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isDesktop && (
            <Link
              to="/consola"
              aria-label="Abrir Consola 360°"
              className="tap inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-bold text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              <Building2 className="size-4" aria-hidden="true" />
              <span>Consola</span>
            </Link>
          )}
          <Link
            to="/admin"
            aria-label="Administrar datos"
            className="tap grid size-11 place-items-center rounded-full bg-secondary text-primary"
          >
            <Settings2 className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {isDesktop && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 shadow-xs">
          <p className="text-xs text-muted-foreground">
            Gestiona la cola SLA, radar predictivo y despacho vecinal completo desde la consola de
            escritorio.
          </p>
          <Link
            to="/consola"
            className="tap inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground shadow-xs hover:bg-primary/90"
          >
            <Building2 className="size-4" aria-hidden="true" />
            Abrir Consola 360°
          </Link>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 pt-3">
        <div className="rounded-2xl border bg-card p-3 text-center shadow-xs">
          <span className="block text-2xl font-black text-foreground tabular-nums">
            {people.length}
          </span>
          <span className="block text-xs font-semibold text-muted-foreground">Mayores</span>
        </div>
        <div className="rounded-2xl border bg-card p-3 text-center shadow-xs">
          <span className="block text-2xl font-black text-primary tabular-nums">
            {today.length}
          </span>
          <span className="block text-xs font-semibold text-muted-foreground">Llamadas hoy</span>
        </div>
        <div
          className={`rounded-2xl border p-3 text-center shadow-xs ${
            urgent > 0 ? "border-destructive/40 bg-destructive/10" : "bg-card"
          }`}
        >
          <span
            className={`block text-2xl font-black tabular-nums ${urgent > 0 ? "text-destructive" : "text-amber-800"}`}
          >
            {open.length}
          </span>
          <span className="block text-xs font-semibold text-muted-foreground">Avisos activos</span>
        </div>
      </div>

      {urgent > 0 && (
        <p
          role="alert"
          className="mt-2 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-semibold text-destructive"
        >
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            {urgent} {urgent === 1 ? "aviso urgente" : "avisos urgentes"}: más de 30 min esperando o
            sin respuesta.
          </span>
        </p>
      )}

      <div className="mt-3">
        <Segmented
          ariaLabel="Colas de coordinación"
          value={tab}
          onChange={setTab}
          items={tabs.map((t) => ({ ...t, alert: t.k === "open" && open.length > 0 }))}
        />
      </div>

      <h2 className="sr-only">Listado de coordinación</h2>
      <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pb-2">
        {tab === "seniors" ? (
          <ul className={isDesktop ? "grid gap-2.5 md:grid-cols-2" : "space-y-2.5"}>
            {people.map((p) => {
              const latestCall = allCallLogs.find((c) => c.person_id === p.id);
              const seniorAlert = open.find((a) => a.senior_id === p.id);

              let badge = "Sin llamadas hoy";
              let badgeClass = "bg-muted text-muted-foreground";

              if (seniorAlert) {
                badge = seniorAlert.mood === "no_contesta" ? "No contesta" : "Aviso abierto";
                badgeClass = "bg-destructive text-destructive-foreground";
              } else if (latestCall?.status === "completada") {
                if (latestCall.nivel_alerta === "ROJO") {
                  badge = "Alerta Roja";
                  badgeClass = "bg-destructive text-destructive-foreground";
                } else if (latestCall.nivel_alerta === "AMARILLO") {
                  badge = "Alerta Amarilla";
                  badgeClass = "bg-warning text-warning-foreground";
                } else {
                  badge = `Bien · ${latestCall.global_pct ?? 88}%`;
                  badgeClass = "bg-success/15 text-emerald-800";
                }
              } else if (latestCall?.status === "llamando") {
                badge = "Llamando…";
                badgeClass = "bg-primary text-primary-foreground";
              }

              return (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-3.5 shadow-xs"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar id={p.id} name={p.name} small />
                    <div className="min-w-0">
                      <p className="truncate font-bold">{personDisplayName(p.name)}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.relation || "Barrio Chamberí"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${badgeClass}`}
                    >
                      {badge}
                    </span>
                    <Link
                      to="/"
                      search={{ sid: p.id }}
                      className="tap inline-flex size-10 items-center justify-center rounded-full bg-secondary text-primary"
                      aria-label={`Ver ficha de ${p.name}`}
                    >
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className={isDesktop ? "grid items-start gap-4 md:grid-cols-2" : "space-y-3"}>
            {list.map((a) => (
              <div key={a.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  {a.status === "open" ? (
                    <p
                      className={`text-xs font-bold tabular-nums ${
                        waited(a) >= URGENT_MIN || a.mood === "no_contesta"
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      Esperando{" "}
                      {waited(a) < 60 ? `${waited(a)} min` : `${Math.round(waited(a) / 60)} h`}
                      {a.mood === "no_contesta" ? " · Sin respuesta" : ""}
                    </p>
                  ) : (
                    <span />
                  )}
                  <Link
                    to="/"
                    search={{ sid: a.senior_id ?? undefined }}
                    className="tap inline-flex min-h-10 items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    Ver persona
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
                <AlertCard
                  a={a}
                  showTranscript={true}
                  actions={<VisitActions a={a} userId={user.id} busyElsewhere={!!active} />}
                />
              </div>
            ))}
          </div>
        )}

        {tab !== "seniors" && !list.length && (
          <div className="rounded-3xl border bg-card p-6 text-center shadow-xs space-y-3">
            <p className="text-sm font-semibold text-muted-foreground">
              {tab === "open"
                ? "Ningún aviso sin atender. ¡Todo el barrio cubierto!"
                : tab === "accepted"
                  ? "Nadie en camino ahora."
                  : "Aún no hay visitas completadas hoy."}
            </p>
            {tab === "open" && (
              <BigButton tone="ghost" onClick={() => setTab("seniors")}>
                Ver censo de personas
              </BigButton>
            )}
          </div>
        )}
      </div>
    </>
  );
}
