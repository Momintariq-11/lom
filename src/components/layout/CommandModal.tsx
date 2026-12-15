import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowLeft, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NAV_ITEMS, canAccessPage, type PageId } from '../../config/navigation';
import { useI18n } from '../../i18n';
import { FADE_QUICK, SPRING_FAST } from '../../lib/motion';
import { GlassSurface } from '../ui/GlassSurface';
import type { SignedInUser } from './Sidebar';

interface CommandModalProps {
  open: boolean;
  onClose: () => void;
  onSelectPage: (page: PageId) => void;
  user: SignedInUser;
}

export function CommandModal({ open, onClose, onSelectPage, user }: CommandModalProps) {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = NAV_ITEMS.filter((item) => {
    if (!canAccessPage(item.id, user.role, user.flags)) return false;
    const label = t(item.labelKey).toLowerCase();
    return label.includes(query.trim().toLowerCase());
  });

  const ArrowIcon = lang === 'ur' ? ArrowLeft : ArrowRight;

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE_QUICK}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--modal-dim)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: '88px',
            paddingInline: '16px',
            zIndex: 60,
          }}
        >
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
            transition={SPRING_FAST}
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '520px' }}
          >
            {/* Outer radius 32px, padding 16px -> inner box radius 16px */}
            <GlassSurface radius={32} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
                <strong className="font-display" style={{ fontSize: '14px' }}>
                  {t('commandTitle')}
                </strong>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="sq-8"
                  style={{
                    width: '28px',
                    height: '28px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-default)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              </div>

              <div
                className="sq-16"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 14px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-default)',
                }}
              >
                <Search size={15} color="var(--text-muted)" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && items.length > 0) {
                      onSelectPage(items[0].id);
                      onClose();
                    }
                  }}
                  placeholder={t('searchPlaceholder')}
                  style={{
                    flex: 1,
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    fontFamily: 'var(--font-body)',
                    fontSize: '14px',
                    color: 'var(--text-strong)',
                  }}
                />
              </div>

              <div
                className="sq-16"
                style={{
                  maxHeight: '300px',
                  overflowY: 'auto',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-default)',
                  padding: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                {items.length === 0 ? (
                  <div style={{ padding: '20px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                    {t('commandEmpty')}
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectPage(item.id);
                        onClose();
                      }}
                      className="sq-8"
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-strong)',
                        fontSize: '13.5px',
                        fontWeight: 600,
                      }}
                    >
                      <span>{t(item.labelKey)}</span>
                      <ArrowIcon size={14} color="var(--text-muted)" />
                    </button>
                  ))
                )}
              </div>
            </GlassSurface>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
