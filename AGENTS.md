# AGENTS.md — Guia de Contexto e Diretrizes do Credimo

Este documento orienta agentes de IA e contribuidores humanos que atuam no repositório [BanguDevClub/credimo](https://github.com/BanguDevClub/credimo).

## 1. Contexto do Projeto

O **Credimo** é uma aplicação web client-side (SPA em React + TypeScript + Vite) para simulação e comparação de crédito imobiliário no Brasil e investimento em SELIC:

- **Modalidades:** MCMV (Faixas 1 a 4), Pró-Cotista FGTS, Financiamento Bancário (Caixa, BB, Santander, Itaú, Bradesco) e Consórcio Imobiliário.
- **Encargos e indexadores:** TR, INCC, seguros obrigatórios (MIP por faixa etária e DFI), tarifas administrativas mensais, avaliação de engenharia, TAC opcional e custódia B3.
- **Investimento comparativo:** Simulador Tesouro Selic / CDI com **IR regressivo calculado lote a lote** (22,5% → 20% → 17,5% → 15%), exibido no mesmo gráfico (rendimento líquido total e mensal) e na tabela mês a mês.
- **Idioma da interface e documentação:** Português do Brasil (`pt-BR`).

## 2. Arquitetura e Fonte Única de Verdade

```text
src/
  data/
    credimo-data.json        # Fonte única de constantes, presets, faixas MIP/IR e URLs de fontes
  types/
    simulation.ts            # Contratos de tipos TypeScript (strict + noUncheckedIndexedAccess)
  engine/
    rates.ts                 # Conversão nominal/efetiva, PMT Price, MIP, IR e bisseção de CET
    financing.ts             # Motores SAC, Price e Consórcio (INCC + lances)
    selic.ts                 # Simulação SELIC lote a lote com custódia B3 e IR regressivo
    format.ts                # Formatadores Intl pt-BR e exportação CSV
    __tests__/engine.test.ts # Testes unitários matemáticos (Vitest)
  components/
    ui/                      # Primitivos estilizados do design system (Input, Select, Slider, Switch, etc.)
    HeaderBar.tsx            # Cabeçalho com fita macroeconômica, tema e link do repositório
    KpiStrip.tsx             # 4 cartões executivos de resumo
    MainChart.tsx            # Gráfico Recharts (Total, Parcela, Composição) + filtros e recortes
    ModalityCards.tsx        # Cards horizontais comparativos com alertas SFH/SFI/renda
    EquationsPanel.tsx       # Equações financeiras em KaTeX
    MonthlyTable.tsx         # Tabela mês a mês / anual com busca, paginação e CSV
    SettingsSidebar.tsx      # Painel lateral direito com 5 abas
    SourcesFooter.tsx        # Lista de fontes e aviso legal
  styles/
    tokens.css               # Design tokens (tema claro/escuro de alto contraste)
    base.css                 # Reset, scrollbar customizada e integração KaTeX
    components.css           # Estilização dos primitivos nativos e tabela
    layout.css               # Grid responsivo, cabeçalho, sidebar e breakpoints
```

### Regras Invioláveis

1. **Nunca duplique constantes financeiras em componentes.** Toda taxa padrão, teto, faixa etária MIP, alíquota de IR, prazo médio ou URL de fonte deve viver exclusivamente em `src/data/credimo-data.json` com `sourceIds` válidos.
2. **Motor financeiro puro e testável.** Os arquivos em `src/engine/` não devem importar React, DOM ou estado de UI (exceto `downloadCsv` em `format.ts`). Qualquer mudança matemática exige atualização e execução de testes em `src/engine/__tests__/`.
3. **Sem componentes nativos crus sem estilo.** Use os primitivos em `src/components/ui/` (`NumberInput`, `RangeSlider`, `CustomSelect`, `Switch`, `Checkbox`, `SegmentedControl`, `Formula`).
4. **Acessibilidade e contraste.** Mantenha contraste WCAG AA+ (mín. 4,5:1 para texto secundário e ≥ 7:1 para texto principal) tanto no tema claro quanto em `[data-theme="dark"]`, com `aria-label`, `role`, navegação por teclado e anel `:focus-visible`.

## 3. Qualidade de Código

- **Biome.js 2.x (`biome.json`)** é a ferramenta única para lint, formatação (2 espaços, aspas duplas, `lineWidth: 100`) e organização de imports.
- **TypeScript estrito (`tsconfig.json`):** `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noUncheckedIndexedAccess: true`, `noFallthroughCasesInSwitch: true`.
- **Proibições:** sem `any` (`suspicious.noExplicitAny: "error"`), sem imports/variáveis não utilizados e sem suprimir avisos sem justificativa técnica em comentário.
- **Fluxo obrigatório antes de finalizar alterações:**

```bash
npm run validate
```

O comando executa sequencialmente: `biome check .` → `tsc --noEmit` → `vitest run` → `vite build`.

- **Outros comandos QoL:** `npm run lint`, `npm run lint:fix`, `npm run format`, `npm run format:check`, `npm run check:fix`, `npm run typecheck`, `npm test`, `npm run clean`, `npm run reinstall`.
- **Mensagens e UX:** sempre formate moeda/porcentagem em `pt-BR` usando `src/engine/format.ts` e aplique a classe `.tabular` (`font-variant-numeric: tabular-nums`) em todos os números alinhados.

## 4. Performance

- **Memoização de cálculos pesados:** `simulateAllModalities` (até ~11 × 420 meses) e `simulateSelic` (cálculo lote a lote até 420 meses) devem permanecer dentro de `useMemo` em `App.tsx`, e séries derivadas em `useMemo` em `MainChart.tsx` e `MonthlyTable.tsx`.
- **Recharts sem animações bloqueantes:** mantenha `isAnimationActive={false}` nas séries de tempo para que arrastar sliders (imóvel, entrada, prazo, taxa) atualize a 60 fps sem engasgos ou atraso visual.
- **Agrupamento e paginação:** preserve o agrupamento anual opcional no gráfico (`groupByYear`) e a paginação na tabela mensal (24/60/120/Todas) para evitar montar milhares de nós DOM simultâneos durante edição de parâmetros.
- **KaTeX memoizado:** o componente `Formula` usa `katex.renderToString` envolvido em `useMemo` para evitar reparse de LaTeX quando outros estados mudam.
- **CSS nativo em camadas (`@layer`):** evita overhead de runtime CSS-in-JS e mantém transições baseadas apenas em propriedades compostas (`transform`, `opacity`, `background-color`, `border-color`).
- **Complexidade numérica:** evite alocações de strings/objetos `Intl.NumberFormat` dentro de loops. Reutilize instâncias globais em `format.ts` (como já ocorre com `brlFormatter`).

## 5. Otimização de Build Time

- **Vite 8 (Rolldown + Oxc):** o build de produção aproveita bundling e transformação nativos em Rust/Oxc, mantendo tempos de build sub-segundo/poucos segundos.
- **Code splitting explícito (`vite.config.ts`):** `rolldownOptions.output.manualChunks` separa dependências estáveis para melhorar cache de navegador e compilação incremental:
  - `vendor-react` (`react`, `react-dom`, `scheduler`)
  - `vendor-charts` (`recharts`, `d3-*`)
  - `vendor-math` (`katex`)
  - `vendor-icons` (`lucide-react`)
- **TypeScript 7 nativo (`tsc --noEmit`):** desacoplado do bundler Vite, executando checagem de tipos paralela e muito rápida antes da geração do bundle.
- **Biome.js em Rust:** `biome check .` substitui ESLint + Prettier + plugins de import-sort em um único processo, reduzindo drasticamente o tempo de CI e feedback local.
- **Fontes locais enxutas (`@fontsource`):** importe apenas os pesos efetivamente usados (`400`–`800` para `Inter`, `500`–`700` para `JetBrains Mono`) em `src/main.tsx`. Não importe o CSS completo de todos os pesos.
- **Dependências mínimas:** antes de instalar uma nova biblioteca, avalie se um utilitário nativo (`Intl`, Web APIs, CSS custom properties) resolve o problema sem aumentar o bundle nem o tempo de `npm install`.

## 6. Checklist para Novas Modalidades ou Regras

1. Adicione a entrada em `src/data/credimo-data.json` (`presets`) e documente a origem em `sources`.
2. Se houver nova fórmula ou encargo, implemente em `src/engine/`, cubra com casos em `src/engine/__tests__/engine.test.ts` e documente em `EquationsPanel.tsx`.
3. Atualize `README.md` caso a alteração introduza novos parâmetros públicos ou mude a data de referência dos dados.
4. Valide tudo com `npm run validate` e confira visualmente os temas claro e escuro.
