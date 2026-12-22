import { tr, localizedNumber } from '../i18n';
import { numberValue } from '../i18n/message';
import { useLocale } from '../i18n/react';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Factory, Cpu, FlaskConical, Swords, Rocket, Check } from 'lucide-react';
import { getActiveProjects } from '../game/projects';
import { PanelVisibility } from './ui/PanelVisibility';
import { Console } from './Console';
import { Workshop } from './Workshop';
import { BusinessPanel } from './panels/BusinessPanel';
import { ManufacturingPanel } from './panels/ManufacturingPanel';
import { ComputingPanel } from './panels/ComputingPanel';
import { QuantumPanel } from './panels/QuantumPanel';
import { ProjectsPanel } from './panels/ProjectsPanel';
import { InvestmentPanel } from './panels/InvestmentPanel';
import { StrategyPanel } from './panels/StrategyPanel';
import { WireProductionPanel, SpaceExplorationPanel } from './panels/SpacePanel';
import { ProbeDesignPanel } from './panels/ProbeDesignPanel';
import { PowerPanel } from './panels/PowerPanel';
import { SwarmPanel } from './panels/SwarmPanel';
import { CombatPanel } from './panels/CombatPanel';
import { useGameStore, type DisplaySnapshot } from '../store/useGameStore';

type Section = 'Production' | 'Computing' | 'Projects' | 'Strategy' | 'Fleet';
const sectionLabels = {"Production":"sections.production","Computing":"sections.computing","Projects":"sections.projects","Strategy":"sections.strategy","Fleet":"sections.fleet"} as const;
const sectionIcons = { Production: Factory, Computing: Cpu, Projects: FlaskConical, Strategy: Swords, Fleet: Rocket };

interface PanelSlotProps {
  section: Section;
  visible: boolean;
  children: ReactNode;
}

// Keep drafts and focus state mounted. Commit both visibility transitions so
// held controls stop immediately and the first visible frame is always fresh.
const PanelSlot = memo(function PanelSlot({ section, visible, children }: PanelSlotProps) {
  return <PanelVisibility.Provider value={visible}>
    <div className="game-panel-slot" data-section={section} hidden={!visible}>{children}</div>
  </PanelVisibility.Provider>;
}, (before, after) => !before.visible && !after.visible && before.section === after.section);

