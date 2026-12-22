import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Calculator,
  CheckCircle2,
  HandHeart,
  Inbox,
  LogOut,
  PhoneCall,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { activityStats } from "@/lib/stats";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import "@lovable.dev/cloud-auth-js/styles.css";
import { BigButton, OyeLogo, btn } from "@/components/oye";
import { useDeviceMode } from "@/lib/device-mode";
import { DeviceModeBadge } from "@/components/device-mode-badge";
import { isValidE164Phone, normalizePhoneToE164 } from "@/lib/phone";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Administración · OYE" },
      {
        name: "description",
        content: "Actualice los datos de las personas, los voluntarios y la organización.",
      },
      { property: "og:title", content: "Administración · OYE" },
      { property: "og:description", content: "Panel de administración de OYE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

const input =
  "h-12 w-full rounded-xl border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function AdminSkeleton() {
  return (
    <div role="status" aria-label="Comprobando sesión de administración" className="space-y-4 py-6">
      <span className="sr-only">Comprobando permisos de administración…</span>
      <div className="h-8 w-56 max-w-full rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
      <div className="h-14 w-full rounded-2xl bg-muted/80 animate-pulse motion-reduce:animate-none" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-24 rounded-3xl bg-muted/70 animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}

async function resolveTenantOrgId(): Promise<string> {
  const { data, error } = await supabase
    .from("organizations")
    .select("id")
    .order("legacy_id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !data?.id) {
    throw new Error("No hay organización activa configurada.");
  }
  return data.id;
}

function Admin() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { isDesktop } = useDeviceMode();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [adminCheck, setAdminCheck] = useState<{ userId: string; isAdmin: boolean } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED")
        setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setAdminCheck(null);
      return;
    }
    let cancelled = false;
    setAdminCheck(null);
    supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" }).then(
      ({ data, error }) => {
        if (!cancelled) {
          setAdminCheck({ userId: session.user.id, isAdmin: !error && !!data });
        }
      },
      () => {
        if (!cancelled) setAdminCheck({ userId: session.user.id, isAdmin: false });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [session]);

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/bienvenida", search: { paso: "acceso" }, replace: true });
  }

  const checkingAdmin = Boolean(session && adminCheck?.userId !== session.user.id);
  const isAdmin = Boolean(session && adminCheck?.userId === session.user.id && adminCheck.isAdmin);

  return (
    <div
      className={`mx-auto flex min-h-dvh flex-col px-4 py-4 sm:px-5 ${isDesktop ? "max-w-6xl" : "max-w-2xl"}`}
    >
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <OyeLogo />
          </Link>
          {isDesktop && (
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-extrabold text-primary">
              Administración del Sistema
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDesktop && (
            <>
              <Link
                to="/consola"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-extrabold text-primary hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Building2 className="size-3.5" aria-hidden="true" /> Consola ONG
              </Link>
              <Link
                to="/empresas"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Calculator className="size-3.5 text-primary" aria-hidden="true" /> Portal Empresas
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Smartphone className="size-3.5" aria-hidden="true" /> Inicio OYE
              </Link>
            </>
          )}
          <DeviceModeBadge compact />
          {session && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="tap flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="size-4" aria-hidden="true" /> Salir
            </button>
          )}
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 flex-col pt-4 focus:outline-none"
      >
        {session === undefined ? (
          <AdminSkeleton />
        ) : !session ? (
          <SignIn />
        ) : checkingAdmin ? (
          <AdminSkeleton />
        ) : !isAdmin ? (
          <Center
            title="Sin permiso"
            text="Su cuenta no es administradora. Pida acceso a la persona responsable."
          />
        ) : (
          <Editor key={session.user.id} />
        )}
      </main>
    </div>
  );
}

