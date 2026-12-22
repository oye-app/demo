import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  Calculator,
  ChevronRight,
  Heart,
  LogOut,
  Settings2,
  UserRound,
} from "lucide-react";
import { BigButton, Screen } from "@/components/oye";
import { usePeople } from "@/lib/people";
import { PERSONAS, useMe, type Persona } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceMode } from "@/lib/device-mode";
import { DeviceModeBadge } from "@/components/device-mode-badge";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({
    meta: [
      { title: "Mi perfil · OYE" },
      { name: "description", content: "Sus datos en OYE." },
      { property: "og:title", content: "Mi perfil · OYE" },
      { property: "og:description", content: "Sus datos en OYE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { isDesktop } = useDeviceMode();
  const { profile, user } = useMe();
  const { data: people = [] } = usePeople();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: isAdmin } = useQuery({
    queryKey: ["is-admin", user.id],
    queryFn: async () =>
      (await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" })).data ?? false,
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/bienvenida", search: { paso: "acceso" }, replace: true });
  }

  const rows = [
    ["Correo", user.email],
    ["Móvil", profile.phone || "—"],
    ["Barrio", profile.neighborhood || "—"],
    ...(profile.persona === "familia" ? [["Acompañamos a", `${people.length} personas`]] : []),
  ];

  const summaryBlock = (
    <div className="space-y-4">
      <div className="flex items-center gap-4 pt-2">
        <span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground">
          <UserRound className="size-8" />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold">{profile.full_name}</h1>
          <p className="text-sm text-primary font-semibold">
            {PERSONAS[profile.persona as Persona].label}
          </p>
        </div>
      </div>
      <dl className="divide-y rounded-3xl bg-card px-4 shadow-card">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-3.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="truncate font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <PushToggle />
      <DeviceModeBadge />
    </div>
  );

  const navBlock = (
    <div className="space-y-4">
      <nav aria-label="Opciones de perfil" className="divide-y rounded-3xl bg-card shadow-card">
        <Link
          to="/bienvenida"
          search={{ paso: "perfil" }}
          className="flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40 rounded-t-3xl"
        >
          <UserRound className="size-5 text-primary" />
          <span className="flex-1">Cambiar mis datos o mi papel</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
        <Link
          to="/recomendar"
          className="flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40"
        >
          <Heart className="size-5 text-primary" />
          <span className="flex-1">Recomendar a un vecino mayor</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
        {(profile.persona === "ong" || isAdmin) && (
          <>
            <Link
              to="/empresas"
              className="flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40"
            >
              <Calculator className="size-5 text-primary" aria-hidden="true" />
              <span className="flex-1">Portal Empresas, ROI y Sandbox B2B</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link
              to="/consola"
              className="flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40"
            >
              <Building2 className="size-5 text-primary" aria-hidden="true" />
              <span className="flex-1">Consola Web de Coordinación</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </>
        )}
        <Link
          to="/privacidad"
          className="flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40"
        >
          <UserRound className="size-5 text-primary" />
          <span className="flex-1">Privacidad, RGPD y Derechos ARSO+</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
        <Link
          to="/terminos"
          className={`flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40 ${isAdmin ? "" : "rounded-b-3xl"}`}
        >
          <Settings2 className="size-5 text-primary" />
          <span className="flex-1">Términos y Aviso No Diagnóstico</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
        {isAdmin && (
          <Link
            to="/admin"
            className="flex items-center gap-3 p-4 font-semibold hover:bg-secondary/40 rounded-b-3xl"
          >
            <Settings2 className="size-5 text-primary" />
            <span className="flex-1">Administración</span>
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
        )}
      </nav>
      <div>
        <BigButton tone="danger" onClick={signOut}>
          <LogOut className="size-5" /> Cerrar sesión
        </BigButton>
      </div>
    </div>
  );

  if (isDesktop) {
    return (
      <Screen title="Mi perfil">
        <div className="grid gap-6 lg:grid-cols-2 items-start pb-6">
          {summaryBlock}
          {navBlock}
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Mi perfil">
      <div className="space-y-4 pb-4">
        {summaryBlock}
        {navBlock}
      </div>
    </Screen>
  );
}

function PushToggle() {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [iframe, setIframe] = useState(false);
  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
    setIframe(window.top !== window.self);
  }, []);
  async function enable() {
    if (typeof Notification === "undefined") return;
    setPerm(await Notification.requestPermission());
  }
  const text =
    perm === "granted"
      ? "Con OYE abierta en este dispositivo"
      : perm === "denied"
        ? "Bloqueadas: actívelas en los ajustes del navegador"
        : perm === "unsupported"
          ? "Este navegador no las admite"
          : iframe
            ? "Abra la app en una pestaña propia para activarlas"
            : "Avisos mientras OYE está abierta";
  return (
    <div className="mt-4 flex items-center gap-3 rounded-3xl bg-card p-4 shadow-card">
      <Bell className="size-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Notificaciones</p>
        <p className="text-xs text-muted-foreground">{text}</p>
      </div>
      {perm === "default" && !iframe && (
        <div className="w-28 shrink-0">
          <BigButton size="sm" onClick={enable}>
            Activar
          </BigButton>
        </div>
      )}
    </div>
  );
}
