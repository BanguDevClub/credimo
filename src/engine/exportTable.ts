export interface TableExportPayload {
  filename: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
  highlightRowIndexes?: ReadonlySet<number>;
  note?: string;
  footerText?: string;
  theme?: "light" | "dark";
}

const DEFAULT_FOOTER = "Credimo · github.com/BanguDevClub/credimo";

/**
 * Converte string UTF-16 para bytes WinAnsiEncoding (Windows-1252) usado nas fontes
 * padrão Type1 do PDF (Helvetica / Helvetica-Bold), garantindo acentos PT-BR corretos.
 */
export function encodeWinAnsi(text: string): Uint8Array {
  const normalized = text
    .replaceAll("≥", ">=")
    .replaceAll("≤", "<=")
    .replaceAll("→", "->")
    .replaceAll("−", "-");

  const bytes: number[] = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code === 0x2013) {
      bytes.push(0x96); // en dash
    } else if (code === 0x2014) {
      bytes.push(0x97); // em dash
    } else if (code === 0x2022) {
      bytes.push(0x95); // bullet
    } else if (code >= 0x20 && code <= 0x7e) {
      bytes.push(code);
    } else if (code >= 0xa0 && code <= 0xff) {
      bytes.push(code);
    } else {
      bytes.push(0x20);
    }
  }
  return new Uint8Array(bytes);
}

function escapePdfLiteralBytes(bytes: Uint8Array): string {
  let out = "(";
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) {
      out += `\\${String.fromCharCode(b)}`;
    } else if (b < 0x20 || b > 0x7e) {
      out += `\\${b.toString(8).padStart(3, "0")}`;
    } else {
      out += String.fromCharCode(b);
    }
  }
  out += ")";
  return out;
}

function pdfText(text: string): string {
  return escapePdfLiteralBytes(encodeWinAnsi(text));
}

function estimatePdfTextWidth(text: string, fontSize: number, bold = false): number {
  const factor = bold ? 0.56 : 0.52;
  return text.length * fontSize * factor;
}

function truncateToWidth(text: string, maxWidth: number, fontSize: number, bold = false): string {
  if (estimatePdfTextWidth(text, fontSize, bold) <= maxWidth) return text;
  const maxChars = Math.max(2, Math.floor(maxWidth / (fontSize * (bold ? 0.56 : 0.52))) - 1);
  return `${text.slice(0, maxChars)}.`;
}

function computePdfColumnWidths(
  headers: readonly string[],
  rows: readonly string[][],
  usableWidth: number,
  fontSize: number,
): number[] {
  const colCount = headers.length;
  if (colCount === 0) return [];
  const rawWidths = headers.map((h, colIdx) => {
    let maxW = estimatePdfTextWidth(h, fontSize, true);
    const sampleLimit = Math.min(rows.length, 60);
    for (let r = 0; r < sampleLimit; r += 1) {
      const cell = rows[r]?.[colIdx] ?? "";
      const w = estimatePdfTextWidth(cell, fontSize, false);
      if (w > maxW) maxW = w;
    }
    return Math.max(colIdx === 0 ? 54 : 52, maxW + 10);
  });
  const totalRaw = rawWidths.reduce((sum, w) => sum + w, 0);
  const scale = totalRaw > 0 ? usableWidth / totalRaw : 1;
  return rawWidths.map((w) => w * scale);
}

/**
 * Gera um documento PDF 1.4 multipágina em A4 Paisagem (vetorial, texto selecionável,
 * zero dependências externas) pronto para download direto.
 */
