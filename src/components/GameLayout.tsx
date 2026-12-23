import { tr } from '../i18n';
import { useLocale } from '../i18n/react';
import { memo, useCallback, useMemo, useState, type ReactNode } from 'react';
import type { Stock } from '../game/state';
import { useForeground } from '../hooks/useModalSurface';
import { useSectionNavigation } from '../hooks/useSectionNavigation';
import { SectionTabs, type Section } from './SectionTabs';
import { getActiveProjects } from '../game/projects';
import { PanelVisibility } from './ui/PanelVisibility';
import { RevealContext, useLayoutReveals } from './ui/useRevealHighlight';
import { Console } from './Console';
import { Workshop } from './Workshop';
import { Inspection } from './workshop/Inspection';
import type { InspectionRequest } from './workshop/machine';
import { BusinessPanel } from './panels/BusinessPanel';
import { ManufacturingPanel } from './panels/ManufacturingPanel';
import { ComputingPanel } from './panels/ComputingPanel';
import { QuantumPanel } from './panels/QuantumPanel';
import { ProjectsPanel } from './panels/ProjectsPanel';
import { InvestmentPanel } from './panels/InvestmentPanel';
import { StockDialog } from './panels/StockDialog';
import { StrategyPanel } from './panels/StrategyPanel';
import { SpaceExplorationPanel } from './panels/SpacePanel';
import { ProbeDesignPanel } from './panels/ProbeDesignPanel';
import { PowerPanel } from './panels/PowerPanel';
import { SwarmPanel } from './panels/SwarmPanel';
import { CombatPanel } from './panels/CombatPanel';
import { useGameStore, type DisplaySnapshot } from '../store/useGameStore';

interface PanelSlotProps {
  section: Section;
  visible: boolean;
  covered: boolean;
  children: ReactNode;
}

// Keep drafts and focus state mounted. Commit both visibility transitions so
// held controls stop immediately and the first visible frame is always fresh.
const PanelSlot = memo(function PanelSlot({ section, visible, covered, children }: PanelSlotProps) {
  return <PanelVisibility.Provider value={visible && !covered}>
    <div className="game-panel-slot" data-section={section} hidden={!visible}>{children}</div>
  </PanelVisibility.Provider>;
}, (before, after) => !before.visible && !after.visible && before.section === after.section);

