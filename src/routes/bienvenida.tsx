import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  HandHeart,
  Heart,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { BigButton, OyeLogo, btn } from "@/components/oye";
import { useServerFn } from "@tanstack/react-start";
import { demoAccess } from "@/lib/demo.functions";
import { isPublicDemoEnabled } from "@/lib/demo-mode";
import { meQuery, PERSONAS, type Persona } from "@/lib/auth";
import { useDeviceMode } from "@/lib/device-mode";
import { DeviceModeBadge } from "@/components/device-mode-badge";
import img1 from "@/assets/onb-1.jpg";
import img2 from "@/assets/onb-2.jpg";
import img3 from "@/assets/onb-3.jpg";

const search = z.object({ paso: z.enum(["intro", "acceso", "perfil"]).optional() });

export const Route = createFileRoute("/bienvenida")({
  ssr: false,
  validateSearch: (s) => search.parse(s),
  head: () => ({
    meta: [
      { title: "Bienvenido a OYE" },
      {
        name: "description",
        content:
          "La IA llama cada día a mayores que viven solos. El humano acude. Entre y díganos quién es.",
      },
      { property: "og:title", content: "Bienvenido a OYE" },
      { property: "og:description", content: "La IA llama. El humano acude." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

const SLIDES = [
  {
    title: "OYE llama cada día",
    text: "Una llamada amable a quien vive solo. Solo tiene que contestar.",
    img: img1,
    alt: "Una mujer mayor sonríe hablando por teléfono en su cocina",
    pos: "50% 25%",
  },
  {
    title: "Un vecino acude",
    text: "Si nota soledad o tristeza, avisa a un voluntario cercano.",
    img: img2,
    alt: "Una vecina visita a un hombre mayor en la puerta de su casa",
    pos: "50% 30%",
  },
  {
    title: "Usted, tranquilo",
    text: "La familia recibe un resumen de cada llamada en el móvil.",
    img: img3,
    alt: "Una mujer sonríe al leer un mensaje en su móvil",
    pos: "50% 30%",
  },
];

const field =
  "h-12 w-full rounded-xl border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring";

function Welcome() {
  const { paso = "intro" } = Route.useSearch();
  const navigate = useNavigate({ from: "/bienvenida" });
  const go = (p: "intro" | "acceso" | "perfil") => navigate({ search: { paso: p }, replace: true });
  const qc = useQueryClient();
  const { isDesktop } = useDeviceMode();

  // Route the visitor to the right step from their session state.
  useEffect(() => {
    let active = true;
    const check = async () => {
      const me = await qc.fetchQuery({ ...meQuery, staleTime: 0 });
      if (!active) return;
      if (me.user && me.profile && paso !== "perfil") {
        void navigate({ to: "/" });
      } else if (me.user && paso !== "perfil") {
        void navigate({ search: { paso: "perfil" }, replace: true });
      }
    };
    void check();
    const { data } = supabase.auth.onAuthStateChange((e) => {
      if (e === "SIGNED_IN") {
        void qc.invalidateQueries({ queryKey: ["me"] });
        void check();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [navigate, paso, qc]);

  if (isDesktop) {
    return (
      <div className="flex min-h-dvh flex-col bg-secondary/35 text-foreground">
        <header className="sticky top-0 z-20 border-b border-border/70 bg-card/90 px-6 py-3.5 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <OyeLogo className="text-primary" />
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/recomendar"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3.5 text-xs font-bold text-foreground transition-[background-color,border-color] duration-150 ease-out hover:bg-secondary"
              >
                <Heart className="size-3.5 text-primary" aria-hidden="true" />
                Recomendar vecino
              </Link>
              <DeviceModeBadge compact />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-10 lg:grid-cols-[1.15fr_460px] focus:outline-none"
        >
          <section className="flex flex-col justify-center space-y-8">
            <div className="space-y-4">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-secondary-foreground">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Acompañamiento diario por voz · Sin hardware en casa
              </span>
              <h1 className="text-4xl font-extrabold tracking-tight text-foreground lg:text-[2.75rem] lg:leading-[1.08]">
                La IA llama cada día. El humano acude cuando hace falta.
              </h1>
              <p className="max-w-lg text-base leading-relaxed text-muted-foreground text-pretty">
                Cuidado telefónico cercano para mayores que viven solos, coordinado al instante con
                su familia y voluntarios del barrio.
              </p>
            </div>

            <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-border/70 bg-card/90 px-4 py-3.5 text-sm font-semibold text-foreground shadow-card">
              <li className="inline-flex items-center gap-1.5">
                <span className="font-extrabold text-primary tabular-nums">1.</span>
                <span>OYE llama cada día</span>
              </li>
              <li aria-hidden="true" className="text-muted-foreground">
                ·
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="font-extrabold text-primary tabular-nums">2.</span>
                <span>Detecta señales</span>
              </li>
              <li aria-hidden="true" className="text-muted-foreground">
                ·
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="font-extrabold text-primary tabular-nums">3.</span>
                <span>Avisa a vecino y familia</span>
              </li>
            </ol>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-5 text-xs font-semibold text-muted-foreground">
              <Link
                to="/empresas"
                className="inline-flex min-h-6 items-center text-foreground/80 underline-offset-4 transition-colors duration-150 ease-out hover:text-primary hover:underline"
              >
                Portal Empresas & ROI
              </Link>
              <span aria-hidden="true">·</span>
              <Link
                to="/consola"
                className="inline-flex min-h-6 items-center text-foreground/80 underline-offset-4 transition-colors duration-150 ease-out hover:text-primary hover:underline"
              >
                Consola ONG
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border border-border/70 bg-card p-6 shadow-card sm:p-7">
            {paso === "perfil" ? (
              <div className="flex min-h-[460px] flex-col">
                <ProfileForm
                  nestedHeading
                  onDone={async () => {
                    await qc.invalidateQueries({ queryKey: ["me"] });
                    navigate({ to: "/" });
                  }}
                />
              </div>
            ) : (
              <Access nestedHeading />
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-4 pb-6">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2">
        <OyeLogo className="text-primary" />
        {paso === "intro" && (
          <button
            type="button"
            onClick={() => go("acceso")}
            className="tap inline-flex min-h-11 items-center rounded-full border border-border/80 bg-card px-3.5 text-xs font-bold text-foreground shadow-xs transition-[background-color,border-color] duration-150 ease-out hover:bg-secondary"
          >
            {isPublicDemoEnabled() ? "Saltar a la demo" : "Saltar"}
          </button>
        )}
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col focus:outline-none"
      >
        {paso === "intro" && <Intro onDone={() => go("acceso")} />}
        {paso === "acceso" && <Access />}
        {paso === "perfil" && (
          <ProfileForm
            onDone={async () => {
              await qc.invalidateQueries({ queryKey: ["me"] });
              navigate({ to: "/" });
            }}
          />
        )}
      </main>
    </div>
  );
}

function Intro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const s = SLIDES[i]!;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative mt-3 min-h-[280px] flex-1 overflow-hidden rounded-3xl bg-secondary shadow-card">
        {SLIDES.map((x, k) => (
          <img
            key={k}
            src={x.img}
            alt={x.alt}
            aria-hidden={k !== i}
            width={832}
            height={1024}
            style={{ objectPosition: x.pos }}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ease-out ${k === i ? "opacity-100" : "opacity-0"}`}
          />
        ))}
      </div>
      <div key={i} aria-live="polite" className="animate-rise pt-6">
        <p className="text-xs font-extrabold uppercase tracking-wider text-primary tabular-nums">
          {i + 1} de {SLIDES.length}
        </p>
        <h1 className="mt-1.5 text-3xl leading-tight font-extrabold tracking-tight text-foreground">
          {s.title}
        </h1>
        <p className="mt-2 text-base leading-relaxed text-muted-foreground text-pretty">{s.text}</p>
      </div>
      <div className="flex items-center justify-between pt-6">
        <div className="flex gap-1" role="group" aria-label="Pasos de introducción">
          {SLIDES.map((_, k) => (
            <button
              key={k}
              type="button"
              aria-current={k === i ? "step" : undefined}
              aria-label={`Paso ${k + 1} de ${SLIDES.length}`}
              onClick={() => setI(k)}
              className="tap inline-flex min-h-11 min-w-11 items-center justify-center px-1"
            >
              <span
                className={`block h-2.5 rounded-full transition-[width,background-color] duration-200 ease-out ${
                  k === i ? "w-8 bg-primary" : "w-2.5 bg-muted-foreground"
                }`}
              />
            </button>
          ))}
        </div>
        <div className="w-40">
          <BigButton type="button" onClick={() => (i < SLIDES.length - 1 ? setI(i + 1) : onDone())}>
            {i < SLIDES.length - 1 ? "Siguiente" : "Empezar"}
          </BigButton>
        </div>
      </div>
    </div>
  );
}

const DEMO_ROLES: { persona: Persona; title: string; description: string; Icon: typeof Users }[] = [
  {
    persona: "familia",
    title: "Familia",
    description: "Sigue el bienestar diario de tu familiar",
    Icon: Users,
  },
  {
    persona: "voluntario",
    title: "Voluntario",
    description: "Acude a avisos cercanos en tu barrio",
    Icon: HandHeart,
  },
  {
    persona: "ong",
    title: "ONG",
    description: "Coordina cohortes, SLA y despachos",
    Icon: Building2,
  },
];

function Access({ nestedHeading = false }: { nestedHeading?: boolean }) {
  const Heading = nestedHeading ? "h2" : "h1";
  const demoEnabled = isPublicDemoEnabled();
  const [authOpen, setAuthOpen] = useState(!demoEnabled);
  const [mode, setMode] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyPersona, setBusyPersona] = useState<Persona | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/bienvenida` },
          });
    setBusy(false);
    if (r.error)
      return setMsg({
        ok: false,
        text:
          mode === "in"
            ? "Correo o contraseña incorrectos."
            : "No se pudo crear la cuenta. ¿Ya tiene una?",
      });
    if (mode === "up" && !r.data.session)
      setMsg({
        ok: true,
        text: "Le hemos enviado un correo. Ábralo para confirmar su cuenta y vuelva aquí.",
      });
  }
  const demo = useServerFn(demoAccess);
  async function quick(persona: Persona) {
    if (!demoEnabled) {
      setMsg({ ok: false, text: "El acceso demo público está deshabilitado en este entorno." });
      return;
    }
    setBusy(true);
    setBusyPersona(persona);
    setMsg(null);
    try {
      const c = await demo({ data: { persona } });
      const r = await supabase.auth.signInWithPassword(c);
      if (r.error) throw r.error;
    } catch {
      setMsg({ ok: false, text: "No se pudo abrir la demo. Inténtelo otra vez." });
    }
    setBusy(false);
    setBusyPersona(null);
  }
  async function social(p: "google") {
    const r = await lovable.auth.signInWithOAuth(p, {
      redirect_uri: `${window.location.origin}/bienvenida`,
    });
    if (r.error) setMsg({ ok: false, text: "No se pudo entrar. Inténtelo otra vez." });
  }

  return (
    <div className="flex flex-1 flex-col justify-center py-2">
      <div className="space-y-1.5">
        <Heading className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {demoEnabled ? "Entrar a la demo en 1 clic" : "Acceder a OYE"}
        </Heading>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          {demoEnabled
            ? "Elige tu rol y explora OYE al instante, sin registro."
            : "Inicia sesión o crea tu cuenta para continuar."}
        </p>
      </div>

      {demoEnabled && (
        <div className="mt-5 space-y-2.5" aria-busy={busyPersona !== null}>
          {DEMO_ROLES.map(({ persona, title, description, Icon }) => {
            const isEntering = busyPersona === persona;
            return (
              <button
                key={persona}
                type="button"
                disabled={busy}
                onClick={() => quick(persona)}
                className={`group tap flex w-full items-center gap-3.5 rounded-2xl border bg-card p-4 text-left shadow-card transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out disabled:opacity-60 ${
                  isEntering
                    ? "border-primary ring-2 ring-primary/30 opacity-100!"
                    : "border-border/80 hover:border-primary/40 hover:bg-secondary/40"
                }`}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-foreground">
                      {isEntering ? "Entrando…" : title}
                    </span>
                    {isEntering ? (
                      <Loader2
                        className="size-4 shrink-0 animate-spin text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {msg && !authOpen && (
        <p
          role="status"
          className={`mt-3 text-sm font-semibold ${msg.ok ? "text-success" : "text-destructive"}`}
        >
          {msg.text}
        </p>
      )}

      <div className="mt-5 border-t border-border/70 pt-4">
        {demoEnabled && (
          <button
            type="button"
            aria-expanded={authOpen}
            aria-controls="auth-panel"
            onClick={() => setAuthOpen((open) => !open)}
            className="tap flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border border-border/80 bg-secondary/45 px-4 py-2.5 text-sm font-semibold text-foreground transition-[background-color,border-color] duration-150 ease-out hover:bg-secondary"
          >
            <span>¿Ya tienes cuenta o quieres registrarte?</span>
            <ChevronDown
              className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out ${authOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}

        {authOpen && (
          <div id="auth-panel" className="mt-3 space-y-3 animate-rise">
            <BigButton tone="ghost" type="button" onClick={() => social("google")}>
              Continuar con Google
            </BigButton>
            <div className="py-0.5 text-center text-xs font-semibold text-muted-foreground">
              o con su correo
            </div>
            <form onSubmit={submit} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-foreground">Correo electrónico</span>
                <input
                  className={field}
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="tu@correo.es"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-foreground">Contraseña</span>
                <input
                  className={field}
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "in" ? "current-password" : "new-password"}
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {msg && (
                <p
                  role="status"
                  className={`text-sm font-semibold ${msg.ok ? "text-success" : "text-destructive"}`}
                >
                  {msg.text}
                </p>
              )}
              <BigButton type="submit" disabled={busy}>
                {busy && !busyPersona ? "Un momento…" : mode === "up" ? "Crear cuenta" : "Entrar"}
              </BigButton>
            </form>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "up" ? "in" : "up");
                setMsg(null);
              }}
              className={btn("quiet", "sm")}
            >
              {mode === "up" ? "Ya tengo cuenta" : "Soy nuevo: crear cuenta"}
            </button>
          </div>
        )}
      </div>

      <p className="pt-4 text-center text-xs leading-relaxed text-muted-foreground">
        Al continuar aceptas nuestra{" "}
        <Link to="/privacidad" className="underline underline-offset-2 hover:text-foreground">
          Política de Privacidad (RGPD Art. 9)
        </Link>{" "}
        y{" "}
        <Link to="/terminos" className="underline underline-offset-2 hover:text-foreground">
          Términos de uso
        </Link>
        .
      </p>
    </div>
  );
}

const ICONS: Record<Persona, typeof Users> = {
  familia: Users,
  voluntario: HandHeart,
  ong: Building2,
};
const RELATIONS = ["Madre", "Padre", "Abuela", "Abuelo", "Vecino/a"];

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Escriba su nombre").max(100),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+\s()-]*$/, "Teléfono: solo números"),
  neighborhood: z.string().trim().max(100),
  senior_name: z.string().trim().max(100),
});

function ProfileForm({
  onDone,
  nestedHeading = false,
}: {
  onDone: () => void;
  nestedHeading?: boolean;
}) {
  const Heading = nestedHeading ? "h2" : "h1";
  const [persona, setPersona] = useState<Persona | null>(null);
  const [v, setV] = useState({ full_name: "", phone: "", neighborhood: "", senior_name: "" });
  const [relation, setRelation] = useState("Madre");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", u.user.id)
        .maybeSingle();
      if (!data) {
        const meta = u.user.user_metadata as { full_name?: string; name?: string };
        setV((x) => ({ ...x, full_name: meta.full_name ?? meta.name ?? "" }));
        return;
      }
      setPersona(data.persona as Persona);
      setV({
        full_name: data.full_name,
        phone: data.phone,
        neighborhood: data.neighborhood,
        senior_name: data.senior_name,
      });
      if (data.senior_relation) setRelation(data.senior_relation);
    });
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = profileSchema.safeParse(v);
    if (!p.success) return setErr(p.error.issues[0]?.message ?? "Revise los datos");
    if (persona === "familia" && p.data.senior_name.length < 2)
      return setErr("¿Cómo se llama su familiar?");
    const { data: u } = await supabase.auth.getUser();
    if (!u.user || !persona) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({
      id: u.user.id,
      persona,
      ...p.data,
      senior_relation: persona === "familia" ? relation : "",
      senior_name: persona === "familia" ? p.data.senior_name : "",
    });
    setBusy(false);
    if (error) return setErr("No se pudo guardar. Inténtelo otra vez.");
    if (persona === "familia") {
      const { data: existing } = await supabase
        .from("person_links")
        .select("id")
        .eq("user_id", u.user.id)
        .eq("requested_name", p.data.senior_name)
        .limit(1);
      if (!existing?.length) {
        const { error: requestError } = await supabase
          .from("person_links")
          .insert({ user_id: u.user.id, requested_name: p.data.senior_name, relation });
        if (requestError) return setErr("Perfil guardado. Solicite el vínculo desde Inicio.");
      }
    }
    onDone();
  }

  if (!persona) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">Paso final</p>
        <Heading className="mt-1 text-3xl font-extrabold">¿Quién es usted?</Heading>
        <p className="mt-1 text-muted-foreground">Así le mostramos solo lo que necesita.</p>
        <div className="mt-6 space-y-3">
          {(Object.keys(PERSONAS) as Persona[]).map((k) => {
            const I = ICONS[k];
            return (
              <button
                type="button"
                key={k}
                onClick={() => setPersona(k)}
                className="tap flex w-full items-center gap-4 rounded-2xl bg-card p-5 text-left shadow-card hover:bg-secondary"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <I className="size-6" />
                </span>
                <span>
                  <span className="block text-lg font-bold">{PERSONAS[k].label}</span>
                  <span className="block text-sm text-muted-foreground">{PERSONAS[k].hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <button
        type="button"
        onClick={() => setPersona(null)}
        className="tap h-11 self-start rounded-2xl px-3 text-base font-bold text-primary hover:bg-secondary"
      >
        ← Cambiar
      </button>
      <Heading className="text-3xl font-extrabold">Encantados</Heading>
      <p className="mt-1 text-muted-foreground">
        {PERSONAS[persona].label}. Cuéntenos un poco más.
      </p>
      <form onSubmit={submit} className="mt-5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-foreground">Su nombre</span>
          <input
            className={field}
            placeholder="Nombre completo"
            maxLength={100}
            value={v.full_name}
            onChange={(e) => setV({ ...v, full_name: e.target.value })}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-foreground">Su móvil (para avisos)</span>
          <input
            className={field}
            placeholder="+34 600 000 000"
            inputMode="tel"
            maxLength={30}
            value={v.phone}
            onChange={(e) => setV({ ...v, phone: e.target.value })}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-foreground">
            {persona === "ong" ? "Nombre de la ONG o barrio" : "Su barrio"}
          </span>
          <input
            className={field}
            placeholder={persona === "ong" ? "Asociación Vecinal…" : "Ej. Chamberí"}
            maxLength={100}
            value={v.neighborhood}
            onChange={(e) => setV({ ...v, neighborhood: e.target.value })}
          />
        </label>
        {persona === "familia" && (
          <>
            <p className="pt-2 text-sm font-semibold text-muted-foreground">
              ¿A quién acompaña OYE?
            </p>
            <div className="flex flex-wrap gap-2">
              {RELATIONS.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRelation(r)}
                  aria-pressed={relation === r}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${relation === r ? "bg-primary text-primary-foreground" : "bg-card shadow-card"}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Nombre de su familiar</span>
              <input
                className={field}
                placeholder="p. ej. Carmen"
                maxLength={100}
                value={v.senior_name}
                onChange={(e) => setV({ ...v, senior_name: e.target.value })}
              />
            </label>
          </>
        )}
        <div className="mt-auto space-y-2 pt-3">
          {err && (
            <p role="alert" className="text-center text-sm font-semibold text-destructive">
              {err}
            </p>
          )}
          <BigButton disabled={busy}>{busy ? "Guardando…" : "Entrar en OYE"}</BigButton>
        </div>
      </form>
    </div>
  );
}
