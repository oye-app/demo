import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BellOff, ChevronRight, Clock } from "lucide-react";
import { Screen } from "@/components/oye";
import { useMe } from "@/lib/auth";
import {
  ESCALATE_ONG_MIN,
  NEED,
  byPriority,
  minutesWaiting,
  useAlerts,
  waitLabel,
} from "@/lib/alerts";
import { personDisplayName } from "@/lib/person-presentation";
import { PersonAvatar } from "@/components/person-avatar";
import { useDeviceMode } from "@/lib/device-mode";

export const Route = createFileRoute("/_authenticated/avisos")({
  head: () => ({
    meta: [
      { title: "Avisos de mi barrio · OYE" },
      {
        name: "description",
        content: "Los vecinos que necesitan compañía cerca de usted, por orden de espera.",
      },
      { property: "og:title", content: "Avisos de mi barrio · OYE" },
      { property: "og:description", content: "Quién necesita compañía ahora, en tiempo real." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Avisos,
});

function useTick(ms = 30_000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

function Avisos() {
  useTick();
  const { user } = useMe();
  const { isDesktop } = useDeviceMode();
  const { data = [], isLoading, error } = useAlerts(true);
  const active = data.find(
    (a) => a.volunteer_id === user.id && ["accepted", "arrived"].includes(a.status),
  );
  const open = data.filter((a) => a.status === "open").sort(byPriority);

  return (
    <Screen title="Avisos para ti">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
        <h1 className="sr-only">Avisos de tu barrio</h1>
        {active && (
          <Link
            to="/"
            search={{ sid: active.senior_id ?? undefined, aid: active.id }}
            className="tap flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-secondary p-4 font-bold text-primary shadow-xs"
          >
            <span className="flex min-w-0 items-center gap-3">
              <PersonAvatar id={active.senior_id} name={active.senior_name} small />
              <span className="truncate">
                Visita en curso · {personDisplayName(active.senior_name)}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </Link>
        )}

        {isLoading && (
          <div
            role="status"
            aria-label="Cargando avisos"
            className={isDesktop ? "grid gap-3 md:grid-cols-2" : "space-y-3"}
          >
            <span className="sr-only">Cargando avisos…</span>
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-xs"
              >
                <div className="size-12 shrink-0 animate-pulse rounded-full bg-secondary motion-reduce:animate-none" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-36 max-w-full animate-pulse rounded bg-secondary motion-reduce:animate-none" />
                  <div className="h-3 w-48 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
                </div>
                <div className="h-6 w-16 max-w-full shrink-0 animate-pulse rounded-full bg-secondary motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm font-semibold text-destructive"
          >
            No se pudieron cargar los avisos. Inténtelo de nuevo en unos momentos.
          </div>
        )}

        {!isLoading && !error && open.length > 0 && (
          <div className={isDesktop ? "grid gap-3 md:grid-cols-2" : "space-y-3"}>
            {open.map((a) => {
              const wait = minutesWaiting(a.created_at);
              const isUrgent = wait >= ESCALATE_ONG_MIN || a.mood === "no_contesta";
              const needLabel = NEED[a.need as keyof typeof NEED] ?? "";

              return (
                <Link
                  key={a.id}
                  to="/"
                  search={{ sid: a.senior_id ?? undefined, aid: a.id }}
                  className={`tap flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-primary/40 ${
                    isUrgent ? "border-destructive/40" : ""
                  }`}
                >
                  <PersonAvatar id={a.senior_id} name={a.senior_name} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-lg font-bold text-foreground">
                        {personDisplayName(a.senior_name)}
                      </span>
                      {isUrgent ? (
                        <span className="rounded-full bg-destructive px-2.5 py-0.5 text-xs font-bold text-destructive-foreground">
                          Urgente
                        </span>
                      ) : (
                        needLabel && (
                          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                            {needLabel}
                          </span>
                        )
                      )}
                    </span>
                    <span className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
                      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {a.neighborhood || "Barrio"} · Espera {waitLabel(wait)}
                      </span>
                    </span>
                    {a.summary && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {a.summary}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        )}

        {!isLoading && !error && !open.length && (
          <div className="rounded-3xl border bg-card p-8 text-center shadow-xs space-y-2">
            <BellOff className="mx-auto size-9 text-primary" aria-hidden="true" />
            <p className="font-extrabold text-foreground">No hay avisos pendientes</p>
            <p className="mx-auto max-w-sm text-xs text-muted-foreground">
              Cuando una persona mayor necesite compañía o no conteste su llamada diaria, aparecerá
              aquí al instante.
            </p>
          </div>
        )}
      </div>
    </Screen>
  );
}
