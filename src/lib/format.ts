const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const brlCompactFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

const pctFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const intFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

export function formatBRL(value: number): string {
  if (!Number.isFinite(value)) return "R$ 0,00";
  return brlFormatter.format(value);
}

export function formatBRLCompact(value: number): string {
  if (!Number.isFinite(value)) return "R$ 0";
  return brlCompactFormatter.format(value);
}

export function formatPct(decimalValue: number, digits = 2): string {
  if (!Number.isFinite(decimalValue)) return "0,00%";
  const scaled = decimalValue * 100;
  if (digits === 2) {
    return `${pctFormatter.format(scaled)}%`;
  }
  return `${scaled.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

export function formatMonthsAsYears(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} meses`;
  if (rest === 0) return `${years} ${years === 1 ? "ano" : "anos"}`;
  return `${years}a ${rest}m`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return intFormatter.format(value);
}
