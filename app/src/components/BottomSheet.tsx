// A panel that slides up for a short task. Closes on Escape, a scrim tap or a downward swipe, and keeps focus inside.
import { useEffect, useId, useRef, type ReactNode, type TouchEvent } from 'react';

const SWIPE_CLOSE_PX = 80;
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

interface BottomSheetProps {
  readonly title: string;
  readonly sub?: ReactNode;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly onClose: () => void;
}

export function BottomSheet({ title, sub, children, actions, onClose }: BottomSheetProps) {
  const ref = useRef<HTMLElement>(null);
  const startY = useRef<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const [head, tail] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('app-no-scroll');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('app-no-scroll');
      opener?.focus?.();
    };
  }, [onClose]);

  const onTouchStart = (e: TouchEvent) => {
    startY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (startY.current !== null && e.changedTouches[0].clientY - startY.current > SWIPE_CLOSE_PX) onClose();
    startY.current = null;
  };

  return (
    <div className="app-sheet-layer">
      <div className="lg-scrim" onClick={onClose} aria-hidden />
      <section ref={ref} className="lg-sheet app-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="app-sheet__grab" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="lg-sheet__handle" />
          <h2 className="lg-sheet__title" id={titleId}>{title}</h2>
          {sub && <p className="lg-sheet__sub">{sub}</p>}
        </div>
        {children}
        {actions && <div className="lg-sheet__actions">{actions}</div>}
      </section>
    </div>
  );
}
