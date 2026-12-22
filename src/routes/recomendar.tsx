import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Check, Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { BigButton, Screen, btn } from "@/components/oye";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceMode } from "@/lib/device-mode";

const searchSchema = z.object({
  tipo: z.enum(["mayor", "voluntario"]).optional(),
  ref: z.string().max(12).optional(),
});

export const Route = createFileRoute("/recomendar")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Recomiende a un vecino mayor · OYE" },
      {
        name: "description",
        content:
          "¿Conoce a alguien mayor que vive solo? Recomiéndelo a OYE en un minuto, o hágase voluntario de su barrio.",
      },
      { property: "og:title", content: "Recomiende a un vecino mayor · OYE" },
      {
        property: "og:description",
        content: "Una llamada al día para quien vive solo. Recomiéndelo en un minuto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Recommend,
});

const RELATIONS = ["Mi madre o padre", "Mi abuela o abuelo", "Un vecino o vecina"] as const;

const seniorSchema = z.object({
  person_name: z.string().trim().min(2, "Escriba su nombre").max(100),
  person_age: z.number().int().min(50).max(120).nullable(),
  person_phone: z
    .string()
    .trim()
    .min(6, "Escriba un teléfono")
    .max(30)
    .regex(/^[0-9+\s()-]+$/, "Solo números"),
  referrer_name: z.string().trim().min(2, "Escriba su nombre").max(100),
  referrer_phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+\s()-]*$/, "Solo números"),
});
const volunteerSchema = z.object({
  person_name: z.string().trim().min(2, "Escriba su nombre").max(100),
  person_phone: z
    .string()
    .trim()
    .min(6, "Escriba un teléfono")
    .max(30)
    .regex(/^[0-9+\s()-]+$/, "Solo números"),
  neighborhood: z.string().trim().min(2, "¿En qué barrio vive?").max(100),
});

let fallbackCode: string | null = null;

function myCode() {
  try {
    const existing = localStorage.getItem("oye-ref");
    if (existing) return existing;
    const created = fallbackCode ?? Math.random().toString(36).slice(2, 8).toUpperCase();
    fallbackCode = created;
    localStorage.setItem("oye-ref", created);
    return created;
  } catch {
    if (!fallbackCode) {
      fallbackCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    }
    return fallbackCode;
  }
}

const field =
  "h-12 w-full rounded-xl border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring";

