import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { App } from "../App";

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = ResizeObserverMock;
  }

  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
});

describe("App integration smoke tests", () => {
  it("renders header, KPI strip, chart modes, KaTeX formulas, and repository link", () => {
    render(<App />);

    expect(screen.getAllByText("Credimo").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /Código fonte|github\.com/i })[0]).toHaveAttribute(
      "href",
      "https://github.com/BanguDevClub/credimo",
    );

    // KaTeX rendered HTML present
    expect(document.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(5);

    // Switch chart modes
    fireEvent.click(screen.getByRole("button", { name: "Parcela" }));
    expect(
      screen.getByText("Parcela Mensal vs. Rendimento Líquido Mensal SELIC"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Composição" }));
    expect(screen.getByText("Composição Detalhada de Custos e Rendimentos")).toBeInTheDocument();

    // Open advanced filters
    fireEvent.click(screen.getByRole("button", { name: /Filtros avançados/i }));
    expect(screen.getByText("Agrupar por ano")).toBeInTheDocument();
  });

  it("switches all 5 sidebar tabs and toggles dark theme", () => {
    render(<App />);

    const fgtsSwitch = screen.getByRole("switch", { name: "Usar FGTS na amortização" });
    fireEvent.click(fgtsSwitch);
    expect(screen.getByText(/Depósito FGTS \(8% renda\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mensal (8%)" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Linhas" }));
    expect(screen.getByText("MCMV — Minha Casa, Minha Vida")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Taxas" }));
    expect(screen.getByText("Consórcio Imobiliário (INCC)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "SELIC" }));
    expect(screen.getByText("Tabela Regressiva de IR")).toBeInTheDocument();
    const investedInput = screen.getByLabelText("Valor investido inicial");
    fireEvent.change(investedInput, { target: { value: "100000" } });
    fireEvent.blur(investedInput);
    expect(investedInput).toHaveValue("100000");
    expect(screen.getByRole("button", { name: /Usar entrada da referência/i })).toBeInTheDocument();

    const monthlySwitch = screen.getByRole("switch", { name: "Incluir aportes mensais" });
    expect(monthlySwitch).toHaveAttribute("aria-checked", "true");
    fireEvent.click(monthlySwitch);
    expect(monthlySwitch).toHaveAttribute("aria-checked", "false");

    const payYieldSwitch = screen.getByRole("switch", {
      name: "Pagar parcela com rendimento mensal",
    });
    expect(payYieldSwitch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(payYieldSwitch);
    expect(payYieldSwitch).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Pago c/ Rendimento SELIC")).toBeInTheDocument();

    const drawdownSwitch = screen.getByRole("switch", {
      name: "Usar principal se faltar rendimento",
    });
    expect(drawdownSwitch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(drawdownSwitch);
    expect(drawdownSwitch).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Pago c/ SELIC (Rend.+Princ.)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Dados" }));
    expect(screen.getByText("Tabela MIP por Idade (Ref.)")).toBeInTheDocument();

    // Save, clone, rename, and delete a named scenario
    const nameInput = screen.getByLabelText("Nome do cenário para salvar");
    fireEvent.change(nameInput, { target: { value: "Meu Apê 400k" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Meu Apê 400k")).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clonar cenário Meu Apê 400k" }));
    expect(screen.getByText("Cópia de Meu Apê 400k")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Renomear cenário Cópia de Meu Apê 400k" }));
    const renameInput = screen.getByLabelText("Novo nome do cenário");
    fireEvent.change(renameInput, { target: { value: "Apê Alternativo" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar novo nome" }));
    expect(screen.getByText("Apê Alternativo")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Excluir cenário Apê Alternativo" }));
    expect(screen.queryByText("Apê Alternativo")).not.toBeInTheDocument();

    const themeBtn = screen.getByRole("button", { name: /Ativar modo escuro/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("toggles Detalhar amortização e FGTS cleanly and switches to Parcela when enabled from Total", () => {
    render(<App />);

    // Enable FGTS amortization first (used to trap the switch ON!)
    fireEvent.click(screen.getByRole("switch", { name: "Usar FGTS na amortização" }));

    // Open advanced filters while on Total mode
    fireEvent.click(screen.getByRole("button", { name: /Filtros avançados/i }));
    const amortSwitch = screen.getByRole("switch", { name: "Detalhar amortização e FGTS" });

    // Must start OFF (not trapped ON by FGTS)
    expect(amortSwitch).toHaveAttribute("aria-checked", "false");

    // Enabling from Total mode switches to Parcela and shows breakdown legend
    fireEvent.click(amortSwitch);
    expect(amortSwitch).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByText("Parcela Mensal vs. Rendimento Líquido Mensal SELIC"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Amort\. Regular \(/i)).toBeInTheDocument();

    // Toggling OFF must actually turn it OFF and hide the legend even with FGTS enabled
    fireEvent.click(amortSwitch);
    expect(amortSwitch).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByText(/Amort\. Regular \(/i)).not.toBeInTheDocument();
  });

  it("exposes scenario export and imports a valid JSON scenarios bundle", async () => {
    window.localStorage.clear();
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Dados" }));

    const exportAllBtn = screen.getByRole("button", { name: "Exportar todos os cenários" });
    expect(exportAllBtn).toBeDisabled();

    // Save one scenario to enable export
    const nameInput = screen.getByLabelText("Nome do cenário para salvar");
    fireEvent.change(nameInput, { target: { value: "Cenário Base" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(exportAllBtn).toBeEnabled();
    expect(screen.getByRole("button", { name: "Exportar cenário Cenário Base" })).toBeVisible();

    // Import a bundle file
    const bundlePayload = JSON.stringify({
      format: "credimo-scenarios",
      version: 1,
      exportedAt: "2026-12-21T15:00:00.000Z",
      scenarios: [
        {
          id: "imported-1",
          name: "Cenário Importado",
          createdAt: "2026-12-21T15:00:00.000Z",
          updatedAt: "2026-12-21T15:00:00.000Z",
          config: { propertyValue: 620000 },
          viewMode: "total",
        },
      ],
    });
    const file = new File([bundlePayload], "credimo-cenarios.json", {
      type: "application/json",
    });
    if (!file.text) {
      Object.defineProperty(file, "text", { value: async () => bundlePayload });
    }

    const fileInput = screen.getByLabelText("Selecionar arquivo JSON de cenários");
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText("1 cenário importado com sucesso.")).toBeInTheDocument();
    expect(screen.getByText("Cenário Importado")).toBeInTheDocument();
    expect(screen.getByText("Cenário Base")).toBeInTheDocument();
  });

  it("exposes CSV, PNG, and PDF export buttons on the monthly table", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "Exportar tabela em CSV" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Exportar tabela em PNG" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Exportar tabela em PDF" })).toBeVisible();
  });
});
