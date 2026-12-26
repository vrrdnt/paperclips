import { memo, useMemo, useSyncExternalStore } from 'react';
import { tr, translate } from '../../i18n';
import type { LocalizedText } from '../../i18n/message';
import { useLocale } from '../../i18n/react';
import { ActiveEffects } from './ActiveEffects';
import { buildGuide } from './artifactRoute';
import { currentSim, currentWorld } from '../../game/artifacts';
import { FlaskConical, MapPinned } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { Btn } from '../ui/Btn';
import { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { purchaseProject, Project } from '../../game/projects';
import { useRevealHighlight, useReveals } from '../ui/useRevealHighlight';
import { useProjectNavigation } from '../../hooks/useProjectNavigation';

interface Props {
  snap: DisplaySnapshot;
  projects: readonly { project: Project; canAfford: boolean }[];
}

interface ProjectButtonProps {
  project: Project;
  title: LocalizedText;
  price: LocalizedText;
  canAfford: boolean;
  firstStop: boolean;
  multiple: boolean;
  routeHint?: string;
}

// The catalog object is stable. Only dynamic titles and prices need to be
// resolved by the parent so they can change without passing a whole frame.
const ProjectButton = memo(function ProjectButton({
  project, title, price, canAfford, firstStop, multiple, routeHint,
}: ProjectButtonProps) {
  useLocale();
  const { id, description } = project;
  const revealKey = `project:${id}`;
  const { isHighlighted, acknowledgeReveal } = useRevealHighlight(revealKey);
  const name = translate(title);
  const priceTag = translate(price);
  const details = translate(description);
  const label = tr("projectsPanel.text", { title: name, priceTag, description: routeHint ? `${details} ${routeHint}` : details });
  const hint = multiple ? 'project-keys' : undefined;
  const keys = multiple ? 'ArrowUp ArrowDown Home End' : undefined;

  return (
    <div
      className={[
        'project-reveal',
        isHighlighted ? 'is-reveal-highlighted' : '',
        canAfford ? 'is-affordable' : '',
      ].filter(Boolean).join(' ')}
      data-reveal-id={revealKey}
      role="group"
      aria-label={canAfford ? undefined : label}
      aria-describedby={canAfford ? undefined : hint}
      aria-keyshortcuts={canAfford ? undefined : keys}
      aria-disabled={!canAfford || undefined}
      tabIndex={!canAfford && (isHighlighted || firstStop) ? 0 : -1}
      onMouseEnter={acknowledgeReveal}
      onPointerDown={acknowledgeReveal}
      onFocusCapture={acknowledgeReveal}
    >
      <Btn
        className="project-btn"
        aria-label={label}
        aria-describedby={hint}
        aria-keyshortcuts={keys}
        disabled={!canAfford}
        onClick={() => {
          if (id === 217 && !window.confirm(tr("projectsPanel.areYouSureYouWantToRestart"))) return;
          if (game.act(purchaseProject, id)) game.save();
        }}
      >
        <span className="project-btn-title">{name}</span>
        <span className="project-btn-price">{priceTag}</span>
      </Btn>
      <div className="project-details">
        {routeHint && <div className="project-route"><MapPinned size={14} aria-hidden="true" />{routeHint}</div>}
        <div className="project-btn-desc">{details}</div>
      </div>
    </div>
  );
});

export function ProjectsPanel({ snap: s, projects }: Props) {
  useLocale();
  const navigation = useProjectNavigation();
  const reveals = useReveals();
  const hasExits = projects.some(({ project }) => project.id >= 200 && project.id <= 203);
  const world = currentWorld(s), sim = currentSim(s);
  const guide = useMemo(() => hasExits ? buildGuide(world, sim, new Set(s.completedMapCells)) : null,
    [hasExits, world, sim, s.completedMapCells]);
  // Keep new cards and enabled buttons first in the tab order. A familiar
  // list with nothing to buy still needs one way in from the keyboard.
  const needsStop = useSyncExternalStore(reveals.subscribe, () =>
    !projects.some(({ project, canAfford }) => canAfford || reveals.isNew(`project:${project.id}`)));
  if (!s.projectsFlag) return null;
  if (s.dismantle >= 7) return null;

  return (
    <SectionCard className="projects-panel" titleKey="projectsPanel.projects" icon={<FlaskConical size={14} />}>
      {projects.length > 1 && <span id="project-keys" hidden>{tr("projectsPanel.browse")}</span>}
      <div className="project-list" {...navigation}>
        {projects.length === 0 ? (
          <div className="empty-state" tabIndex={-1}>{tr("projectsPanel.noActiveProjects")}</div>
        ) : (
          projects.map(({ project, canAfford }, index) => (
            <ProjectButton
              key={project.id}
              project={project}
              title={typeof project.title === 'function' ? translate(project.title(s)) : project.title}
              price={typeof project.priceTag === 'function' ? translate(project.priceTag(s)) : project.priceTag}
              canAfford={canAfford}
              firstStop={needsStop && index === 0}
              multiple={projects.length > 1}
              routeHint={guide && guide.moves[0].project === project.id
                ? tr('artifactsPanel.toward', { world: guide.next.world, sim: guide.next.sim }) : undefined}
            />
          ))
        )}
      </div>
      <ActiveEffects
        projectFlags={s.projectFlags} activeArtifacts={s.activeArtifacts} usedArtifactTriggers={s.usedArtifactTriggers}
        usedRunArtifactTriggers={s.usedRunArtifactTriggers} humanFlag={s.humanFlag} spaceFlag={s.spaceFlag}
        strategyEngineFlag={s.strategyEngineFlag} autoTourneyStatus={s.autoTourneyStatus} milestoneFlag={s.milestoneFlag}
        resetFlag={s.resetFlag} dismantle={s.dismantle} qFlag={s.qFlag}
        swarmFlag={s.swarmFlag} compFlag={s.compFlag} investmentEngineFlag={s.investmentEngineFlag} />
    </SectionCard>
  );
}
