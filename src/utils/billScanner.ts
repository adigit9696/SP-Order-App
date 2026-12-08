import type {
  BillMatchCandidate,
  BillRedDotItem,
  OrderItem,
} from '../types/pharmacy';

type PdfJsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let pdfjsPromise: Promise<PdfJsModule> | null = null;

async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjsLib, workerMod]) => {
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      }
      return pdfjsLib;
    });
  }
  return pdfjsPromise;
}

/**
 * Extracts readable text lines grouped by Y-coordinate across all PDF pages.
 * Lazy-loads the legacy PDF.js build on demand so initial app startup remains fast
 * and compatible with older Windows 7 browsers.
 */
export async function extractPdfLines(uint8arr: Uint8Array): Promise<string[]> {
  const pdfjsLib = await loadPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: uint8arr }).promise;
  const pagePromises: Promise<string[]>[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    pagePromises.push(
      pdf.getPage(p).then((page) =>
        page.getTextContent().then((tc) => {
          const lineMap: Record<number, string[]> = {};
          for (const rawItem of tc.items) {
            if (!('str' in rawItem) || !('transform' in rawItem)) continue;
            const y = Math.round(rawItem.transform[5] ?? 0);
            if (!lineMap[y]) lineMap[y] = [];
            lineMap[y].push(rawItem.str);
          }
          return Object.keys(lineMap)
            .map(Number)
            .sort((a, b) => b - a)
            .map((y) => lineMap[y].join(' '));
        })
      )
    );
  }

  const pagesLines = await Promise.all(pagePromises);
  const all: string[] = [];
  for (const lines of pagesLines) {
    for (const line of lines) {
      if (line.trim().length > 2) all.push(line);
    }
  }
  return all;
}

/**
 * Bigram Dice-coefficient similarity (0–100), tolerant of minor spacing or
 * spelling differences between an order sheet item name and a supplier's bill.
 */
export function stringSimilarity(a: string, b: string): number {
  const normA = String(a || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const normB = String(b || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (!normA || !normB) return 0;
  if (normA === normB) return 100;

  const bigrams = (s: string): string[] => {
    const out: string[] = [];
    for (let i = 0; i < s.length - 1; i++) {
      out.push(s.substring(i, i + 2));
    }
    return out;
  };

  const A = bigrams(normA);
  const Borig = bigrams(normB);
  const B = Borig.slice();
  if (!A.length || !Borig.length) {
    return normA.includes(normB) || normB.includes(normA) ? 80 : 0;
  }

  let matches = 0;
  for (let i = 0; i < A.length; i++) {
    const idx = B.indexOf(A[i]);
    if (idx > -1) {
      matches++;
      B.splice(idx, 1);
    }
  }
  return Math.round((200 * matches) / (A.length + Borig.length));
}

export function extractStrengthTokens(name: string): string[] {
  const m =
    String(name || '')
      .toUpperCase()
      .match(/\d+\.?\d*\s*(MG|MCG|GM|ML|%|IU|MEQ)\b/g) || [];
  return m.map((x) => x.replace(/\s+/g, ''));
}

/**
 * True only when BOTH names specify a recognizable strength/dosage and none of
 * their tokens overlap — flagging likely dose mismatches (e.g., 5mg vs 10mg)
 * for manual check instead of auto-removing the item.
 */
export function strengthsConflict(nameA: string, nameB: string): boolean {
  const sa = extractStrengthTokens(nameA);
  const sb = extractStrengthTokens(nameB);
  if (!sa.length || !sb.length) return false;
  for (const tok of sa) {
    if (sb.includes(tok)) return false;
  }
  return true;
}

export function matchPdfBillToOrder(
  lines: string[],
  items: OrderItem[]
): { combined: BillMatchCandidate[]; redDot: BillRedDotItem[] } {
  const combined: BillMatchCandidate[] = [];
  const redDot: BillRedDotItem[] = [];

  for (const it of items) {
    let best = '';
    let bestScore = -1;
    for (const line of lines) {
      const score = stringSimilarity(it.name, line);
      if (score > bestScore) {
        bestScore = score;
        best = line;
      }
    }
    if (bestScore < 50) continue;
    if (strengthsConflict(it.name, best)) {
      redDot.push({ item: it, line: best });
    } else {
      combined.push({
        item: it,
        name: it.name,
        line: best,
        score: bestScore,
        accept: bestScore >= 90,
      });
    }
  }

  combined.sort((a, b) => b.score - a.score);
  return { combined, redDot };
}
