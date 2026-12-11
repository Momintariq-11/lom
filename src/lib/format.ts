/**
 * Strictly integer-safe formatting helpers (no floating-point currency/length errors).
 * Money is stored as integer paisa (1 Rs = 100 paisa).
 * Cloth is stored as integer centimetres (1 m = 100 cm).
 * Yarn is stored as integer grams (1 kg = 1,000 g).
 */

function groupThousands(numStr: string): string {
  return numStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatRs(paisa: number, showDecimal = false): string {
  const safe = Math.trunc(paisa || 0);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.trunc(abs / 100);
  const rem = abs % 100;
  const formattedWhole = groupThousands(String(whole));
  const core =
    showDecimal || rem > 0 ? `${formattedWhole}.${String(rem).padStart(2, '0')}` : formattedWhole;
  return `${neg ? '-' : ''}Rs ${core}`;
}

export function formatRsAmountOnly(paisa: number): string {
  const safe = Math.trunc(paisa || 0);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.trunc(abs / 100);
  const rem = abs % 100;
  const formattedWhole = groupThousands(String(whole));
  const core = rem > 0 ? `${formattedWhole}.${String(rem).padStart(2, '0')}` : formattedWhole;
  return `${neg ? '-' : ''}${core}`;
}

export function formatMeters(cm: number): string {
  const safe = Math.trunc(cm || 0);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.trunc(abs / 100);
  const rem = abs % 100;
  const formattedWhole = groupThousands(String(whole));
  const dec = rem === 0 ? '' : `.${String(rem).padStart(2, '0').replace(/0$/, '')}`;
  return `${neg ? '-' : ''}${formattedWhole}${dec} m`;
}

export function formatKg(grams: number): string {
  const safe = Math.trunc(grams || 0);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.trunc(abs / 1000);
  const rem = abs % 1000;
  const formattedWhole = groupThousands(String(whole));
  const dec = rem === 0 ? '' : `.${String(rem).padStart(3, '0').replace(/0+$/, '')}`;
  return `${neg ? '-' : ''}${formattedWhole}${dec} kg`;
}

export function formatBasisPoints(bps: number): string {
  const safe = Math.trunc(bps || 0);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.trunc(abs / 100);
  const rem = abs % 100;
  return `${neg ? '-' : ''}${whole}.${String(rem).padStart(2, '0')}%`;
}

export function formatSuits(count: number, unitLabel = 'suits'): string {
  return `${groupThousands(String(Math.trunc(count || 0)))} ${unitLabel}`;
}
