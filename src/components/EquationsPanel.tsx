import { ChevronDown, Sigma } from "lucide-react";
import { useState } from "react";
import { formatPercent } from "../engine/format";
import type { SimulationConfig } from "../types/simulation";
import { Formula } from "./ui/Formula";

interface EquationsPanelProps {
  config: SimulationConfig;
}

export function EquationsPanel({ config }: EquationsPanelProps) {
  const [open, setOpen] = useState(true);
  const convText =
    config.rateConvention === "nominal"
      ? "i_m = \\frac{i_a}{12}"
      : "i_m = (1 + i_a)^{\\frac{1}{12}} - 1";

  return (
    <section className="card" aria-label="Equações financeiras utilizadas">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <Sigma size={17} style={{ color: "var(--accent)" }} />
            Metodologia &amp; Equações Financeiras
          </h2>
          <p className="card-subtitle">
            Fórmulas exatas aplicadas no motor de cálculo ({config.amortizationSystem} · convenção{" "}
            {config.rateConvention === "nominal" ? "nominal ÷ 12" : "efetiva composta"})
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span>{open ? "Ocultar" : "Mostrar"}</span>
          <ChevronDown
            size={14}
            style={{
              transform: open ? "rotate(180deg)" : "none",
              transition: "transform 140ms ease",
            }}
          />
        </button>
      </div>

      {open ? (
        <div className="card-body">
          <div className="equations-grid">
            <div className="equation-box">
              <div className="equation-title">1. Conversão de Taxa &amp; Correção TR</div>
              <Formula
                tex={`${convText} \\quad\\Big|\\quad SD_t^{corr} = SD_{t-1} \\cdot (1 + TR_m)`}
              />
              <div className="equation-note">
                TR atual configurada: {formatPercent(config.trAnnualPercent)} a.a. Aplicada ao saldo
                devedor antes da incidência de juros e amortização.
              </div>
            </div>

            <div className="equation-box">
              <div className="equation-title">2. Sistema SAC (Amortização Constante)</div>
              <Formula
                tex={`A_t = \\frac{SD_t^{corr}}{n - t + 1}, \\quad J_t = SD_t^{corr} \\cdot i_m`}
              />
              <div className="equation-note">
                Prestações decrescentes (sem TR elevada). O recálculo pela razão sobre meses
                restantes garante quitação exata no último mês.
              </div>
            </div>

            <div className="equation-box">
              <div className="equation-title">3. Tabela Price (Sistema Francês)</div>
              <Formula
                tex={`PMT_t = SD_t^{corr} \\cdot \\frac{i_m (1 + i_m)^{k}}{(1 + i_m)^{k} - 1}, \\quad A_t = PMT_t - J_t`}
              />
              <div className="equation-note">
                Prestação base fixa (corrigida pela TR quando maior que zero), onde k é o número de
                parcelas restantes.
              </div>
            </div>

            <div className="equation-box">
              <div className="equation-title">4. Seguros Obrigatórios &amp; Parcela Total</div>
              <Formula
                tex={`P_t = A_t + J_t + \\underbrace{SD_t^{corr} \\cdot \\alpha_{MIP}(idade)}_{MIP} + \\underbrace{V_{im} \\cdot \\alpha_{DFI}}_{DFI} + T_{adm}`}
              />
              <div className="equation-note">
                MIP cresce por faixa etária sobre o saldo devedor; DFI (
                {formatPercent(config.dfiMonthlyPercent, 4)} a.m.) incide sobre o valor de avaliação
                do imóvel.
              </div>
            </div>

            <div className="equation-box">
              <div className="equation-title">5. Consórcio Imobiliário (INCC)</div>
              <Formula
                tex={`P_t = \\frac{C_t}{n} \\cdot \\left(1 + \\tau_{adm} + \\tau_{FR}\\right) + SD_t \\cdot \\sigma_{seg}`}
              />
              <div className="equation-note">
                Sem juros: carta C<sub>t</sub> corrigida pelo INCC (
                {formatPercent(config.inccAnnualPercent)} a.a.), acrescida de taxa de administração
                ({formatPercent(config.consortium.adminFeeTotalPercent, 1)}) e fundo de reserva (
                {formatPercent(config.consortium.reserveFundPercent, 1)}).
              </div>
            </div>

            <div className="equation-box">
              <div className="equation-title">6. SELIC, Custódia B3 &amp; IR Regressivo</div>
              <Formula
                tex={`R_{liq}(t) = \\sum_{j \\le t} \\left(B_j(t) - A_j\\right) \\cdot \\left(1 - \\tau_{IR}(\\Delta d_j)\\right)`}
              />
              <div className="equation-note">
                Cada aporte j possui prazo próprio em dias (Δd<sub>j</sub>): 22,5% (≤180d), 20%
                (181–360d), 17,5% (361–720d) e 15% (&gt;720d). Custódia B3 (0,20% a.a.) incide acima
                de R$ 10.000.
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
