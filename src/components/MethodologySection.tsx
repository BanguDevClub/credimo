import { BookOpen, ExternalLink, ShieldAlert, Sigma } from "lucide-react";
import { credimoData, MIP_BANDS, SOURCES } from "../lib/data.ts";
import { formatPct } from "../lib/format.ts";
import { MathFormula } from "./ui/MathFormula.tsx";
import { Badge, Card, SectionHeading } from "./ui/primitives.tsx";

export function MethodologySection() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Fórmulas KaTeX */}
      <Card className="p-4 sm:p-5 flex flex-col gap-4 lg:col-span-7">
        <SectionHeading
          icon={<Sigma className="h-4 w-4" />}
          title="Metodologia e Equações Financeiras"
          description="Modelagem matemática aplicada em todas as modalidades do simulador (renderizada com KaTeX)."
        />

        <div className="flex flex-col gap-4 text-sm text-[var(--text-secondary)]">
          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              1. Atualização do saldo pela TR e taxa mensal
            </h3>
            <MathFormula
              tex={String.raw`i_m = \frac{j_{\text{nom}}}{12}, \qquad tr_m = (1 + tr_{\text{a.a.}})^{1/12} - 1, \qquad S_t^{\text{corr}} = S_{t-1} \cdot (1 + tr_m)`}
            />
          </div>

          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              2. Sistema de Amortização Constante (SAC)
            </h3>
            <MathFormula
              tex={String.raw`A_t = \frac{S_t^{\text{corr}}}{n - t + 1}, \qquad J_t = S_t^{\text{corr}} \cdot i_m, \qquad P_t = A_t + J_t + \text{MIP}_t + \text{DFI} + \text{TA}`}
            />
          </div>

          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              3. Sistema Francês (Tabela Price)
            </h3>
            <MathFormula
              tex={String.raw`\text{PMT}_t = S_t^{\text{corr}} \cdot \frac{i_m}{1 - (1 + i_m)^{-(n - t + 1)}}, \qquad A_t = \text{PMT}_t - S_t^{\text{corr}} \cdot i_m`}
            />
          </div>

          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              4. Consórcio Imobiliário com INCC e Seguro Prestamista
            </h3>
            <MathFormula
              tex={String.raw`C_k = C_{k-1} \cdot (1 + \text{INCC}_{\text{a.a.}}), \qquad P_t = \frac{S_t^{\text{rest}}}{n - t + 1} + S_t^{\text{rest}} \cdot s_{\text{prest}}`}
            />
            <p className="mt-1.5 text-xs text-[var(--text-muted)] leading-relaxed">
              O saldo do consórcio combina Fundo Comum (100%), Taxa de Administração e Fundo de
              Reserva. No mês de aniversário anual do grupo, o saldo restante e a carta são
              atualizados pelo INCC projetado.
            </p>
          </div>

          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              5. Custo Efetivo Total (CET) aproximado por TIR
            </h3>
            <MathFormula
              tex={String.raw`\sum_{t=1}^{n} \frac{D_t}{(1 + r_{\text{TIR}})^t} = S_0 - T_{\text{aval}}, \qquad \text{CET}_{\text{a.a.}} = (1 + r_{\text{TIR}})^{12} - 1`}
            />
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              6. Rendimento composto na taxa SELIC (aporte mensal)
            </h3>
            <MathFormula
              tex={String.raw`r_m = (1 + r_{\text{SELIC}})^{1/12} - 1, \qquad B_t = B_{t-1} \cdot (1 + r_m) + A, \qquad R_t^{\text{líq}} = \left(B_{t-1} \cdot r_m\right) \cdot (1 - \text{IR})`}
            />
          </div>
        </div>
      </Card>

      {/* Tabela MIP + Fontes */}
      <div className="flex flex-col gap-5 lg:col-span-5">
        <Card className="p-4 sm:p-5 flex flex-col gap-3">
          <SectionHeading
            icon={<ShieldAlert className="h-4 w-4" />}
            title="Tabela Referencial de Seguro MIP"
            description={credimoData.insurancesAndFees.mipNotes}
          />
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-xs">
              <thead className="bg-[var(--surface-muted)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2 text-left font-bold">Faixa etária</th>
                  <th className="px-3 py-2 text-right font-bold">Alíquota mensal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-numeric">
                {MIP_BANDS.map((band) => (
                  <tr key={band.label}>
                    <td className="px-3 py-2 font-sans font-medium text-[var(--text-primary)]">
                      {band.label}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--text-secondary)]">
                      {formatPct(band.monthlyRate, 3)} a.m.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            <strong>DFI padrão:</strong>{" "}
            {formatPct(credimoData.insurancesAndFees.dfi.defaultMonthlyRate, 3)} a.m. sobre o valor
            do imóvel. <strong>Tarifa SFH (TA):</strong> até R$ 25,00/mês.
          </p>
        </Card>

        <Card className="p-4 sm:p-5 flex flex-col gap-3">
          <SectionHeading
            icon={<BookOpen className="h-4 w-4" />}
            title="Fontes e Referências"
            description="Todos os parâmetros estão consolidados em src/data/credimo-data.json."
          />
          <ul className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
            {SOURCES.map((source) => (
              <li
                key={source.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 p-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1 leading-snug"
                  >
                    {source.title}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>
                <div className="mt-1 flex items-center gap-2 flex-wrap">
                  <Badge tone="neutral">{source.publisher}</Badge>
                  <span className="text-[10px] font-medium text-[var(--text-muted)] font-numeric">
                    Acesso: {source.accessedAt}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)] leading-snug">
                  {source.notes}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
