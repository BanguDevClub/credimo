# AGENTS.md — Guia de Contexto e Engenharia do Credimo

Este documento orienta agentes de IA e contribuidores humanos sobre a arquitetura, decisões técnicas, qualidade de código, performance e otimização de build do **Credimo**.

- Repositório: `https://github.com/BanguDevClub/credimo`
- Idioma da interface e documentação: **Português (pt-BR)**
- Gerenciador de pacotes: **npm** (com dependências em versões `latest`)

## 1. Contexto e Princípios do Projeto

O **Credimo** é um simulador client-side completo de financiamento imobiliário e consórcio brasileiro.

### Arquitetura Principal

```
src/
├── data/
│   └── credimo-data.json        # Fonte única de verdade (taxas, faixas, TR, INCC, MIP, fontes)
├── types/
│   └── simulation.ts            # Contratos TypeScript compartilhados
├── lib/
│   ├── data.ts                  # Tipagem e exports derivados do JSON único
│   ├── engine.ts                # Motor financeiro puro (SAC, Price, MCMV, Pró-Cotista, Consórcio, CET)
│   ├── engine.test.ts           # Testes unitários e integridade referencial do JSON
│   └── format.ts                # Formatadores Intl PT-BR cacheados
├── components/
│   ├── ui/
│   │   ├── primitives.tsx       # Card, Button, Badge, SectionHeading
│   │   ├── inputs.tsx           # NumberField, SliderField, Select, Switch, Checkbox, SegmentedControl
│   │   └── MathFormula.tsx      # Wrapper memoizado do KaTeX
│   ├── Header.tsx               # Marca, tema claro/escuro, reset e link GitHub
│   ├── SimulationForm.tsx       # Entradas principais e filtros avançados
│   ├── KpiSummary.tsx           # Cartões de resumo executivo
│   ├── ChartsPanel.tsx          # Gráficos Recharts com recortes de tempo e Brush
│   ├── ComparisonTable.tsx      # Tabela comparativa ordenável + cronograma mês a mês
│   ├── MethodologySection.tsx   # Fórmulas KaTeX, tabela MIP e lista de fontes
│   └── Footer.tsx               # Disclaimer e link para o código-fonte
├── App.tsx                      # Orquestração de estado e persistência de tema
├── index.css                    # Design System de alto contraste e scrollbars customizadas
└── main.tsx                     # Ponto de entrada React 19
```

### Regras de Ouro

1. **Fonte Única de Dados**: nunca hardcode taxas de bancos, faixas do MCMV, alíquotas de MIP/DFI, histórico de TR/INCC ou URLs de fontes nos componentes. Tudo deve vir de `src/data/credimo-data.json` e referenciar um `sourceId` válido em `sources`.
2. **Motor Puro**: `src/lib/engine.ts` não deve importar React nem acessar DOM/window. Toda lógica financeira precisa ter teste unitário em `src/lib/engine.test.ts`.
3. **Acessibilidade e Contraste**: qualquer nova cor deve respeitar WCAG AA/AAA nos temas claro e escuro (`:root` e `.dark` em `src/index.css`). Inputs nativos devem passar pelos componentes estilizados de `src/components/ui/`.
4. **Precisão Visual de Números**: valores monetários, percentuais e colunas numéricas devem sempre usar `.font-numeric` (`tabular-nums`).

## 2. Qualidade de Código

- **Biome (`biome.json`)**: ferramenta oficial do repositório para linting, formatação e organização de imports (`npm run check` / `npm run check:fix`).
  - `noExplicitAny: error`
  - `noUnusedImports: error`
  - `noUnusedVariables: error`
  - `useImportType: error`
  - `a11y: recommended`
- **TypeScript estrito (`tsconfig.json`)**: `strict: true`, `noUncheckedIndexedAccess: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `isolatedModules: true`.
- **Pipeline de validação**: antes de finalizar qualquer mudança, execute:

  ```bash
  npm run validate
  ```

  Isso roda em sequência: `typecheck` → `check` (Biome) → `test` (Vitest) → `build` (Vite).
- **Testes**: ao adicionar ou ajustar qualquer regra de elegibilidade, fórmula ou índice, inclua um teste em `src/lib/engine.test.ts` cobrindo o caso nominal e o caso limite (ex.: acima do teto, não-cotista, idade + prazo > 80,5 anos).

### Comparativo de Ferramentas Modernas (QoL)

O projeto adota **Biome** por oferecer um único binário em Rust (zero conflito entre formatter e linter, execução em milissegundos). Alternativas modernas populares e suas vantagens:

| Ferramenta                          | Categoria         | Vantagens em relação ao Biome / padrão                                                                                                  |
| ----------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Oxlint + Oxfmt (OXC / VoidZero)** | Lint & Format     | Arquitetura modular em Rust; `oxlint` entrega performance extrema em codebases muito grandes e compatibilidade ampla com regras ESLint. |
| **Rolldown (integrado ao Vite 8)**  | Bundler           | Substitui Rollup + esbuild por bundler unificado em Rust, eliminando discrepâncias entre `dev` e `build`.                               |
| **Knip**                            | Higiene de código | Detecta arquivos, exports e dependências `npm` não utilizadas além do escopo de imports locais.                                         |
| **Lefthook**                        | Git Hooks         | Binário Go muito mais rápido e multiplataforma do que Husky para executar `npm run check` no pre-commit.                                |
| **Bun Test / `node --test`**        | Test Runner       | Execução nativa sem overhead de bundler quando não há necessidade de pipeline Vite nos testes.                                          |

## 3. Performance em Runtime

- **Memoização seletiva**:
  - `runAllSimulations(input)` roda dentro de `useMemo` em `App.tsx` (execução < 5 ms para 360–420 meses × 9 modalidades).
  - `MathFormula` memoiza `katex.renderToString(...)` para evitar re-parse de LaTeX a cada interação.
  - Formatadores `Intl.NumberFormat` são instanciados uma única vez no escopo de módulo em `src/lib/format.ts`.
- **Gráficos Recharts responsivos e leves**:
  - `isAnimationActive={false}` nos gráficos principais para resposta instantânea ao arrastar sliders.
  - **Amostragem adaptativa** em `ChartsPanel.tsx`: 1 ponto/mês até 96 meses, a cada 3 meses até 200 meses e a cada 6 meses acima disso, preservando sempre o último mês. Isso mantém o SVG enxuto e o tooltip ágil mesmo em cenários de 35 anos.
- **Estado de visibilidade**: o controle de séries ocultas (`hiddenIds`) usa `Set<string>` para não reexecutar o motor financeiro ao ligar/desligar linhas no gráfico.

## 4. Otimização de Build Time e Bundle

- **Code Splitting explícito (`vite.config.ts`)**: `manualChunks` separa `vendor-react`, `vendor-charts` (`recharts` + `d3-*`), `vendor-katex` e `vendor-icons` (`lucide-react`). Assim, atualizações no código da aplicação não invalidam o cache de bibliotecas pesadas.
- **Vite 8 + TypeScript 7**: aproveita o bundler Rust (Rolldown) e o typechecker nativo de alta velocidade, mantendo `validate` completo em poucos segundos.
- **Imports granulares**: importe sempre ícones nomeados de `lucide-react` para tree-shaking perfeito.
- **Fontes e ativos estáticos**: favicons SVG/PNG e meta images (`og-image.png`, `twitter-image.png`) ficam pré-gerados em `public/` sem processamento em runtime.
- **Sem sourcemaps em produção**: `sourcemap: false` reduz tamanho e tempo de escrita em `dist/`.
