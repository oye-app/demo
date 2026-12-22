import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Brain,
  Check,
  HandHeart,
  Phone,
  PhoneOff,
  Sparkles,
  Users,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { BigButton, Screen, btn } from "@/components/oye";
import { PersonGate } from "@/components/person-context";
import { personSearch, usePerson } from "@/lib/people";
import { useMe } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { SCENARIOS, type ScenarioKey } from "@/lib/scenarios";
import { analyzeCall, reconcileCall, startCall, type CallAnalysis } from "@/lib/call.functions";
import { MOOD, NEED, lonelyLabel, timeAgo, useAlerts } from "@/lib/alerts";
import { AutoCall } from "@/components/auto-call";
import { AlertTimeline } from "@/components/alert-timeline";
import { personDisplayName } from "@/lib/person-presentation";
import { useAllCallLogs, useLatestCallLog, type CallLogRow } from "@/lib/call-logs";
import { SituationReportCard } from "@/components/situation-report";
import { useDeviceMode } from "@/lib/device-mode";

export const Route = createFileRoute("/_authenticated/llamada")({
  validateSearch: personSearch,
  head: () => ({
    meta: [
      { title: "La llamada de OYE" },
      {
        name: "description",
        content: "Escuche cómo llama OYE, cómo la IA entiende la conversación y a quién avisa.",
      },
      { property: "og:title", content: "La llamada de OYE" },
      { property: "og:description", content: "La IA llama, entiende y avisa a vecinos y familia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <PersonGate privateData>
      <Call />
    </PersonGate>
  ),
});

type SimPhase = "pick" | "ringing" | "talking" | "think" | "done" | "error";

const TALK_STEPS = [
  "OYE saluda y pregunta cómo está",
  "Escucha con atención",
  "Pregunta por su día y su ánimo",
  "Se despide hasta mañana",
];

function Call() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { isDesktop } = useDeviceMode();
  const { user } = useMe();
  const { person, sid } = usePerson();
  const name = personDisplayName(person?.name ?? "");
  const [mode, setMode] = useState<"idle" | "real" | "sim">("idle");
  const [simPhase, setSimPhase] = useState<SimPhase>("pick");
  const [elapsed, setElapsed] = useState(0);
  const [talkStep, setTalkStep] = useState(0);
  const [simResult, setSimResult] = useState<CallAnalysis | null>(null);
  const [simError, setSimError] = useState("");
  const [callingReal, setCallingReal] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [demoSandboxNotice, setDemoSandboxNotice] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const [dismissedLogId, setDismissedLogId] = useState<string | null>(null);
  const [dismissedConvId, setDismissedConvId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const analyze = useServerFn(analyzeCall);
  const reconcile = useServerFn(reconcileCall);
  const triggerOutbound = useServerFn(startCall);
  const linesRef = useRef(SCENARIOS.bien.lines("Carmen"));
  const personNameRef = useRef(name.trim() || "Carmen");
  const { data: all = [] } = useAlerts();
  const { data: allLogs = [] } = useAllCallLogs(sid);
  const past = all.filter((a) => a.senior_id === sid).slice(0, 3);
  const { data: care } = useQuery({
    queryKey: ["care-key-contact", user.id, sid],
    enabled: Boolean(sid),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("senior_care")
        .select("key_contact_name, key_contact_phone")
        .eq("senior_id", sid ?? "")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const keyContact =
    care?.key_contact_name || care?.key_contact_phone
      ? { name: care.key_contact_name, phone: care.key_contact_phone }
      : undefined;

  // Realtime + polled subscription to the latest call_log in Supabase
  const { data: latestLog, refetch: refetchLog } = useLatestCallLog(sid);

  // Determine whether latestLog belongs to the newly initiated call
  const isCurrentCallLog =
    latestLog &&
    ((activeConvId && latestLog.conversation_id === activeConvId) ||
      (callStartedAt && new Date(latestLog.created_at).getTime() >= callStartedAt - 10000) ||
      (!activeConvId && !callStartedAt));

  const activeLog: CallLogRow | null =
    mode === "real" && !isCurrentCallLog ? null : (latestLog ?? null);

  const isRealActive =
    mode === "real" ||
    Boolean(
      latestLog &&
      latestLog.id !== dismissedLogId &&
      (!dismissedConvId || latestLog.conversation_id !== dismissedConvId) &&
      ["llamando", "urgencia_en_curso", "analizando"].includes(latestLog.status),
    );

  const isCompleted = Boolean(
    activeLog && ["completada", "rechazada", "no_contesta", "error"].includes(activeLog.status),
  );

  // Elapsed timer while call is running
  useEffect(() => {
    let t: NodeJS.Timeout | undefined;
    if ((isRealActive && !isCompleted) || simPhase === "talking" || simPhase === "ringing") {
      t = setInterval(() => setElapsed((s) => s + 1), 1000);
    }
    return () => {
      if (t) clearInterval(t);
    };
  }, [isRealActive, isCompleted, simPhase]);

  // Real call trigger
  async function handleStartRealCall() {
    if (!sid) {
      toast.error("Seleccione una persona primero.");
      return;
    }
    const nowMs = Date.now();
    setCallingReal(true);
    setDemoSandboxNotice(false);
    setDismissedLogId(null);
    setDismissedConvId(null);
    setElapsed(0);
    setCallStartedAt(nowMs);
    setActiveConvId(null);
    setMode("real");
    try {
      const res = await triggerOutbound({ data: { personId: sid } });
      if (res.ok) {
        if (res.simulated) {
          setDemoSandboxNotice(true);
          toast.info(
            "Cuenta demo: usa «Simulación rápida» aquí o entra con cuenta real en /admin para llamar al teléfono.",
          );
          setMode("idle");
          setCallStartedAt(null);
          return;
        }
        if (res.conversation_id) {
          setActiveConvId(res.conversation_id);
        }
        toast.success("Llamando ahora mismo al teléfono...");
        await refetchLog();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al iniciar la llamada";
      toast.error(msg);
      setMode("idle");
      setCallStartedAt(null);
      setActiveConvId(null);
    } finally {
      setCallingReal(false);
    }
  }

  const isMountedRef = useRef(true);
  const reconcilePromiseRef = useRef<Promise<{
    updated: boolean;
    status: string | null;
  } | null> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reconcileOnce = useCallback(async (): Promise<{
    updated: boolean;
    status: string | null;
  } | null> => {
    if (!sid) return null;
    if (reconcilePromiseRef.current) return reconcilePromiseRef.current;
    const rawConv = (activeConvId || activeLog?.conversation_id || "").trim();
    const convId = /^[A-Za-z0-9_-]{4,120}$/.test(rawConv) ? rawConv : undefined;
    const reqPromise = reconcile({
      data: { personId: sid, conversationId: convId },
    })
      .catch(() => null)
      .finally(() => {
        reconcilePromiseRef.current = null;
      });
    reconcilePromiseRef.current = reqPromise;
    return reqPromise;
  }, [activeConvId, activeLog?.conversation_id, reconcile, sid]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (callingReal || !isRealActive || isCompleted || !sid) return undefined;
    const rawConv = (activeConvId || activeLog?.conversation_id || "").trim();
    if (!rawConv && !activeLog) return undefined;
    let cancelled = false;
    const poll = async () => {
      const res = await reconcileOnce();
      if (!cancelled && res?.updated && isMountedRef.current) {
        await refetchLog();
      }
    };

    const existingAgeMs = activeLog?.created_at
      ? Date.now() - new Date(activeLog.created_at).getTime()
      : 0;
    let initialTimer: ReturnType<typeof setTimeout> | undefined;
    if (existingAgeMs >= 8000) {
      initialTimer = setTimeout(() => {
        void poll();
      }, 400);
    }
    const interval = setInterval(() => {
      void poll();
    }, 4000);
    return () => {
      cancelled = true;
      if (initialTimer) clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [
    activeConvId,
    activeLog,
    callingReal,
    isCompleted,
    isRealActive,
    reconcileOnce,
    refetchLog,
    sid,
  ]);

  async function handleManualRefresh() {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    setRefreshing(true);
    try {
      if (sid && isRealActive && !isCompleted) {
        await reconcileOnce();
      }
      await refetchLog();
    } finally {
      if (isMountedRef.current) {
        refreshTimerRef.current = setTimeout(() => {
          refreshTimerRef.current = null;
          setRefreshing(false);
        }, 500);
      }
    }
  }

  // Simulated call logic
  function handleStartSimulation() {
    setDemoSandboxNotice(false);
    setMode("sim");
    const n = name.trim() || "Carmen";
    personNameRef.current = n;
    const r = Math.random();
    const key: ScenarioKey =
      r < 0.4 ? "bien" : r < 0.7 ? "compania" : r < 0.9 ? "bajo" : "no_contesta";
    linesRef.current = SCENARIOS[key].lines(n);
    setElapsed(0);
    setTalkStep(0);
    setSimResult(null);
    setSimError("");
    setSimPhase("ringing");
  }

  useEffect(() => {
    if (mode !== "sim") return;
    if (simPhase === "ringing") {
      const t = setTimeout(() => setSimPhase("talking"), 2200);
      return () => clearTimeout(t);
    }
    if (simPhase === "talking") {
      if (talkStep >= TALK_STEPS.length) {
        setSimPhase("think");
        return undefined;
      }
      const t = setTimeout(() => setTalkStep((s) => s + 1), 2600);
      return () => clearTimeout(t);
    }
    if (simPhase === "think") {
      let cancelled = false;
      analyze({
        data: { seniorId: sid ?? "", seniorName: personNameRef.current, lines: linesRef.current },
      })
        .then(async (r) => {
          if (cancelled) return;
          setSimResult(r);
          setSimPhase("done");
          await refetchLog();
        })
        .catch((e: unknown) => {
          if (cancelled) return;
          const message = e instanceof Error ? e.message : "";
          setSimError(message || "No se pudo analizar.");
          setSimPhase("error");
        });
      return () => {
        cancelled = true;
      };
    }
    return undefined;
  }, [analyze, mode, refetchLog, sid, simPhase, talkStep]);

  const n = name.trim() || "Carmen";

  async function handleSwitchToRealAccount() {
    if (switchingAccount) return;
    setSwitchingAccount(true);
    try {
      await navigate({ to: "/admin" });
      await qc.cancelQueries();
      qc.clear();
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      toast.error("No se pudo cambiar de sesión. Inténtelo otra vez.");
    } finally {
      if (isMountedRef.current) {
        setSwitchingAccount(false);
      }
    }
  }

  // Initial / Pick Screen
  if (mode === "idle" && !isRealActive) {
    const callControls = (
      <div className="space-y-2.5">
        <BigButton disabled={callingReal} onClick={handleStartRealCall}>
          <Phone aria-hidden="true" className="size-5" />{" "}
          {callingReal ? "Iniciando..." : `Llamar a ${n} ahora (real)`}
        </BigButton>
        <BigButton tone="quiet" onClick={handleStartSimulation}>
          Simulación rápida de demostración
        </BigButton>
        {demoSandboxNotice && (
          <div
            role="status"
            className="rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 space-y-2"
          >
            <p className="font-semibold leading-relaxed">
              Estás en una cuenta demo pública (protegida contra consumo telefónico real). Para
              lanzar una llamada real a teléfono, cierra esta sesión demo y entra con cuenta real.
            </p>
            <button
              type="button"
              disabled={switchingAccount}
              onClick={() => void handleSwitchToRealAccount()}
              className="inline-flex min-h-9 items-center rounded-xl bg-amber-950 px-3 py-1.5 text-xs font-bold text-amber-50 hover:bg-amber-900 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {switchingAccount ? "Cambiando…" : "Cerrar demo e ir a /admin"}
            </button>
          </div>
        )}
      </div>
    );

    if (isDesktop) {
      return (
        <Screen title="Llamada de OYE">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] items-start pb-6">
            <div className="space-y-4">
              <div className="rounded-3xl border bg-card p-6 shadow-card space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold">Acompañamiento telefónico a {n}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    OYE realiza llamadas de voz natural, detecta urgencias intra-llamada y actualiza
                    el informe geriátrico en tiempo real.
                  </p>
                </div>
                {callControls}
              </div>

              {latestLog && (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Último informe de llamada
                    </h2>
                    <div className="flex items-center gap-1">
                      <Link
                        to="/historial"
                        search={{ sid }}
                        className="inline-flex min-h-10 items-center rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-secondary/70"
                      >
                        Ver detalle
                      </Link>
                      <button
                        type="button"
                        onClick={handleManualRefresh}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-secondary/70 cursor-pointer"
                      >
                        <RefreshCw
                          aria-hidden="true"
                          className={`size-3.5 ${refreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
                        />
                        Actualizar
                      </button>
                    </div>
                  </div>
                  <SituationReportCard
                    log={latestLog}
                    variant="family-summary"
                    keyContact={keyContact}
                    onRetryCall={handleStartRealCall}
                  />
                </div>
              )}
            </div>

            <div className="space-y-4">
              <Memory logs={allLogs} past={past} name={n} />
              <AutoCall name={person?.name ?? ""} seniorId={sid ?? ""} userId={user.id} />
            </div>
          </div>
        </Screen>
      );
    }

    return (
      <Screen title="Llamada de OYE" footer={callControls}>
        <div className="space-y-4 pb-3">
          <div>
            <h1 className="mt-2 text-2xl font-extrabold">Acompañamiento a {n}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              OYE llama por teléfono, conversa con calidez y actualiza el resumen de bienestar en
              tiempo real.
            </p>
          </div>

          {latestLog && (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Último informe de llamada
                </h2>
                <div className="flex items-center gap-1">
                  <Link
                    to="/historial"
                    search={{ sid }}
                    className="inline-flex min-h-10 items-center rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-secondary/70"
                  >
                    Ver detalle
                  </Link>
                  <button
                    type="button"
                    onClick={handleManualRefresh}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-secondary/70"
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={`size-3.5 ${refreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
                    />
                    Actualizar
                  </button>
                </div>
              </div>
              <SituationReportCard
                log={latestLog}
                variant="family-summary"
                keyContact={keyContact}
                onRetryCall={handleStartRealCall}
              />
            </div>
          )}

          <Memory logs={allLogs} past={past} name={n} />
          <AutoCall name={person?.name ?? ""} seniorId={sid ?? ""} userId={user.id} />
        </div>
      </Screen>
    );
  }

  // Real Call Live View
  if (mode === "real" || isRealActive) {
    const isEmergency = activeLog?.status === "urgencia_en_curso";
    const isAnalyzing = activeLog?.status === "analizando";

    return (
      <Screen
        title={isCompleted ? `Informe de ${n}` : `Llamando a ${n}`}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <BigButton
              tone="ghost"
              onClick={() => {
                setDismissedLogId(activeLog?.id ?? null);
                setDismissedConvId(activeConvId ?? activeLog?.conversation_id ?? null);
                setMode("idle");
                setElapsed(0);
                setActiveConvId(null);
                setCallStartedAt(null);
              }}
            >
              {isCompleted ? "Nueva llamada" : "Volver"}
            </BigButton>
            <Link to="/" search={{ sid }} className={btn("primary")}>
              Ver en inicio
            </Link>
          </div>
        }
      >
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
          <h1 className="sr-only">{isCompleted ? `Informe de ${n}` : `Llamando a ${n}`}</h1>
          {/* Active Call Live Banner */}
          {!isCompleted && (
            <section className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card p-6 text-center shadow-card">
              <span className="relative grid size-24 place-items-center rounded-full bg-primary text-primary-foreground shadow-cta">
                <span className="animate-ring motion-reduce:animate-none absolute inset-0 rounded-full bg-primary" />
                <Phone
                  aria-hidden="true"
                  className="relative size-10 animate-pulse motion-reduce:animate-none"
                />
              </span>
              <div>
                <span
                  role={isEmergency ? "alert" : "status"}
                  aria-live={isEmergency ? "assertive" : "polite"}
                  className="sr-only"
                >
                  {isAnalyzing
                    ? "Analizando conversación"
                    : isEmergency
                      ? "¡Alerta crítica en la llamada!"
                      : `Llamada en curso con ${n}`}
                </span>
                <p aria-live="off" className="text-2xl font-extrabold tabular-nums">
                  {isAnalyzing
                    ? "Analizando conversación..."
                    : isEmergency
                      ? "¡Alerta crítica en la llamada!"
                      : elapsed < 6
                        ? `Marcando a ${n}…`
                        : `En llamada · ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isAnalyzing
                    ? "Evaluando escalas UCLA-3, Yesavage GDS-5 y rutinas de autocuidado"
                    : isEmergency
                      ? "Protocolo de emergencia «Voy yo» activado en tiempo real"
                      : "Atienda su teléfono y converse con OYE; al colgar se generará el informe automáticamente."}
                </p>
              </div>

              {/* Live progress steps */}
              <ul className="w-full space-y-2 pt-2 text-left text-xs font-semibold">
                <li className="flex items-center gap-2.5 rounded-2xl bg-primary/10 p-3 text-primary">
                  <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
                  <span>1. Conexión telefónica iniciada con {n}</span>
                </li>
                <li
                  className={`flex items-center gap-2.5 rounded-2xl p-3 ${
                    elapsed >= 5
                      ? "bg-primary/10 text-primary"
                      : "bg-muted/60 text-muted-foreground"
                  }`}
                >
                  <span
                    className={`size-2.5 shrink-0 rounded-full ${
                      elapsed >= 5
                        ? "animate-pulse motion-reduce:animate-none bg-primary"
                        : "bg-muted-foreground/40"
                    }`}
                  />
                  <span>2. Conversación de acompañamiento con IA (ElevenLabs)</span>
                </li>
                <li
                  className={`flex items-center gap-2.5 rounded-2xl p-3 ${
                    isAnalyzing ? "bg-primary/10 text-primary" : "bg-muted/60 text-muted-foreground"
                  }`}
                >
                  <span
                    className={`size-2.5 shrink-0 rounded-full ${
                      isAnalyzing
                        ? "animate-pulse motion-reduce:animate-none bg-primary"
                        : "bg-muted-foreground/40"
                    }`}
                  />
                  <span>3. Al colgar: análisis geriátrico y actualización en vivo</span>
                </li>
              </ul>

              <button
                type="button"
                onClick={handleManualRefresh}
                className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-secondary px-4 py-2 text-xs font-bold text-primary hover:bg-secondary/80"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-3.5 ${refreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
                />
                {refreshing ? "Actualizando estado..." : "Ya corté · Actualizar informe ahora"}
              </button>
            </section>
          )}

          {/* Completed or Urgent Banner + Full Situation Report Card */}
          {isCompleted && activeLog && (
            <>
              <div
                className={`flex items-center justify-between rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                  activeLog.status === "completada"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 aria-hidden="true" className="size-4" />{" "}
                  {activeLog.status === "completada"
                    ? "Llamada finalizada · Informe actualizado en tiempo real"
                    : activeLog.status === "no_contesta"
                      ? "Sin respuesta / buzón detectado · Protocolo activo"
                      : "Llamada cerrada · Registro actualizado"}
                </span>
              </div>
              {activeLog.status !== "completada" && (
                <h2 className="sr-only">Resultado de la llamada</h2>
              )}
              <SituationReportCard
                log={activeLog}
                variant="family-summary"
                keyContact={keyContact}
                onRetryCall={handleStartRealCall}
              />
            </>
          )}

          {isEmergency && activeLog && (
            <>
              <h2 className="sr-only">Urgencia detectada en llamada</h2>
              <SituationReportCard log={activeLog} keyContact={keyContact} />
            </>
          )}
        </div>
      </Screen>
    );
  }

  // Simulated Call View
  const live = simPhase === "ringing" || simPhase === "talking";
  return (
    <Screen
      title={live ? `Llamando a ${n}` : `Llamada a ${n}`}
      footer={
        simPhase === "done" || simPhase === "error" ? (
          <div className="grid grid-cols-2 gap-2.5">
            <BigButton
              tone="ghost"
              onClick={() => {
                setMode("idle");
                setSimPhase("pick");
              }}
            >
              Otra llamada
            </BigButton>
            <Link to="/" search={{ sid }} className={btn("primary")}>
              Ver en inicio
            </Link>
          </div>
        ) : undefined
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <h1 className="sr-only">
          {live ? `Llamada simulada a ${n}` : `Resultado de llamada a ${n}`}
        </h1>
        {live && (
          <section className="flex h-full flex-col items-center justify-center gap-5 text-center">
            <span className="relative grid size-24 place-items-center rounded-full bg-primary text-primary-foreground shadow-cta">
              <span className="animate-ring motion-reduce:animate-none absolute inset-0 rounded-full bg-primary" />
              <Phone
                aria-hidden="true"
                className="relative size-10 animate-pulse motion-reduce:animate-none"
              />
            </span>
            <div>
              <span role="status" aria-live="polite" className="sr-only">
                {simPhase === "ringing" ? `Llamando a ${n}` : `En llamada simulada con ${n}`}
              </span>
              <p aria-live="off" className="text-2xl font-extrabold tabular-nums">
                {simPhase === "ringing"
                  ? "Llamando…"
                  : `En llamada · ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {simPhase === "ringing" ? `${n} está descolgando` : "La IA conversa y escucha"}
              </p>
            </div>
            {simPhase === "talking" && (
              <ul className="w-full space-y-2">
                {TALK_STEPS.map((s, i) => (
                  <li
                    key={s}
                    className={`flex items-center gap-3 rounded-2xl p-3 text-left text-sm font-semibold transition-colors ${
                      i < talkStep
                        ? "bg-card text-muted-foreground"
                        : i === talkStep
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground"
                    }`}
                  >
                    {i < talkStep ? (
                      <Check aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
                    ) : (
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${
                          i === talkStep
                            ? "animate-pulse motion-reduce:animate-none bg-primary"
                            : "bg-muted"
                        }`}
                      />
                    )}
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {simPhase === "think" && (
          <div
            role="status"
            aria-live="polite"
            className="flex h-full flex-col items-center justify-center gap-4 text-center"
          >
            <span className="grid size-20 place-items-center rounded-full bg-secondary text-primary">
              <Sparkles
                aria-hidden="true"
                className="size-9 animate-pulse motion-reduce:animate-none"
              />
            </span>
            <p className="text-xl font-extrabold">La IA está entendiendo la llamada…</p>
            <p className="text-sm text-muted-foreground">
              Ánimo, señales y si hace falta avisar a alguien
            </p>
          </div>
        )}
        {simPhase === "error" && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <span className="grid size-20 place-items-center rounded-full bg-destructive/10 text-destructive">
              <PhoneOff aria-hidden="true" className="size-9" />
            </span>
            <p role="alert" className="font-semibold text-destructive">
              {simError}
            </p>
          </div>
        )}
        {simPhase === "done" && simResult && <Result r={simResult} name={n} />}
      </div>
    </Screen>
  );
}

function Result({ r, name }: { r: CallAnalysis; name: string }) {
  const m = MOOD[r.mood];
  const needsHuman = r.need !== "ninguna";
  const notified = [
    { Icon: Users, label: "Aviso disponible para la familia", on: true },
    { Icon: HandHeart, label: "Vecinos voluntarios", on: needsHuman },
    { Icon: Bell, label: "ONG", on: r.mood === "no_contesta" || r.need === "visita" },
  ];
  return (
    <section className="animate-rise rounded-3xl bg-card p-5 shadow-card" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary uppercase">
          <Sparkles aria-hidden="true" className="size-4" /> Lo que ha entendido la IA
        </h2>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold tabular-nums">
          {r.durationMin} min estimados · demo
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${m.chip}`}>{m.label}</span>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
          {NEED[r.need]}
        </span>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">
          {lonelyLabel(r.loneliness)} · {r.loneliness}/9
        </span>
      </div>
      <p className="mt-3 leading-snug">{r.summary}</p>
      {r.memory && (
        <p className="mt-3 flex gap-2 rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
          <Brain aria-hidden="true" className="size-4 shrink-0 mt-0.5" />
          <span>
            <b>{TREND[r.trend]}</b> · {r.memory}
          </span>
        </p>
      )}
      {r.signals.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {r.signals.map((s) => (
            <li key={s} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
              {s}
            </li>
          ))}
        </ul>
      )}
      <AlertTimeline a={{ status: needsHuman ? "open" : "closed", volunteer_name: "" }} />
      <ul className="mt-4 space-y-2 border-t pt-4">
        {notified.map(({ Icon, label, on }) => (
          <li
            key={label}
            className={`flex items-center gap-3 ${on ? "" : "text-muted-foreground"}`}
          >
            <Icon aria-hidden="true" className="size-5" />{" "}
            <span className="flex-1 font-semibold">{label}</span>
            {on ? (
              <Check aria-hidden="true" className="size-5 text-emerald-800" />
            ) : (
              <span className="text-xs">No hace falta</span>
            )}
          </li>
        ))}
      </ul>
      {!needsHuman && r.mood === "bien" && r.loneliness < 6 && (
        <p className="mt-3 text-sm text-muted-foreground">
          {name} está bien. Mañana, otra llamada.
        </p>
      )}
      <p className="mt-3 border-t border-border/60 pt-2.5 text-[11px] font-medium text-muted-foreground">
        Simulación de demostración · Estimación orientativa. No es un diagnóstico.
      </p>
    </section>
  );
}

const TREND = {
  mejor: "Va mejor",
  igual: "Sigue igual",
  peor: "Va peor",
  nuevo: "Primera llamada",
} as const;

function Memory({
  logs,
  past,
  name,
}: {
  logs: CallLogRow[];
  past: ReturnType<typeof useAlerts>["data"] & object;
  name: string;
}) {
  const completedLogs = logs
    .filter(
      (l) => l.status === "completada" && (l.report?.oye_recuerda_insight || l.report?.summary),
    )
    .slice(0, 3);

  if (completedLogs.length > 0) {
    return (
      <section
        className="rounded-2xl bg-card p-4 shadow-card"
        aria-label={`Lo que OYE recuerda de ${name}`}
      >
        <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary uppercase">
          <Brain aria-hidden="true" className="size-4" /> OYE recuerda de {name}
        </p>
        <ul className="mt-2.5 space-y-2">
          {completedLogs.map((l) => {
            const levelLabel =
              l.nivel_alerta === "ROJO"
                ? "Alerta roja"
                : l.nivel_alerta === "AMARILLO"
                  ? "Seguimiento amarillo"
                  : "En verde";
            return (
              <li key={l.id} className="flex items-start gap-2.5 text-xs leading-relaxed">
                <span
                  aria-hidden="true"
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${
                    l.nivel_alerta === "ROJO"
                      ? "bg-destructive"
                      : l.nivel_alerta === "AMARILLO"
                        ? "bg-amber-700"
                        : "bg-success"
                  }`}
                />
                <span className="sr-only">{levelLabel}: </span>
                <span className="flex-1 text-foreground">
                  {l.report?.oye_recuerda_insight || l.report?.summary}
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground tabular-nums">
                  {timeAgo(l.created_at)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  if (!past.length) {
    return (
      <p className="rounded-2xl bg-muted p-3 text-sm text-muted-foreground">
        Primera llamada a {name}.
      </p>
    );
  }

  return (
    <section
      className="rounded-2xl bg-card p-3 shadow-card"
      aria-label={`Lo que OYE recuerda de ${name}`}
    >
      <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary uppercase">
        <Brain aria-hidden="true" className="size-4" /> OYE recuerda
      </p>
      <ul className="mt-2 space-y-1.5">
        {past.map((a) => {
          const moodInfo = MOOD[a.mood as keyof typeof MOOD];
          return (
            <li key={a.id} className="flex items-start gap-2 text-sm">
              <span
                aria-hidden="true"
                className={`mt-1.5 size-2.5 shrink-0 rounded-full ${moodInfo?.dot ?? "bg-muted"}`}
              />
              {moodInfo?.label && <span className="sr-only">{moodInfo.label}: </span>}
              <span className="line-clamp-1 flex-1">{a.memory_note || a.summary}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {timeAgo(a.created_at)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
