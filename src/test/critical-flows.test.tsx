import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fs from "node:fs";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn().mockResolvedValue(undefined),
  rpc: vi.fn(),
  from: vi.fn(),
  getPersonDetails: vi.fn(),
  updatePerson: vi.fn(),
  deletePerson: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
    info: vi.fn(),
  },
  Toaster: () => null,
}));

vi.mock("@/lib/person.functions", () => ({
  getPersonDetails: mocks.getPersonDetails,
  updatePerson: mocks.updatePerson,
  deletePerson: mocks.deletePerson,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.rpc,
    from: mocks.from,
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
}));

import { PersonEditor } from "@/components/person-editor";
import { VisitActions } from "@/components/visit-actions";
import { AutoCall } from "@/components/auto-call";
import { BatchImportModal } from "@/components/console/batch-import-modal";
import { SeniorEditModal } from "@/components/console/senior-edit-modal";
import type { Alert } from "@/lib/alerts";
import type { ConsoleCensusRow } from "@/lib/console";
import { EnterprisePortal } from "@/components/enterprise/enterprise-portal";

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return {
    qc,
    ...render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>),
  };
}

const SENIOR_ID = "11111111-1111-4111-8111-111111111111";

const SAMPLE_ALERT: Alert = {
  id: "22222222-2222-4222-8222-222222222222",
  senior_id: SENIOR_ID,
  senior_name: "Carmen López",
  mood: "bajo",
  need: "acompanamiento",
  summary: "Pide compañía esta tarde",
  status: "open",
  volunteer_id: null,
  volunteer_name: "",
  accepted_at: null,
  arrived_at: null,
  visited_at: null,
  visit_note: "",
  created_at: "2026-12-07T08:00:00.000Z",
  updated_at: "2026-12-07T08:00:00.000Z",
  created_by: "system",
  duration_min: 5,
  family_notified: true,
  is_simulated: false,
  loneliness_score: 7,
  memory_note: "",
  neighborhood: "Chamberí",
  signals: [],
  transcript: [],
  trend: "estable",
};

const SAMPLE_CENSUS_ROW: ConsoleCensusRow = {
  senior_id: SENIOR_ID,
  name: "Carmen López",
  age: 82,
  phone: "+34611223344",
  neighborhood: "Chamberí",
  family_contact: "Lucía · +34600112233",
  active: true,
  notes: "Le gusta pasear",
  is_demo: true,
  key_contact_name: "Rosa",
  key_contact_phone: "+34699887766",
  meds: "Enalapril 10 mg",
  appointments: "Martes 10:00 Centro de Salud",
  birthday: "1944-04-12",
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
  latest_call_id: "33333333-3333-4333-8333-333333333333",
  latest_call_status: "completada",
  latest_call_at: "2026-12-07T08:15:00.000Z",
  latest_nivel_alerta: "VERDE",
  latest_global_pct: 88,
  latest_duracion_seg: 95,
  latest_headline: "Estable y tranquila",
  latest_summary: "Ha dormido bien",
  latest_ucla_score: 3,
  latest_yesavage_score: 0,
  latest_adherencia: "CONFIRMADA",
  latest_vocal_estado: "FLUIDO_ORIENTADO",
  latest_riqueza_lexica: 62,
  latest_palabras_resp: 18,
  latest_latencia_seg: 2.4,
  latest_tendencia: "estable",
  latest_anillo: "NINGUNO",
  latest_cita: "Salí a comprar el pan",
  calls_7d: 5,
  green_7d: 5,
  amber_red_7d: 0,
  avg_global_pct_7d: 88,
  prev_global_pct: 87,
  visits_30d: 0,
};

