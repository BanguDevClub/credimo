# Credimo

Simulador completo, interativo e transparente de **financiamento imobiliário**, **consórcio imobiliário** e **rendimento SELIC com IR regressivo** para o mercado brasileiro.

🔗 **Repositório oficial:** [https://github.com/BanguDevClub/credimo](https://github.com/BanguDevClub/credimo)

---

## Principais Recursos

- **Modalidades comparadas lado a lado no mesmo gráfico:**
  - **Minha Casa, Minha Vida (MCMV):** Faixas 1, 2, 3 e 4 (regras 2026 / Portaria MCID nº 333), com taxas regionais (`S/SE/CO` e `N/NE`), perfil cotista/não cotista FGTS e subsídio configurável.
  - **Pró-Cotista FGTS:** Taxa nominal a partir de 8,66% a.a. + TR, teto do imóvel de R$ 1 milhão e financiado de até R$ 800 mil.
  - **Financiamento Bancário (SBPE / SFI):** Caixa Econômica Federal, Banco do Brasil, Santander, Itaú Unibanco e Bradesco (com alerta automático de enquadramento SFH × SFI acima de 12% a.a. ou R$ 2,25 milhões).
  - **Consórcio Imobiliário:** Sem juros, com taxa de administração total, fundo de reserva (com opção de devolução ao final), seguro prestamista, correção anual/mensal pelo **INCC** e simulação de lance próprio ou embutido.
- **Encargos reais incluídos:** **TR**, **INCC**, seguro **MIP** progressivo por faixa etária (ou manual), seguro **DFI**, tarifa de administração mensal, avaliação de engenharia e TAC configurável.
- **Simulador SELIC integrado ao gráfico:** Calcula rendimento bruto, taxa de **custódia B3** (0,20% a.a. acima da isenção de R$ 10.000) e **Imposto de Renda regressivo lote a lote** (22,5% até 180 dias → 15% acima de 720 dias). Exibe **rendimento líquido total** (modo _Total_) e **rendimento líquido mensal** (modo _Parcela_), destacando o **mês de cruzamento** em que a SELIC mensal supera a parcela de referência.
- **Modos de visualização:** **Total**, **Parcela** e **Composição** (gráficos empilhados e proporção percentual).
- **Filtros e recortes de tempo:** `Tudo`, `1 ano`, `5 anos`, `10 anos`, `20 anos`, seleção manual de mês inicial/final, filtro por grupo, agrupamento anual e sobreposição de SELIC bruta/patrimônio total.
- **Tabela detalhada mês a mês:** Busca por período, visão mensal/anual, atalhos (Início, Meio, Cruzamento, Fim), paginação e exportação **CSV**.
- **Equações financeiras renderizadas com KaTeX:** Fórmulas de conversão de taxa, TR, SAC, Price, MIP/DFI, Consórcio (INCC) e SELIC com IR regressivo.
- **Menu lateral direito com abas:** `Imóvel`, `Linhas`, `Taxas`, `SELIC` e `Dados` (incluindo importar/exportar cenário em JSON e restauração de presets).
- **Design system de alto contraste:** Temas claro e escuro, `tabular-nums` (`JetBrains Mono`), `lucide-react` e componentes estilizados para inputs, selects, sliders, switches, checkboxes e barras de overflow.
- **Fonte única de dados:** Todas as constantes, taxas, tetos e URLs de fontes ficam em [`src/data/credimo-data.json`](src/data/credimo-data.json) (referência: dezembro/2026).

---

## Stack Técnica

- **React 19** + **TypeScript 7** + **Vite 8** (`@latest` via `npm`)
- **Recharts** para gráficos interativos
- **KaTeX** para equações matemáticas
- **Lucide React** para ícones SVG
- **Biome.js 2** para lint, formatação e organização de imports
- **Vitest** + Testing Library para testes unitários

---

## Como Executar

```bash
# Instalar dependências
npm install

# Servidor de desenvolvimento
npm run dev

# Validação completa (lint + format check + typecheck + testes + build)
npm run validate
```

### Comandos QoL disponíveis

| Comando                | Descrição                                                      |
| ---------------------- | -------------------------------------------------------------- |
| `npm run dev`          | Inicia servidor Vite de desenvolvimento                        |
| `npm run build`        | Executa checagem de tipos (`tsc --noEmit`) e build de produção |
| `npm run preview`      | Serve o bundle gerado em `dist/`                               |
| `npm test`             | Executa os testes unitários com Vitest                         |
| `npm run test:watch`   | Executa testes em modo watch                                   |
| `npm run lint`         | Executa lint com Biome.js                                      |
| `npm run lint:fix`     | Corrige automaticamente problemas de lint seguros              |
| `npm run format`       | Formata o código com Biome.js                                  |
| `npm run format:check` | Verifica formatação sem modificar arquivos                     |
| `npm run check`        | Executa lint + format + import sorting (Biome)                 |
| `npm run check:fix`    | Corrige lint, formatação e imports                             |
| `npm run typecheck`    | Executa checagem estrita de tipos TypeScript                   |
| `npm run validate`     | Pipeline completo: `check` + `typecheck` + `test` + `build`    |
| `npm run clean`        | Remove `dist/`, `node_modules/`, `coverage/` e `.vite/`        |
| `npm run clean:dist`   | Remove apenas artefatos de build/cache                         |
| `npm run reinstall`    | Executa `clean` seguido de `npm install`                       |

---

## Biome.js e Alternativas Modernas Pesquisadas

O Credimo adota **Biome.js** por entregar lint, formatação e organização de imports em um único binário Rust, com configuração enxuta (`biome.json`) e suporte nativo a TS, TSX, CSS e JSON.

Abaixo estão os principais projetos modernos alternativos avaliados e suas vantagens:

| Ferramenta                          | Stack                       | Pontos Fortes / Vantagens                                                                                                                                                    | Quando considerar                                                                                 |
| ----------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Biome.js (v2)** _(em uso)_        | Rust                        | Tudo-em-um (formatter + linter + import sort), único `biome.json`, parsing resiliente CST, suporte a CSS/JSON/GraphQL e regras customizadas via GritQL.                      | Projetos verdes React/TS que buscam simplicidade, zero conflito lint/format e velocidade.         |
| **Oxlint + Oxfmt (Oxc)**            | Rust (VoidZero)             | Velocidade extrema em grandes monorepos, compatibilidade direta com nomes/regras ESLint e plugins JS existentes, além de integração natural com o ecossistema Vite/Rolldown. | Migração incremental de bases grandes com ESLint ou CI que precisa reduzir tempo drasticamente.   |
| **Vite+**                           | Rust (VoidZero)             | Camada unificada em cima de Vite, Rolldown, Oxc e Vitest buscando padronizar build, lint, format e testes sob uma única CLI.                                                 | Equipes que querem consolidar toda a toolchain de build e qualidade na suíte VoidZero.            |
| **Ultracite**                       | Preset sobre Biome / Oxlint | Configuração zero opinionada voltada a times e fluxos com agentes de IA, garantindo regras rígidas e padronizadas em edições automatizadas.                                  | Repositórios que priorizam setup instantâneo e padrões estritos prontos para agentes.             |
| **dprint**                          | Rust                        | Formatador modular plugável via WASM extremamente rápido, cobrindo múltiplas linguagens além de JS/TS (Markdown, TOML, SQL, Python, etc.).                                   | Monorepos poliglotas que exigem formatação unificada fora do escopo web.                          |
| **ESLint (Flat Config) + Prettier** | Node.js / JS                | Maior ecossistema de plugins do mercado (regras muito específicas de frameworks, segurança e lint type-aware maduro).                                                        | Projetos legados ou com dependência forte de plugins ESLint customizados sem equivalente em Rust. |

---

## Estrutura de Dados e Fontes

Todos os parâmetros padrão e referências públicas ficam em [`src/data/credimo-data.json`](src/data/credimo-data.json), incluindo:

- **Banco Central do Brasil (BCB):** Selic (13,75% a.a., Copom dez/2026), TR (1,96% a.a.), relatório de taxas de crédito imobiliário e limites SFH/SFI.
- **Ministério das Cidades / Caixa Econômica Federal:** Regras do MCMV (Portaria MCID nº 333/2026) e Pró-Cotista FGTS.
- **FGV IBRE:** INCC-M acumulado em 12 meses (6,77%, nov/2026).
- **ABAC:** Médias de mercado do consórcio imobiliário (prazo médio de 207 meses, taxa de administração 15%–20,5%, INCC).
- **Tesouro Direto / Receita Federal:** Custódia B3 (0,20% a.a. com isenção de R$ 10.000 no Tesouro Selic) e tabela regressiva de IR.
- **Apólices de mercado / SUSEP:** Faixas referenciais de MIP por idade e DFI.

> **Aviso:** Os dados são estimativas educacionais baseadas em fontes públicas de dezembro de 2026. Antes de contratar qualquer operação, confirme taxas, seguros e CET diretamente com a instituição financeira.

---

## Licença & Contribuição

Consulte [`AGENTS.md`](AGENTS.md) para diretrizes de arquitetura, qualidade de código, performance e otimização de build time. Contribuições via Pull Request em [github.com/BanguDevClub/credimo](https://github.com/BanguDevClub/credimo).
