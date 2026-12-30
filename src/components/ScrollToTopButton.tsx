import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

import { useI18n } from '../i18n';

/**
 * Quiet scroll-to-top button that appears once the reader scrolls past the hero.
 * Clears the mobile bottom navigation bar and honors `prefers-reduced-motion`.
 */
export function ScrollToTopButton() {
  const { language } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  const handleClick = () => {
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={language === 'bn' ? 'উপরে ফিরে যান' : 'Back to top'}
      title={language === 'bn' ? 'উপরে ফিরে যান' : 'Back to top'}
      className="no-print animate-fade-in fixed right-4 bottom-20 z-30 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--tt-border-strong)] bg-[var(--tt-card)]/95 text-[var(--tt-ink)] shadow-[var(--shadow-elevated)] backdrop-blur-sm transition-colors hover:border-[var(--tt-accent)] hover:text-[var(--tt-accent)] lg:right-6 lg:bottom-6"
    >
      <ArrowUp className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
