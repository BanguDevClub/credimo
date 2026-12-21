import { AlertTriangle } from "lucide-react";
import type { CSSProperties } from "react";
import { formatBRL, formatMonthsAsYears, formatPercent } from "../engine/format";
import type { ModalityResult } from "../types/simulation";

interface ModalityCardsProps {
  modalities: readonly ModalityResult[];
  showDownPaymentInTotal: boolean;
  onSelectForTable: (id: string) => void;
}

export function ModalityCards({
  modalities,
  showDownPaymentInTotal,
  onSelectForTable,
}: ModalityCardsProps) {
  if (modalities.length === 0) return null;

  return (
    <section aria-label="Resumo comparativo das modalidades ativas">
      <div className="modality-strip">
        {modalities.map((m) => {
          const totalDisplay = m.totalPaid + (showDownPaymentInTotal ? m.downPaymentAmount : 0);
          const style = { "--series-color": m.colorHex } as CSSProperties;
          return (
            <article key={m.preset.id} className="card modality-card" style={style}>
              <div className="modality-card-head">
                <div style={{ minWidth: 0 }}>
                  <div className="modality-card-name">{m.preset.name}</div>
                  <div className="modality-card-inst">{m.preset.institution}</div>
                </div>
                <span
                  className={`badge ${
                    m.regime === "SFI"
                      ? "badge-danger"
                      : m.regime === "CONSÓRCIO"
                        ? "badge-neutral"
                        : "badge-accent"
                  }`}
                >
                  {m.regime}
                </span>
              </div>

              <div className="modality-stat-row">
                <span>{m.preset.kind === "consortium" ? "Indexador" : "Taxa + TR"}</span>
                <strong>
                  {m.preset.kind === "consortium"
                    ? "INCC"
                    : `${formatPercent(m.annualInterestPercent)} a.a.`}
                </strong>
              </div>
              <div className="modality-stat-row">
                <span>CET estimado</span>
                <strong>{formatPercent(m.estimatedCetAnnualPercent)} a.a.</strong>
              </div>
              <div className="modality-stat-row">
                <span>1ª parcela</span>
                <strong>{formatBRL(m.firstInstallment)}</strong>
              </div>
              <div className="modality-stat-row">
                <span>Última parcela</span>
                <strong>{formatBRL(m.lastInstallment)}</strong>
              </div>
              <div className="modality-stat-row">
                <span>Total pago</span>
                <strong>{formatBRL(totalDisplay)}</strong>
              </div>
              <div className="modality-stat-row">
                <span>Prazo efetivo</span>
                <strong>{formatMonthsAsYears(m.effectiveTermMonths)}</strong>
              </div>
              {m.totalFgtsAmortization > 0 ? (
                <div className="modality-stat-row">
                  <span style={{ color: "var(--warning)", fontWeight: 600 }}>FGTS utilizado</span>
                  <strong style={{ color: "var(--warning)" }}>
                    {formatBRL(m.totalFgtsAmortization)}
                  </strong>
                </div>
              ) : null}

              {m.warnings.length > 0 ? (
                <div className="modality-warning" title={m.warnings.join("\n")}>
                  <AlertTriangle
                    size={12}
                    style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }}
                  />
                  {m.warnings[0]}
                </div>
              ) : null}

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginTop: "auto", width: "100%", borderColor: "var(--border-subtle)" }}
                onClick={() => onSelectForTable(m.preset.id)}
              >
                Ver tabela mês a mês
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
