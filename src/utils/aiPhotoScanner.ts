import type { AIPendingChange, OrderItem } from '../types/pharmacy';
import { normalizeItemName } from './margParsers';

export const AI_QUOTA_MAX_RETRIES = 3;
export const AI_QUOTA_RETRY_DELAYS = [10, 20, 40] as const;
export const AI_BATCH_STAGGER_MS = 4000;

export interface GeminiScanRow {
  name?: string;
  crossed?: boolean;
  qty?: number | string | null;
  uncertain?: boolean;
}

export interface ResizedPhoto {
  base64: string;
  mimeType: 'image/jpeg';
  thumb: string;
}

export class GeminiScanError extends Error {
  httpStatus?: number;
  constructor(message: string, httpStatus?: number) {
    super(message);
    this.name = 'GeminiScanError';
    this.httpStatus = httpStatus;
  }
}

export function isLikelyUnsupportedImageFormat(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return (
    type.includes('heic') ||
    type.includes('heif') ||
    name.endsWith('.heic') ||
    name.endsWith('.heif')
  );
}

/**
 * Small, fast non-cryptographic hash used strictly for duplicate-photo
 * detection within the active session.
 */
export function simpleHash(str: string): string {
  let h = 0;
  for (let i = 0; i < str.length; i += 7) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return `${h}_${str.length}`;
}

/**
 * Downscales and JPEG-compresses a phone photo client-side before sending to
 * Gemini, and creates a tiny 60px thumbnail for the Scanned Photos strip.
 */
export function resizeImageToBase64(
  file: File,
  maxDim = 1600,
  quality = 0.82
): Promise<ResizedPhoto> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);

        const tw = 60;
        const th = Math.max(1, Math.round((60 * h) / Math.max(1, w)));
        const tCanvas = document.createElement('canvas');
        tCanvas.width = tw;
        tCanvas.height = th;
        const tCtx = tCanvas.getContext('2d');
        if (tCtx) tCtx.drawImage(img, 0, 0, tw, th);
        const thumbUrl = tCanvas.toDataURL('image/jpeg', 0.6);

        URL.revokeObjectURL(url);
        resolve({
          base64: dataUrl.split(',')[1] || '',
          mimeType: 'image/jpeg',
          thumb: thumbUrl,
        });
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err instanceof Error ? err : new Error('image resize failed'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image load failed'));
    };
    img.src = url;
  });
}

export function playBatchCompleteSound(): void {
  try {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = win.AudioContext || win.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const beep = (freq: number, startAt: number, dur: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime + startAt);
      g.gain.setValueAtTime(0.15, ctx.currentTime + startAt);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startAt + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + startAt);
      o.stop(ctx.currentTime + startAt + dur);
    };
    beep(880, 0, 0.22);
    beep(1175, 0.16, 0.28);
  } catch {
    // ignore audio block
  }
}

export function notifyBatchComplete(total: number): void {
  playBatchCompleteSound();
  try {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'granted') {
      new Notification('Photo Scan Complete', {
        body: `${total} photo(s) process ho gayi — review ke liye ready hai.`,
      });
    } else if (Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  } catch {
    // ignore notification errors
  }
}

export async function callGeminiPhotoScan(
  apiKey: string,
  model: string,
  base64: string,
  mimeType: string,
  itemNames: string[]
): Promise<GeminiScanRow[]> {
  const prompt =
    'You are reading a photo of ONE page of a printed pharmacy medicine order sheet — the full order sheet may span many pages, so this photo will usually show only a small portion (roughly 15-25 rows) of the full medicine list below, not all of it. ' +
    'The sheet has been marked up by hand: pen marks crossing out rows that should NOT be ordered, and/or a handwritten number written for rows that SHOULD be ordered, in or near the "Order Qty" column. ' +
    'Here is the reference list of ALL possible medicine names on the full multi-page sheet, for matching purposes only — most of these will NOT appear in this particular photo:\n' +
    JSON.stringify(itemNames) +
    '\n\n' +
    'Look at the photo and identify ONLY the rows that are actually visible in this image. For each row you can actually see in the photo, match its printed name to the closest exact name from the reference list above, and determine: whether it has been struck through / crossed out by hand, and whether a handwritten quantity number is present near it. ' +
    'Respond with ONLY a JSON array (no other text) — one object per row that is actually visible in this photo, shaped exactly like: ' +
    '{"name": "<copied exactly from the reference list>", "crossed": true or false, "qty": <a number if a handwritten quantity is visible, otherwise null>, "uncertain": true only if you are genuinely not sure about this row}. ' +
    "Do NOT include rows that are not visible in this photo. Do not guess names that aren't a clear match to the reference list.";

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { inline_data: { mime_type: mimeType, data: base64 } },
            { text: prompt },
          ],
        },
      ],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as {
        error?: { message?: string };
      } | null;
      if (errBody?.error?.message) msg = errBody.error.message;
    } catch {
      // ignore json parse failure
    }
    throw new GeminiScanError(msg, res.status);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new GeminiScanError('EMPTY_RESPONSE');
  }

  const cleaned = text.trim().replace(/^```json\s*|^```\s*|```\s*$/g, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new GeminiScanError('INVALID_JSON');
  }
  if (!Array.isArray(parsed) || !parsed.length) {
    throw new GeminiScanError('EMPTY_ARRAY');
  }
  return parsed as GeminiScanRow[];
}

export function buildAIChangesFromResults(
  results: GeminiScanRow[],
  items: OrderItem[]
): AIPendingChange[] {
  const changes: AIPendingChange[] = [];
  for (const r of results) {
    if (!r || !r.name) continue;
    const target = normalizeItemName(r.name);
    const idx = items.findIndex((it) => normalizeItemName(it.name) === target);
    if (idx === -1) continue;

    const rawQty =
      r.qty !== null && r.qty !== undefined ? parseFloat(String(r.qty)) : NaN;
    const hasQty = !Number.isNaN(rawQty) && rawQty > 0;
    if (!r.crossed && !hasQty) continue;

    changes.push({
      idx,
      name: items[idx].name,
      crossed: Boolean(r.crossed),
      qty: hasQty ? Math.round(rawQty) : null,
      uncertain: Boolean(r.uncertain),
      accept: true,
    });
  }
  return changes;
}
