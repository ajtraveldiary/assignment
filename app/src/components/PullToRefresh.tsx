// Swipe down at the top of a tab to reload the sheet, as in native apps. Touch only: mouse and keyboard keep the refresh button.
import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PULL_TRIGGER_PX, pullDistance, pullTriggers } from '../lib/pull';
import { useStore } from '../lib/store';

/** Degrees the arrow turns per pixel pulled, so it winds up as the pull grows. */
const TURN_PER_PX = 4;

interface PullToRefreshProps {
  /** True while an entry or client sheet sits over the tab, so the listeners are not even attached. */
  readonly disabled: boolean;
}

export function PullToRefresh({ disabled }: PullToRefreshProps) {
  const { loading, refresh } = useStore();
  const [distance, setDistance] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const lastDistance = useRef(0);
  // Read inside the listeners without re-adding them on every load.
  const busy = useRef(false);
  busy.current = loading || refreshing;

  useEffect(() => {
    if (disabled) return;

    const reset = () => {
      startY.current = null;
      lastDistance.current = 0;
      setDragging(false);
      setDistance(0);
    };
    const onStart = (e: TouchEvent) => {
      const atTop = window.scrollY <= 0;
      // Any open bottom sheet (install prompt included) locks the page; its swipes are its own.
      const sheetOpen = document.body.classList.contains('app-no-scroll');
      if (busy.current || !atTop || sheetOpen || e.touches.length !== 1) return;
      startY.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      if (e.touches.length !== 1) { reset(); return; }
      const d = pullDistance(e.touches[0].clientY - startY.current);
      // While pulling, hold the page still instead of letting the browser bounce or scroll it.
      if (d > 0 && e.cancelable) e.preventDefault();
      lastDistance.current = d;
      setDragging(d > 0);
      setDistance(d);
    };
    const onEnd = () => {
      if (startY.current === null) return;
      const triggered = pullTriggers(lastDistance.current);
      reset();
      if (!triggered) return;
      setRefreshing(true);
      setDistance(PULL_TRIGGER_PX);
      // refresh() reports its own errors through the store; it never rejects.
      void refresh().finally(() => {
        setRefreshing(false);
        setDistance(0);
      });
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', reset);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', reset);
    };
  }, [disabled, refresh]);

  const ready = pullTriggers(distance);
  const className = ['app-ptr', dragging && 'app-ptr--dragging', ready && 'app-ptr--ready'].filter(Boolean).join(' ');
  return (
    <div
      className={className}
      style={{ transform: `translateY(${distance}px)`, opacity: Math.min(1, distance / PULL_TRIGGER_PX) }}
      aria-hidden
    >
      <RefreshCw
        className={`lg-icon${refreshing ? ' app-spin' : ''}`}
        style={refreshing ? undefined : { transform: `rotate(${distance * TURN_PER_PX}deg)` }}
      />
    </div>
  );
}
