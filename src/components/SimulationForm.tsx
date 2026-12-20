import { Building2, ChevronDown, PiggyBank, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import {
  CITY_SIZE_OPTIONS,
  CONSORTIUMS,
  credimoData,
  REGION_OPTIONS,
  SELIC_DATA,
} from "../lib/data.ts";
import { formatBRL, formatMonthsAsYears, formatPct } from "../lib/format.ts";
import type {
  AmortizationSystem,
  CityCapKey,
  PropertyType,
  RegionKey,
  SimulationInput,
  SimulationResult,
} from "../types/simulation.ts";
import { NumberField, SegmentedControl, Select, SliderField, Switch } from "./ui/inputs.tsx";
import { Badge, Card } from "./ui/primitives.tsx";

interface SimulationFormProps {
  input: SimulationInput;
  results: SimulationResult[];
  onChange: <K extends keyof SimulationInput>(key: K, value: SimulationInput[K]) => void;
  onPatch: (patch: Partial<SimulationInput>) => void;
}

export function SimulationForm({ input, results, onChange, onPatch }: SimulationFormProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selicOpen, setSelicOpen] = useState(true);
  const [consortiumOpen, setConsortiumOpen] = useState(false);
  const [feesOpen, setFeesOpen] = useState(false);

  const downPct = input.propertyValue > 0 ? (input.downPayment / input.propertyValue) * 100 : 0;
  const maxTermByAge = Math.max(
    60,
    Math.min(420, Math.floor((credimoData.sfh.maxAgePlusTermYears - input.age) * 12)),
  );

  const consortiumOptions = CONSORTIUMS.map((c) => ({
    value: c.id,
    label: c.shortLabel,
    description: `Adm ${formatPct(c.adminFeeTotal, 1)} · FR ${formatPct(c.reserveFundTotal, 1)} · até ${c.maxTermMonths}m`,
  }));

  const regionOptions = REGION_OPTIONS.map((r) => ({
    value: r.value,
    label: r.label,
    description: `Subsídio máx. F1: ${formatBRL(r.maxSubsidy)}`,
  }));

  const cityOptions = CITY_SIZE_OPTIONS.map((c) => ({
    value: c.value,
    label: c.label,
    description: `Teto F1/F2: ${formatBRL(c.capFaixa1e2)}`,
  }));

  return (
    <aside aria-label="Parâmetros da simulação" className="flex flex-col gap-4">
      <Card className="p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[var(--text-primary)] tracking-tight">
              Dados do Imóvel e Perfil
            </h2>
          </div>
          <Badge tone="neutral">{input.amortizationSystem}</Badge>
        </div>

        {/* Sistema de amortização */}
        <SegmentedControl<AmortizationSystem>
          ariaLabel="Sistema de amortização"
          value={input.amortizationSystem}
          onChange={(val) => onChange("amortizationSystem", val)}
          options={[
            { value: "SAC", label: "SAC (decrescente)" },
            { value: "PRICE", label: "Price (fixa)" },
          ]}
          fullWidth
        />

        {/* Valor do imóvel */}
        <div className="flex flex-col gap-2">
          <NumberField
            label="Valor do imóvel"
            value={input.propertyValue}
            onChange={(val) => {
              const ratio = input.propertyValue > 0 ? input.downPayment / input.propertyValue : 0.2;
              onPatch({
                propertyValue: val,
                downPayment: Math.round(Math.min(val, val * Math.max(0, Math.min(0.95, ratio)))),
              });
            }}
            min={50000}
            max={10000000}
            step={10000}
            prefix="R$"
            showSteppers
          />
          <SliderField
            value={Math.min(input.propertyValue, 1500000)}
            min={100000}
            max={1500000}
            step={10000}
            onChange={(val) => {
              const ratio = input.propertyValue > 0 ? input.downPayment / input.propertyValue : 0.2;
              onPatch({
                propertyValue: val,
                downPayment: Math.round(Math.min(val, val * Math.max(0, Math.min(0.95, ratio)))),
              });
            }}
            minLabel="R$ 100 mil"
            maxLabel="R$ 1,5 mi+"
          />
        </div>

        {/* Entrada */}
        <div className="flex flex-col gap-2">
          <NumberField
            label="Entrada (recursos próprios)"
            value={input.downPayment}
            onChange={(val) => onChange("downPayment", Math.min(input.propertyValue, val))}
            min={0}
            max={input.propertyValue}
            step={5000}
            prefix="R$"
            hint={`${downPct.toFixed(1).replace(".", ",")}%`}
          />
          <SliderField
            value={downPct}
            min={0}
            max={80}
            step={1}
            onChange={(pct) =>
              onChange("downPayment", Math.round((input.propertyValue * pct) / 100))
            }
            minLabel="0%"
            maxLabel="80%"
          />
        </div>

        {/* FGTS na entrada */}
        <NumberField
          label="Usar saldo do FGTS na entrada"
          value={input.fgtsDownPayment}
          onChange={(val) => onChange("fgtsDownPayment", Math.min(input.propertyValue, val))}
          min={0}
          max={input.propertyValue}
          step={5000}
          prefix="R$"
          hint="apenas SFH"
        />

        {/* Renda familiar */}
        <NumberField
          label="Renda bruta familiar mensal"
          value={input.familyIncome}
          onChange={(val) => onChange("familyIncome", val)}
          min={1000}
          max={250000}
          step={500}
          prefix="R$"
          showSteppers
        />

        {/* Prazo e Idade */}
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Prazo"
            value={input.termMonths}
            onChange={(val) => onChange("termMonths", val)}
            min={60}
            max={420}
            step={12}
            suffix="meses"
            hint={formatMonthsAsYears(input.termMonths)}
          />
          <NumberField
            label="Idade (mais velho)"
            value={input.age}
            onChange={(val) => onChange("age", val)}
            min={18}
            max={75}
            step={1}
            suffix="anos"
            hint={`máx. ${formatMonthsAsYears(maxTermByAge)}`}
          />
        </div>

        {/* Tipo do imóvel */}
        <SegmentedControl<PropertyType>
          ariaLabel="Tipo do imóvel"
          value={input.propertyType}
          onChange={(val) => onChange("propertyType", val)}
          options={[
            { value: "new", label: "Novo / Planta" },
            { value: "used", label: "Usado" },
          ]}
          fullWidth
          size="sm"
        />

        {/* Região e Porte */}
        <div className="flex flex-col gap-3">
          <Select<RegionKey>
            label="Região (regras MCMV)"
            value={input.region}
            options={regionOptions}
            onChange={(val) => onChange("region", val)}
          />
          <Select<CityCapKey>
            label="Porte do município (teto F1/F2)"
            value={input.citySize}
            options={cityOptions}
            onChange={(val) => onChange("citySize", val)}
          />
        </div>

        <div className="flex flex-col gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
          <Switch
            label="Cotista do FGTS (3+ anos CLT)"
            description="Reduz juros do MCMV e habilita o Pró-Cotista."
            checked={input.isCotista}
            onChange={(v) => onChange("isCotista", v)}
          />
          <Switch
            label="1º imóvel residencial (SFH)"
            description="Aplica desconto legal de 50% no registro em cartório."
            checked={input.firstPropertySfh}
            onChange={(v) => onChange("firstPropertySfh", v)}
          />
        </div>
      </Card>

      {/* Aporte e rendimento SELIC */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setSelicOpen((o) => !o)}
          aria-expanded={selicOpen}
          className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left cursor-pointer hover:bg-[var(--surface-muted)]/60 transition-colors"
        >
          <div className="flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-[var(--accent-success)]" />
            <span className="text-sm font-bold text-[var(--text-primary)]">
              Aporte na Taxa SELIC
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
              selicOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {selicOpen && (
          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] p-4">
            <Switch
              label="Simular rendimento na SELIC"
              description={`Compara quanto rende por mês e no total em ${formatMonthsAsYears(input.termMonths)}.`}
              checked={input.selicEnabled}
              onChange={(v) => onChange("selicEnabled", v)}
            />
            {input.selicEnabled && (
              <>
                <NumberField
                  label="Aporte inicial na SELIC"
                  value={input.selicInitialAmount}
                  onChange={(v) => onChange("selicInitialAmount", v)}
                  min={0}
                  max={10000000}
                  step={5000}
                  prefix="R$"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChange("selicInitialAmount", input.downPayment)}
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    Usar entrada
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange("selicInitialAmount", input.downPayment + input.fgtsDownPayment)
                    }
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    Entrada + FGTS
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange("selicInitialAmount", 0)}
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    Zerar
                  </button>
                </div>
                <NumberField
                  label="Aporte mensal na SELIC"
                  value={input.selicMonthlyContribution}
                  onChange={(v) => onChange("selicMonthlyContribution", v)}
                  min={0}
                  max={500000}
                  step={250}
                  prefix="R$"
                  showSteppers
                />
                <NumberField
                  label="Taxa SELIC (% a.a.)"
                  value={Number((input.selicAnnualRate * 100).toFixed(2))}
                  onChange={(v) => onChange("selicAnnualRate", v / 100)}
                  min={0}
                  max={30}
                  step={0.25}
                  suffix="% a.a."
                  decimals={2}
                  hint={`Atual: ${formatPct(SELIC_DATA.defaultAnnualRate)}`}
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "10,5%", value: 0.105 },
                    { label: "12,0%", value: 0.12 },
                    { label: "13,75% (Dez/26)", value: SELIC_DATA.defaultAnnualRate },
                    { label: "15,0%", value: 0.15 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onChange("selicAnnualRate", preset.value)}
                      className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <Switch
                  label="Descontar IR regressivo"
                  description="Aplica alíquota oficial de renda fixa sobre o rendimento."
                  checked={input.selicApplyIr}
                  onChange={(v) => onChange("selicApplyIr", v)}
                />
                <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <Switch
                    label="Abater parcela no aporte da SELIC"
                    description="Aporte efetivo = máx(0, aporte mensal − parcela do mês)."
                    checked={input.selicDeductInstallment}
                    onChange={(v) => onChange("selicDeductInstallment", v)}
                  />
                  {input.selicDeductInstallment && (
                    <>
                      <Select
                        label="Modalidade da parcela a abater"
                        value={input.selicDeductModalityId}
                        options={[
                          {
                            value: "__lowest__",
                            label: "Menor 1ª parcela elegível",
                            description: "Seleciona automaticamente a opção mais leve no início.",
                          },
                          ...results
                            .filter((r) => r.eligible)
                            .map((r) => ({
                              value: r.id,
                              label: r.shortLabel,
                              description: `1ª parcela: ${formatBRL(r.firstInstallment)}`,
                            })),
                        ]}
                        onChange={(v) => onChange("selicDeductModalityId", v)}
                      />
                      <Switch
                        label="Permitir saque se parcela > aporte"
                        description="Se desativado, o aporte do mês apenas zera sem sacar do saldo."
                        checked={input.selicAllowWithdrawal}
                        onChange={(v) => onChange("selicAllowWithdrawal", v)}
                      />
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </Card>

      {/* Filtros avançados: Indexadores TR & INCC + Amortização extra */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((o) => !o)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left cursor-pointer hover:bg-[var(--surface-muted)]/60 transition-colors"
        >
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent-primary)]" />
            <span className="text-sm font-bold text-[var(--text-primary)]">
              Indexadores (TR / INCC) e Extras
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
              advancedOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {advancedOpen && (
          <div className="flex flex-col gap-4 border-t border-[var(--border-subtle)] p-4">
            <div className="flex flex-col gap-2">
              <Switch
                label="Incluir correção da TR"
                description="Corrige mensalmente o saldo devedor no financiamento."
                checked={input.applyTr}
                onChange={(v) => onChange("applyTr", v)}
              />
              {input.applyTr && (
                <div className="flex flex-col gap-2 pl-1">
                  <NumberField
                    label="TR projetada (% a.a.)"
                    value={Number((input.trAnnualRate * 100).toFixed(2))}
                    onChange={(v) => onChange("trAnnualRate", v / 100)}
                    min={0}
                    max={10}
                    step={0.1}
                    suffix="% a.a."
                    decimals={2}
                    hint="2026: ~1,95%"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "0%", value: 0 },
                      { label: "1,95% (2026)", value: 0.0195 },
                      { label: "3,0%", value: 0.03 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onChange("trAnnualRate", preset.value)}
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
              <NumberField
                label="INCC projetado (% a.a.)"
                value={Number((input.inccAnnualRate * 100).toFixed(2))}
                onChange={(v) => onChange("inccAnnualRate", v / 100)}
                min={0}
                max={20}
                step={0.25}
                suffix="% a.a."
                decimals={2}
                hint="12m: ~6,77%"
              />
              <Switch
                label="Aplicar INCC no consórcio"
                description="Reajusta anualmente a carta e as parcelas."
                checked={input.applyInccConsortium}
                onChange={(v) => onChange("applyInccConsortium", v)}
              />
              <Switch
                label="INCC na fase de obra (na planta)"
                description={
                  input.propertyType === "new"
                    ? "Corrige o saldo devedor antes da entrega das chaves."
                    : "Disponível apenas para imóvel Novo / Planta."
                }
                checked={input.applyInccConstruction}
                disabled={input.propertyType !== "new"}
                onChange={(v) => onChange("applyInccConstruction", v)}
              />
              {input.propertyType === "new" && input.applyInccConstruction && (
                <NumberField
                  label="Meses até entrega das chaves"
                  value={input.constructionMonths}
                  onChange={(v) => onChange("constructionMonths", v)}
                  min={0}
                  max={48}
                  step={3}
                  suffix="meses"
                  showSteppers
                />
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3">
              <NumberField
                label="Amortização extra mensal"
                value={input.extraMonthlyAmortization}
                onChange={(v) => onChange("extraMonthlyAmortization", v)}
                min={0}
                max={50000}
                step={200}
                prefix="R$"
                hint="reduz prazo"
              />
              <NumberField
                label="FGTS a cada 24 meses"
                value={input.fgtsBiennialAmortization}
                onChange={(v) => onChange("fgtsBiennialAmortization", v)}
                min={0}
                max={200000}
                step={1000}
                prefix="R$"
                hint="SFH"
              />
              <Switch
                label="Incluir minha taxa personalizada"
                description="Adiciona uma linha extra com taxa própria para comparar."
                checked={input.includeCustomBank}
                onChange={(v) => onChange("includeCustomBank", v)}
              />
              {input.includeCustomBank && (
                <NumberField
                  label="Taxa personalizada (% a.a.)"
                  value={Number((input.customBankRateAnnual * 100).toFixed(2))}
                  onChange={(v) => onChange("customBankRateAnnual", v / 100)}
                  min={0}
                  max={30}
                  step={0.1}
                  suffix="% a.a."
                  decimals={2}
                />
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Consórcio */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setConsortiumOpen((o) => !o)}
          aria-expanded={consortiumOpen}
          className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left cursor-pointer hover:bg-[var(--surface-muted)]/60 transition-colors"
        >
          <span className="text-sm font-bold text-[var(--text-primary)]">
            Configurar Consórcio Imobiliário
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
              consortiumOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {consortiumOpen && (
          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] p-4">
            <Select
              label="Administradora de referência"
              value={input.consortiumId}
              options={consortiumOptions}
              onChange={(v) => onChange("consortiumId", v)}
            />
            <NumberField
              label="Prazo do grupo"
              value={input.consortiumTermMonths}
              onChange={(v) => onChange("consortiumTermMonths", v)}
              min={60}
              max={240}
              step={10}
              suffix="meses"
              hint={formatMonthsAsYears(input.consortiumTermMonths)}
            />
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="Lance (%)"
                value={Number((input.consortiumBidPct * 100).toFixed(0))}
                onChange={(v) => onChange("consortiumBidPct", v / 100)}
                min={0}
                max={60}
                step={5}
                suffix="%"
              />
              <NumberField
                label="Mês contempl."
                value={input.consortiumContemplationMonth}
                onChange={(v) => onChange("consortiumContemplationMonth", v)}
                min={1}
                max={240}
                step={6}
                suffix="mês"
              />
            </div>
          </div>
        )}
      </Card>

      {/* Seguros e tarifas */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setFeesOpen((o) => !o)}
          aria-expanded={feesOpen}
          className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left cursor-pointer hover:bg-[var(--surface-muted)]/60 transition-colors"
        >
          <span className="text-sm font-bold text-[var(--text-primary)]">
            Seguros, Tarifas e Cartório
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
              feesOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {feesOpen && (
          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] p-4">
            <Switch
              label="Seguro MIP / Prestamista"
              description="Varia por faixa etária sobre o saldo devedor."
              checked={input.includeMip}
              onChange={(v) => onChange("includeMip", v)}
            />
            <Switch
              label="Seguro DFI (Danos Físicos)"
              description="Incide sobre o valor de avaliação do imóvel."
              checked={input.includeDfi}
              onChange={(v) => onChange("includeDfi", v)}
            />
            <Switch
              label="Tarifa de administração mensal (TA)"
              description="Limitada a R$ 25/mês no SFH."
              checked={input.includeAdminFee}
              onChange={(v) => onChange("includeAdminFee", v)}
            />
            <Switch
              label="Custos iniciais (ITBI, avaliação, cartório)"
              description="Inclui escritura no consórcio (dispensada em banco)."
              checked={input.includeAcquisitionCosts}
              onChange={(v) => onChange("includeAcquisitionCosts", v)}
            />
            <Switch
              label="Somar entrada e taxas no total"
              description="Exibe desembolso total completo ou só as parcelas."
              checked={input.includeDownPaymentInTotal}
              onChange={(v) => onChange("includeDownPaymentInTotal", v)}
            />
            {input.includeAcquisitionCosts && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <NumberField
                  label="ITBI (%)"
                  value={Number((input.itbiRate * 100).toFixed(2))}
                  onChange={(v) => onChange("itbiRate", v / 100)}
                  min={0}
                  max={6}
                  step={0.25}
                  suffix="%"
                  decimals={2}
                />
                <NumberField
                  label="Registro (%)"
                  value={Number((input.registryRate * 100).toFixed(2))}
                  onChange={(v) => onChange("registryRate", v / 100)}
                  min={0}
                  max={3}
                  step={0.1}
                  suffix="%"
                  decimals={2}
                />
              </div>
            )}
          </div>
        )}
      </Card>
    </aside>
  );
}
