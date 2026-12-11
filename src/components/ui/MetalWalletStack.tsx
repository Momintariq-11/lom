import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Cpu } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useI18n } from '../../i18n';
import { formatRsAmountOnly } from '../../lib/format';
import { FADE_QUICK, SPRING_FAST } from '../../lib/motion';
import { LomLogo } from '../brand/LomLogo';
import { AnimatedNumber } from './AnimatedNumber';

type WalletCardId = 'receivable' | 'bank' | 'cash';

interface CardSpec {
  id: WalletCardId;
  titleKey: 'cardReceivableTitle' | 'cardBankTitle' | 'cardCashTitle';
  subKey: 'cardReceivableSub' | 'cardBankSub' | 'cardCashSub';
  amountPaisa: number;
  background: string;
  textColor: string;
  mutedColor: string;
  badgeBg: string;
  badgeBorder: string;
  invertLogo: boolean;
  chipColor: string;
  accountTag: string;
}

interface MetalWalletStackProps {
  receivablePaisa: number;
  bankPaisa: number;
  cashPaisa: number;
  canSeeLedgers: boolean;
  onOpenLedgers: () => void;
}

export function MetalWalletStack({
  receivablePaisa,
  bankPaisa,
  cashPaisa,
  canSeeLedgers,
  onOpenLedgers,
}: MetalWalletStackProps) {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const ArrowIcon = lang === 'ur' ? ArrowLeft : ArrowRight;
  const containerRef = useRef<HTMLDivElement>(null);
  const [cardWidth, setCardWidth] = useState(440);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 180) setCardWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // True 1.60:1 credit card aspect ratio, scaling cleanly across full, half-screen, and mobile
  const cardHeight = Math.round(Math.max(194, Math.min(280, cardWidth / 1.6)));
  const peekStep = Math.round(cardHeight * 0.27);

  // Order from back (0) -> middle (1) -> front (2)
  const [order, setOrder] = useState<WalletCardId[]>(['receivable', 'bank', 'cash']);
  const [hoveredId, setHoveredId] = useState<WalletCardId | null>(null);
  const [tiltById, setTiltById] = useState<Record<string, { rx: number; ry: number; sx: number; sy: number }>>({});

  const cardsById: Record<WalletCardId, CardSpec> = {
    receivable: {
      id: 'receivable',
      titleKey: 'cardReceivableTitle',
      subKey: 'cardReceivableSub',
      amountPaisa: receivablePaisa,
      background: 'var(--accent-rust)',
      textColor: 'var(--text-on-dark)',
      mutedColor: 'rgba(255,255,255,0.82)',
      badgeBg: 'rgba(255,255,255,0.14)',
      badgeBorder: 'rgba(255,255,255,0.24)',
      invertLogo: true,
      chipColor: 'rgba(255,255,255,0.75)',
      accountTag: 'AR · SHOPS & WHOLESALE',
    },
    bank: {
      id: 'bank',
      titleKey: 'cardBankTitle',
      subKey: 'cardBankSub',
      amountPaisa: bankPaisa,
      background: 'var(--bg-card)',
      textColor: 'var(--text-strong)',
      mutedColor: 'var(--text-muted)',
      badgeBg: 'var(--bg-subtle)',
      badgeBorder: 'var(--border-default)',
      invertLogo: false,
      chipColor: 'var(--text-body)',
      accountTag: '1020 · MEEZAN / RAAST',
    },
    cash: {
      id: 'cash',
      titleKey: 'cardCashTitle',
      subKey: 'cardCashSub',
      amountPaisa: cashPaisa,
      background: 'linear-gradient(155deg, var(--brand-green) 0%, var(--brand-green-deep) 100%)',
      textColor: 'var(--text-on-dark)',
      mutedColor: 'rgba(255,255,255,0.8)',
      badgeBg: 'rgba(255,255,255,0.12)',
      badgeBorder: 'rgba(255,255,255,0.22)',
      invertLogo: true,
      chipColor: 'rgba(255,255,255,0.78)',
      accountTag: '1010 · CASH DRAWER',
    },
  };

  const bringToFront = (id: WalletCardId) => {
    setOrder((prev) => {
      if (prev[prev.length - 1] === id) return prev;
      return [...prev.filter((item) => item !== id), id];
    });
  };

  const handleMouseMove = (id: WalletCardId, e: MouseEvent<HTMLDivElement>) => {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTiltById((prev) => ({
      ...prev,
      [id]: {
        rx: -ny * 5,
        ry: nx * 6,
        sx: nx * 32,
        sy: ny * 22,
      },
    }));
  };

  const handleMouseLeave = (id: WalletCardId) => {
    setHoveredId((cur) => (cur === id ? null : cur));
    setTiltById((prev) => ({ ...prev, [id]: { rx: 0, ry: 0, sx: 0, sy: 0 } }));
  };

  const containerHeight = peekStep * 2 + cardHeight;

  return (
    <div
      ref={containerRef}
      data-testid="metal-wallet-stack"
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '460px',
        marginInline: 'auto',
        height: `${containerHeight}px`,
        perspective: '1000px',
      }}
    >
      {order.map((cardId, slotIndex) => {
        const card = cardsById[cardId];
        const isFront = slotIndex === order.length - 1;
        const isHovered = hoveredId === cardId;
        const tilt = tiltById[cardId] ?? { rx: 0, ry: 0, sx: 0, sy: 0 };

        const baseTop = slotIndex * peekStep;
        const peekDelta = !reduced && isHovered ? (isFront ? -4 : -14) : 0;
        const scale = isFront ? 1 : slotIndex === 1 ? 0.985 : 0.97;

        return (
          <motion.div
            key={card.id}
            role="button"
            tabIndex={0}
            aria-label={`${t(card.titleKey)} ${canSeeLedgers ? `Rs ${formatRsAmountOnly(card.amountPaisa)}` : ''}`}
            data-testid={`metal-card-${card.id}`}
            data-front={isFront ? 'true' : 'false'}
            onClick={() => bringToFront(card.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                bringToFront(card.id);
              }
            }}
            onMouseEnter={() => setHoveredId(card.id)}
            onMouseMove={(e) => handleMouseMove(card.id, e)}
            onMouseLeave={() => handleMouseLeave(card.id)}
            animate={
              reduced
                ? { top: baseTop, scale }
                : {
                    top: baseTop + peekDelta,
                    scale,
                    rotateX: isHovered ? tilt.rx : 0,
                    rotateY: isHovered ? tilt.ry : 0,
                  }
            }
            transition={reduced ? FADE_QUICK : SPRING_FAST}
            className="metal-card sq-24"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: `${cardHeight}px`,
              background: card.background,
              color: card.textColor,
              padding: '20px 24px',
              zIndex: slotIndex + 1,
              cursor: 'pointer',
              transformStyle: 'preserve-3d',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div className="metal-card-brushed" aria-hidden="true" />
            <div
              className="metal-card-sheen"
              aria-hidden="true"
              style={{
                transform: `translate3d(${tilt.sx}px, ${tilt.sy}px, 0)`,
              }}
            />
            <div className="metal-card-edge" aria-hidden="true" />

            {/* Top Header Row — Always visible even when card is stacked behind */}
            <div
              className="metal-card-content"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, lineHeight: 1.25 }}>
                  {t(card.titleKey)}
                </div>
                <div style={{ fontSize: '11.5px', color: card.mutedColor, marginTop: '2px' }}>
                  {t(card.subKey)}
                </div>
              </div>

              {isFront ? (
                canSeeLedgers ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenLedgers();
                    }}
                    className="sq-8"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: card.badgeBg,
                      border: `1px solid ${card.badgeBorder}`,
                      color: card.textColor,
                      padding: '5px 10px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <span>{t('viewLedgersAction')}</span>
                    <ArrowIcon size={12} />
                  </button>
                ) : null
              ) : (
                <div
                  className="amount-display"
                  style={{ fontSize: '21px', fontWeight: 400, whiteSpace: 'nowrap' }}
                >
                  {canSeeLedgers ? (
                    <>
                      <span style={{ fontSize: '12.5px', color: card.mutedColor, marginInlineEnd: '4px' }}>
                        Rs
                      </span>
                      <AnimatedNumber value={card.amountPaisa} formatter={formatRsAmountOnly} />
                    </>
                  ) : (
                    '—'
                  )}
                </div>
              )}
            </div>

            {/* Credit-Card Center Chip + Account Tag */}
            <div
              className="metal-card-content"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: isFront ? 1 : 0.45,
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Cpu size={20} strokeWidth={1.6} color={card.chipColor} />
                <span
                  className="ltr-numerals"
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: card.mutedColor,
                  }}
                >
                  {card.accountTag}
                </span>
              </div>
            </div>

            {/* Credit-Card Bottom Primary Balance + LOM Mark */}
            <div
              className="metal-card-content"
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div
                className="amount-display"
                style={{ fontSize: cardWidth >= 400 ? '42px' : '34px', lineHeight: 1.05, fontWeight: 300 }}
              >
                {canSeeLedgers ? (
                  <>
                    <span style={{ fontSize: '15px', color: card.mutedColor, marginInlineEnd: '6px' }}>
                      Rs
                    </span>
                    <AnimatedNumber value={card.amountPaisa} formatter={formatRsAmountOnly} />
                  </>
                ) : (
                  '—'
                )}
              </div>

              <div
                style={{
                  opacity: 0.92,
                  filter: card.invertLogo ? 'brightness(0) invert(1)' : 'none',
                }}
              >
                <LomLogo variant="print" height={17} />
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
