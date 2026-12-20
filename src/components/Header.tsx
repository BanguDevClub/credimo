import { Code2, Moon, RotateCcw, Sun } from "lucide-react";
import { REPO_URL } from "../lib/data.ts";
import { Badge, Button } from "./ui/primitives.tsx";

interface HeaderProps {
  darkMode: boolean;
  onToggleDark: () => void;
  onReset: () => void;
  dataVersion: string;
}

export function Header({ darkMode, onToggleDark, onReset, dataVersion }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--text-inverse)] shadow-xs"
            aria-hidden="true"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              role="img"
              aria-label="Logo Credimo"
            >
              <title>Logo Credimo</title>
              <path
                d="M3 10.5L12 3.5L21 10.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5.5 10V19.5H18.5V10"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 16.5L11.2 14.3L13.1 15.6L15.6 12.6"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)] leading-none">
                Credimo
              </h1>
              <Badge tone="primary" className="hidden sm:inline-flex">
                Base {dataVersion}
              </Badge>
            </div>
            <p className="mt-1 truncate text-xs font-medium text-[var(--text-muted)]">
              Simulador completo de financiamento imobiliário, FGTS e consórcio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            title="Restaurar valores padrão da simulação"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Restaurar</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onToggleDark}
            aria-label={darkMode ? "Ativar tema claro" : "Ativar tema escuro"}
            title={darkMode ? "Alternar para tema claro" : "Alternar para tema escuro"}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="hidden sm:inline">{darkMode ? "Claro" : "Escuro"}</span>
          </Button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors"
            title="Ver código-fonte no GitHub"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}
