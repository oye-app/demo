import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Building2, Calculator, HandHeart, Heart, Sparkles, Users } from "lucide-react";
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
      { name: "description", content: "La IA llama cada día a mayores que viven solos. El humano acude. Entre y díganos quién es." },
      { property: "og:title", content: "Bienvenido a OYE" },
      { property: "og:description", content: "La IA llama. El humano acude." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

const SLIDES = [
  { title: "OYE llama cada día", text: "Una llamada amable a quien vive solo. Solo tiene que contestar.", img: img1, alt: "Una mujer mayor sonríe hablando por teléfono en su cocina", pos: "50% 25%" },
  { title: "Un vecino acude", text: "Si nota soledad o tristeza, avisa a un voluntario cercano.", img: img2, alt: "Una vecina visita a un hombre mayor en la puerta de su casa", pos: "50% 30%" },
  { title: "Usted, tranquilo", text: "La familia recibe un resumen de cada llamada en el móvil.", img: img3, alt: "Una mujer sonríe al leer un mensaje en su móvil", pos: "50% 30%" },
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
        <header className="sticky top-0 z-20 border-b bg-card/95 px-6 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <OyeLogo className="text-primary" />
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/recomendar"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border bg-background px-3 text-xs font-bold hover:bg-secondary"
              >
                <Heart className="size-3.5 text-primary" />
                Recomendar vecino
              </Link>
              <Link
                to="/empresas"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/8 px-3 text-xs font-extrabold text-primary hover:bg-primary/15"
              >
                <Calculator className="size-3.5" />
                Portal Empresas & ROI
              </Link>
              <Link
                to="/consola"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-primary-foreground shadow-xs hover:bg-primary/90"
              >
                <Building2 className="size-3.5" />
                Consola ONG
              </Link>
              <DeviceModeBadge compact />
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 py-8 lg:grid-cols-[1.15fr_460px] focus:outline-none">
          <section className="space-y-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Acompañamiento diario por voz telefónica · Sin hardware en casa
              </span>
              <h1 className="text-4xl font-black tracking-tight text-foreground leading-[1.12]">
                La IA llama cada día a quienes viven solos. El humano acude cuando hace falta.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                Entra en 1 clic como familia, voluntario o coordinación ONG, o explora directamente la arquitectura técnica y simulador de cohorte en el entorno Enterprise.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {SLIDES.map((s, idx) => (
                <article key={s.title} className="overflow-hidden rounded-2xl border bg-card shadow-xs">
                  <div className="aspect-[4/3] overflow-hidden bg-secondary">
                    <img
                      src={s.img}
                      alt={s.alt}
                      style={{ objectPosition: s.pos }}
                      className="size-full object-cover"
                    />
                  </div>
                  <div className="p-3 space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary">
                      Paso {idx + 1}
                    </span>
                    <h2 className="text-xs font-extrabold text-foreground leading-snug">{s.title}</h2>
                    <p className="text-[11px] text-muted-foreground leading-snug">{s.text}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                to="/empresas"
                className="group rounded-2xl border border-primary/25 bg-card p-4 shadow-xs hover:border-primary transition-colors space-y-1"
              >
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-primary">
                  <Calculator className="size-4" aria-hidden="true" /> Portal Empresas & Aseguradoras →
                </p>
                <p className="text-xs text-muted-foreground">
                  Simula ROI (100–50.000 mayores), prueba GPT-4o en vivo e inspecciona HL7 FHIR R4.
                </p>
              </Link>
              <Link
                to="/consola"
                className="group rounded-2xl border bg-card p-4 shadow-xs hover:border-primary transition-colors space-y-1"
              >
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-foreground group-hover:text-primary">
                  <Building2 className="size-4 text-primary" aria-hidden="true" /> Centro de Mando Consola ONG →
                </p>
                <p className="text-xs text-muted-foreground">
                  Cola SLA 30/60 min, radar predictivo, biomarcadores vocales y despacho vecinal.
                </p>
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border bg-card p-6 shadow-xl">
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
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-4 pb-6">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2">
        <OyeLogo className="text-primary" />
        <div className="flex items-center gap-1.5">
          <Link
            to="/empresas"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-primary/25 bg-primary/8 px-2.5 text-xs font-extrabold text-primary hover:bg-primary/15"
          >
            <Building2 className="size-3.5" aria-hidden="true" />
            Empresas
          </Link>
          <Link
            to="/consola"
            className="hidden h-9 items-center rounded-xl border bg-card px-2.5 text-xs font-bold text-foreground hover:bg-secondary sm:inline-flex"
          >
            Consola ONG
          </Link>
          {paso === "intro" && <button type="button" onClick={() => go("acceso")} className="tap h-11 rounded-2xl px-3 text-base font-bold text-muted-foreground hover:bg-muted">Saltar</button>}
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col focus:outline-none">
        {paso === "intro" && <Intro onDone={() => go("acceso")} />}
        {paso === "acceso" && <Access />}
        {paso === "perfil" && <ProfileForm onDone={async () => { await qc.invalidateQueries({ queryKey: ["me"] }); navigate({ to: "/" }); }} />}
      </main>
    </div>
  );
}

function Intro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const s = SLIDES[i]!;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative mt-2 min-h-[280px] flex-1 overflow-hidden rounded-3xl bg-secondary">
        {SLIDES.map((x, k) => (
          <img key={k} src={x.img} alt={x.alt} width={832} height={1024} style={{ objectPosition: x.pos }}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${k === i ? "opacity-100" : "opacity-0"}`} />
        ))}
      </div>
      <div key={i} className="animate-rise pt-6">
        <p className="text-sm font-bold text-primary">{i + 1} de {SLIDES.length}</p>
        <h1 className="mt-1 text-4xl leading-tight font-extrabold">{s.title}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{s.text}</p>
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
              className="tap inline-flex h-11 min-w-7 items-center justify-center px-1"
            >
              <span
                className={`block h-2.5 rounded-full transition-[width,background-color] duration-200 ease-out ${
                  k === i ? "w-8 bg-primary" : "w-2.5 bg-muted-foreground/75"
                }`}
              />
            </button>
          ))}
        </div>
        <div className="w-40">
          <BigButton onClick={() => (i < SLIDES.length - 1 ? setI(i + 1) : onDone())}>{i < SLIDES.length - 1 ? "Siguiente" : "Empezar"}</BigButton>
        </div>
      </div>
    </div>
  );
}

function Access({ nestedHeading = false }: { nestedHeading?: boolean }) {
  const Heading = nestedHeading ? "h2" : "h1";
  const [mode, setMode] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyPersona, setBusyPersona] = useState<Persona | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/bienvenida` } });
    setBusy(false);
    if (r.error) return setMsg({ ok: false, text: mode === "in" ? "Correo o contraseña incorrectos." : "No se pudo crear la cuenta. ¿Ya tiene una?" });
    if (mode === "up" && !r.data.session) setMsg({ ok: true, text: "Le hemos enviado un correo. Ábralo para confirmar su cuenta y vuelva aquí." });
  }
  const demo = useServerFn(demoAccess);
  const demoEnabled = isPublicDemoEnabled();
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
    } catch { setMsg({ ok: false, text: "No se pudo abrir la demo. Inténtelo otra vez." }); }
    setBusy(false);
    setBusyPersona(null);
  }
  async function social(p: "google") {
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: `${window.location.origin}/bienvenida` });
    if (r.error) setMsg({ ok: false, text: "No se pudo entrar. Inténtelo otra vez." });
  }

  return (
    <div className="flex flex-1 flex-col justify-center">
      <Heading className="text-3xl font-extrabold">{mode === "up" ? "Cree su cuenta" : "Bienvenido de nuevo"}</Heading>
      <p className="mt-1 text-muted-foreground">Tarda menos de un minuto.</p>
      {demoEnabled && (
        <div className="mt-5 rounded-2xl bg-secondary p-3 space-y-2.5" aria-busy={busyPersona !== null}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-secondary-foreground">Probar ya, sin registro</p>
            <Link to="/empresas" className="text-xs font-extrabold text-primary hover:underline">
              Portal Empresas B2B →
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(PERSONAS) as Persona[]).map((k) => {
              const I = ICONS[k];
              const isEntering = busyPersona === k;
              const label = k === "familia" ? "Familia" : k === "voluntario" ? "Voluntario" : "ONG";
              return (
                <button
                  key={k}
                  type="button"
                  disabled={busy}
                  onClick={() => quick(k)}
                  className={`tap flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-xl bg-card p-3 text-sm font-bold shadow-card disabled:opacity-60 ${
                    isEntering ? "ring-2 ring-primary opacity-100!" : "hover:bg-background"
                  }`}
                >
                  <I className="size-6 text-primary" />
                  <span>{isEntering ? "Entrando…" : label}</span>
                </button>
              );
            })}
          </div>
          <Link
            to="/consola"
            className="flex items-center justify-between rounded-xl border border-primary/20 bg-card px-3 py-2 text-xs font-bold text-primary hover:bg-primary/5"
          >
            <span>¿Evaluando OYE en escritorio para ONG o aseguradora?</span>
            <span className="font-extrabold">Ir a Consola →</span>
          </Link>
        </div>
      )}
      <div className="mt-4 space-y-3">
        <BigButton tone="ghost" onClick={() => social("google")}>Continuar con Google</BigButton>
        <div className="py-1 text-center text-sm text-muted-foreground">o con su correo</div>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-foreground">Correo electrónico</span>
            <input className={field} type="email" required autoComplete="email" placeholder="tu@correo.es" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-foreground">Contraseña</span>
            <input className={field} type="password" required minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder="Mínimo 6 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-success" : "text-destructive"}`}>{msg.text}</p>}
          <BigButton disabled={busy}>{busy ? "Un momento…" : mode === "up" ? "Crear cuenta" : "Entrar"}</BigButton>
        </form>
        <button type="button" onClick={() => { setMode(mode === "up" ? "in" : "up"); setMsg(null); }} className={btn("quiet","sm")}>
          {mode === "up" ? "Ya tengo cuenta" : "Soy nuevo: crear cuenta"}
        </button>
        <p className="pt-1 text-center text-xs text-muted-foreground">
          Al continuar aceptas nuestra{" "}
          <Link to="/privacidad" className="underline hover:text-foreground">Política de Privacidad (RGPD Art. 9)</Link> y{" "}
          <Link to="/terminos" className="underline hover:text-foreground">Términos de uso</Link>.
        </p>
      </div>
    </div>
  );
}

const ICONS: Record<Persona, typeof Users> = { familia: Users, voluntario: HandHeart, ong: Building2 };
const RELATIONS = ["Madre", "Padre", "Abuela", "Abuelo", "Vecino/a"];

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Escriba su nombre").max(100),
  phone: z.string().trim().max(30).regex(/^[0-9+\s()-]*$/, "Teléfono: solo números"),
  neighborhood: z.string().trim().max(100),
  senior_name: z.string().trim().max(100),
});

function ProfileForm({ onDone, nestedHeading = false }: { onDone: () => void; nestedHeading?: boolean }) {
  const Heading = nestedHeading ? "h2" : "h1";
  const [persona, setPersona] = useState<Persona | null>(null);
  const [v, setV] = useState({ full_name: "", phone: "", neighborhood: "", senior_name: "" });
  const [relation, setRelation] = useState("Madre");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      if (!data) {
        const meta = u.user.user_metadata as { full_name?: string; name?: string };
        setV((x) => ({ ...x, full_name: meta.full_name ?? meta.name ?? "" }));
        return;
      }
      setPersona(data.persona as Persona);
      setV({ full_name: data.full_name, phone: data.phone, neighborhood: data.neighborhood, senior_name: data.senior_name });
      if (data.senior_relation) setRelation(data.senior_relation);
    });
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const p = profileSchema.safeParse(v);
    if (!p.success) return setErr(p.error.issues[0]?.message ?? "Revise los datos");
    if (persona === "familia" && p.data.senior_name.length < 2) return setErr("¿Cómo se llama su familiar?");
    const { data: u } = await supabase.auth.getUser();
    if (!u.user || !persona) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({
      id: u.user.id, persona, ...p.data,
      senior_relation: persona === "familia" ? relation : "",
      senior_name: persona === "familia" ? p.data.senior_name : "",
    });
    setBusy(false);
    if (error) return setErr("No se pudo guardar. Inténtelo otra vez.");
    if(persona==="familia") { const {data:existing}=await supabase.from("person_links").select("id").eq("user_id",u.user.id).eq("requested_name",p.data.senior_name).limit(1); if(!existing?.length){const {error:requestError}=await supabase.from("person_links").insert({user_id:u.user.id,requested_name:p.data.senior_name,relation});if(requestError)return setErr("Perfil guardado. Solicite el vínculo desde Inicio.");} }
    onDone();
  }

  if (!persona) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">Paso final</p>
        <Heading className="mt-1 text-3xl font-extrabold">¿Quién es usted?</Heading>
        <p className="mt-1 text-muted-foreground">Así le mostramos solo lo que necesita.</p>
        <div className="mt-6 space-y-3">
          {(Object.keys(PERSONAS) as Persona[]).map((k) => { const I = ICONS[k]; return (
            <button type="button" key={k} onClick={() => setPersona(k)} className="tap flex w-full items-center gap-4 rounded-2xl bg-card p-5 text-left shadow-card hover:bg-secondary">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><I className="size-6" /></span>
              <span><span className="block text-lg font-bold">{PERSONAS[k].label}</span><span className="block text-sm text-muted-foreground">{PERSONAS[k].hint}</span></span>
            </button>
          ); })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <button type="button" onClick={() => setPersona(null)} className="tap h-11 self-start rounded-2xl px-3 text-base font-bold text-primary hover:bg-secondary">← Cambiar</button>
      <Heading className="text-3xl font-extrabold">Encantados</Heading>
      <p className="mt-1 text-muted-foreground">{PERSONAS[persona].label}. Cuéntenos un poco más.</p>
      <form onSubmit={submit} className="mt-5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-foreground">Su nombre</span>
          <input className={field} placeholder="Nombre completo" maxLength={100} value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-foreground">Su móvil (para avisos)</span>
          <input className={field} placeholder="+34 600 000 000" inputMode="tel" maxLength={30} value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-foreground">{persona === "ong" ? "Nombre de la ONG o barrio" : "Su barrio"}</span>
          <input className={field} placeholder={persona === "ong" ? "Asociación Vecinal…" : "Ej. Chamberí"} maxLength={100} value={v.neighborhood} onChange={(e) => setV({ ...v, neighborhood: e.target.value })} />
        </label>
        {persona === "familia" && (
          <>
            <p className="pt-2 text-sm font-semibold text-muted-foreground">¿A quién acompaña OYE?</p>
            <div className="flex flex-wrap gap-2">
              {RELATIONS.map((r) => (
                <button type="button" key={r} onClick={() => setRelation(r)} aria-pressed={relation === r}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${relation === r ? "bg-primary text-primary-foreground" : "bg-card shadow-card"}`}>{r}</button>
              ))}
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Nombre de su familiar</span>
              <input className={field} placeholder="p. ej. Carmen" maxLength={100} value={v.senior_name} onChange={(e) => setV({ ...v, senior_name: e.target.value })} />
            </label>
          </>
        )}
        <div className="mt-auto space-y-2 pt-3">
          {err && <p role="alert" className="text-center text-sm font-semibold text-destructive">{err}</p>}
          <BigButton disabled={busy}>{busy ? "Guardando…" : "Entrar en OYE"}</BigButton>
        </div>
      </form>
    </div>
  );
}
