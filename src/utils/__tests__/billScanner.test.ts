import { describe, expect, it } from 'vitest';
import type { OrderItem } from '../../types/pharmacy';
import {
  extractStrengthTokens,
  matchPdfBillToOrder,
  strengthsConflict,
  stringSimilarity,
} from '../billScanner';

function makeOrderItem(overrides: Partial<OrderItem> & { name: string }): OrderItem {
  return {
    packing: '',
    sold: '5:0',
    stock: '0',
    orderQty: 5,
    orderUnit: 'strips',
    pri: 'I',
    checked: true,
    notes: '',
    ...overrides,
  };
}

describe('Offline PDF Bill Scanner & Strength Conflict Guard', () => {
  it('computes bigram Dice similarity scores cleanly', () => {
    expect(stringSimilarity('PAN 40 TAB', 'pan 40 tab')).toBe(100);
    expect(stringSimilarity('DOLO 650 TAB', 'DOLO 650MG TAB')).toBeGreaterThan(75);
    expect(stringSimilarity('', 'DOLO 650')).toBe(0);
    expect(stringSimilarity('COMPLETELY DIFFERENT', 'PAN 40 TAB')).toBeLessThan(50);
  });

  it('extracts strength tokens and catches mismatched doses safely', () => {
    expect(extractStrengthTokens('Telma 40mg + Amlo 5mg')).toEqual(['40MG', '5MG']);
    expect(extractStrengthTokens('Vitamin D3 60000 IU')).toEqual(['60000IU']);

    // Conflicting dosages
    expect(strengthsConflict('TELMA 40MG TAB', 'TELMA 20MG TAB')).toBe(true);
    // Matching dosages
    expect(strengthsConflict('TELMA 40MG TAB', 'TELMA 40MG 1X15')).toBe(false);
    // Missing unit on one side never false-positives
    expect(strengthsConflict('AZITHRAL 500 TAB', 'AZITHRAL 500MG')).toBe(false);
  });

  it('categorizes >=90% auto-accept, 50-89% manual confirm, <50% ignored, and dosage conflicts as red dots', () => {
    const items: OrderItem[] = [
      makeOrderItem({ name: 'DOLO 650MG TAB' }),
      makeOrderItem({ name: 'AUGMENTIN 625 DUO TABLET' }),
      makeOrderItem({ name: 'TELMA 40MG TAB' }),
      makeOrderItem({ name: 'METFORMIN 500MG SR' }),
    ];

    const billLines = [
      'DOLO 650MG TAB', // 100% exact -> auto-accept
      'AUGMENTIN 625 DUO', // partial/shorter -> 50-89% confirm
      'TELMA 20MG TAB', // high similarity, conflicting strength -> redDot
      'INVOICE TOTAL RS 4250.00', // unrelated noise
    ];

    const { combined, redDot } = matchPdfBillToOrder(billLines, items);

    const exact = combined.find((c) => c.name === 'DOLO 650MG TAB');
    expect(exact).toBeDefined();
    expect(exact!.score).toBe(100);
    expect(exact!.accept).toBe(true);

    const manual = combined.find((c) => c.name === 'AUGMENTIN 625 DUO TABLET');
    expect(manual).toBeDefined();
    expect(manual!.score).toBeGreaterThanOrEqual(50);
    expect(manual!.score).toBeLessThan(90);
    expect(manual!.accept).toBe(false);

    expect(combined.find((c) => c.name === 'METFORMIN 500MG SR')).toBeUndefined();

    expect(redDot).toHaveLength(1);
    expect(redDot[0].item.name).toBe('TELMA 40MG TAB');
    expect(redDot[0].line).toBe('TELMA 20MG TAB');
  });
});
