import { memo } from 'react';
import { tr, translate } from '../../i18n';
import type { LocalizedText } from '../../i18n/message';
import { useLocale } from '../../i18n/react';
import { FlaskConical } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { Btn } from '../ui/Btn';
import { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { purchaseProject, Project } from '../../game/projects';
import { useRevealHighlight } from '../ui/useRevealHighlight';

interface Props {
  snap: DisplaySnapshot;
  projects: readonly { project: Project; canAfford: boolean }[];
}

interface ProjectButtonProps {
  project: Project;
  title: LocalizedText;
  price: LocalizedText;
  canAfford: boolean;
}

// The catalog object is stable. Only dynamic titles and prices need to be
// resolved by the parent so they can change without passing a whole frame.
const ProjectButton = memo(function ProjectButton({ project, title, price, canAfford }: ProjectButtonProps) {
  useLocale();
  const { id, description } = project;
  const revealKey = `project:${id}`;
  const { isHighlighted, acknowledgeReveal } = useRevealHighlight(revealKey);
  const name = translate(title);
  const priceTag = translate(price);
  const details = translate(description);
  const label = tr("projectsPanel.text", { title: name, priceTag, description: details });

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
      aria-disabled={!canAfford || undefined}
      tabIndex={!canAfford && isHighlighted ? 0 : -1}
      onMouseEnter={acknowledgeReveal}
      onPointerDown={acknowledgeReveal}
      onFocusCapture={acknowledgeReveal}
    >
      <Btn
        className="project-btn"
        aria-label={label}
        disabled={!canAfford}
        onClick={() => {
          if (id === 217 && !window.confirm(tr("projectsPanel.areYouSureYouWantToRestart"))) return;
          game.act(purchaseProject, id);
        }}
      >
        <span className="project-btn-title">{name}</span>
        <span className="project-btn-price">{priceTag}</span>
      </Btn>
      <div className="project-details">
        <div className="project-btn-desc">{details}</div>
      </div>
    </div>
  );
});

export function ProjectsPanel({ snap: s, projects }: Props) {
  useLocale();
  if (!s.projectsFlag) return null;
  if (s.dismantle >= 7) return null;

  return (
    <SectionCard titleKey="projectsPanel.projects" icon={<FlaskConical size={14} />}>
      {projects.length === 0 ? (
        <div className="empty-state">{tr("projectsPanel.noActiveProjects")}</div>
      ) : (
        <div className="project-list">
          {projects.map(({ project, canAfford }) => (
            <ProjectButton
              key={project.id}
              project={project}
              title={typeof project.title === 'function' ? translate(project.title(s)) : project.title}
              price={typeof project.priceTag === 'function' ? translate(project.priceTag(s)) : project.priceTag}
              canAfford={canAfford}
            />
          ))}
        </div>
      )}
    </SectionCard>
  );
}