export function buildTablePdfBytes(payload: TableExportPayload): Uint8Array {
  // A4 Paisagem em pontos (pt)
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const marginX = 32;
  const marginTop = 34;
  const marginBottom = 34;
  const usableWidth = pageWidth - marginX * 2;

  const headerRowHeight = 20;
  const dataRowHeight = 15.5;
  const titleBlockHeight = 46;
  const tableFontSize = 7.4;
  const headerFontSize = 7.2;

  const colWidths = computePdfColumnWidths(
    payload.headers,
    payload.rows,
    usableWidth,
    tableFontSize,
  );
  const colX: number[] = [];
  let cursorX = marginX;
  for (const w of colWidths) {
    colX.push(cursorX);
    cursorX += w;
  }

  const rowsPerPage = Math.max(
    1,
    Math.floor(
      (pageHeight - marginTop - marginBottom - titleBlockHeight - headerRowHeight) / dataRowHeight,
    ),
  );
  const totalPages = Math.max(1, Math.ceil(payload.rows.length / rowsPerPage));
  const footerText = payload.footerText ?? DEFAULT_FOOTER;

  const pageStreams: string[] = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
    const startRow = pageIdx * rowsPerPage;
    const endRow = Math.min(payload.rows.length, startRow + rowsPerPage);
    const cmds: string[] = [];

    // Faixa superior institucional
    cmds.push("0.059 0.298 0.506 rg"); // #0F4C81
    cmds.push(`0 ${(pageHeight - 6).toFixed(2)} ${pageWidth.toFixed(2)} 6 re f`);

    // Título e subtítulo
    const titleY = pageHeight - marginTop - 10;
    cmds.push("0.059 0.09 0.165 rg"); // #0F172A
    cmds.push(`BT /F2 13.5 Tf ${marginX} ${titleY.toFixed(2)} Td ${pdfText(payload.title)} Tj ET`);

    cmds.push("0.278 0.333 0.412 rg"); // #475569
    cmds.push(
      `BT /F1 8.5 Tf ${marginX} ${(titleY - 14).toFixed(2)} Td ${pdfText(payload.subtitle)} Tj ET`,
    );

    if (payload.note) {
      cmds.push(
        `BT /F1 7.2 Tf ${marginX} ${(titleY - 25).toFixed(2)} Td ${pdfText(payload.note)} Tj ET`,
      );
    }

    // Cabeçalho da tabela
    const tableTopY = pageHeight - marginTop - titleBlockHeight;
    cmds.push("0.922 0.941 0.965 rg"); // #EBF0F6
    cmds.push(
      `${marginX} ${(tableTopY - headerRowHeight).toFixed(2)} ${usableWidth.toFixed(2)} ${headerRowHeight} re f`,
    );
    cmds.push("0.765 0.808 0.867 RG 0.6 w");
    cmds.push(
      `${marginX} ${(tableTopY - headerRowHeight).toFixed(2)} m ${(marginX + usableWidth).toFixed(2)} ${(tableTopY - headerRowHeight).toFixed(2)} l S`,
    );

    cmds.push("0.157 0.208 0.282 rg"); // #283548
    for (let c = 0; c < payload.headers.length; c += 1) {
      const h = payload.headers[c] ?? "";
      const cw = colWidths[c] ?? 60;
      const cx = colX[c] ?? marginX;
      const label = truncateToWidth(h, cw - 6, headerFontSize, true);
      const textX =
        c === 0
          ? cx + 4
          : Math.max(cx + 2, cx + cw - 4 - estimatePdfTextWidth(label, headerFontSize, true));
      cmds.push(
        `BT /F2 ${headerFontSize} Tf ${textX.toFixed(2)} ${(tableTopY - headerRowHeight + 6.5).toFixed(2)} Td ${pdfText(label)} Tj ET`,
      );
    }

    // Linhas de dados
    for (let r = startRow; r < endRow; r += 1) {
      const rowData = payload.rows[r] ?? [];
      const localIdx = r - startRow;
      const rowBottomY = tableTopY - headerRowHeight - (localIdx + 1) * dataRowHeight;
      const isHighlighted = payload.highlightRowIndexes?.has(r) ?? false;

      if (isHighlighted) {
        cmds.push("0.863 0.988 0.906 rg"); // #DCFCE7
        cmds.push(
          `${marginX} ${rowBottomY.toFixed(2)} ${usableWidth.toFixed(2)} ${dataRowHeight} re f`,
        );
      } else if (localIdx % 2 === 1) {
        cmds.push("0.972 0.98 0.992 rg");
        cmds.push(
          `${marginX} ${rowBottomY.toFixed(2)} ${usableWidth.toFixed(2)} ${dataRowHeight} re f`,
        );
      }

      cmds.push("0.867 0.894 0.933 RG 0.35 w");
      cmds.push(
        `${marginX} ${rowBottomY.toFixed(2)} m ${(marginX + usableWidth).toFixed(2)} ${rowBottomY.toFixed(2)} l S`,
      );

      for (let c = 0; c < payload.headers.length; c += 1) {
        const rawCell = rowData[c] ?? "";
        const cw = colWidths[c] ?? 60;
        const cx = colX[c] ?? marginX;
        const isBold = c === 0 || isHighlighted || c >= payload.headers.length - 2;
        const fontTag = isBold ? "/F2" : "/F1";
        const cell = truncateToWidth(rawCell, cw - 6, tableFontSize, isBold);
        const textX =
          c === 0
            ? cx + 4
            : Math.max(cx + 2, cx + cw - 4 - estimatePdfTextWidth(cell, tableFontSize, isBold));
        cmds.push(isHighlighted ? "0.082 0.502 0.239 rg" : "0.059 0.09 0.165 rg");
        cmds.push(
          `BT ${fontTag} ${tableFontSize} Tf ${textX.toFixed(2)} ${(rowBottomY + 4.8).toFixed(2)} Td ${pdfText(cell)} Tj ET`,
        );
      }
    }

    // Rodapé
    const footerY = 16;
    cmds.push("0.278 0.333 0.412 rg");
    cmds.push(`BT /F1 7.2 Tf ${marginX} ${footerY} Td ${pdfText(footerText)} Tj ET`);
    const pageLabel = `Página ${pageIdx + 1} de ${totalPages}`;
    const pageLabelX = pageWidth - marginX - estimatePdfTextWidth(pageLabel, 7.2, false) - 4;
    cmds.push(`BT /F1 7.2 Tf ${pageLabelX.toFixed(2)} ${footerY} Td ${pdfText(pageLabel)} Tj ET`);

    pageStreams.push(cmds.join("\n"));
  }

  // Monta objetos PDF 1.4 com tabela xref precisa em bytes
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  const offsets: number[] = [0]; // obj 0 free
  let byteLength = 0;

  const pushStr = (s: string) => {
    chunks.push(s);
    byteLength += encoder.encode(s).byteLength;
  };

  const startObj = (objNum: number) => {
    offsets[objNum] = byteLength;
    pushStr(`${objNum} 0 obj\n`);
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const fontRegularNum = 3;
  const fontBoldNum = 4;
  const firstPageNum = 5;
  const pageObjNums: number[] = [];

  for (let i = 0; i < totalPages; i += 1) {
    pageObjNums.push(firstPageNum + i * 2);
  }

  // 1: Catalog
  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${totalPages} >>\nendobj\n`,
  );

  // 3: Helvetica
  startObj(fontRegularNum);
  pushStr(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
  );

  // 4: Helvetica-Bold
  startObj(fontBoldNum);
  pushStr(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
  );

  // Pages + Content streams
  for (let i = 0; i < totalPages; i += 1) {
    const pageNum = firstPageNum + i * 2;
    const contentNum = pageNum + 1;
    const stream = pageStreams[i] ?? "";
    const streamByteLen = encoder.encode(stream).byteLength;

    startObj(pageNum);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularNum} 0 R /F2 ${fontBoldNum} 0 R >> >> /Contents ${contentNum} 0 R >>\nendobj\n`,
    );

    startObj(contentNum);
    pushStr(`<< /Length ${streamByteLen} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  const totalObjects = offsets.length;
  const xrefOffset = byteLength;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < totalObjects; i += 1) {
    const off = offsets[i] ?? 0;
    pushStr(`${String(off).padStart(10, "0")} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return encoder.encode(chunks.join(""));
}

