import { ExternalLink } from "lucide-react";
import { credimoData, REPO_URL } from "../lib/data.ts";

export function Footer() {
  return (
    <footer className="mt-10 border-t border-[var(--border-subtle)] bg-[var(--surface-card)]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1 max-w-3xl">
          <p className="font-semibold text-[var(--text-secondary)]">
            Credimo — Base de referência {credimoData.metadata.version} (
            {credimoData.metadata.referenceDate})
          </p>
          <p className="leading-relaxed">{credimoData.metadata.disclaimer}</p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Código fonte no GitHub
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