function Recommend() {
  const { isDesktop } = useDeviceMode();
  const { tipo = "mayor", ref = "" } = Route.useSearch();
  const navigate = useNavigate({ from: "/recomendar" });
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [relation, setRelation] = useState<string>(RELATIONS[0]);
  const [consent, setConsent] = useState(false);
  const [v, setV] = useState({
    person_name: "",
    person_age: "",
    person_phone: "",
    referrer_name: "",
    referrer_phone: "",
    neighborhood: "",
  });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value });

  useEffect(() => {
    setDone(false);
    setError("");
  }, [tipo]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!consent)
      return setError(
        tipo === "mayor" ? "Confirme que la persona está de acuerdo." : "Acepte para continuar.",
      );
    const parsed =
      tipo === "mayor"
        ? seniorSchema.safeParse({ ...v, person_age: v.person_age ? Number(v.person_age) : null })
        : volunteerSchema.safeParse(v);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Revise los datos");
    setBusy(true);
    try {
      const { error: err } = await supabase.from("referrals").insert({
        ...parsed.data,
        kind: tipo === "mayor" ? "senior" : "volunteer",
        relation: tipo === "mayor" ? relation : "",
        referrer_code: myCode(),
        via_code: ref,
        consent: true,
      });
      if (err) {
        setError("No se pudo enviar. Inténtelo de nuevo.");
        return;
      }
      setDone(true);
    } catch {
      setError("No se pudo enviar. Inténtelo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Thanks tipo={tipo} name={v.person_name.split(" ")[0] ?? ""} />;

  const formTabsAndFields = (
    <div
      className={
        isDesktop
          ? "rounded-3xl border bg-card p-6 shadow-card space-y-4"
          : "flex min-h-0 flex-1 flex-col"
      }
    >
      <div
        role="group"
        aria-label="Tipo de recomendación"
        className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1"
      >
        {(["mayor", "voluntario"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tipo === t}
            onClick={() => navigate({ search: (p) => ({ ...p, tipo: t }) })}
            className={`h-10 rounded-xl text-sm font-bold transition-[background-color,color,box-shadow] duration-150 ease-out ${tipo === t ? "bg-card text-primary shadow-card" : "text-secondary-foreground hover:text-foreground"}`}
          >
            {t === "mayor" ? "Recomendar a un mayor" : "Quiero ayudar"}
          </button>
        ))}
      </div>

      <form
        id="rec-form"
        onSubmit={submit}
        className={
          isDesktop
            ? "flex flex-col gap-3"
            : "mt-4 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto"
        }
      >
        {tipo === "mayor" ? (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="¿Quién es?">
              {RELATIONS.map((r) => (
                <button
                  type="button"
                  key={r}
                  aria-pressed={relation === r}
                  onClick={() => setRelation(r)}
                  className={`tap min-h-10 rounded-full border px-3.5 py-2 text-sm font-semibold ${relation === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground shadow-card hover:bg-secondary/60"}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-[1fr_5.5rem] items-end gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-foreground">
                  Nombre de la persona mayor
                </span>
                <input
                  className={field}
                  placeholder="Ej. Carmen López"
                  value={v.person_name}
                  onChange={set("person_name")}
                  maxLength={100}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-foreground">Edad (opcional)</span>
                <input
                  className={field}
                  placeholder="78"
                  inputMode="numeric"
                  value={v.person_age}
                  onChange={set("person_age")}
                  maxLength={3}
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">
                Teléfono de la persona mayor
              </span>
              <input
                className={field}
                placeholder="+34 600 000 000"
                inputMode="tel"
                value={v.person_phone}
                onChange={set("person_phone")}
                maxLength={30}
              />
            </label>
            <p className="pt-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Sus datos
            </p>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Su nombre</span>
              <input
                className={field}
                autoComplete="name"
                placeholder="Nombre completo"
                value={v.referrer_name}
                onChange={set("referrer_name")}
                maxLength={100}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Su teléfono (opcional)</span>
              <input
                className={field}
                autoComplete="tel"
                placeholder="+34 600 000 000"
                inputMode="tel"
                value={v.referrer_phone}
                onChange={set("referrer_phone")}
                maxLength={30}
              />
            </label>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Le avisaremos cuando un vecino quiera compañía. Usted decide.
            </p>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Su nombre</span>
              <input
                className={field}
                placeholder="Nombre completo"
                value={v.person_name}
                onChange={set("person_name")}
                maxLength={100}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Su móvil</span>
              <input
                className={field}
                placeholder="+34 600 000 000"
                inputMode="tel"
                value={v.person_phone}
                onChange={set("person_phone")}
                maxLength={30}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-foreground">Su barrio</span>
              <input
                className={field}
                placeholder="Ej. Chamberí"
                value={v.neighborhood}
                onChange={set("neighborhood")}
                maxLength={100}
              />
            </label>
          </>
        )}
        <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-2xl bg-secondary p-3.5 text-sm text-secondary-foreground">
          <input
            type="checkbox"
            className="mt-0.5 size-6 shrink-0 accent-primary"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            {tipo === "mayor"
              ? "La persona sabe que la recomiendo y está de acuerdo en que la ONG la llame."
              : "Acepto que la ONG me contacte. Mis datos solo se usan para OYE."}
          </span>
        </label>
        {ref && (
          <p className="text-center text-xs text-muted-foreground">
            Le ha invitado un vecino · código {ref}
          </p>
        )}
        {isDesktop && (
          <div className="space-y-2 pt-2">
            {error && (
              <p role="alert" className="text-center text-sm font-semibold text-destructive">
                {error}
              </p>
            )}
            <BigButton type="submit" disabled={busy}>
              {busy ? "Enviando…" : "Enviar"}
            </BigButton>
          </div>
        )}
      </form>
    </div>
  );

  if (isDesktop) {
    return (
      <Screen title={tipo === "mayor" ? "Recomendar a un vecino" : "Ser voluntario"}>
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] items-start pb-6">
          <section className="rounded-3xl border bg-card p-6 shadow-xs space-y-4">
            <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-secondary-foreground">
              Anillo Comunitario OYE
            </span>
            <h1 className="text-2xl font-black leading-tight text-foreground">
              {tipo === "mayor"
                ? "Recomienda a alguien que vive solo en menos de un minuto"
                : "Únete como vecino voluntario cuando tu barrio te necesite"}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {tipo === "mayor"
                ? "La IA de OYE llama cada día sin necesidad de instalar apps ni hardware. En menos de 48 horas la coordinación local contacta para activar el acompañamiento gratuito."
                : "La IA filtra automáticamente los días estables y solo avisa a los voluntarios cercanos cuando alguien necesita conversación o apoyo presencial."}
            </p>
            <ul className="space-y-2 border-t pt-4 text-xs text-muted-foreground">
              <li>• Funciona con cualquier teléfono fijo o móvil convencional.</li>
              <li>
                • Cada alta pasa revisión de coordinación ONG y verificación de consentimiento.
              </li>
            </ul>
          </section>
          {formTabsAndFields}
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      title={tipo === "mayor" ? "Recomendar" : "Ser voluntario"}
      footer={
        <div className="space-y-2">
          {error && (
            <p role="alert" className="text-center text-sm font-semibold text-destructive">
              {error}
            </p>
          )}
          <BigButton
            onClick={() =>
              (document.getElementById("rec-form") as HTMLFormElement)?.requestSubmit()
            }
            disabled={busy}
          >
            {busy ? "Enviando…" : "Enviar"}
          </BigButton>
        </div>
      }
    >
      <h1 className="sr-only">
        {tipo === "mayor" ? "Recomendar a un vecino mayor" : "Quiero ser voluntario"}
      </h1>
      {formTabsAndFields}
    </Screen>
  );
}

function Thanks({ tipo, name }: { tipo: "mayor" | "voluntario"; name: string }) {
  const [code, setCode] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const c = myCode();
    setCode(c);
    supabase.rpc("referral_count", { _code: c }).then(
      ({ data, error: rpcErr }) => {
        if (!cancelled && !rpcErr) setCount(data ?? 0);
      },
      () => {},
    );
    return () => {
      cancelled = true;
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  const link =
    typeof window !== "undefined" ? `${window.location.origin}/recomendar?ref=${code}` : "";
  const msg = `Yo me he apuntado a OYE: llaman cada día a mayores que viven solos y, si algo va mal, va un vecino. ¿Conoces a alguien? ${link}`;

  function copyLink() {
    if (!navigator.clipboard?.writeText) {
      toast.error("No se pudo copiar el enlace.");
      return;
    }
    navigator.clipboard
      .writeText(link)
      .then(() => {
        setCopied(true);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error("No se pudo copiar el enlace.");
      });
  }

  return (
    <Screen title="¡Gracias!">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="grid size-20 place-items-center rounded-full bg-success text-success-foreground animate-rise">
          <Check className="size-10" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold leading-tight">
          {tipo === "mayor"
            ? `La ONG llamará a ${name || "su familiar"}`
            : "Ya es parte del barrio"}
        </h1>
        <p className="mt-2 max-w-xs text-muted-foreground">
          {tipo === "mayor"
            ? "En 48 h le llamarán. Es gratis."
            : "La ONG le llamará para conocerle."}
        </p>
        <div className="mt-6 w-full rounded-3xl bg-card p-5 shadow-card">
          <p className="font-bold">Cada vecino que invita suma</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Su cadena de vecinos: <strong className="text-primary">{count ?? "…"}</strong>{" "}
            {count === 1 ? "recomendación" : "recomendaciones"}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn("success", "sm")} h-auto min-h-11 px-3 py-2`}
            >
              <MessageCircle className="size-5" aria-hidden="true" /> WhatsApp
            </a>
            <button
              type="button"
              onClick={copyLink}
              className={`${btn("ghost", "sm")} h-auto min-h-11 px-3 py-2`}
            >
              {copied ? (
                <Check className="size-5" aria-hidden="true" />
              ) : (
                <Copy className="size-5" aria-hidden="true" />
              )}{" "}
              {copied ? "Copiado" : "Copiar enlace"}
            </button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            <Link to="/privacidad" className="underline hover:text-foreground">
              Privacidad y RGPD
            </Link>{" "}
            ·{" "}
            <Link to="/terminos" className="underline hover:text-foreground">
              Términos de uso
            </Link>
          </p>
        </div>
      </div>
    </Screen>
  );
}
