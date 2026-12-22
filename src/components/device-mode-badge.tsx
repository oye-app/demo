import { Monitor, Smartphone, Sparkles } from "lucide-react";
import { useDeviceMode, type DevicePreference } from "@/lib/device-mode";

const OPTIONS: { id: DevicePreference; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "desktop", label: "Desktop" },
  { id: "mobile", label: "Móvil" },
];

export function DeviceModeBadge({ compact = false }: { compact?: boolean }) {
  const { isDesktop, detectedMode, preference, isAuto, setPreference } = useDeviceMode();

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => setPreference(isAuto ? (isDesktop ? "mobile" : "desktop") : "auto")}
        title={`Dispositivo detectado: ${detectedMode === "desktop" ? "Escritorio" : "Móvil"}. Pulsa para alternar o volver a Automático.`}
        aria-label={`Modo actual: ${isDesktop ? "Escritorio" : "Móvil"} (${isAuto ? "Automático" : "Manual"}). Pulsa para cambiar.`}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow-2xs transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isDesktop ? (
          <Monitor className="size-4 text-primary" aria-hidden="true" />
        ) : (
          <Smartphone className="size-4 text-primary" aria-hidden="true" />
        )}
        <span>{isDesktop ? "Desktop" : "Móvil"}</span>
        <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-extrabold text-secondary-foreground">
          {isAuto ? "Auto" : "Manual"}
        </span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Selector automático de vista Escritorio o Móvil"
      className="space-y-2 rounded-2xl border bg-secondary/40 p-2.5"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-foreground">
          {isDesktop ? (
            <Monitor className="size-4 text-primary" aria-hidden="true" />
          ) : (
            <Smartphone className="size-4 text-primary" aria-hidden="true" />
          )}
          {isDesktop ? "Vista Escritorio" : "Vista Móvil"}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary-foreground">
          <Sparkles className="size-3.5" aria-hidden="true" />
          {isAuto
            ? `Auto (${detectedMode === "desktop" ? "PC" : "Móvil"})`
            : `Forzado (${preference === "desktop" ? "PC" : "Móvil"})`}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-xl border bg-card p-1">
        {OPTIONS.map((opt) => {
          const active = preference === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPreference(opt.id)}
              aria-pressed={active}
              className={`min-h-9 cursor-pointer rounded-lg px-2 py-1 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
