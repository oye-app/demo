import { describe, expect, it } from "vitest";
import { buildConsoleCsvExport, isPrivateOrReservedIp, type ConsoleCensusRow } from "@/lib/console";
import { isPublicDemoFlagEnabled } from "@/lib/demo-mode";

function makeMinimalSenior(overrides: Partial<ConsoleCensusRow> = {}): ConsoleCensusRow {
  return {
    senior_id: "11111111-1111-1111-1111-111111111111",
    name: "Carmen López",
    age: 84,
    phone: "+34600000001",
    neighborhood: "Chamberí",
    family_contact: "Lucía",
    active: true,
    notes: "",
    is_demo: true,
    key_contact_name: "Rosa",
    key_contact_phone: "+34600000002",
    meds: "Enalapril",
    appointments: "Jueves",
    birthday: "14 marzo",
    schedule_active: true,
    schedule_call_hour: 11,
    schedule_days: [1, 2, 3, 4, 5, 6, 7],
    schedule_last_run_on: null,
    schedule_last_error: "",
    active_alert_id: null,
    active_alert_status: null,
    active_alert_mood: null,
    active_alert_need: null,
    active_alert_created_at: null,
    active_alert_volunteer_id: null,
    active_alert_volunteer_name: null,
    active_alert_summary: null,
    active_alert_memory_note: null,
    active_alert_signals: null,
    latest_call_id: null,
    latest_call_status: null,
    latest_call_at: null,
    latest_nivel_alerta: "VERDE",
    latest_global_pct: 90,
    latest_duracion_seg: 90,
    latest_headline: "",
    latest_summary: "",
    latest_ucla_score: 3,
    latest_yesavage_score: 0,
    latest_adherencia: "CONFIRMADA",
    latest_vocal_estado: "FLUIDO_ORIENTADO",
    latest_riqueza_lexica: 82,
    latest_palabras_resp: 14,
    latest_latencia_seg: 2.1,
    latest_tendencia: "estable",
    latest_anillo: "NINGUNO",
    latest_cita: "",
    calls_7d: 3,
    green_7d: 3,
    amber_red_7d: 0,
    avg_global_pct_7d: 90,
    prev_global_pct: 89,
    visits_30d: 0,
    ...overrides,
  };
}

describe("Security hardening & RGPD safeguards", () => {
  it("neutralizes spreadsheet CSV formula injection payloads (=, +, -, @, tab, CR)", () => {
    const csv = buildConsoleCsvExport([
      makeMinimalSenior({
        name: "=CMD|' /C calc'!A0",
        notes: "",
        key_contact_name: "+1+1",
        latest_cita: "@SUM(1+1)*cmd|' /C calc'!A0",
        active_alert_volunteer_name: "-2+3",
      }),
    ]);

    expect(csv).not.toMatch(/,=CMD/i);
    expect(csv).not.toMatch(/,\+1\+1/);
    expect(csv).not.toMatch(/,@SUM/);
    expect(csv).not.toMatch(/,-2\+3/);
    expect(csv).toContain("'=CMD");
    expect(csv).toContain("'+1+1");
    expect(csv).toContain("'@SUM");
    expect(csv).toContain("'-2+3");
  });

  it("blocks expanded IPv6 mapped, IPv4-compatible, NAT64, site-local, 6to4, Teredo, Discard and ULA addresses against SSRF", () => {
    expect(isPrivateOrReservedIp("0:0:0:0:0:ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("0000:0000:0000:0000:0000:ffff:10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:7f00:1")).toBe(true);
    expect(isPrivateOrReservedIp("::127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::7f00:1")).toBe(true);
    expect(isPrivateOrReservedIp("0::1")).toBe(true);
    expect(isPrivateOrReservedIp("64:ff9b::169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("64:ff9b::a9fe:a9fe")).toBe(true);
    expect(isPrivateOrReservedIp("100::1")).toBe(true);
    expect(isPrivateOrReservedIp("fec0::1")).toBe(true);
    expect(isPrivateOrReservedIp("2002:7f00:0001::1")).toBe(true);
    expect(isPrivateOrReservedIp("2001:0000::1")).toBe(true);
    expect(isPrivateOrReservedIp("2001:db8::1")).toBe(true);
    expect(isPrivateOrReservedIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateOrReservedIp("2606:4700:4700::64")).toBe(false);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
  });

  it("disables public demo access strictly when VITE_ENABLE_PUBLIC_DEMO is 'false'", () => {
    expect(isPublicDemoFlagEnabled("false")).toBe(false);
    expect(isPublicDemoFlagEnabled("FALSE")).toBe(false);
    expect(isPublicDemoFlagEnabled("0")).toBe(false);
    expect(isPublicDemoFlagEnabled("true")).toBe(true);
    expect(isPublicDemoFlagEnabled(undefined)).toBe(true);
  });
});
