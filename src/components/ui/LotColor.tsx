import { useState } from 'react';
import { useI18n } from '../../i18n';
import type { FactoryState, Lot } from '../../lib/factoryEngine';
import { colorForCode, knownColorCodes, normalizeColorCode, useAutoField } from '../../lib/smartDefaults';
import { Field } from './PageKit';

const NEUTRAL = '#9aa0a6';

/** Small square showing a lot's own shade (not a stage colour). */
export function LotSwatch({ lot, size = 14 }: { lot?: Pick<Lot, 'colorHex' | 'colorCode'>; size?: number }) {
  if (!lot?.colorHex) return null;
  return (
    <span
      className="lom-swatch"
      title={lot.colorCode}
      aria-label={lot.colorCode}
      style={{ width: `${size}px`, height: `${size}px`, background: lot.colorHex }}
    />
  );
}

/**
 * Shade code + colour for a new lot. Typing a code used before fills its colour in (marked Auto);
 * a new code keeps whatever colour is picked, and is remembered once the lot is saved.
 */
export function useLotColor(state: Pick<FactoryState, 'lots'>) {
  const [code, setCode] = useState('');
  const known = colorForCode(state, code);
  const color = useAutoField(known ?? NEUTRAL);
  return {
    code,
    known,
    color,
    setCode: (next: string) => {
      setCode(next);
      color.reset();
    },
    /** Writes the shade onto the lot inside the same save (call within mutate). */
    applyTo: (lot: Lot | undefined) => {
      if (!lot || !normalizeColorCode(code)) return;
      lot.colorCode = normalizeColorCode(code);
      lot.colorHex = color.value;
    },
    reset: () => {
      setCode('');
      color.reset();
    },
  };
}

export function LotColorFields({ lc, state }: { lc: ReturnType<typeof useLotColor>; state: Pick<FactoryState, 'lots'> }) {
  const { t } = useI18n();
  const suggestions = knownColorCodes(state);
  return (
    <>
      <Field label={t('fieldColorCode')}>
        <input
          value={lc.code}
          onChange={(e) => lc.setCode(e.target.value)}
          list="lom-color-codes"
          dir="ltr"
          placeholder="EA-F639"
          autoComplete="off"
          className="lom-input sq-12"
        />
        <datalist id="lom-color-codes">
          {suggestions.map((s) => (
            <option key={s.code} value={s.code} />
          ))}
        </datalist>
      </Field>
      <Field label={t('fieldColor')} auto={Boolean(lc.known) && lc.color.isAuto}>
        <span className="lom-color-input">
          <input type="color" value={lc.color.value} onChange={(e) => lc.color.set(e.target.value)} aria-label={t('fieldColor')} />
          <span className="ltr-numerals">{lc.color.value.toUpperCase()}</span>
        </span>
      </Field>
    </>
  );
}