function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadTablePdf(payload: TableExportPayload): void {
  const bytes = buildTablePdfBytes(payload);
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  triggerBlobDownload(payload.filename, blob);
}

export function downloadTablePng(payload: TableExportPayload): Promise<void> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas 2D indisponível neste navegador."));
      return;
    }

    const isDark = payload.theme === "dark";
    const palette = isDark
      ? {
          bg: "#0B1120",
          surface: "#11192B",
          headerBg: "#1B263D",
          stripe: "#141F35",
          border: "#2A3A57",
          accent: "#60A5FA",
          text: "#F8FAFC",
          muted: "#9EB0C9",
          highlightBg: "#0F2F21",
          highlightText: "#4ADE80",
        }
      : {
          bg: "#F3F6FA",
          surface: "#FFFFFF",
          headerBg: "#EBF0F6",
          stripe: "#F8FAFC",
          border: "#CBD5E1",
          accent: "#0F4C81",
          text: "#0F172A",
          muted: "#475569",
          highlightBg: "#DCFCE7",
          highlightText: "#15803D",
        };

    const padX = 28;
    const padTop = 26;
    const titleH = payload.note ? 66 : 52;
    const headerH = 34;
    const rowH = 26;
    const footerH = 30;
    const fontFamily = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const monoFamily = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

    ctx.font = `700 12px ${fontFamily}`;
    const colWidths = payload.headers.map((h, c) => {
      let maxW = ctx.measureText(h).width;
      ctx.font = `500 11.5px ${monoFamily}`;
      for (const row of payload.rows) {
        const w = ctx.measureText(row[c] ?? "").width;
        if (w > maxW) maxW = w;
      }
      ctx.font = `700 12px ${fontFamily}`;
      return Math.max(c === 0 ? 84 : 96, Math.ceil(maxW) + 22);
    });

    const tableWidth = colWidths.reduce((s, w) => s + w, 0);
    const width = Math.max(760, tableWidth + padX * 2);
    const maxCanvasHeight = 14000;
    const rawHeight = padTop + titleH + headerH + payload.rows.length * rowH + footerH + 14;
    const height = Math.min(maxCanvasHeight, rawHeight);
    const maxRows = Math.max(
      1,
      Math.floor((height - padTop - titleH - headerH - footerH - 14) / rowH),
    );
    const visibleRows = payload.rows.slice(0, maxRows);

    const scale = Math.min(2, height * 2 <= 16384 ? 2 : 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);

    // Fundo
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, width, height);

    // Barra superior
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, 0, width, 6);

    // Cabeçalho institucional
    ctx.fillStyle = palette.text;
    ctx.font = `800 19px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(payload.title, padX, padTop);

    ctx.fillStyle = palette.muted;
    ctx.font = `500 12.5px ${fontFamily}`;
    ctx.fillText(payload.subtitle, padX, padTop + 26);

    if (payload.note) {
      ctx.font = `500 11.5px ${fontFamily}`;
      ctx.fillText(payload.note, padX, padTop + 44);
    }

    // Cabeçalho da tabela
    const tableTop = padTop + titleH;
    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(padX, tableTop, tableWidth, headerH);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, tableTop + headerH);
    ctx.lineTo(padX + tableWidth, tableTop + headerH);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = `700 11.5px ${fontFamily}`;
    ctx.textBaseline = "middle";
    let x = padX;
    for (let c = 0; c < payload.headers.length; c += 1) {
      const cw = colWidths[c] ?? 96;
      const h = payload.headers[c] ?? "";
      if (c === 0) {
        ctx.textAlign = "left";
        ctx.fillText(h, x + 10, tableTop + headerH / 2);
      } else {
        ctx.textAlign = "right";
        ctx.fillText(h, x + cw - 10, tableTop + headerH / 2);
      }
      x += cw;
    }

    // Linhas
    for (let r = 0; r < visibleRows.length; r += 1) {
      const row = visibleRows[r] ?? [];
      const y = tableTop + headerH + r * rowH;
      const isHighlighted = payload.highlightRowIndexes?.has(r) ?? false;

      if (isHighlighted) {
        ctx.fillStyle = palette.highlightBg;
        ctx.fillRect(padX, y, tableWidth, rowH);
      } else if (r % 2 === 1) {
        ctx.fillStyle = palette.stripe;
        ctx.fillRect(padX, y, tableWidth, rowH);
      }

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(padX, y + rowH);
      ctx.lineTo(padX + tableWidth, y + rowH);
      ctx.stroke();

      let cx = padX;
      for (let c = 0; c < payload.headers.length; c += 1) {
        const cw = colWidths[c] ?? 96;
        const val = row[c] ?? "";
        const isBold = c === 0 || isHighlighted || c >= payload.headers.length - 2;
        ctx.font = `${isBold ? 700 : 500} 11.5px ${monoFamily}`;
        ctx.fillStyle = isHighlighted ? palette.highlightText : palette.text;
        if (c === 0) {
          ctx.textAlign = "left";
          ctx.fillText(val, cx + 10, y + rowH / 2);
        } else {
          ctx.textAlign = "right";
          ctx.fillText(val, cx + cw - 10, y + rowH / 2);
        }
        cx += cw;
      }
    }

    // Rodapé
    const footerY = tableTop + headerH + visibleRows.length * rowH + 16;
    ctx.fillStyle = palette.muted;
    ctx.font = `500 11px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillText(payload.footerText ?? DEFAULT_FOOTER, padX, footerY);
    if (visibleRows.length < payload.rows.length) {
      ctx.textAlign = "right";
      ctx.fillText(
        `Exibindo ${visibleRows.length} de ${payload.rows.length} linhas (use PDF ou CSV para série completa)`,
        padX + tableWidth,
        footerY,
      );
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Não foi possível gerar a imagem PNG."));
        return;
      }
      triggerBlobDownload(payload.filename, blob);
      resolve();
    }, "image/png");
  });
}
