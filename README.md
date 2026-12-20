# Credimo

Simulador completo, transparente e interativo de **financiamento imobiliário e consórcio no Brasil**.

> Código-fonte: [https://github.com/BanguDevClub/credimo](https://github.com/BanguDevClub/credimo)

## O que o Credimo simula

1. **Minha Casa, Minha Vida (MCMV — Faixas 1, 2, 3 e 4 / Classe Média)**
   - Verificação automática de enquadramento por renda bruta familiar, região e porte do município
   - Taxas diferenciadas para cotista e não cotista do FGTS
   - Estimativa de subsídio decrescente para Faixas 1 e 2 (teto Norte R$ 65 mil; demais regiões R$ 55 mil)
2. **Pró-Cotista FGTS**
   - Taxa nominal de referência **8,66% a.a. + TR**
   - Regras de imóvel novo (sem limite de renda, crédito até R$ 800 mil, LTV 80% SAC / 60% Price) e usado (renda até R$ 12 mil, LTV 50% SAC / 40% Price)
3. **Financiamento Bancário (SBPE / SFI + TR)**
   - Comparação lado a lado entre **Caixa Econômica**, **Banco Inter**, **Banco do Brasil**, **Santander**, **Itaú** e **Bradesco**
   - Opção de **Taxa Personalizada** para testar a proposta real do seu banco
   - Classificação automática **SFH vs. SFI** (teto SFH de R$ 2,25 mi)
4. **Consórcio Imobiliário**
   - Administradoras de referência: **Rodobens**, **BB Consórcios**, **Caixa Consórcio**, **Itaú Consórcios**, **Ademicon**, **Porto Bank** e **Bradesco Consórcios**
   - Taxa de administração, fundo de reserva, seguro prestamista, lance, mês de contemplação e reajuste anual pelo **INCC**
5. **Indexadores, Seguros e Tarifas**
   - **TR (Taxa Referencial)** mensal projetada + série histórica real de 2025 e 2026
   - **INCC-M (FGV)** no consórcio e opcionalmente na fase de obra (imóvel na planta) + série histórica 2026
   - Seguros obrigatórios **MIP** (reenquadrado por faixa etária) e **DFI**
   - **Tarifa de administração mensal (TA)**, tarifa de avaliação de engenharia, **ITBI**, **registro em cartório** (com desconto de 50% no 1º imóvel SFH) e **escritura pública** (dispensada em financiamentos bancários)

## Recursos de Interface e Visualização

- **Design System de alto contraste** (temas claro e escuro com `tabular-nums`, foco visível e componentes nativos estilizados: `Select` acessível, `Slider`, `NumberField`, `Switch`, `Checkbox`, `SegmentedControl` e barras de rolagem customizadas).
- **Gráficos interativos (Recharts)** com recortes temporais (`1 ano`, `5 anos`, `10 anos`, `20 anos`, `Tudo` e `Custom`) e `<Brush />`.
- **Tabela comparativa ordenável** com cálculo aproximado do **CET anual (TIR via bisseção)** e alertas de comprometimento de renda > 30%.
- **Cronograma mês a mês** filtrável por modalidade e ano.
- **Metodologia com equações renderizadas em KaTeX**.
- **Ícones vetoriais via Lucide React**.
- **Arquivo JSON único de dados e fontes**: [`src/data/credimo-data.json`](src/data/credimo-data.json).

## Stack Técnica

- **React 19** + **TypeScript 7** + **Vite 8** (com **Rolldown** integrado)
- **Tailwind CSS v4** + CSS custom properties (Design System de alto contraste)
- **Recharts** (gráficos interativos)
- **KaTeX** (equações financeiras)
- **Lucide React** (ícones SVG)
- **Biome** (linter, formatter e organização de imports)
- **Vitest** (testes unitários do motor financeiro e integridade do JSON)

## Como executar localmente

```bash
git clone https://github.com/BanguDevClub/credimo.git
cd credimo
npm install
npm run dev
```

## Scripts de Qualidade (QoL)

| Comando                | Descrição                                                          |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run dev`          | Inicia o servidor de desenvolvimento Vite                          |
| `npm run build`        | Verifica tipos (`tsc --noEmit`) e gera build de produção           |
| `npm run preview`      | Serve localmente o build gerado em `dist/`                         |
| `npm run test`         | Executa a suíte de testes unitários com Vitest                     |
| `npm run test:watch`   | Executa os testes em modo observador                               |
| `npm run lint`         | Roda o linter do Biome                                             |
| `npm run lint:fix`     | Aplica correções automáticas seguras de lint                       |
| `npm run format`       | Formata o código com Biome                                         |
| `npm run format:check` | Verifica formatação sem alterar arquivos                           |
| `npm run check`        | Executa lint + format + organização de imports (Biome)             |
| `npm run check:fix`    | Corrige automaticamente tudo que o Biome suportar                  |
| `npm run typecheck`    | Executa verificação estrita de tipos TypeScript                    |
| `npm run validate`     | Pipeline completo: `typecheck` → `check` → `test` → `build`        |
| `npm run clean`        | Remove `dist/`, `coverage/` e caches temporários                   |
| `npm run reinstall`    | Remove `node_modules/` e `package-lock.json` e reinstala com `npm` |

## Alternativas Modernas ao Biome e Ecossistema

O projeto utiliza **Biome** por ser um binário único em Rust extremamente rápido para lint, formatação e organização de imports. Caso queira avaliar alternativas modernas igualmente relevantes (detalhadas também em [`AGENTS.md`](AGENTS.md)):

- **Oxlint + Oxfmt (ecossistema OXC / VoidZero)**: abordagem modular em Rust; `oxlint` costuma ser ainda mais rápido em monorepos gigantes e oferece grande cobertura de regras estilo ESLint.
- **Vite 8 + Rolldown**: já presente neste projeto via `vite@latest`, unifica dev e build em Rust substituindo Rollup/esbuild.
- **Knip**: análise de arquivos, exports e dependências não utilizadas para higiene arquitetural.
- **Lefthook**: gerenciador de Git hooks em Go, rápido e leve para rodar `npm run check` no pre-commit.
- **Bun test / `node --test`**: alternativas de test runner quando não há dependência de plugins Vite.

## Aviso Legal

Os dados consolidados em `src/data/credimo-data.json` são referências públicas e médias de mercado com data-base **dezembro/2026**. Os resultados têm caráter educacional e não substituem proposta formal de crédito emitida pela instituição financeira.
