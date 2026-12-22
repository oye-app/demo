import { Link, useLocation } from "@tanstack/react-router";
import { AlertNotifier } from "@/components/alert-notifier";
import {
  Bell,
  Building2,
  Calculator,
  ChevronLeft,
  Heart,
  History,
  Home,
  LogIn,
  Phone,
  UserRound,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { meQuery, PERSONAS, type Persona } from "@/lib/auth";
import { usePersonId, peopleQuery } from "@/lib/people";
import { personSection } from "@/lib/person-navigation";
import { useDeviceMode } from "@/lib/device-mode";
import { DeviceModeBadge } from "@/components/device-mode-badge";
import type { ReactNode } from "react";
import { PersonAvatar } from "./person-avatar";
import { personDisplayName } from "@/lib/person-presentation";
import { PersonEditor } from "./person-editor";

export function OyeLogo({
  className = "",
  big = false,
  heartClassName = "fill-background",
}: {
  className?: string;
  big?: boolean;
  heartClassName?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className={big ? "size-16" : "size-7"} aria-hidden="true">
        <path
          d="M15 4C8.4 4 3 8.9 3 15c0 3 1.3 5.7 3.4 7.7L5 28l5.6-2.6c1.4.4 2.9.6 4.4.6 6.6 0 12-4.9 12-11S21.6 4 15 4Z"
          fill="currentColor"
        />
        <path
          d="M15 20.5s-5-3-5-6.3A2.7 2.7 0 0 1 15 12.6a2.7 2.7 0 0 1 5 1.6c0 3.3-5 6.3-5 6.3Z"
          className={heartClassName}
        />
        <path
          d="M24 3.5c1.6 1 2.7 2.6 3 4.5M26.5 1.5c2 1.3 3.4 3.4 3.8 5.8"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
      <span className={big ? "text-4xl" : "text-2xl"}>OYE</span>
    </span>
  );
}

export function Screen({
  title,
  children,
  footer,
}: {
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const path = useLocation({ select: (l) => l.pathname });
  const sid = usePersonId();
  const { data: me } = useQuery(meQuery);
  const { data: people = [] } = useQuery({
    ...peopleQuery(me?.user?.id ?? ""),
    enabled: !!sid && !!me?.user,
  });
  const { isDesktop } = useDeviceMode();
  const selected = people.find((p) => p.id === sid);
  const isTab = NAV.some((n) => n.to === path) || path === "/avisos";

  const persona = me?.profile?.persona as keyof typeof HISTORY_LABEL | undefined;
  const navItems = persona === "voluntario" ? VOLUNTEER_NAV : NAV;

  if (isDesktop) {
    const personaMeta = persona && persona in PERSONAS ? PERSONAS[persona as Persona] : null;
    return (
      <div className="flex min-h-dvh bg-secondary/35 text-foreground">
        {persona && me?.profile && me.user && (
          <AlertNotifier profile={me.profile} userId={me.user.id} />
        )}

        {/* Desktop Persistent Navigation Sidebar */}
        <aside className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col justify-between border-r border-border/70 bg-card p-5">
          <div className="space-y-6 overflow-y-auto pr-0.5">
            <div className="space-y-2.5 px-1">
              <Link
                to="/"
                className="inline-block rounded-lg text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <OyeLogo />
              </Link>
              {me?.profile && personaMeta ? (
                <div className="rounded-2xl border border-border/60 bg-secondary/50 px-3 py-2.5 text-xs">
                  <p className="truncate font-extrabold text-foreground">
                    {me.profile.full_name || me.user?.email}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold text-primary">{personaMeta.label}</p>
                </div>
              ) : (
                <p className="text-xs font-semibold text-muted-foreground">
                  Acompañamiento telefónico IA
                </p>
              )}
            </div>

            {persona && me?.profile && me.user ? (
              <nav aria-label="Principal escritorio" className="space-y-1.5">
                {navItems.map(({ to, label, Icon }) => {
                  const active = path === to;
                  const resolvedLabel = to === "/historial" ? HISTORY_LABEL[persona] : label;
                  return (
                    <Link
                      key={to}
                      to={to}
                      search={to === "/llamada" || to === "/historial" ? { sid } : {}}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground"
                      }`}
                    >
                      <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                      <span>{resolvedLabel}</span>
                    </Link>
                  );
                })}
              </nav>
            ) : (
              <nav aria-label="Navegación pública escritorio" className="space-y-1.5">
                <Link
                  to="/recomendar"
                  aria-current={path === "/recomendar" ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    path === "/recomendar"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground"
                  }`}
                >
                  <Heart className="size-4.5 shrink-0" aria-hidden="true" />
                  <span>Recomendar vecino</span>
                </Link>
                <Link
                  to="/bienvenida"
                  aria-current={path === "/bienvenida" ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    path === "/bienvenida"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground"
                  }`}
                >
                  <LogIn
                    className={`size-4.5 shrink-0 ${path === "/bienvenida" ? "" : "text-primary"}`}
                    aria-hidden="true"
                  />
                  <span>Iniciar sesión / Registro</span>
                </Link>
              </nav>
            )}

            {(!persona || persona === "ong") && (
              <div className="space-y-2 border-t border-border/70 pt-4">
                <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  Entorno B2B & Coordinación
                </p>
                <Link
                  to="/empresas"
                  aria-current={path === "/empresas" ? "page" : undefined}
                  className="flex items-center gap-2.5 rounded-2xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-extrabold text-secondary-foreground transition-[background-color,border-color] duration-150 ease-out hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Calculator className="size-4 shrink-0" aria-hidden="true" />
                  <span>Portal Empresas & ROI</span>
                </Link>
                <Link
                  to="/consola"
                  aria-current={path === "/consola" ? "page" : undefined}
                  className="flex items-center gap-2.5 rounded-2xl border border-border/80 bg-background px-3 py-2 text-xs font-bold text-foreground transition-[background-color,border-color] duration-150 ease-out hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Building2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>Consola Web ONG</span>
                </Link>
              </div>
            )}
          </div>

          <DeviceModeBadge />
        </aside>

        {/* Right Desktop Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-border/70 bg-card/90 px-6 py-3.5 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {title && !isTab && (
                  <Link
                    to="/"
                    aria-label="Volver al inicio"
                    className="tap grid size-9 shrink-0 place-items-center rounded-xl border bg-background text-primary hover:bg-secondary"
                  >
                    <ChevronLeft className="size-5" aria-hidden="true" />
                  </Link>
                )}
                <p className="truncate text-lg font-extrabold text-foreground">
                  {title ?? "Centro de Acompañamiento OYE"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {selected && (
                  <div className="flex items-center gap-2.5 rounded-2xl border bg-background px-3 py-1.5 shadow-xs">
                    <PersonAvatar key={selected.id} id={selected.id} name={selected.name} small />
                    <PersonEditor key={selected.id} id={selected.id} name={selected.name} />
                    <Link
                      to={personSection(path)}
                      search={{ sid: undefined, aid: undefined }}
                      aria-label="Cambiar persona"
                      className="inline-flex min-h-8 items-center rounded-lg bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground hover:bg-secondary/80"
                    >
                      Cambiar
                    </Link>
                  </div>
                )}
                <DeviceModeBadge compact />
              </div>
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-6 focus:outline-none"
          >
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
            {footer && <div className="mt-6 max-w-xl border-t pt-5">{footer}</div>}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4 pb-3">
        <header className="grid h-12 shrink-0 grid-cols-[3rem_1fr_3rem] items-center">
          {title && !isTab ? (
            <Link
              to="/"
              aria-label="Volver al inicio"
              className="tap -ml-1 grid size-11 place-items-center rounded-full text-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="size-7" />
            </Link>
          ) : (
            <span />
          )}
          <div className="truncate text-center text-lg font-bold text-foreground">
            {title ?? <OyeLogo className="text-primary" />}
          </div>
          <span />
        </header>
        {selected && (
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <PersonAvatar key={selected.id} id={selected.id} name={selected.name} small />
              <PersonEditor key={selected.id} id={selected.id} name={selected.name} />
            </div>
            <Link
              to={personSection(path)}
              search={{ sid: undefined, aid: undefined }}
              className="tap inline-flex min-h-11 shrink-0 items-center rounded-xl px-2 text-sm font-semibold text-primary hover:bg-secondary/60"
            >
              Cambiar persona
            </Link>
          </div>
        )}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto focus:outline-none"
        >
          {children}
        </main>
        {footer && <div className="shrink-0 pt-3">{footer}</div>}
      </div>
      <BottomNav path={path} />
    </div>
  );
}

const NAV = [
  { to: "/", label: "Inicio", Icon: Home },
  { to: "/llamada", label: "Llamada", Icon: Phone },
  { to: "/recomendar", label: "Recomendar", Icon: Heart, accent: true },
  { to: "/historial", label: "Historial", Icon: History },
  { to: "/perfil", label: "Perfil", Icon: UserRound },
] as const;
const VOLUNTEER_NAV = [
  NAV[0],
  { to: "/avisos", label: "Avisos", Icon: Bell },
  NAV[2],
  NAV[3],
  NAV[4],
] as const;
const HISTORY_LABEL = { familia: "Llamadas", voluntario: "Mis visitas", ong: "Avisos" } as const;

function BottomNav({ path }: { path: string }) {
  const { data } = useQuery(meQuery);
  const sid = usePersonId();
  const persona = data?.profile?.persona as keyof typeof HISTORY_LABEL | undefined;
  if (!persona || !data?.profile || !data.user) return null;
  return (
    <>
      <AlertNotifier profile={data.profile} userId={data.user.id} />
      <nav
        aria-label="Principal"
        className="shrink-0 border-t border-border/70 bg-card/85 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        <ul className="grid grid-cols-5 px-1">
          {(persona === "voluntario" ? VOLUNTEER_NAV : NAV).map(({ to, label, Icon, ...rest }) => {
            const active = path === to;
            const accent = "accent" in rest;
            return (
              <li key={to}>
                <Link
                  to={to}
                  search={to === "/llamada" || to === "/historial" ? { sid } : {}}
                  aria-current={active ? "page" : undefined}
                  className={`tap flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {accent ? (
                    <span
                      className={`-mt-4 grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-cta ring-4 ring-card/90 ${
                        active ? "outline-2 outline-offset-2 outline-ring" : ""
                      }`}
                    >
                      <Icon className="size-5" fill="currentColor" aria-hidden="true" />
                    </span>
                  ) : (
                    <Icon
                      className="size-5.5"
                      strokeWidth={active ? 2.4 : 1.8}
                      aria-hidden="true"
                    />
                  )}
                  <span>{to === "/historial" ? HISTORY_LABEL[persona] : label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export function DemoTag() {
  return (
    <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
      Datos de ejemplo
    </span>
  );
}

/**
 * Button system (one hierarchy everywhere):
 * primary = main action of the screen · success = closes a flow · ghost = secondary
 * · quiet = tertiary text action · danger = destructive. Always h-14, rounded-2xl.
 */
const TONES = {
  primary: "bg-primary text-primary-foreground shadow-cta hover:bg-primary/90",
  success: "bg-success text-success-foreground hover:bg-success/90",
  ghost: "bg-secondary text-secondary-foreground hover:bg-secondary/70",
  quiet: "text-muted-foreground hover:bg-muted",
  danger: "text-destructive hover:bg-destructive/10",
} as const;
export type Tone = keyof typeof TONES;
export const btn = (tone: Tone = "primary", size: "md" | "sm" = "md") =>
  `tap inline-flex w-full items-center justify-center gap-2 rounded-2xl font-bold disabled:opacity-50 ${size === "md" ? "h-14 text-lg" : "h-11 text-base"} ${TONES[tone]}`;

export function BigButton({
  children,
  onClick,
  tone = "primary",
  size = "md",
  disabled,
  type,
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: Tone;
  size?: "md" | "sm";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      onClick={onClick}
      type={type ?? (onClick ? "button" : "submit")}
      disabled={disabled}
      className={btn(tone, size)}
    >
      {children}
    </button>
  );
}

/** Single-choice pill used for every filter and quick option (people, notes, days). */
export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`tap h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${selected ? "bg-primary text-primary-foreground shadow-xs" : "border border-border/70 bg-card text-foreground shadow-card hover:bg-secondary/50"}`}
    >
      {children}
    </button>
  );
}

/** Status tabs with counters (same look on every panel). */
export function Segmented<K extends string>({
  value,
  onChange,
  items,
  ariaLabel = "Filtros de vista",
}: {
  value: K;
  onChange: (k: K) => void;
  items: { k: K; l: string; n?: number; alert?: boolean }[];
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`grid gap-1 rounded-2xl bg-muted p-1 ${
        items.length > 3 ? "grid-cols-2 sm:grid-cols-4" : ""
      }`}
      style={
        items.length <= 3 ? { gridTemplateColumns: `repeat(${items.length}, 1fr)` } : undefined
      }
    >
      {items.map((t) => {
        const on = value === t.k;
        return (
          <button
            type="button"
            key={t.k}
            aria-pressed={on}
            onClick={() => onChange(t.k)}
            className={`tap flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold sm:text-sm ${
              on
                ? "bg-card text-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="truncate">{t.l}</span>
            {t.n !== undefined && (
              <span
                className={`min-w-6 shrink-0 rounded-full px-1.5 text-xs leading-5 tabular-nums ${
                  t.alert && t.n
                    ? "bg-destructive text-destructive-foreground"
                    : on
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                }`}
              >
                {t.n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
