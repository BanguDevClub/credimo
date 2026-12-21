import { Download, FileImage, FileText, Search, TableProperties } from "lucide-react";
import { useMemo, useState } from "react";
import { buildExportMetadata, downloadTablePdf, downloadTablePng } from "../engine/exportTable";
import { downloadCsv, formatBRL, formatPercent } from "../engine/format";
import type { ModalityResult, SelicResult, SimulationConfig } from "../types/simulation";
import { CustomSelect, type SelectOption } from "./ui/CustomSelect";
import { SegmentedControl } from "./ui/SegmentedControl";

interface MonthlyTableProps {
  config: SimulationConfig;
  allModalities: readonly ModalityResult[];
  selicResult: SelicResult;
  selectedId: string;
  onChangeSelectedId: (id: string) => void;
  crossoverMonth: number | null;
}

type Granularity = "monthly" | "annual";
type RowLimit = "24" | "60" | "120" | "all";

interface UnifiedRow {
  period: number;
  label: string;
  isCrossover: boolean;
  col1: number;
  col2: number;
  col3: number;
  col4: number;
  col5: number;
  col6: number;
  col7: number;
  col8?: number;
}

export function MonthlyTable({
  config,
  allModalities,
  selicResult,
  selectedId,
  onChangeSelectedId,
  crossoverMonth,
}: MonthlyTableProps) {
  const [granularity, setGranularity] = useState<Granularity>("monthly");
  const [limit, setLimit] = useState<RowLimit>("60");
  const [query, setQuery] = useState("");
  const [pageOffset, setPageOffset] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const options: SelectOption[] = useMemo(() => {
    const list: SelectOption[] = allModalities.map((m) => ({
      value: m.preset.id,
      label: m.preset.name,
      description:
        m.preset.kind === "consortium"
          ? "Consórcio (INCC)"
          : `${formatPercent(m.annualInterestPercent)} a.a. + TR`,
      dotColor: m.colorHex,
    }));
    list.push({
      value: "selic",
      label: "SELIC — Rendimento & IR Regressivo",
      description: `Espelhando ${selicResult.referenceModalityName}`,
      dotColor: "#15803D",
    });
    return list;
  }, [allModalities, selicResult.referenceModalityName]);

  const isSelic = selectedId === "selic";
  const modality = isSelic
    ? undefined
    : (allModalities.find((m) => m.preset.id === selectedId) ?? allModalities[0]);
  const isConsortium = !isSelic && modality?.preset.kind === "consortium";

  const hasFgtsOrExtra =
    !isSelic &&
    !isConsortium &&
    ((modality?.totalFgtsAmortization ?? 0) > 0 || (modality?.totalExtraAmortization ?? 0) > 0);

  const headers = useMemo(() => {
    if (isSelic && selicResult.payInstallmentFromYield) {
      return [
        granularity === "monthly" ? "Mês" : "Ano",
        "Aporte",
        "Rend. Líq. Mês",
        selicResult.allowPrincipalDrawdown ? "Pago c/ SELIC" : "Pago c/ Rend.",
        "Falta (Bolso)",
        "IR Resgate",
        "Alíq. IR",
        "Saldo Líq.",
        "Rend. Líq. Acum.",
      ];
    }
    if (isSelic) {
      return [
        granularity === "monthly" ? "Mês" : "Ano",
        "Aporte",
        "Investido Acum.",
        "Rend. Bruto Mês",
        "Custódia B3",
        "IR Provisão",
        "Alíq. IR",
        "Rend. Líq. Mês",
        "Rend. Líq. Acum.",
      ];
    }
    if (isConsortium) {
      return [
        granularity === "monthly" ? "Mês" : "Ano",
        "Carta Atualizada",
        "Correção INCC",
        "Parcela Comum",
        "Taxa Adm.",
        "Fundo Reserva",
        "Seguro",
        "Parcela Total",
        "Saldo Devedor",
      ];
    }
    if (hasFgtsOrExtra) {
      return [
        granularity === "monthly" ? "Mês" : "Ano",
        "Saldo Inicial",
        "Amort. Regular",
        "Amort. Extra",
        "FGTS",
        "Juros",
        "Seguros + Adm",
        "Parcela",
        "Saldo Final",
      ];
    }
    return [
      granularity === "monthly" ? "Mês" : "Ano",
      "Saldo Inicial",
      "Correção TR",
      "Amortização",
      "Juros",
      "MIP + DFI",
      "Tarifa Adm.",
      "Parcela Total",
      "Saldo Final",
    ];
  }, [
    isSelic,
    isConsortium,
    hasFgtsOrExtra,
    granularity,
    selicResult.payInstallmentFromYield,
    selicResult.allowPrincipalDrawdown,
  ]);

  const allRows: UnifiedRow[] = useMemo(() => {
    if (isSelic) {
      if (granularity === "monthly") {
        if (selicResult.payInstallmentFromYield) {
          return selicResult.rows.map((r) => ({
            period: r.month,
            label: `Mês ${r.month}`,
            isCrossover: crossoverMonth === r.month,
            col1: r.contribution,
            col2: r.netMonthlyYield,
            col3: r.yieldUsedForInstallment,
            col4: r.outOfPocketInstallment,
            col5: r.realizedIrPaid,
            col6: r.effectiveIrRatePercent,
            col7: r.netBalance,
            col8: r.netCumulativeYield,
          }));
        }
        return selicResult.rows.map((r) => ({
          period: r.month,
          label: `Mês ${r.month}`,
          isCrossover: crossoverMonth === r.month,
          col1: r.contribution,
          col2: r.principalInvested,
          col3: r.grossMonthlyYield,
          col4: r.custodyFeeMonthly,
          col5: r.irProvision,
          col6: r.effectiveIrRatePercent,
          col7: r.netMonthlyYield,
          col8: r.netCumulativeYield,
        }));
      }
      const years = new Map<number, typeof selicResult.rows>();
      for (const r of selicResult.rows) {
        const group = years.get(r.year) ?? [];
        group.push(r);
        years.set(r.year, group);
      }
      return Array.from(years.entries()).map(([year, group]) => {
        const last = group[group.length - 1];
        if (selicResult.payInstallmentFromYield) {
          return {
            period: year,
            label: `Ano ${year}`,
            isCrossover: crossoverMonth !== null && Math.ceil(crossoverMonth / 12) === year,
            col1: group.reduce((s, r) => s + r.contribution, 0),
            col2: group.reduce((s, r) => s + r.netMonthlyYield, 0),
            col3: group.reduce((s, r) => s + r.yieldUsedForInstallment, 0),
            col4: group.reduce((s, r) => s + r.outOfPocketInstallment, 0),
            col5: group.reduce((s, r) => s + r.realizedIrPaid, 0),
            col6: last?.effectiveIrRatePercent ?? 0,
            col7: last?.netBalance ?? 0,
            col8: last?.netCumulativeYield ?? 0,
          };
        }
        return {
          period: year,
          label: `Ano ${year}`,
          isCrossover: crossoverMonth !== null && Math.ceil(crossoverMonth / 12) === year,
          col1: group.reduce((s, r) => s + r.contribution, 0),
          col2: last?.principalInvested ?? 0,
          col3: group.reduce((s, r) => s + r.grossMonthlyYield, 0),
          col4: group.reduce((s, r) => s + r.custodyFeeMonthly, 0),
          col5: last?.irProvision ?? 0,
          col6: last?.effectiveIrRatePercent ?? 0,
          col7: group.reduce((s, r) => s + r.netMonthlyYield, 0),
          col8: last?.netCumulativeYield ?? 0,
        };
      });
    }

    if (!modality) return [];

    if (granularity === "monthly") {
      if (hasFgtsOrExtra) {
        return modality.rows.map((r) => ({
          period: r.month,
          label: `Mês ${r.month}`,
          isCrossover: crossoverMonth === r.month,
          col1: r.openingBalance,
          col2: r.amortization,
          col3: r.extraAmortization,
          col4: r.fgtsAmortization,
          col5: r.interest,
          col6: r.mipInsurance + r.dfiInsurance + r.adminFee,
          col7: r.installment,
          col8: r.closingBalance,
        }));
      }
      return modality.rows.map((r) => ({
        period: r.month,
        label: `Mês ${r.month}`,
        isCrossover: crossoverMonth === r.month,
        col1: isConsortium ? (r.letterValue ?? 0) : r.openingBalance,
        col2: r.monetaryCorrection,
        col3: r.amortization + r.extraAmortization,
        col4: isConsortium ? r.adminFee : r.interest,
        col5: isConsortium ? r.reserveFund : r.mipInsurance + r.dfiInsurance,
        col6: isConsortium ? r.mipInsurance : r.adminFee,
        col7: r.installment,
        col8: r.closingBalance,
      }));
    }

    const years = new Map<number, typeof modality.rows>();
    for (const r of modality.rows) {
      const group = years.get(r.year) ?? [];
      group.push(r);
      years.set(r.year, group);
    }
    return Array.from(years.entries()).map(([year, group]) => {
      const first = group[0];
      const last = group[group.length - 1];
      if (hasFgtsOrExtra) {
        return {
          period: year,
          label: `Ano ${year}`,
          isCrossover: crossoverMonth !== null && Math.ceil(crossoverMonth / 12) === year,
          col1: first?.openingBalance ?? 0,
          col2: group.reduce((s, r) => s + r.amortization, 0),
          col3: group.reduce((s, r) => s + r.extraAmortization, 0),
          col4: group.reduce((s, r) => s + r.fgtsAmortization, 0),
          col5: group.reduce((s, r) => s + r.interest, 0),
          col6: group.reduce((s, r) => s + r.mipInsurance + r.dfiInsurance + r.adminFee, 0),
          col7: group.reduce((s, r) => s + r.installment, 0),
          col8: last?.closingBalance ?? 0,
        };
      }
      return {
        period: year,
        label: `Ano ${year}`,
        isCrossover: crossoverMonth !== null && Math.ceil(crossoverMonth / 12) === year,
        col1: isConsortium ? (last?.letterValue ?? 0) : (first?.openingBalance ?? 0),
        col2: group.reduce((s, r) => s + r.monetaryCorrection, 0),
        col3: group.reduce((s, r) => s + r.amortization + r.extraAmortization, 0),
        col4: group.reduce((s, r) => s + (isConsortium ? r.adminFee : r.interest), 0),
        col5: group.reduce(
          (s, r) => s + (isConsortium ? r.reserveFund : r.mipInsurance + r.dfiInsurance),
          0,
        ),
        col6: group.reduce((s, r) => s + (isConsortium ? r.mipInsurance : r.adminFee), 0),
        col7: group.reduce((s, r) => s + r.installment, 0),
        col8: last?.closingBalance ?? 0,
      };
    });
  }, [isSelic, isConsortium, hasFgtsOrExtra, modality, selicResult, granularity, crossoverMonth]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter((r) => String(r.period) === q || r.label.toLowerCase().includes(q));
  }, [allRows, query]);

  const pageSize = limit === "all" ? filteredRows.length : Number(limit);
  const safeOffset = Math.min(pageOffset, Math.max(0, filteredRows.length - pageSize));
  const displayedRows = filteredRows.slice(safeOffset, safeOffset + Math.max(1, pageSize));

  const jumpTo = (target: "start" | "mid" | "end" | "crossover") => {
    setQuery("");
    if (limit === "all") return;
    const size = Number(limit);
    if (target === "start") {
      setPageOffset(0);
    } else if (target === "mid") {
      setPageOffset(Math.max(0, Math.floor(allRows.length / 2 - size / 2)));
    } else if (target === "end") {
      setPageOffset(Math.max(0, allRows.length - size));
    } else if (target === "crossover" && crossoverMonth !== null) {
      const idx =
        granularity === "monthly" ? crossoverMonth - 1 : Math.ceil(crossoverMonth / 12) - 1;
      setPageOffset(Math.max(0, idx - Math.floor(size / 2)));
    }
  };

  const formatTableRowsForExport = (rows: readonly UnifiedRow[]) => {
    const highlightRowIndexes = new Set<number>();
    const formatted = rows.map((r, idx) => {
      if (r.isCrossover) highlightRowIndexes.add(idx);
      return [
        r.label,
        formatBRL(r.col1),
        formatBRL(r.col2),
        formatBRL(r.col3),
        formatBRL(r.col4),
        formatBRL(r.col5),
        isSelic ? formatPercent(r.col6, 1) : formatBRL(r.col6),
        formatBRL(r.col7),
        formatBRL(r.col8 ?? 0),
      ];
    });
    return { formatted, highlightRowIndexes };
  };

  const buildExportMeta = () => {
    const fileSlug = isSelic ? "selic" : (modality?.preset.id ?? "simulacao");
    const periodLabel = granularity === "monthly" ? "Mês a Mês" : "Ano a Ano";
    const title = isSelic
      ? `Credimo — SELIC (${periodLabel})`
      : `Credimo — ${modality?.preset.name ?? "Simulação"} (${periodLabel})`;
    const subtitle = isSelic
      ? `Evolução de aportes, custódia B3 e IR regressivo · Ref.: ${selicResult.referenceModalityName}`
      : `${modality?.preset.institution ?? ""} · ${modality?.effectiveTermMonths ?? 0} parcelas · ${formatPercent(modality?.annualInterestPercent ?? 0)} a.a.`;
    const dateStr = new Date().toLocaleDateString("pt-BR");
    return { fileSlug, title, subtitle, dateStr };
  };

  const handleExportCsv = () => {
    const { fileSlug } = buildExportMeta();
    const csvRows = allRows.map((r) => [
      r.label,
      r.col1.toFixed(2).replace(".", ","),
      r.col2.toFixed(2).replace(".", ","),
      r.col3.toFixed(2).replace(".", ","),
      r.col4.toFixed(2).replace(".", ","),
      r.col5.toFixed(2).replace(".", ","),
      isSelic ? formatPercent(r.col6, 2) : r.col6.toFixed(2).replace(".", ","),
      r.col7.toFixed(2).replace(".", ","),
      (r.col8 ?? 0).toFixed(2).replace(".", ","),
    ]);
    downloadCsv(`credimo-${fileSlug}-${granularity}.csv`, headers, csvRows);
    setExportStatus("CSV exportado.");
  };

  const handleExportPdf = () => {
    try {
      const { fileSlug, title, subtitle, dateStr } = buildExportMeta();
      const { formatted, highlightRowIndexes } = formatTableRowsForExport(filteredRows);
      const metadata = buildExportMetadata({ config, modality, selicResult, isSelic });
      downloadTablePdf({
        filename: `credimo-${fileSlug}-${granularity}.pdf`,
        title,
        subtitle,
        note: `Gerado em ${dateStr} · ${filteredRows.length} registros`,
        headers,
        rows: formatted,
        metadata,
        highlightRowIndexes,
      });
      setExportStatus("PDF exportado.");
    } catch {
      setExportStatus("Não foi possível gerar o PDF.");
    }
  };

  const handleExportPng = async () => {
    try {
      const { fileSlug, title, subtitle, dateStr } = buildExportMeta();
      const targetRows = filteredRows.length <= 120 ? filteredRows : displayedRows;
      const { formatted, highlightRowIndexes } = formatTableRowsForExport(targetRows);
      const metadata = buildExportMetadata({ config, modality, selicResult, isSelic });
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      await downloadTablePng({
        filename: `credimo-${fileSlug}-${granularity}.png`,
        title,
        subtitle,
        note:
          targetRows.length < filteredRows.length
            ? `Gerado em ${dateStr} · Exibindo ${targetRows.length} de ${filteredRows.length} registros (use PDF/CSV para série completa)`
            : `Gerado em ${dateStr} · ${targetRows.length} registros`,
        headers,
        rows: formatted,
        metadata,
        highlightRowIndexes,
        theme: isDark ? "dark" : "light",
      });
      setExportStatus("PNG exportado.");
    } catch {
      setExportStatus("Não foi possível gerar o PNG.");
    }
  };

  return (
    <section className="card" id="tabela-mensal" aria-label="Tabela detalhada mês a mês">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <TableProperties size={17} style={{ color: "var(--accent)" }} />
            Tabela Detalhada {granularity === "monthly" ? "Mês a Mês" : "Ano a Ano"}
          </h2>
          <p className="card-subtitle">
            {isSelic
              ? `Evolução de aportes, custódia B3 e IR regressivo lote a lote (${selicResult.rows.length} meses)`
              : `${modality?.preset.name ?? ""} · ${modality?.effectiveTermMonths ?? 0} parcelas`}
          </p>
        </div>

        <div className="table-controls">
          <div className="table-select-wrap">
            <CustomSelect
              ariaLabel="Selecionar linha para a tabela"
              compact
              value={isSelic ? "selic" : (modality?.preset.id ?? "selic")}
              options={options}
              onChange={(val) => {
                onChangeSelectedId(val);
                setPageOffset(0);
              }}
            />
          </div>

          <SegmentedControl
            ariaLabel="Granularidade da tabela"
            size="sm"
            value={granularity}
            onChange={(val) => {
              setGranularity(val);
              setPageOffset(0);
            }}
            options={[
              { value: "monthly", label: "Mensal" },
              { value: "annual", label: "Anual" },
            ]}
          />

          <fieldset className="table-export-group" aria-label="Exportar tabela">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
              aria-label="Exportar tabela em CSV"
            >
              <Download size={13} />
              <span>CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleExportPng()}
              aria-label="Exportar tabela em PNG"
            >
              <FileImage size={13} />
              <span>PNG</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportPdf}
              aria-label="Exportar tabela em PDF"
            >
              <FileText size={13} />
              <span>PDF</span>
            </button>
          </fieldset>
          {exportStatus ? (
            <span className="field-hint" role="status" style={{ fontWeight: 600 }}>
              {exportStatus}
            </span>
          ) : null}
        </div>
      </div>

      <div className="table-subbar">
        <div className="table-subbar-left">
          <div className="input-shell is-compact table-search-wrap">
            <Search size={13} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
            <input
              type="text"
              className="input-native"
              placeholder={granularity === "monthly" ? "Buscar mês..." : "Buscar ano..."}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPageOffset(0);
              }}
            />
          </div>

          <div className="chip-group">
            <button type="button" className="chip" onClick={() => jumpTo("start")}>
              Início
            </button>
            <button type="button" className="chip" onClick={() => jumpTo("mid")}>
              Meio
            </button>
            {crossoverMonth !== null ? (
              <button
                type="button"
                className="chip chip-selic"
                aria-pressed="true"
                onClick={() => jumpTo("crossover")}
              >
                Cruzamento ({crossoverMonth}m)
              </button>
            ) : null}
            <button type="button" className="chip" onClick={() => jumpTo("end")}>
              Fim
            </button>
          </div>
        </div>

        <SegmentedControl
          ariaLabel="Linhas por página"
          size="sm"
          value={limit}
          onChange={(val) => {
            setLimit(val);
            setPageOffset(0);
          }}
          options={[
            { value: "24", label: "24" },
            { value: "60", label: "60" },
            { value: "120", label: "120" },
            { value: "all", label: "Todas" },
          ]}
        />
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayedRows.map((row) => (
              <tr
                key={row.period}
                className={row.isCrossover ? "row-crossover" : undefined}
                title={
                  row.isCrossover
                    ? "Ponto de cruzamento: rendimento mensal líquido da SELIC ≥ parcela de referência"
                    : undefined
                }
              >
                <td className="col-label">
                  {row.label}
                  {row.isCrossover ? (
                    <span
                      className="badge badge-selic"
                      style={{ marginLeft: "0.4rem", height: 16, fontSize: "0.62rem" }}
                    >
                      SELIC ≥
                    </span>
                  ) : null}
                </td>
                <td>{formatBRL(row.col1)}</td>
                <td>{formatBRL(row.col2)}</td>
                <td>{formatBRL(row.col3)}</td>
                <td>{formatBRL(row.col4)}</td>
                <td>{formatBRL(row.col5)}</td>
                <td>{isSelic ? formatPercent(row.col6, 1) : formatBRL(row.col6)}</td>
                <td
                  style={{
                    fontWeight: 700,
                    color: isSelic ? "var(--selic)" : "var(--text-primary)",
                  }}
                >
                  {formatBRL(row.col7)}
                </td>
                <td style={{ fontWeight: 700 }}>{formatBRL(row.col8 ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-footer">
        <span>
          Exibindo <strong>{displayedRows.length}</strong> de <strong>{filteredRows.length}</strong>{" "}
          registros
        </span>
        {limit !== "all" && filteredRows.length > Number(limit) ? (
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={safeOffset === 0}
              onClick={() => setPageOffset(Math.max(0, safeOffset - Number(limit)))}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={safeOffset + Number(limit) >= filteredRows.length}
              onClick={() =>
                setPageOffset(
                  Math.min(filteredRows.length - Number(limit), safeOffset + Number(limit)),
                )
              }
            >
              Próxima
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