describe("Critical user, clinical & RGPD UI flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("edits a person's name/phone from the header trigger and completes confirmed deletion", async () => {
    mocks.getPersonDetails.mockResolvedValue({
      id: SENIOR_ID,
      requested_name: "Carmen López",
      requested_phone: "+34611223344",
      requested_age: 82,
      relation: "Madre",
    });
    mocks.updatePerson.mockResolvedValue({ ok: true });
    mocks.deletePerson.mockResolvedValue({ ok: true });

    renderWithQuery(<PersonEditor id={SENIOR_ID} name="Carmen López" />);

    fireEvent.click(screen.getByRole("button", { name: /Editar datos de Carmen López/i }));
    const nameInput = await screen.findByLabelText(/Nombre completo/i);
    fireEvent.change(nameInput, { target: { value: "Carmen Morales" } });
    fireEvent.click(screen.getByRole("button", { name: /Guardar cambios/i }));

    await waitFor(() => {
      expect(mocks.updatePerson).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: SENIOR_ID,
          requested_name: "Carmen Morales",
          requested_phone: "+34611223344",
          requested_age: 82,
          relation: "Madre",
        }),
      });
    });

    // Reopen and execute confirmed deletion
    fireEvent.click(screen.getByRole("button", { name: /Editar datos de Carmen López/i }));
    const deleteBtn = await screen.findByRole("button", { name: /Eliminar persona/i });
    fireEvent.click(deleteBtn);

    const confirmBtn = await screen.findByRole("button", { name: /Sí, eliminar/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mocks.deletePerson).toHaveBeenCalledWith({
        data: { id: SENIOR_ID, confirmed: true },
      });
      expect(mocks.navigate).toHaveBeenCalledWith({ to: "/", search: {} });
    });
  });

  it("handles volunteer VisitActions step transitions, error feedback and visit note completion", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });

    const { qc, rerender } = renderWithQuery(<VisitActions a={SAMPLE_ALERT} userId="vol-1" />);

    fireEvent.click(screen.getByRole("button", { name: /Voy yo/i }));
    const alertMsg = await screen.findByRole("alert");
    expect(alertMsg).toHaveTextContent(/Otro vecino ya va/i);

    mocks.rpc.mockResolvedValueOnce({ data: true, error: null });
    rerender(
      <QueryClientProvider client={qc}>
        <VisitActions
          a={{ ...SAMPLE_ALERT, status: "arrived", volunteer_id: "vol-1" }}
          userId="vol-1"
        />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Hemos charlado/i }));
    fireEvent.click(screen.getByRole("button", { name: /Visita hecha/i }));

    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenLastCalledWith("complete_alert", {
        _id: SAMPLE_ALERT.id,
        _note: "Hemos charlado",
      });
    });
  });

  it("disables AutoCall switch on read error instead of duplicating schedules", async () => {
    mocks.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: null, error: { message: "network failed" } }),
        }),
      }),
    });

    renderWithQuery(<AutoCall name="Carmen" userId="u-1" seniorId={SENIOR_ID} />);

    const sw = await screen.findByRole("switch", { name: /Llamada automática/i });
    await waitFor(() => {
      expect(sw).toBeDisabled();
      expect(screen.getByText(/No se pudo consultar la programación/i)).toBeInTheDocument();
    });
  });

  it("fails closed in BatchImportModal when console_batch_upsert_seniors returns 0 rows", async () => {
    const onClose = vi.fn();
    mocks.rpc.mockResolvedValue({ data: [], error: null });

    renderWithQuery(<BatchImportModal open onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: /Cargar plantilla de barrio/i }));
    const importBtn = screen.getByRole("button", { name: /Importar 3 personas/i });
    expect(importBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(importBtn).not.toBeDisabled();

    fireEvent.click(importBtn);

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalled();
      expect(mocks.toastSuccess).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it("exposes accessible weekday toggles in SeniorEditModal dialog", async () => {
    const onClose = vi.fn();
    mocks.rpc.mockResolvedValue({ data: true, error: null });

    renderWithQuery(<SeniorEditModal senior={SAMPLE_CENSUS_ROW} open onClose={onClose} />);

    const mondayBtn = screen.getByRole("button", { name: "Lunes" });
    expect(mondayBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(mondayBtn);
    expect(mondayBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: /Guardar ficha y programación/i }));
    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenCalledWith(
        "console_update_senior_profile",
        expect.objectContaining({
          _senior_id: SENIOR_ID,
          _schedule_days: [2, 3, 4, 5, 6, 7],
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("includes a valid standalone PWA manifest with PNG icons linked from root shell", () => {
    const manifestPath = path.resolve(process.cwd(), "public/manifest.webmanifest");
    const raw = fs.readFileSync(manifestPath, "utf8");
    const manifest = JSON.parse(raw) as {
      display?: string;
      orientation?: string;
      icons?: Array<{ src: string; sizes?: string; type?: string; purpose?: string }>;
      theme_color?: string;
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("any");
    expect(manifest.theme_color).toBe("#0C6BC5");
    expect(manifest.icons?.some((i) => i.src === "/icon-oye.svg")).toBe(true);
    expect(
      manifest.icons?.some((i) => i.src === "/icon-oye-192.png" && i.sizes === "192x192"),
    ).toBe(true);
    expect(
      manifest.icons?.some(
        (i) => i.src === "/icon-oye-512.png" && i.sizes === "512x512" && i.purpose === "maskable",
      ),
    ).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), "public/icon-oye-180.png"))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), "public/icon-oye-192.png"))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), "public/icon-oye-512.png"))).toBe(true);

    const rootSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/__root.tsx"),
      "utf8",
    );
    expect(rootSource).toContain("/manifest.webmanifest");
    expect(rootSource).toContain("/icon-oye-180.png");
  });

  it("renders EnterprisePortal with ROI simulator, clinical sandbox, comparison matrix, and Trust Center", () => {
    renderWithQuery(<EnterprisePortal />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /La IA llama cada día\. El humano acude cuando hace falta\./i,
    );
    expect(screen.getByText(/Consumo real medido en producción/i)).toBeInTheDocument();
    expect(screen.getAllByText(/690 €/i).length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByRole("region", { name: /Tabla comparativa de competidores B2B/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Salvaguardas RGPD/i })).toBeInTheDocument();

    const municipalPreset = screen.getByRole("button", { name: /Ayuntamiento \/ Distrito/i });
    fireEvent.click(municipalPreset);
    expect(municipalPreset).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(/Mayores en seguimiento diario/i)).toHaveValue("250");
  });
});