function Center({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
      <h1 className="text-3xl font-extrabold text-balance">{title}</h1>
      <p className="mt-2 max-w-sm text-pretty text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { error, data } =
        mode === "in"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: `${window.location.origin}/admin` },
            });
      if (error) {
        toast.error("No se pudo entrar. Revise el correo y la contraseña.");
        return;
      }
      if (mode === "up" && !data.session)
        toast.success("Le hemos enviado un correo para confirmar la cuenta.");
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    const r = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/admin`,
    });
    if (r.error) toast.error("No se pudo entrar.");
  }

  return (
    <Center
      title="Administración"
      text="Entre para actualizar personas, voluntarios y organización."
    >
      <div className="mt-8 w-full max-w-sm space-y-3 text-left">
        <button
          type="button"
          className="lovable-auth-button w-full"
          onClick={() => social("lovable")}
        >
          Continuar con Lovable
        </button>
        <BigButton type="button" tone="ghost" onClick={() => social("google")}>
          Continuar con Google
        </BigButton>
        <div className="py-1 text-center text-sm text-muted-foreground">o con su correo</div>
        <form onSubmit={submit} className="space-y-3">
          <input
            className={input}
            type="email"
            autoComplete="email"
            required
            placeholder="Correo"
            aria-label="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className={input}
            type="password"
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
            minLength={6}
            placeholder="Contraseña"
            aria-label="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <BigButton disabled={busy}>
            {busy ? "Entrando…" : mode === "in" ? "Entrar" : "Crear cuenta"}
          </BigButton>
        </form>
        <button
          type="button"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
          className={btn("quiet", "sm")}
        >
          {mode === "in" ? "¿Primera vez? Crear cuenta" : "Ya tengo cuenta"}
        </button>
      </div>
    </Center>
  );
}

type Tab = "resumen" | "recomendaciones" | "personas" | "voluntarios" | "organizacion";

function Editor() {
  const { isDesktop } = useDeviceMode();
  const [tab, setTab] = useState<Tab>("resumen");
  const [pending, setPending] = useState(0);
  const [orgVersion, setOrgVersion] = useState(0);
  const refreshPending = () =>
    supabase
      .from("referrals")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .then(({ count }) => setPending(count ?? 0));
  useEffect(() => {
    refreshPending();
  }, [tab]);
  const tabs: [Tab, string, typeof BarChart3][] = [
    ["resumen", "Resumen", BarChart3],
    ["recomendaciones", "Nuevos", Inbox],
    ["personas", "Personas", Users],
    ["voluntarios", "Voluntarios", HandHeart],
    ["organizacion", "Ajustes", Settings],
  ];
  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-balance">
          Panel de administración
        </h1>
        <p className="text-sm text-muted-foreground">
          Gestión de personas mayores, voluntariado y entidad.
        </p>
      </div>
      <div
        aria-label="Administración"
        role="tablist"
        onKeyDown={(e) => {
          const idx = tabs.findIndex(([k]) => k === tab);
          let nextIdx = -1;
          if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
          else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") nextIdx = 0;
          else if (e.key === "End") nextIdx = tabs.length - 1;
          if (nextIdx >= 0) {
            e.preventDefault();
            const nextKey = tabs[nextIdx]![0];
            setTab(nextKey);
            document.getElementById(`admin-tab-${nextKey}`)?.focus();
          }
        }}
        className="sticky top-0 z-10 mt-1 grid grid-cols-5 gap-1 rounded-2xl bg-secondary p-1"
      >
        {tabs.map(([k, l, Icon]) => (
          <button
            type="button"
            key={k}
            id={`admin-tab-${k}`}
            role="tab"
            tabIndex={tab === k ? 0 : -1}
            aria-selected={tab === k}
            aria-controls="admin-tabpanel"
            onClick={() => setTab(k)}
            className={`relative flex min-w-0 ${isDesktop ? "h-11 flex-row gap-2 px-2 text-xs" : "h-14 flex-col gap-0.5 px-1 text-[11px]"} items-center justify-center rounded-xl font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tab === k ? "bg-card text-secondary-foreground shadow-card" : "text-secondary-foreground/85 hover:text-foreground"}`}
          >
            <Icon
              className={isDesktop ? "size-4 shrink-0" : "size-5 shrink-0"}
              aria-hidden="true"
            />
            {k === "voluntarios" ? (
              <>
                <span className="truncate sm:hidden">Equipo</span>
                <span className="hidden truncate sm:inline">{l}</span>
              </>
            ) : (
              <span className="truncate">{l}</span>
            )}
            {k === "recomendaciones" && pending > 0 && (
              <span className="absolute top-1 right-1.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold tabular-nums text-destructive-foreground">
                {pending}
                <span className="sr-only"> pendientes</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <div
        id="admin-tabpanel"
        role="tabpanel"
        aria-labelledby={`admin-tab-${tab}`}
        className="mt-5 flex-1 pb-6"
      >
        {tab === "resumen" && <Summary go={setTab} />}
        {tab === "recomendaciones" && <Referrals onChange={refreshPending} />}
        {tab === "personas" && (
          <div className={isDesktop ? "grid gap-6 lg:grid-cols-[0.85fr_1.15fr] items-start" : ""}>
            <LinkRequests />
            <ListEditor kind="seniors" />
          </div>
        )}
        {tab === "voluntarios" && <ListEditor kind="volunteers" />}
        {tab === "organizacion" && (
          <div className={isDesktop ? "grid gap-6 lg:grid-cols-2 items-start" : ""}>
            <CoordinatorAccess orgVersion={orgVersion} />
            <OrgEditor onOrgSaved={() => setOrgVersion((n) => n + 1)} />
          </div>
        )}
      </div>
    </>
  );
}

type Mood = "bien" | "bajo" | "no_contesta";
const MOODS: { key: Mood; label: string; dot: string; chip: string }[] = [
  { key: "bien", label: "Bien", dot: "bg-success", chip: "bg-success text-success-foreground" },
  {
    key: "bajo",
    label: "Ánimo bajo",
    dot: "bg-warning",
    chip: "bg-amber-100 text-amber-950 border border-amber-300",
  },
  {
    key: "no_contesta",
    label: "No contesta",
    dot: "bg-destructive",
    chip: "bg-destructive text-destructive-foreground",
  },
];
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

type PilotReadinessReport = {
  ok: boolean;
  telephony: {
    elevenlabs_configured: boolean;
    make_configured: boolean;
    direct_preferred: boolean;
    caller_id_prefix: string | null;
    non_spanish_caller_warning: boolean;
  };
  runtime: {
    service_role_configured: boolean;
    cron_secret_configured: boolean;
    public_demo_enabled: boolean;
    madrid_hour: number;
    quiet_hours_active: boolean;
  };
  cohort: {
    organizations_count: number;
    coordinators_count: number;
    real_active_seniors: number;
    e164_ready_seniors: number;
    rgpd_consented_seniors: number;
    active_real_schedules: number;
  };
};

function PilotReadinessCard({ go }: { go: (t: Tab) => void }) {
  const [report, setReport] = useState<PilotReadinessReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadReadiness = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setErrorMsg("Sesión sin token disponible.");
        return;
      }
      const res = await fetch("/api/pilot-readiness", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as PilotReadinessReport;
      setReport(json);
    } catch {
      setErrorMsg("No se pudo comprobar el estado técnico del piloto.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReadiness();
  }, [loadReadiness]);

  if (loading && !report) {
    return (
      <section className="rounded-3xl bg-card p-5 shadow-card" aria-label="Preparación de piloto">
        <p className="text-sm font-semibold text-muted-foreground">
          Comprobando preparación técnica del piloto…
        </p>
      </section>
    );
  }

  if (errorMsg || !report) {
    return (
      <section className="rounded-3xl bg-card p-5 shadow-card" aria-label="Preparación de piloto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-destructive">{errorMsg ?? "Estado no disponible"}</p>
          <button
            type="button"
            onClick={() => void loadReadiness()}
            className="min-h-10 rounded-xl border bg-secondary px-3 py-1.5 text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Reintentar
          </button>
        </div>
      </section>
    );
  }

  const telephonyReady = report.telephony.elevenlabs_configured || report.telephony.make_configured;
  const checks: { ok: boolean; warn?: boolean; label: string; detail: string; targetTab?: Tab }[] =
    [
      {
        ok: telephonyReady,
        warn: telephonyReady && report.telephony.non_spanish_caller_warning,
        label: "Telefonía saliente (ElevenLabs / Make)",
        detail: !telephonyReady
          ? "Falta ELEVENLABS_API_KEY o MAKE_START_CALL_URL en servidor."
          : report.telephony.non_spanish_caller_warning
            ? `Conectado (${report.telephony.caller_id_prefix}...) · Aviso: se recomienda número español +34 para piloto.`
            : `Operativo (${report.telephony.caller_id_prefix ? `Caller ID ${report.telephony.caller_id_prefix}` : "listo"}).`,
      },
      {
        ok: report.runtime.service_role_configured && report.runtime.cron_secret_configured,
        label: "Motor de llamadas diarias (Cron + Service Role)",
        detail:
          report.runtime.service_role_configured && report.runtime.cron_secret_configured
            ? `Configurado · Hora Madrid ${String(report.runtime.madrid_hour).padStart(2, "0")}:00 (${report.runtime.quiet_hours_active ? "silencio 22–08h" : "ventana activa"}).`
            : "Falta SUPABASE_SERVICE_ROLE_KEY o LOVABLE_CRON_SECRET en Vercel.",
      },
      {
        ok: report.cohort.organizations_count > 0 && report.cohort.coordinators_count > 0,
        label: "Organización piloto y coordinación",
        detail: `${report.cohort.organizations_count} org · ${report.cohort.coordinators_count} coordinadores asignados`,
        targetTab: "organizacion",
      },
      {
        ok:
          report.cohort.real_active_seniors > 0 &&
          report.cohort.e164_ready_seniors === report.cohort.real_active_seniors &&
          report.cohort.rgpd_consented_seniors === report.cohort.real_active_seniors,
        label: "Cohorte real lista (E.164 + Consentimiento RGPD)",
        detail: `${report.cohort.rgpd_consented_seniors}/${report.cohort.real_active_seniors} con consentimiento · ${report.cohort.e164_ready_seniors}/${report.cohort.real_active_seniors} E.164 · ${report.cohort.active_real_schedules} agendas activas`,
        targetTab: "personas",
      },
    ];

  return (
    <section
      className="rounded-3xl bg-card p-5 shadow-card space-y-3"
      aria-label="Preparación de piloto"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          <h2 className="font-bold">Checklist Pre-Piloto (Producción)</h2>
        </div>
        <button
          type="button"
          onClick={() => void loadReadiness()}
          disabled={loading}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border bg-secondary px-3 py-1.5 text-xs font-bold text-foreground hover:bg-secondary/80 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Actualizar
        </button>
      </div>
      <ul className="space-y-2">
        {checks.map((c) => (
          <li
            key={c.label}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
              c.ok && !c.warn
                ? "border-emerald-200 bg-emerald-50/60"
                : c.warn
                  ? "border-amber-200 bg-amber-50/70"
                  : "border-rose-200 bg-rose-50/60"
            }`}
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="flex items-center gap-1.5 font-bold text-foreground">
                {c.ok && !c.warn ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <AlertTriangle
                    className={`size-4 shrink-0 ${c.warn ? "text-amber-700" : "text-rose-700"}`}
                    aria-hidden="true"
                  />
                )}
                <span>{c.label}</span>
              </p>
              <p className="text-muted-foreground tabular-nums">{c.detail}</p>
            </div>
            {c.targetTab && (
              <button
                type="button"
                onClick={() => go(c.targetTab!)}
                className="min-h-9 shrink-0 rounded-xl border bg-card px-2.5 py-1 text-xs font-bold text-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Configurar →
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Summary({ go }: { go: (t: Tab) => void }) {
  const [hideDemo, setHideDemo] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [data, setData] = useState<{
    seniors: { id: string; name: string; active: boolean; is_demo?: boolean }[];
    volunteers: number;
    checks: { senior_id: string; mood: Mood; created_at: string }[];
    refs: {
      status: string;
      kind: string;
      referrer_name: string;
      referrer_code: string;
      via_code: string;
    }[];
    alerts: { status: string; created_at: string }[];
  } | null>(null);

  function loadSummary() {
    setLoadError(false);
    const since = new Date(Date.now() - 6 * 864e5);
    since.setHours(0, 0, 0, 0);
    Promise.all([
      supabase.from("seniors").select("id, name, active, is_demo"),
      supabase
        .from("volunteers")
        .select("id", { count: "exact", head: true })
        .eq("available", true),
      supabase
        .from("check_ins")
        .select("senior_id, mood, created_at")
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false }),
      supabase.from("referrals").select("status, kind, referrer_name, referrer_code, via_code"),
      supabase
        .from("alerts")
        .select("status, created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
    ])
      .then(([s, v, c, r, al]) => {
        if (s.error || v.error || c.error || r.error || al.error) {
          setLoadError(true);
          return;
        }
        setData({
          seniors: s.data ?? [],
          volunteers: v.count ?? 0,
          checks: (c.data ?? []) as never,
          refs: r.data ?? [],
          alerts: al.data ?? [],
        });
      })
      .catch(() => setLoadError(true));
  }

  useEffect(() => {
    loadSummary();
  }, []);

  if (loadError) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-3xl border border-destructive/30 bg-card p-6 text-center shadow-card"
      >
        <p className="font-bold text-foreground">No se pudo cargar el resumen.</p>
        <Button
          type="button"
          variant="outline"
          onClick={loadSummary}
          className="min-h-10 rounded-xl"
        >
          <RefreshCw className="size-4" aria-hidden="true" /> Reintentar
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div role="status" aria-label="Cargando resumen" className="space-y-4">
        <span className="sr-only">Cargando métricas de administración…</span>
        <div className="h-44 rounded-3xl bg-muted/80 animate-pulse motion-reduce:animate-none" />
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-muted/70 animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
    );
  }

  const hasReal = data.seniors.some((s) => s.is_demo === false);
  const visibleSeniors =
    hasReal && hideDemo ? data.seniors.filter((s) => s.is_demo === false) : data.seniors;
  const active = visibleSeniors.filter((s) => s.active);
  const today = startOfToday().getTime();
  const latestToday = new Map<string, Mood>();
  for (const c of data.checks)
    if (new Date(c.created_at).getTime() >= today && !latestToday.has(c.senior_id))
      latestToday.set(c.senior_id, c.mood);
  const attention = active.filter((s) => {
    const m = latestToday.get(s.id);
    return m === "bajo" || m === "no_contesta";
  });
  const notCalled = active.filter((s) => !latestToday.has(s.id)).length;
  const pending = data.refs.filter((r) => r.status === "pending").length;
  const accepted = data.refs.filter((r) => r.status === "accepted").length;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = startOfToday();
    d.setDate(d.getDate() - (6 - i));
    const end = d.getTime() + 864e5;
    const dayChecks = data.checks.filter((c) => {
      const t = new Date(c.created_at).getTime();
      return t >= d.getTime() && t < end;
    });
    return {
      label: d.toLocaleDateString("es-ES", { weekday: "narrow" }),
      counts: MOODS.map((m) => dayChecks.filter((c) => c.mood === m.key).length),
    };
  });
  const max = Math.max(1, ...days.map((d) => d.counts.reduce((a, b) => a + b, 0)));

  const byCode = new Map<string, { name: string; n: number }>();
  for (const r of data.refs)
    if (r.referrer_code) {
      const e = byCode.get(r.referrer_code) ?? { name: "", n: 0 };
      if (r.referrer_name) e.name = r.referrer_name;
      byCode.set(r.referrer_code, e);
    }
  for (const r of data.refs) {
    const code = r.via_code || r.referrer_code;
    if (!code) continue;
    const e = byCode.get(code) ?? { name: "", n: 0 };
    e.n++;
    byCode.set(code, e);
  }
  const top = [...byCode.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 3);

  const stats: [string, string | number, Tab][] = [
    ["Personas acompañadas", active.length, "personas"],
    ["Voluntarios disponibles", data.volunteers, "voluntarios"],
    ["Recomendaciones nuevas", pending, "recomendaciones"],
    ["Sin llamar hoy", notCalled, "personas"],
  ];

  const act = activityStats(data.alerts, data.refs, today);

  return (
    <div className="space-y-4">
      <PilotReadinessCard go={go} />
      <section className="rounded-3xl bg-card p-5 shadow-card" aria-label="Actividad">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Actividad</h2>
          {hasReal && (
            <button
              type="button"
              onClick={() => setHideDemo((v) => !v)}
              className="min-h-10 rounded-full border bg-secondary px-3 py-1.5 text-xs font-bold text-primary hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {hideDemo
                ? "Mostrando solo reales (ver demo)"
                : "Incluyendo registros demo (filtrar reales)"}
            </button>
          )}
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 text-center min-[360px]:grid-cols-3">
          {[
            ["Llamadas", act.calls, `${act.callsToday} hoy`],
            ["Visitas hechas", act.visits, `${act.visitsToday} hoy`],
            ["Recomendaciones", act.refs, `${act.refsAccepted} dadas de alta`],
          ].map(([l, n, sub]) => (
            <div key={l as string} className="rounded-2xl bg-secondary p-3">
              <p className="text-2xl font-extrabold tabular-nums text-primary">{n}</p>
              <p className="text-xs font-semibold">{l}</p>
              <p className="text-xs tabular-nums text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-4 text-sm font-bold text-muted-foreground">Pendiente</h3>
        <ul className="mt-2 grid grid-cols-1 gap-2 text-center min-[360px]:grid-cols-3">
          {[
            ["Sin atender", act.open, true],
            ["En camino", act.onTheWay, false],
            ["Recomend. por revisar", act.refsPending, false],
          ].map(([l, n, hot]) => (
            <li key={l as string} className="rounded-2xl border p-3">
              <p
                className={`text-2xl font-extrabold tabular-nums ${hot && (n as number) > 0 ? "text-destructive" : "text-foreground"}`}
              >
                {n as number}
              </p>
              <p className="text-xs text-muted-foreground">{l as string}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map(([l, n, t]) => (
          <button
            type="button"
            key={l}
            onClick={() => go(t)}
            className="tap rounded-2xl bg-card p-4 text-left shadow-card hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <p className="text-3xl font-extrabold tabular-nums text-primary">{n}</p>
            <p className="text-sm text-muted-foreground">{l}</p>
          </button>
        ))}
      </div>

      <section className="rounded-3xl bg-card p-5 shadow-card">
        <h2 className="font-bold">Necesitan atención hoy</h2>
        {attention.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Nadie, por ahora. ¡Buen día!</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {attention.map((s) => {
              const m = MOODS.find((x) => x.key === latestToday.get(s.id))!;
              return (
                <li key={s.id} className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{s.name}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${m.chip}`}>
                    {m.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-bold">Cómo están · 7 días</h2>
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {MOODS.map((m) => (
              <span key={m.key} className="flex items-center gap-1">
                <span className={`size-2 rounded-full ${m.dot}`} />
                {m.label}
              </span>
            ))}
          </span>
        </div>
        <div
          className="mt-4 flex h-28 items-end gap-2"
          role="img"
          aria-label="Estado de ánimo de los últimos 7 días"
        >
          {days.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 flex-col-reverse overflow-hidden rounded-lg bg-muted">
                {d.counts.map((c, j) => (
                  <div
                    key={j}
                    className={MOODS[j]!.dot}
                    style={{ height: `${(c / max) * 100}%` }}
                  />
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-card">
        <h2 className="font-bold">Vecinos que más recomiendan</h2>
        <p className="text-sm text-muted-foreground">{accepted} recomendaciones ya acompañadas</p>
        {top.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay recomendaciones.</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {top.map(([code, e], i) => (
              <li key={code} className="flex items-center gap-3">
                <span className="grid size-7 place-items-center rounded-full bg-secondary text-sm font-bold text-primary">
                  {i + 1}
                </span>
                <span className="flex-1 font-semibold">{e.name || `Vecino ${code}`}</span>
                <span className="text-sm text-muted-foreground">{e.n}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

type Ref = {
  id: string;
  kind: string;
  relation: string;
  person_name: string;
  person_age: number | null;
  person_phone: string;
  neighborhood: string;
  referrer_name: string;
  referrer_phone: string;
  status: string;
  created_at: string;
};

function Referrals({ onChange }: { onChange: () => void }) {
  const qc = useQueryClient();
  const [rows, setRows] = useState<Ref[]>([]);
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [targetOrgId, setTargetOrgId] = useState<string>("");
  const [show, setShow] = useState<"pending" | "all">("pending");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmAccept, setConfirmAccept] = useState<Ref | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqRef.current;
    setLoading(true);
    try {
      let q = supabase.from("referrals").select("*").order("created_at", { ascending: false });
      if (show === "pending") q = q.eq("status", "pending");
      const [{ data, error }, { data: orgList }] = await Promise.all([
        q,
        supabase.from("organizations").select("id, name").order("created_at", { ascending: true }),
      ]);
      if (reqId !== reqRef.current) return;
      if (error) {
        toast.error("No se pudieron cargar las recomendaciones.");
        return;
      }
      setRows((data ?? []) as Ref[]);
      const loadedOrgs = orgList ?? [];
      setOrgs(loadedOrgs);
      setTargetOrgId((prev) => prev || loadedOrgs[0]?.id || "");
    } finally {
      if (reqId === reqRef.current) setLoading(false);
    }
  }, [show]);

  useEffect(() => {
    void load();
  }, [load]);

  async function accept(r: Ref) {
    if (busyId) return;
    setBusyId(r.id);
    try {
      const orgId = targetOrgId || (await resolveTenantOrgId());
      const normalizedPhone = normalizePhoneToE164(r.person_phone || "") ?? r.person_phone;
      const ins =
        r.kind === "senior"
          ? await supabase.from("seniors").insert({
              name: r.person_name,
              age: r.person_age,
              phone: normalizedPhone,
              org_id: orgId,
              is_demo: false,
              consent_at: new Date().toISOString(),
              consent_by: "admin_referral",
              consent_version: "rgpd-v1",
              family_contact: [r.referrer_name, r.referrer_phone].filter(Boolean).join(" · "),
              notes: r.relation ? `Recomendado: ${r.relation}` : "",
            })
          : await supabase.from("volunteers").insert({
              name: r.person_name,
              phone: normalizedPhone,
              neighborhood: r.neighborhood,
              org_id: orgId,
              is_demo: false,
            });
      if (ins.error) {
        toast.error("No se pudo dar de alta.");
        return;
      }
      const { error: updErr } = await supabase
        .from("referrals")
        .update({ status: "accepted" })
        .eq("id", r.id);
      if (updErr) {
        toast.error("Alta creada, pero no se pudo actualizar el estado de la recomendación.");
        await load();
        onChange();
        return;
      }
      setConfirmAccept(null);
      toast.success(
        r.kind === "senior"
          ? `${r.person_name} ya recibe llamadas`
          : `${r.person_name} ya es voluntario`,
      );
      qc.invalidateQueries({ queryKey: ["public-data"] });
      await load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo dar de alta.");
    } finally {
      setBusyId(null);
    }
  }
  async function dismiss(r: Ref) {
    if (busyId) return;
    setBusyId(r.id);
    try {
      const { error } = await supabase
        .from("referrals")
        .update({ status: "dismissed" })
        .eq("id", r.id);
      if (error) {
        toast.error("No se pudo descartar.");
        return;
      }
      await load();
      onChange();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(["pending", "all"] as const).map((s) => (
          <button
            type="button"
            key={s}
            aria-pressed={show === s}
            onClick={() => setShow(s)}
            className={`tap h-10 shrink-0 rounded-full px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${show === s ? "bg-primary text-primary-foreground" : "bg-card text-foreground shadow-card"}`}
          >
            {s === "pending" ? "Por revisar" : "Todas"}
          </button>
        ))}
      </div>
      {loading && rows.length === 0 ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Cargando recomendaciones…</span>
          <div className="h-28 rounded-3xl bg-muted/70 animate-pulse motion-reduce:animate-none" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          No hay recomendaciones por revisar.
        </p>
      ) : null}
      {rows.map((r) => (
        <article key={r.id} className="rounded-3xl bg-card p-5 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                {r.kind === "senior" ? "Persona mayor" : "Voluntario"}
              </p>
              <h2 className="text-xl font-extrabold">
                {r.person_name}
                {r.person_age ? `, ${r.person_age}` : ""}
              </h2>
              <p className="text-sm tabular-nums text-muted-foreground">
                {r.person_phone}
                {r.neighborhood ? ` · ${r.neighborhood}` : ""}
              </p>
              {r.kind === "senior" && r.referrer_name && (
                <p className="mt-1 text-sm">
                  Lo recomienda <strong>{r.referrer_name}</strong>
                  {r.relation ? ` (${r.relation.toLowerCase()})` : ""}
                  {r.referrer_phone ? ` · ${r.referrer_phone}` : ""}
                </p>
              )}
            </div>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {new Date(r.created_at).toLocaleDateString("es-ES", {
                day: "numeric",
                month: "short",
              })}
            </span>
          </div>
          {r.status === "pending" ? (
            <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => (r.kind === "senior" ? setConfirmAccept(r) : void accept(r))}
                className={btn("primary", "sm")}
              >
                {busyId === r.id ? "Procesando…" : "Dar de alta"}
              </button>
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => dismiss(r)}
                className={btn("ghost", "sm")}
              >
                Descartar
              </button>
            </div>
          ) : (
            <p className="mt-3 text-sm font-semibold text-muted-foreground">
              {r.status === "accepted" ? "Dado de alta" : "Descartado"}
            </p>
          )}
        </article>
      ))}
      <AlertDialog
        open={!!confirmAccept}
        onOpenChange={(open) => {
          if (!open && !busyId) setConfirmAccept(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <AlertDialogTitle>Confirmar consentimiento RGPD Art. 9.2(a)</AlertDialogTitle>
          <AlertDialogDescription>
            Antes de dar de alta a {confirmAccept?.person_name} y activar las llamadas diarias,
            confirma que la persona mayor o su representante legal ha otorgado consentimiento
            explícito e informado.
          </AlertDialogDescription>
          {orgs.length > 1 && (
            <label className="block pt-1">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">
                Organización de destino
              </span>
              <select
                aria-label="Organización de destino para alta"
                value={targetOrgId}
                onChange={(e) => setTargetOrgId(e.target.value)}
                className={input}
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <AlertDialogCancel disabled={!!busyId}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={!!busyId}
              onClick={() => confirmAccept && void accept(confirmAccept)}
            >
              {busyId ? "Activando…" : "Confirmar y dar de alta"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type Field = { key: string; label: string; type?: "number" | "check" | "textarea" };
const fields: Record<"seniors" | "volunteers", Field[]> = {
  seniors: [
    { key: "name", label: "Nombre y apellido" },
    { key: "age", label: "Edad", type: "number" },
    { key: "phone", label: "Teléfono" },
    { key: "address", label: "Dirección" },
    { key: "neighborhood", label: "Barrio" },
    { key: "family_contact", label: "Contacto de la familia" },
    { key: "notes", label: "Notas", type: "textarea" },
    { key: "active", label: "Recibe llamadas", type: "check" },
  ],
  volunteers: [
    { key: "name", label: "Nombre y apellido" },
    { key: "phone", label: "Teléfono" },
    { key: "neighborhood", label: "Barrio" },
    { key: "available", label: "Disponible", type: "check" },
  ],
};

type Row = {
  id: string;
  name: string;
  age?: number | null;
  phone?: string;
  org_id?: string | null;
  is_demo?: boolean;
  consent_at?: string | null;
  consent_revoked_at?: string | null;
  [k: string]: unknown;
};

function ListEditor({ kind }: { kind: "seniors" | "volunteers" }) {
  const qc = useQueryClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [hideDemo, setHideDemo] = useState(true);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Row | null>(null);
  const [confirmConsent, setConfirmConsent] = useState<{
    row: Row;
    action: "grant" | "revoke";
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [moods, setMoods] = useState<Record<string, Mood>>({});
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqRef.current;
    const [{ data, error }, { data: orgList }] = await Promise.all([
      supabase.from(kind).select("*").order("created_at"),
      supabase.from("organizations").select("id, name").order("created_at", { ascending: true }),
    ]);
    if (reqId !== reqRef.current) return;
    if (error) {
      toast.error("No se pudo cargar la lista.");
      return;
    }
    setRows((data ?? []) as Row[]);
    const loadedOrgs = orgList ?? [];
    setOrgs(loadedOrgs);
    setSelectedOrgId((prev) => prev || loadedOrgs[0]?.id || "");
    if (kind === "seniors") {
      const { data: c, error: cErr } = await supabase
        .from("check_ins")
        .select("senior_id, mood")
        .gte("created_at", startOfToday().toISOString())
        .order("created_at");
      if (reqId !== reqRef.current || cErr) return;
      const m: Record<string, Mood> = {};
      for (const x of c ?? []) m[x.senior_id] = x.mood as Mood;
      setMoods(m);
    } else {
      setMoods({});
    }
  }, [kind]);

  async function applyConsentChange(seniorId: string, action: "grant" | "revoke") {
    if (busy) return;
    setBusy(true);
    try {
      const patch =
        action === "grant"
          ? {
              consent_at: new Date().toISOString(),
              consent_by: "admin_verified",
              consent_version: "rgpd-v1",
              consent_revoked_at: null,
            }
          : {
              consent_revoked_at: new Date().toISOString(),
            };
      const { error } = await supabase.from("seniors").update(patch).eq("id", seniorId);
      if (error) {
        toast.error("No se pudo actualizar el consentimiento RGPD.");
        return;
      }
      toast.success(
        action === "grant"
          ? "Consentimiento RGPD Art. 9.2(a) registrado."
          : "Consentimiento revocado (RGPD Art. 7.3): llamadas bloqueadas.",
      );
      setConfirmConsent(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function logMood(id: string, mood: Mood) {
    const prev = moods[id];
    setMoods((m) => ({ ...m, [id]: mood }));
    try {
      const { error } = await supabase.from("check_ins").insert({ senior_id: id, mood });
      if (error) throw error;
    } catch {
      setMoods((m) => {
        const next = { ...m };
        if (prev === undefined) delete next[id];
        else next[id] = prev;
        return next;
      });
      toast.error("No se pudo registrar.");
    }
  }
  useEffect(() => {
    setRows([]);
    setEditing(null);
    void load();
  }, [load]);

  async function save(values: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      const normalizedValues = { ...values };
      if (typeof normalizedValues["phone"] === "string" && normalizedValues["phone"].trim()) {
        const e164 = normalizePhoneToE164(normalizedValues["phone"]);
        if (!e164) {
          toast.error("El teléfono debe tener un formato E.164 válido (ej. +34612345678).");
          return;
        }
        normalizedValues["phone"] = e164;
      }

      let payload = normalizedValues;
      if (editing === "new") {
        const orgId = selectedOrgId || (await resolveTenantOrgId());
        payload = {
          ...normalizedValues,
          org_id: orgId,
          is_demo: false,
          ...(kind === "seniors"
            ? {
                consent_at: new Date().toISOString(),
                consent_by: "admin_manual",
                consent_version: "rgpd-v1",
              }
            : {}),
        };
      }
      const { error } =
        editing === "new"
          ? await supabase.from(kind).insert(payload as never)
          : await supabase
              .from(kind)
              .update(payload as never)
              .eq("id", (editing as Row).id);
      if (error) {
        toast.error("No se pudo guardar. Revise los datos.");
        return;
      }
      toast.success("Guardado");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["public-data"] });
      qc.invalidateQueries({ queryKey: ["people"] });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDestroy() {
    if (!confirmRemove || busy) return;
    setBusy(true);
    try {
      if (kind === "seniors") {
        const { error } = await supabase.rpc(
          "erase_senior_rgpd_data" as never,
          { _senior_id: confirmRemove.id } as never,
        );
        if (error) {
          toast.error("No se pudo completar la supresión RGPD.");
          return;
        }
        toast.success("Historial y ficha suprimidos (RGPD Art. 17)");
      } else {
        const { error } = await supabase.from(kind).delete().eq("id", confirmRemove.id);
        if (error) {
          toast.error("No se pudo borrar.");
          return;
        }
        toast.success("Borrado");
      }
      setConfirmRemove(null);
      qc.invalidateQueries({ queryKey: ["public-data"] });
      qc.invalidateQueries({ queryKey: ["people"] });
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <RowForm
        fields={fields[kind]}
        kind={kind}
        initial={editing === "new" ? null : editing}
        busy={busy}
        onCancel={() => setEditing(null)}
        onSave={save}
      />
    );
  }

  const activeKey = kind === "seniors" ? "active" : "available";
  const hasReal = rows.some((r) => r.is_demo === false);
  const displayedRows = hasReal && hideDemo ? rows.filter((r) => r.is_demo === false) : rows;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {kind === "seniors" && (
          <p className="text-sm text-muted-foreground">
            Toque un color para anotar su ánimo de hoy.
          </p>
        )}
        {orgs.length > 1 && (
          <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span>Org alta:</span>
            <select
              aria-label="Organización para nuevas altas"
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="h-9 rounded-xl border bg-card px-2.5 text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {hasReal && (
          <button
            type="button"
            onClick={() => setHideDemo((v) => !v)}
            className="min-h-10 rounded-full border bg-secondary px-3 py-1.5 text-xs font-bold text-primary hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {hideDemo ? "Solo reales (mostrar demo)" : "Incluyendo demo (solo reales)"}
          </button>
        )}
      </div>
      <BigButton type="button" onClick={() => setEditing("new")}>
        <Plus className="size-5" aria-hidden="true" />{" "}
        {kind === "seniors" ? "Añadir persona" : "Añadir voluntario"}
      </BigButton>
      {displayedRows.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">Todavía no hay nadie.</p>
      )}
      <ul className="divide-y rounded-3xl bg-card shadow-card">
        {displayedRows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-3 sm:flex-nowrap">
            <button
              type="button"
              onClick={() => setEditing(r)}
              className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
            >
              <span className="flex items-center gap-2 truncate font-bold">
                <span className="truncate">
                  {r.name}
                  {r.age ? `, ${r.age}` : ""}
                </span>
                {r.is_demo && (
                  <span className="shrink-0 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-950">
                    DEMO
                  </span>
                )}
                {kind === "seniors" && r.consent_revoked_at && (
                  <span className="shrink-0 rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-900">
                    RGPD revocado
                  </span>
                )}
                {kind === "seniors" &&
                  r.is_demo === false &&
                  !r.consent_at &&
                  !r.consent_revoked_at && (
                    <span className="shrink-0 rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-900">
                      RGPD pendiente
                    </span>
                  )}
                {kind === "seniors" && r.is_demo === false && !isValidE164Phone(r.phone) && (
                  <span className="shrink-0 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                    Sin E.164
                  </span>
                )}
              </span>
              <span className="block truncate text-sm tabular-nums text-muted-foreground">
                {r[activeKey]
                  ? kind === "seniors"
                    ? "Recibe llamadas"
                    : "Disponible"
                  : "En pausa"}
                {r.phone ? ` · ${r.phone}` : ""}
                {orgs.length > 1 && r.org_id
                  ? ` · ${orgs.find((o) => o.id === r.org_id)?.name ?? ""}`
                  : ""}
              </span>
            </button>
            {kind === "seniors" &&
              r.is_demo === false &&
              Boolean(r[activeKey]) &&
              isValidE164Phone(r.phone) &&
              Boolean(r.consent_at) &&
              !r.consent_revoked_at && (
                <Link
                  to="/llamada"
                  search={{ sid: r.id }}
                  aria-label={`Llamar a ${r.name}`}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PhoneCall className="size-3.5" aria-hidden="true" />
                  Llamar
                </Link>
              )}
            {kind === "seniors" &&
              r.is_demo === false &&
              (!r.consent_at || r.consent_revoked_at ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmConsent({ row: r, action: "grant" })}
                  className="min-h-9 shrink-0 rounded-xl border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/15 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Confirmar RGPD
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmConsent({ row: r, action: "revoke" })}
                  className="min-h-9 shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Revocar RGPD
                </button>
              ))}
            {kind === "seniors" && (
              <div className="flex gap-1" role="group" aria-label={`Cómo está ${r.name} hoy`}>
                {MOODS.map((m) => (
                  <button
                    type="button"
                    key={m.key}
                    onClick={() => logMood(r.id, m.key)}
                    aria-label={m.label}
                    aria-pressed={moods[r.id] === m.key}
                    title={m.label}
                    className={`grid size-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${moods[r.id] === m.key ? m.chip : "bg-muted"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-3 rounded-full ${moods[r.id] === m.key ? "bg-card" : m.dot}`}
                    />
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setConfirmRemove(r)}
              aria-label={`Borrar a ${r.name}`}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <AlertDialog
        open={!!confirmRemove}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmRemove(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <AlertDialogTitle>¿Borrar a {confirmRemove?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción eliminará el registro de la lista operativa.
          </AlertDialogDescription>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={busy} onClick={confirmDestroy}>
              {busy ? "Borrando…" : "Sí, borrar"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={!!confirmConsent}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmConsent(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <AlertDialogTitle>
            {confirmConsent?.action === "grant"
              ? `Confirmar consentimiento RGPD · ${confirmConsent.row.name}`
              : `Revocar consentimiento RGPD · ${confirmConsent?.row.name}`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirmConsent?.action === "grant"
              ? "Confirma que la persona mayor o su representante legal ha otorgado consentimiento explícito RGPD Art. 9.2(a) para recibir llamadas."
              : "Conforme al Art. 7.3 RGPD, revocar el consentimiento bloqueará de inmediato cualquier llamada saliente o entrante personalizada."}
          </AlertDialogDescription>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              variant={confirmConsent?.action === "revoke" ? "destructive" : "default"}
              disabled={busy}
              onClick={() =>
                confirmConsent &&
                void applyConsentChange(confirmConsent.row.id, confirmConsent.action)
              }
            >
              {busy
                ? "Aplicando…"
                : confirmConsent?.action === "grant"
                  ? "Confirmar RGPD"
                  : "Sí, revocar"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RowForm({
  fields,
  kind,
  initial,
  busy = false,
  onCancel,
  onSave,
}: {
  fields: Field[];
  kind: "seniors" | "volunteers";
  initial: Row | null;
  busy?: boolean;
  onCancel: () => void;
  onSave: (v: Record<string, unknown>) => void;
}) {
  const [v, setV] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(
      fields.map((f) => [f.key, initial?.[f.key] ?? (f.type === "check" ? true : "")]),
    ),
  );
  const [rgpdConsent, setRgpdConsent] = useState(false);
  const needsRgpdConsent = !initial && kind === "seniors";

  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = String(v["name"] ?? "").trim();
    if (!trimmedName) {
      toast.error("El nombre es obligatorio.");
      return;
    }
    const rawPhone = String(v["phone"] ?? "").trim();
    const normalizedPhone = rawPhone ? normalizePhoneToE164(rawPhone) : "";
    if (rawPhone && !normalizedPhone) {
      toast.error("Introduce un teléfono válido en formato español (9 dígitos) o E.164 (+34...).");
      return;
    }
    if (needsRgpdConsent && !rgpdConsent) {
      toast.error("Confirma el consentimiento explícito RGPD Art. 9.2(a) antes de guardar.");
      return;
    }
    const out: Record<string, unknown> = { ...v, name: trimmedName, phone: normalizedPhone };
    for (const f of fields) {
      if (f.type === "number") {
        if (out[f.key] === "" || out[f.key] === null) {
          out[f.key] = null;
        } else {
          const parsedNum = Number(out[f.key]);
          if (!Number.isInteger(parsedNum) || parsedNum < 1 || parsedNum > 120) {
            toast.error("La edad debe ser un número entero entre 1 y 120.");
            return;
          }
          out[f.key] = parsedNum;
        }
      }
    }
    onSave(out);
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-2xl font-extrabold">{initial ? `Editar ${initial.name}` : "Nuevo"}</h2>
      {fields.map((f) =>
        f.type === "check" ? (
          <label key={f.key} className="flex h-12 items-center gap-3 font-semibold">
            <input
              type="checkbox"
              className="size-6 accent-primary"
              checked={!!v[f.key]}
              onChange={(e) => setV({ ...v, [f.key]: e.target.checked })}
            />
            {f.label}
          </label>
        ) : (
          <label key={f.key} className="block">
            <span className="mb-1 block text-sm font-semibold text-muted-foreground">
              {f.label}
            </span>
            {f.type === "textarea" ? (
              <textarea
                maxLength={500}
                className={`${input} h-24 py-3`}
                value={String(v[f.key] ?? "")}
                onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
              />
            ) : (
              <input
                className={input}
                type={f.type === "number" ? "number" : f.key === "phone" ? "tel" : "text"}
                required={f.key === "name"}
                min={f.type === "number" ? 1 : undefined}
                max={f.type === "number" ? 120 : undefined}
                step={f.type === "number" ? 1 : undefined}
                maxLength={200}
                value={String(v[f.key] ?? "")}
                onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
              />
            )}
          </label>
        ),
      )}
      {needsRgpdConsent && (
        <label className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-3.5 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            checked={rgpdConsent}
            onChange={(e) => setRgpdConsent(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span>
            Confirmo que la persona mayor o su representante legal ha otorgado consentimiento
            explícito RGPD Art. 9.2(a) para seguimiento telefónico.
          </span>
        </label>
      )}
      <div className="flex gap-3 pt-2">
        <BigButton type="button" tone="ghost" disabled={busy} onClick={onCancel}>
          Cancelar
        </BigButton>
        <BigButton disabled={busy || (needsRgpdConsent && !rgpdConsent)}>
          {busy ? "Guardando…" : "Guardar"}
        </BigButton>
      </div>
    </form>
  );
}

type OrganizationRecord = {
  id: string;
  legacy_id: number | null;
  name: string;
  neighborhood: string;
  phone: string;
  email: string;
  sector: string;
  daily_rate_eur: number;
};

const EMPTY_ORG_FORM = {
  name: "",
  neighborhood: "Madrid",
  phone: "",
  email: "",
  sector: "ong",
  daily_rate_eur: "0.46",
};

function OrgEditor({ onOrgSaved }: { onOrgSaved?: () => void }) {
  const qc = useQueryClient();
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("new");
  const [v, setV] = useState(EMPTY_ORG_FORM);
  const [busy, setBusy] = useState(false);

  const loadOrgs = useCallback(async (preferredId?: string) => {
    const { data, error } = await supabase
      .from("organizations")
      .select("id, legacy_id, name, neighborhood, phone, email, sector, daily_rate_eur")
      .order("created_at", { ascending: true });
    if (!error && data && data.length > 0) {
      setOrgs(data);
      const target = (preferredId && data.find((o) => o.id === preferredId)) || data[0]!;
      setSelectedId(target.id);
      setV({
        name: target.name,
        neighborhood: target.neighborhood,
        phone: target.phone,
        email: target.email,
        sector: target.sector,
        daily_rate_eur: String(target.daily_rate_eur ?? 0.46),
      });
    } else {
      setOrgs([]);
      setSelectedId("new");
      setV(EMPTY_ORG_FORM);
    }
  }, []);

  useEffect(() => {
    void loadOrgs();
  }, [loadOrgs]);

  function handleSelectOrg(id: string) {
    setSelectedId(id);
    if (id === "new") {
      setV(EMPTY_ORG_FORM);
      return;
    }
    const found = orgs.find((o) => o.id === id);
    if (found) {
      setV({
        name: found.name,
        neighborhood: found.neighborhood,
        phone: found.phone,
        email: found.email,
        sector: found.sector,
        daily_rate_eur: String(found.daily_rate_eur ?? 0.46),
      });
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !v.name.trim()) return;
    setBusy(true);
    try {
      const rate = Number(v.daily_rate_eur);
      const payload = {
        name: v.name.trim(),
        neighborhood: v.neighborhood.trim() || "Madrid",
        phone: v.phone.trim(),
        email: v.email.trim(),
        sector: v.sector.trim() || "ong",
        daily_rate_eur: Number.isFinite(rate) && rate >= 0 ? rate : 0.46,
      };

      if (selectedId === "new") {
        const { data: inserted, error } = await supabase
          .from("organizations")
          .insert(payload)
          .select("id")
          .single();
        if (error || !inserted) {
          toast.error("No se pudo crear la organización piloto.");
          return;
        }
        toast.success("Organización piloto creada.");
        qc.invalidateQueries({ queryKey: ["public-data"] });
        onOrgSaved?.();
        await loadOrgs(inserted.id);
      } else {
        const { error } = await supabase.from("organizations").update(payload).eq("id", selectedId);
        if (error) {
          toast.error("No se pudo actualizar la organización.");
          return;
        }
        const edited = orgs.find((o) => o.id === selectedId);
        if (edited?.legacy_id === 1) {
          await supabase.from("organization").upsert({
            id: 1,
            name: payload.name,
            neighborhood: payload.neighborhood,
            phone: payload.phone,
            email: payload.email,
          });
        }
        toast.success("Organización guardada.");
        qc.invalidateQueries({ queryKey: ["public-data"] });
        onOrgSaved?.();
        await loadOrgs(selectedId);
      }
    } finally {
      setBusy(false);
    }
  }

  const f: [keyof typeof v, string, string][] = [
    ["name", "Nombre de la organización / piloto", "text"],
    ["neighborhood", "Distrito / Área", "text"],
    ["phone", "Teléfono de coordinación", "tel"],
    ["email", "Correo de coordinación", "email"],
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">Organizaciones piloto</h2>
        <button
          type="button"
          onClick={() => handleSelectOrg("new")}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Nueva organización
        </button>
      </div>
      {orgs.length > 0 && (
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-muted-foreground">
            Entidad seleccionada
          </span>
          <select
            aria-label="Seleccionar organización"
            value={selectedId}
            onChange={(e) => handleSelectOrg(e.target.value)}
            className={input}
          >
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.neighborhood})
              </option>
            ))}
            <option value="new">+ Crear nueva organización piloto…</option>
          </select>
        </label>
      )}
      <form onSubmit={submit} className="space-y-4">
        {f.map(([k, l, t]) => (
          <label key={k} className="block">
            <span className="mb-1 block text-sm font-semibold text-muted-foreground">{l}</span>
            <input
              className={input}
              type={t}
              required={k === "name"}
              maxLength={200}
              value={v[k]}
              onChange={(e) => setV({ ...v, [k]: e.target.value })}
            />
          </label>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-muted-foreground">Sector</span>
            <select
              className={input}
              value={v.sector}
              onChange={(e) => setV({ ...v, sector: e.target.value })}
            >
              <option value="ong">ONG / Fundación</option>
              <option value="ayuntamiento">Ayuntamiento</option>
              <option value="aseguradora">Aseguradora / Teleasistencia</option>
              <option value="residencia">Residencia / Senior Living</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-muted-foreground">
              Coste día (€)
            </span>
            <input
              className={input}
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={v.daily_rate_eur}
              onChange={(e) => setV({ ...v, daily_rate_eur: e.target.value })}
            />
          </label>
        </div>
        <BigButton disabled={busy}>
          {busy
            ? "Guardando…"
            : selectedId === "new"
              ? "Crear organización piloto"
              : "Guardar cambios"}
        </BigButton>
      </form>
    </section>
  );
}

function LinkRequests() {
  const qc = useQueryClient();
  const [rows, setRows] = useState<
    {
      id: string;
      user_id: string;
      requested_name: string;
      relation: string;
      requested_phone: string | null;
      requested_age: number | null;
    }[]
  >([]);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [profiles, setProfiles] = useState<{ id: string; full_name: string }[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [r, p, u] = await Promise.all([
      supabase.from("person_links").select("*").eq("status", "pending"),
      supabase.from("seniors").select("id,name").eq("is_demo", false).eq("active", true),
      supabase.from("profiles").select("id,full_name"),
    ]);
    if (r.error || p.error || u.error) {
      toast.error("No se pudieron cargar las solicitudes de vínculo.");
      return;
    }
    setRows(r.data ?? []);
    setPeople(p.data ?? []);
    setProfiles(u.data ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function review(id: string, approve: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("review_person_link", {
        _id: id,
        _senior: selected[id] ?? "00000000-0000-0000-0000-000000000000",
        _approve: approve,
      });
      if (error || !data) {
        toast.error("No se pudo revisar el vínculo.");
        return;
      }
      toast.success(approve ? "Vínculo aprobado" : "Solicitud rechazada");
      void qc.invalidateQueries({ queryKey: ["people"] });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-5 space-y-3">
      <h2 className="text-xl font-extrabold">Vínculos por verificar</h2>
      {!rows.length && <p className="text-sm text-muted-foreground">Sin solicitudes pendientes.</p>}
      {rows.map((r) => (
        <article key={r.id} className="space-y-3 rounded-2xl border bg-card p-4 shadow-card">
          <p className="font-bold">
            {r.requested_name} · {r.relation}
          </p>
          {(r.requested_phone || r.requested_age !== null) && (
            <p className="text-sm tabular-nums text-muted-foreground">
              {[r.requested_age !== null ? `${r.requested_age} años` : "", r.requested_phone]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Solicita: {profiles.find((p) => p.id === r.user_id)?.full_name ?? "Cuenta registrada"}
          </p>
          <label className="block text-sm font-semibold">
            Persona verificada
            <select
              aria-label={`Persona para ${r.requested_name}`}
              value={selected[r.id] ?? ""}
              onChange={(e) => setSelected({ ...selected, [r.id]: e.target.value })}
              className={`${input} mt-1`}
            >
              <option value="">Seleccionar persona</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
            <BigButton
              type="button"
              size="sm"
              disabled={busy || !selected[r.id]}
              onClick={() => review(r.id, true)}
            >
              Aprobar vínculo
            </BigButton>
            <BigButton
              type="button"
              size="sm"
              tone="ghost"
              disabled={busy}
              onClick={() => review(r.id, false)}
            >
              Rechazar
            </BigButton>
          </div>
        </article>
      ))}
    </section>
  );
}

function CoordinatorAccess({ orgVersion = 0 }: { orgVersion?: number }) {
  const [profiles, setProfiles] = useState<{ id: string; full_name: string }[]>([]);
  const [approvedMap, setApprovedMap] = useState<Record<string, string | null>>({});
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [targetOrgId, setTargetOrgId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string;
    name: string;
    currentlyApproved: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    const [p, c, o] = await Promise.all([
      supabase.from("profiles").select("id,full_name").eq("persona", "ong"),
      supabase.from("coordinators").select("user_id, org_id"),
      supabase.from("organizations").select("id, name").order("created_at", { ascending: true }),
    ]);
    if (p.error || c.error || o.error) {
      toast.error("No se pudo cargar el acceso de coordinación.");
      return;
    }
    setProfiles(p.data ?? []);
    const map: Record<string, string | null> = {};
    for (const row of c.data ?? []) {
      map[row.user_id] = row.org_id;
    }
    setApprovedMap(map);
    const orgList = o.data ?? [];
    setOrgs(orgList);
    setTargetOrgId((prev) => prev || orgList[0]?.id || "");
  }, []);
  useEffect(() => {
    void load();
  }, [load, orgVersion]);

  async function toggle(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      let r;
      if (id in approvedMap) {
        r = await supabase.from("coordinators").delete().eq("user_id", id);
      } else {
        const orgId = targetOrgId || (await resolveTenantOrgId());
        r = await supabase.from("coordinators").insert({ user_id: id, org_id: orgId });
      }
      if (r.error) {
        toast.error("No se pudo cambiar el acceso.");
        return;
      }
      setConfirmTarget(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo cambiar el acceso.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-5 space-y-3">
      <h2 className="text-xl font-extrabold">Acceso de coordinación</h2>
      {orgs.length > 0 && (
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-muted-foreground">
            Organización a asignar al autorizar
          </span>
          <select
            aria-label="Organización destino para coordinación"
            value={targetOrgId}
            onChange={(e) => setTargetOrgId(e.target.value)}
            className={input}
          >
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {profiles.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay cuentas de entidad registradas todavía.
        </p>
      ) : (
        profiles.map((p) => {
          const isApproved = p.id in approvedMap;
          const assignedOrgName =
            orgs.find((o) => o.id === approvedMap[p.id])?.name ?? "Sin organización";
          return (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.full_name}</p>
                {isApproved && (
                  <p className="truncate text-xs text-muted-foreground">
                    Organización: {assignedOrgName}
                  </p>
                )}
              </div>
              <div className="shrink-0">
                <BigButton
                  type="button"
                  size="sm"
                  tone="ghost"
                  disabled={busy}
                  onClick={() =>
                    setConfirmTarget({
                      id: p.id,
                      name: p.full_name,
                      currentlyApproved: isApproved,
                    })
                  }
                >
                  {isApproved ? "Revocar" : "Autorizar"}
                </BigButton>
              </div>
            </div>
          );
        })
      )}
      <AlertDialog
        open={!!confirmTarget}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmTarget(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <AlertDialogTitle>
            {confirmTarget?.currentlyApproved
              ? `¿Revocar acceso a ${confirmTarget.name}?`
              : `¿Autorizar acceso completo a ${confirmTarget?.name}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirmTarget?.currentlyApproved
              ? "Perderá acceso inmediato al censo clínico y a la Consola de Coordinación."
              : "Podrá consultar expedientes clínicos, datos de salud RGPD Art. 9 y gestionar alertas de la organización."}
          </AlertDialogDescription>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              variant={confirmTarget?.currentlyApproved ? "destructive" : "default"}
              disabled={busy}
              onClick={() => confirmTarget && void toggle(confirmTarget.id)}
            >
              {busy
                ? "Aplicando…"
                : confirmTarget?.currentlyApproved
                  ? "Sí, revocar"
                  : "Sí, autorizar"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