/** Panel placement and navigation are presentation state, never part of a save. */
export function GameLayout({ snap: s }: { snap: DisplaySnapshot }) {
  useLocale();
  // A direct subscription inside a panel would bypass the hidden slot.
  const histories = useGameStore(store => store.histories);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [selected, setSelected] = useState<Section>('Production');
  const scrollPositions = useRef<Partial<Record<Section, number>>>({});
  const previous = useRef({ mobile, selected });
  const tabRefs = useRef<Partial<Record<Section, HTMLButtonElement | null>>>({});
  const navRef = useRef<HTMLElement>(null);
  const [navigationHeight, setNavigationHeight] = useState(60);
  const postHuman = s.humanFlag === 0;
  const space = s.spaceFlag === 1;
  const computing = !!s.compFlag && s.dismantle < 7;
  const quantum = s.qFlag === 1 && !(s.dismantle >= 5 && s.endTimer4 >= 250);
  const swarm = !!s.swarmFlag && !(s.dismantle >= 2 && s.endTimer2 >= 150);
  const strategy = !!s.strategyEngineFlag && s.dismantle < 4;
  const investment = !!s.investmentEngineFlag && !!s.humanFlag;
  const exploration = space && !(s.dismantle >= 1 && s.endTimer1 >= 150);
  const design = space && (s.dismantle < 1 || s.endTimer1 < 50 || (s.projectFlags[121] === 1 && s.endTimer1 < 100));
  const combat = !!s.battleFlag && !(s.dismantle >= 1 && s.endTimer1 >= 190);
  const sections: Section[] = ['Production'];
  if (computing || quantum || swarm) sections.push('Computing');
  if (s.projectsFlag && s.dismantle < 7) sections.push('Projects');
  if (strategy || investment) sections.push('Strategy');
  if (space && (exploration || design || combat)) sections.push('Fleet');
  const active = sections.includes(selected) ? selected : 'Production';
  if (selected !== active) setSelected(active);
  const hasTabs = sections.length > 1;
  const projects = useMemo(() => s.projectsFlag && s.dismantle < 7
    ? getActiveProjects(s).map(project => ({ project, canAfford: project.cost(s) })) : [], [s]);
  // Restored projects are familiar. New arrivals stay unread until the section is opened.
  // GameLayout remounts after imports and resets, keeping this state out of saves.
  const [seenProjectIds, setSeenProjectIds] = useState(() => new Set(projects.map(({ project }) => project.id)));
  const projectsVisible = !mobile || active === 'Projects';
  const unseen = projects.filter(({ project }) => !seenProjectIds.has(project.id));
  if (projectsVisible && unseen.length > 0) {
    setSeenProjectIds(new Set([...seenProjectIds, ...unseen.map(({ project }) => project.id)]));
  }
  const newProjects = projectsVisible ? 0 : unseen.length;
  const purchasableProjects = projects.filter(({ canAfford }) => canAfford).length;
  const projectSummary = tr('gameLayout.projectStatus', {
    count: numberValue(projects.length), purchasable: numberValue(purchasableProjects), new: numberValue(newProjects),
  });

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

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const change = () => setMobile(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  useLayoutEffect(() => {
    if (previous.current.selected !== active && !tabRefs.current[previous.current.selected]) {
      tabRefs.current[active]?.focus({ preventScroll: true });
    }
    if (mobile && (previous.current.selected !== active || !previous.current.mobile)) {
      window.scrollTo(0, scrollPositions.current[active] ?? 0);
    }
    previous.current = { mobile, selected: active };
  }, [active, mobile]);
  useEffect(() => {
    if (!mobile) return;
    const remember = () => {
      // A taller column layout may clamp scroll before React handles the media change.
      // Do not overwrite the section's phone position with that desktop scroll event.
      if (window.matchMedia('(max-width: 767px)').matches) scrollPositions.current[active] = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [active, mobile]);

  function select(section: Section) {
    if (section === active) return;
    scrollPositions.current[active] = window.scrollY;
    setSelected(section);
  }
  function panel(section: Section, node: ReactNode, key: string) {
    // Unlocking and dismantling add/remove sections even when another tab
    // is active. Mount their first frame so project reveals stay in sync.
    if (!sections.includes(section)) return null;
    return <PanelSlot key={key} section={section} visible={!mobile || active === section}>{node}</PanelSlot>;
  }
  const businessPanel = panel('Production', <BusinessPanel snap={s} histories={histories} />, 'business');
  const wirePanel = panel('Production', <WireProductionPanel snap={s} />, 'wire');
  const explorationPanel = panel('Fleet', <SpaceExplorationPanel snap={s} />, 'exploration');
  const designPanel = panel('Fleet', <ProbeDesignPanel snap={s} />, 'design');
  const swarmPanel = panel('Computing', <SwarmPanel snap={s} />, 'swarm');
  const powerPanel = panel('Production', <PowerPanel snap={s} />, 'power');
  const combatPanel = combat && panel('Fleet', <CombatPanel
    report={s.battleReport}
    hasDrifters={s.drifterCount > 0}
    showDisplay={!(s.dismantle >= 1 && s.endTimer1 >= 175)}
  />, 'combat');
  const workshop = !postHuman && !strategy && !investment && (
    <Workshop clips={s.clips} wire={s.wire} supply={s.wireSupply} />
  );

  return (
    <div className={hasTabs ? 'app-wrap has-section-tabs' : 'app-wrap'}
      onFocusCapture={event => {
        const target = event.target;
        if (!target.matches(':focus-visible') || target.closest('dialog, .section-tabs') ||
            target.id === 'game-section-panel') return;
        // Native Tab scrolling can leave a control behind a sticky header
        // or the bottom tabs. Use live bounds for density and wrapped labels.
        const top = (document.querySelector('.app-header')?.getBoundingClientRect().bottom ?? 0) + 6;
        const bottom = (navRef.current?.getBoundingClientRect().top ?? window.innerHeight) - 6;
        const bounds = target.getBoundingClientRect();
        if (bounds.height > bottom - top) return;
        if (bounds.top < top) window.scrollBy(0, Math.floor(bounds.top - top));
        else if (bounds.bottom > bottom) window.scrollBy(0, Math.ceil(bounds.bottom - bottom));
      }}
      style={mobile && hasTabs ? { paddingBottom: navigationHeight + 15 } : undefined}>
      <div className="app-console"><Console readouts={s.readouts} /></div>
      {mobile && hasTabs && <nav ref={navRef} className="section-tabs" role="tablist" aria-label={tr("gameLayout.gameSections")}>
        {sections.map((section, index) => {
          const Icon = sectionIcons[section];
          return <button key={section} id={`section-tab-${section}`} ref={element => { tabRefs.current[section] = element; }}
            type="button" role="tab" aria-selected={active === section} aria-controls="game-section-panel"
            aria-describedby={section === 'Projects' ? 'projects-tab-summary' : undefined}
            title={section === 'Projects' ? projectSummary : undefined}
            tabIndex={active === section ? 0 : -1} onClick={() => select(section)}
            onKeyDown={event => {
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? sections.length - 1
                : event.key === 'ArrowRight' ? (index + 1) % sections.length
                : event.key === 'ArrowLeft' ? (index + sections.length - 1) % sections.length : -1;
              if (next < 0) return;
              event.preventDefault();
              select(sections[next]);
              tabRefs.current[sections[next]]?.focus({ preventScroll: true });
            }}>
              <span className="section-tab-symbol" aria-hidden="true">
                <Icon size={18} />
                {section === 'Projects' && projects.length > 0 && <span
                  className={`project-tab-badge${purchasableProjects ? ' is-purchasable' : ''}${newProjects ? ' has-new' : ''}`}>
                  {purchasableProjects > 0 && <Check size={10} strokeWidth={3} />}
                  {localizedNumber(projects.length)}
                  {newProjects > 0 && <span className="project-tab-new" />}
                </span>}
              </span>
              <span className="section-tab-label">{tr(sectionLabels[section])}</span>
              {section === 'Projects' && <span id="projects-tab-summary" hidden>{projectSummary}</span>}
            </button>;
        })}
      </nav>}
      <main id="game-section-panel" className={`app-body app-body-${postHuman ? space ? 'phase3' : 'phase2' : 'human'}`}
        role={mobile && hasTabs ? 'tabpanel' : undefined}
        aria-labelledby={mobile && hasTabs ? `section-tab-${active}` : undefined}
        tabIndex={mobile && hasTabs ? 0 : undefined}>
        {!hasTabs && workshop}
        <div className="col-left">
          {businessPanel}
          {postHuman ? <>{wirePanel}{space && <>{explorationPanel}{designPanel}</>}</> : panel('Production', <ManufacturingPanel snap={s} />, 'manufacturing')}
        </div>
        <div className="col-center">
          {panel('Computing', <ComputingPanel snap={s} />, 'computing')}
          {postHuman && swarmPanel}
          {panel('Computing', <QuantumPanel snap={s} />, 'quantum')}
          {panel('Projects', <ProjectsPanel snap={s} projects={projects} />, 'projects')}
        </div>
        <div className="col-right">
          {hasTabs && !mobile && workshop}
          {panel('Strategy', <StrategyPanel snap={s} />, 'strategy')}
          {!postHuman && <>{panel('Strategy', <InvestmentPanel snap={s} portfolioHistory={histories.portfolio} />, 'investment')}{wirePanel}{explorationPanel}{designPanel}</>}
          {(!postHuman || !space) && powerPanel}
          {!postHuman && swarmPanel}
          {(!postHuman || space) && combatPanel}
        </div>
      </main>

        <footer style={{ textAlign: 'center', padding: '16px 0 4px', fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.6 }}>{tr("gameLayout.basedOn")}{' '}
          <a href="https://www.decisionproblem.com/paperclips/" target="_blank" rel="noopener noreferrer"
            style={{ color: 'var(--accent)', textDecoration: 'none' }}>{tr("gameLayout.universalPaperclips")}</a>
          {' '}{tr("gameLayout.byFrankLantzAmpNyuGameCenterAll")}{' '}|{' '}
          <a href="https://github.com/vrrdnt/paperclips" target="_blank" rel="noopener noreferrer"
            style={{ color: 'var(--accent)', textDecoration: 'none' }}>{tr("gameLayout.vrrdntPaperclips")}</a>
          {' '}|{' '}
          <a href="/privacy.html"
            style={{ color: 'var(--accent)', textDecoration: 'none' }}>{tr("gameLayout.privacyPolicy")}</a>
        </footer>
    </div>
  );
}
