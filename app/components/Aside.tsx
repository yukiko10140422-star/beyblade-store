import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {useId} from 'react';
import clsx from 'clsx';
import {XMarkIcon} from '~/components/icons';

type AsideType = 'search' | 'cart' | 'mobile' | 'closed';
type AsideContextValue = {
  type: AsideType;
  open: (mode: AsideType) => void;
  close: () => void;
};

export function Aside({
  children,
  heading,
  type,
}: {
  children?: React.ReactNode;
  type: AsideType;
  heading: React.ReactNode;
}) {
  const {type: activeType, close} = useAside();
  const expanded = type === activeType;
  const id = useId();
  const panelRef = useRef<HTMLElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  // ESC to close + focus management (trap focus + restore on close)
  useEffect(() => {
    if (!expanded) return;

    // Save previously focused element to restore on close
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    // Move focus into the panel
    const panel = panelRef.current;
    // The panel is still hidden for a frame while it opens; focusing right
    // away silently fails (QA 2026-11-18), so focus after it is shown.
    const focusTimer = window.setTimeout(() => {
      const first = panel?.querySelector<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      (first ?? panel)?.focus();
    }, 60);

    const abortController = new AbortController();
    document.addEventListener(
      'keydown',
      function handler(event: KeyboardEvent) {
        if (event.key === 'Escape') {
          close();
          return;
        }
        if (event.key !== 'Tab') return;

        // Focus trap inside the panel
        const items = panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!items || items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;

        if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      },
      {signal: abortController.signal},
    );

    return () => {
      window.clearTimeout(focusTimer);
      abortController.abort();
      // Restore focus on close
      previouslyFocusedRef.current?.focus();
    };
  }, [close, expanded]);

  return (
    <div
      aria-modal
      className={clsx(
        'fixed inset-0 z-[100] transition-all duration-300',
        expanded
          ? 'visible opacity-100'
          : 'invisible opacity-0 pointer-events-none',
      )}
      role="dialog"
      aria-labelledby={id}
    >
      {/* Overlay backdrop */}
      <button
        className="absolute inset-0 bg-[#1B2230]/40 cursor-default"
        onClick={close}
        aria-label="Close"
      />

      {/* Panel */}
      <aside
        ref={panelRef}
        tabIndex={-1}
        className={clsx(
          'absolute right-0 top-0 h-full w-full max-w-[420px] flex flex-col',
          'bg-vault-950',
          'border-l border-vault-700',
          'shadow-[-20px_0_60px_rgba(0,0,0,0.12)]',
          'transition-transform duration-300 ease-out',
          expanded ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 border-b border-vault-700">
          <h3
            id={id}
            className="font-display text-lg font-semibold text-vault-50 tracking-tight"
          >
            {heading}
          </h3>
          <button
            className="flex items-center justify-center w-11 h-11 -mr-2 rounded-[4px] text-chrome-400 hover:text-holo-500 hover:bg-vault-800 transition-colors"
            onClick={close}
            aria-label="Close"
          >
            <XMarkIcon />
          </button>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto px-6 py-4">{children}</main>
      </aside>
    </div>
  );
}

const AsideContext = createContext<AsideContextValue | null>(null);

Aside.Provider = function AsideProvider({children}: {children: ReactNode}) {
  const [type, setType] = useState<AsideType>('closed');
  // close and the context value must keep the same identity across renders.
  // Aside's effect depends on close; a new function on every render (e.g. the
  // predictive search fetcher re-rendering the layout) ran the effect cleanup
  // while the panel was still open, moving focus out of the search input and
  // closing the phone keyboard (2026-12-02).
  const close = useCallback(() => setType('closed'), []);
  const value = useMemo(() => ({type, open: setType, close}), [type, close]);

  return (
    <AsideContext.Provider value={value}>
      {children}
    </AsideContext.Provider>
  );
};

export function useAside() {
  const aside = useContext(AsideContext);
  if (!aside) {
    throw new Error('useAside must be used within an AsideProvider');
  }
  return aside;
}
