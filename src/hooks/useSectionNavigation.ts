import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import type { Section } from '../components/SectionTabs';

const phone = '(max-width: 767px)';

// Native scrolling can leave keyboard focus behind a sticky header or the
// section tabs. Their bounds change with density and wrapped translations.
function showControl(target: Element, nav: HTMLElement | null) {
  const top = (document.querySelector('.app-header')?.getBoundingClientRect().bottom ?? 0) + 6;
  const bottom = (nav?.getBoundingClientRect().top ?? window.innerHeight) - 6;
  // Prefer the full project description. If a translated card cannot fit,
  // keep at least its name and price clear of both bars.
  const card = target.closest('.project-reveal, .workshop');
  let bounds = (card ?? target).getBoundingClientRect();
  if (bounds.height > bottom - top && card) {
    const control = card.matches('.workshop') ? target : card.querySelector('button');
    bounds = (control ?? target).getBoundingClientRect();
  }
  if (bounds.height > bottom - top) return;
  const heading = card && !card.previousElementSibling
    ? card.closest('.projects-panel')?.getBoundingClientRect().top : undefined;
  const start = heading !== undefined && bounds.bottom - heading <= bottom - top ? heading : bounds.top;
  if (start < top) window.scrollBy(0, Math.floor(start - top));
  else if (bounds.bottom > bottom) window.scrollBy(0, Math.ceil(bounds.bottom - bottom));
}

const keyboardTarget = ':focus-visible, [data-keyboard], [data-action-group]';

function focusedControl() {
  const control = document.activeElement;
  return control?.matches(`${keyboardTarget}, [aria-haspopup="dialog"]`) &&
    control.closest('[data-section]:not([hidden])') ? control : null;
}

export function useSectionNavigation(sections: readonly Section[], dialogOwner?: Section) {
  const [mobile, setMobile] = useState(() => window.matchMedia(phone).matches);
  const [selected, setSelected] = useState<Section>('Production');
  const scrollPositions = useRef<Partial<Record<Section, number>>>({});
  const previous = useRef({ mobile, selected });
  const tabRefs = useRef<Partial<Record<Section, HTMLButtonElement | null>>>({});
  const navRef = useRef<HTMLElement>(null);
  const [navigationHeight, setNavigationHeight] = useState(60);
  const active = sections.includes(selected) ? selected : 'Production';
  if (selected !== active) setSelected(active);
  const hasTabs = sections.length > 1;

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => setNavigationHeight(nav.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [mobile, hasTabs]);

  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);

  useLayoutEffect(() => {
    const query = window.matchMedia(phone);
    const change = () => {
      // Choose the focused section before the other columns become hidden.
      if (query.matches) {
        // A tapped dialog may have no focus-visible control. Hiding its
        // parent would leave the page inert behind an invisible modal.
        const target = document.querySelector('[data-section] dialog[open]') ?? focusedControl();
        const owner = dialogOwner ?? target?.closest<HTMLElement>('[data-section]')?.dataset.section;
        const section = sections.find(section => section === owner);
        if (section) setSelected(section);
      }
      setMobile(query.matches);
    };
    query.addEventListener('change', change);
    // Mounting the panels can add a scrollbar between the first render and
    // this subscription. Synchronize with the same width that CSS now uses.
    if (query.matches !== mobile) change();
    return () => query.removeEventListener('change', change);
  }, [sections, dialogOwner, mobile]);

  useLayoutEffect(() => {
    if (previous.current.selected !== active && !tabRefs.current[previous.current.selected]) {
      tabRefs.current[active]?.focus({ preventScroll: true });
    }
    const focused = previous.current.mobile !== mobile && focusedControl();
    if (focused) showControl(focused, navRef.current);
    else if (mobile && (previous.current.selected !== active || !previous.current.mobile)) {
      window.scrollTo(0, scrollPositions.current[active] ?? 0);
    }
    previous.current = { mobile, selected: active };
  }, [active, mobile]);

  useEffect(() => {
    // The two- and three-column layouts can also move a focused control.
    // Back can restore a pre-rotation scroll offset after a dialog has
    // returned focus. Recheck on the next frame, never on normal scroll.
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = focusedControl();
        if (target) showControl(target, navRef.current);
      });
    };
    window.addEventListener('resize', resize);
    window.addEventListener('popstate', resize);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('popstate', resize);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!mobile) return;
    let width = window.innerWidth;
    let tabbed = true;
    const remember = () => {
      // WebKit can clamp the scroll offset before an existing media query
      // reports a rotation. Check the new layout before saving that offset.
      if (width !== window.innerWidth) {
        width = window.innerWidth;
        tabbed = window.matchMedia(phone).matches;
      }
      if (tabbed) scrollPositions.current[active] = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [active, mobile]);

  const select = useCallback((section: Section) => {
    if (section === active) return;
    scrollPositions.current[active] = window.scrollY;
    setSelected(section);
  }, [active]);

  function onFocusCapture({ target }: FocusEvent<HTMLElement>) {
    if (target.matches(keyboardTarget) && !target.closest('dialog, .section-tabs') &&
        target.id !== 'game-section-panel') showControl(target, navRef.current);
  }

  return { mobile, hasTabs, active, select, navRef, tabRefs, navigationHeight, onFocusCapture };
}
