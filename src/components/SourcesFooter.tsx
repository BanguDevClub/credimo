import { BookOpen, ChevronDown, ExternalLink, GitBranch } from "lucide-react";
import { useState } from "react";
import credimoData from "../data/credimo-data.json";

export function SourcesFooter() {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <section className="card" aria-label="Fontes e referências dos dados">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <BookOpen size={17} style={{ color: "var(--accent)" }} />
              Fontes Oficiais &amp; Dados de Referência
            </h2>
            <p className="card-subtitle">
              {credimoData.sources.length} fontes públicas consolidadas em{" "}
              <code style={{ fontFamily: "var(--font-mono)", fontSize: "0.74rem" }}>
                src/data/credimo-data.json
              </code>{" "}
              (base {credimoData.metadata.version})
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            <span>{expanded ? "Recolher fontes" : "Ver todas as fontes"}</span>
            <ChevronDown
              size={14}
              style={{
                transform: expanded ? "rotate(180deg)" : "none",
                transition: "transform 140ms ease",
              }}
            />
          </button>
        </div>

        <div className="card-body">
          <div
            className="callout callout-warning"
            style={{ marginBottom: expanded ? "0.9rem" : 0 }}
          >
            <strong>Aviso importante:</strong> {credimoData.metadata.disclaimer}
          </div>

          {expanded ? (
            <div className="sources-grid">
              {credimoData.sources.map((src) => (
                <article key={src.id} className="source-item">
                  <div className="source-item-title">
                    <a href={src.url} target="_blank" rel="noopener noreferrer">
                      {src.title}
                    </a>
                    <ExternalLink size={13} style={{ flexShrink: 0, color: "var(--text-muted)" }} />
                  </div>
                  <div className="source-item-meta">
                    {src.publisher} · Consultado em {src.retrievedAt}
                  </div>
                  <div className="source-item-notes">{src.notes}</div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <footer className="app-footer">
        <span>
          <strong>Credimo</strong> · Simulador open-source de financiamento imobiliário, consórcio e
          SELIC · BanguDevClub
        </span>
        <a
          href={credimoData.metadata.repositoryUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontWeight: 600 }}
        >
          <GitBranch size={14} />
          <span>github.com/BanguDevClub/credimo</span>
        </a>
      </footer>
    </>
  );
}