/** Panel placement and navigation are presentation state, never part of a save. */
export function GameLayout({ snap: s, reconciling }: { snap: DisplaySnapshot; reconciling: boolean }) {
  useLocale();
  const reveals = useLayoutReveals();
  const covered = !useForeground() || reconciling;
  // A direct subscription inside a panel would bypass the hidden slot.
  const histories = useGameStore(store => store.histories);
  const sales = useGameStore(store => store.sales);
  const postHuman = s.humanFlag === 0;
  const space = s.spaceFlag === 1;
  const computing = !!s.compFlag && s.dismantle < 7;
  const quantum = s.qFlag === 1 && !(s.dismantle >= 5 && s.endTimer4 >= 250);
  const swarm = !!s.swarmFlag && !(s.dismantle >= 2 && s.endTimer2 >= 150);
  const strategy = !!s.strategyEngineFlag && s.dismantle < 4;
  const investment = !!s.investmentEngineFlag && !!s.humanFlag;
  const power = !!s.projectFlags[127] && !space;
  const exploration = space && !(s.dismantle >= 1 && s.endTimer1 >= 150);
  const design = space && (s.dismantle < 1 || s.endTimer1 < 50 || (s.projectFlags[121] === 1 && s.endTimer1 < 100));
  const combat = !!s.battleFlag && !(s.dismantle >= 1 && s.endTimer1 >= 190);
  const hasComputing = computing || quantum || swarm;
  const hasProjects = !!s.projectsFlag && s.dismantle < 7;
  const hasStrategy = strategy || investment;
  const hasFleet = space && (exploration || design || combat);
  const fleetControls = postHuman && space && (design || combat);
  const sections = useMemo(() => {
    const tabs: Section[] = ['Production'];
    if (hasComputing) tabs.push('Computing');
    if (hasProjects) tabs.push('Projects');
    if (hasStrategy) tabs.push('Strategy');
    if (hasFleet) tabs.push('Fleet');
    return tabs;
  }, [hasComputing, hasProjects, hasStrategy, hasFleet]);
  // Keep each dialog and its owner together when a rotation moves the
  // columns into separate tabs.
  const [inspection, setInspection] = useState<InspectionRequest | null>(null);
  const [holding, setHolding] = useState<Stock | null>(null);
  const closeHolding = useCallback(() => setHolding(null), []);
  if (holding && !investment) setHolding(null);
  const { mobile, hasTabs, active, select, navRef, tabRefs, navigationHeight, onFocusCapture } =
    useSectionNavigation(sections, inspection ? 'Production' : holding ? 'Strategy' : undefined);
  // Selection only needs the shared project lists, flags and map position.
  // Affordability still follows every frame, even on a hidden Projects tab.
  const { activeProjectIds, hiddenProjectIds, projectFlags, prestigeS, prestigeU } = s;
  const revealed = useMemo(() => hasProjects
    ? getActiveProjects({ activeProjectIds, hiddenProjectIds, projectFlags, prestigeS, prestigeU })
    : [], [hasProjects, activeProjectIds, hiddenProjectIds, projectFlags, prestigeS, prestigeU]);
  const projects = revealed.map(project => ({ project, canAfford: project.cost(s) }));
  // Restored projects are familiar. New arrivals stay unread until the section is opened.
  const [seenProjectIds, setSeenProjectIds] = useState(() => new Set(revealed.map(project => project.id)));
  const projectsVisible = !mobile || active === 'Projects';
  const unseen = useMemo(() => revealed.filter(project => !seenProjectIds.has(project.id)), [revealed, seenProjectIds]);
  if (projectsVisible && unseen.length > 0) {
    setSeenProjectIds(new Set([...seenProjectIds, ...unseen.map(project => project.id)]));
  }

  function panel(section: Section, node: ReactNode, key: string) {
    // Unlocking and dismantling add/remove sections even when another tab
    // is active. Mount their first frame so project reveals stay in sync.
    if (!sections.includes(section)) return null;
    return <PanelSlot key={key} section={section} visible={!mobile || active === section}
      covered={covered}>{node}</PanelSlot>;
  }
  const businessPanel = panel('Production', <BusinessPanel snap={s} histories={histories} sales={sales} />, 'business');
  const explorationPanel = panel('Fleet', <SpaceExplorationPanel snap={s} />, 'exploration');
  const designPanel = panel('Fleet', <ProbeDesignPanel snap={s} />, 'design');
  const swarmPanel = panel('Computing', <SwarmPanel snap={s} />, 'swarm');
  const combatPanel = combat && panel('Fleet', <CombatPanel
    report={s.battleReport}
    hasDrifters={s.drifterCount > 0}
    showDisplay={!(s.dismantle >= 1 && s.endTimer1 >= 175)}
  />, 'combat');
  const workshop = !postHuman && <Workshop snap={s} covered={covered} onInspect={setInspection} />;

  return <RevealContext.Provider value={reveals}>
    <div className={hasTabs ? 'app-wrap has-section-tabs' : 'app-wrap'}
      onFocusCapture={onFocusCapture}
      style={mobile && hasTabs ? { paddingBottom: navigationHeight + 15 } : undefined}>
      <div className="app-console"><Console readouts={s.readouts} /></div>
      {mobile && hasTabs && <SectionTabs sections={sections} active={active} navRef={navRef} tabRefs={tabRefs}
        onSelect={select} projectCount={projects.length} unread={projectsVisible ? 0 : unseen.length}
        purchasable={projects.filter(item => item.canAfford).length} />}
      <main id="game-section-panel" className={`app-body app-body-${postHuman ? space ? 'phase3' : 'phase2' : 'human'}`}
        role={mobile && hasTabs ? 'tabpanel' : undefined}
        aria-labelledby={mobile && hasTabs ? `section-tab-${active}` : undefined}
        tabIndex={mobile && hasTabs ? 0 : undefined}>
        {!hasTabs && workshop}
        <div className="col-left">
          {businessPanel}
          {postHuman ? explorationPanel : panel('Production', <ManufacturingPanel snap={s} />, 'manufacturing')}
          {hasTabs && mobile && active === 'Production' && workshop}
        </div>
        <div className="research-columns">
          <div className="col-center">
            {panel('Computing', <ComputingPanel snap={s} />, 'computing')}
            {postHuman && swarmPanel}
            {panel('Computing', <QuantumPanel snap={s} />, 'quantum')}
            {panel('Projects', <ProjectsPanel snap={s} projects={projects} />, 'projects')}
          </div>
          <div className="col-right">
            {panel('Strategy', <StrategyPanel snap={s} />, 'strategy')}
            {hasTabs && !mobile && !investment && workshop}
            {!postHuman && <>{explorationPanel}{designPanel}{swarmPanel}{combatPanel}</>}
          </div>
        </div>
        {(investment || power || fleetControls) && <div className="col-resources">
          {investment && panel('Strategy', <InvestmentPanel snap={s} portfolioHistory={histories.portfolio}
            onInspect={setHolding} />, 'investment')}
          {investment && !mobile && workshop}
          {power && panel('Production', <PowerPanel snap={s} />, 'power')}
          {fleetControls && <>{designPanel}{combatPanel}</>}
        </div>}
      </main>
      {!postHuman && inspection && <Inspection snap={s} {...inspection} onClose={() => setInspection(null)} />}
      {investment && holding && <StockDialog selected={holding} stocks={s.stocks} onClose={closeHolding} />}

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
  </RevealContext.Provider>;
}
