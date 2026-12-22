import { memo, type RefObject, type MutableRefObject } from 'react';
import { Factory, Cpu, FlaskConical, Swords, Rocket, Check } from 'lucide-react';
import { tr, localizedNumber } from '../i18n';
import { numberValue } from '../i18n/message';
import { useLocale } from '../i18n/react';

export type Section = 'Production' | 'Computing' | 'Projects' | 'Strategy' | 'Fleet';
const sectionLabels = {
  Production: 'sections.production', Computing: 'sections.computing', Projects: 'sections.projects',
  Strategy: 'sections.strategy', Fleet: 'sections.fleet',
} as const;
const sectionIcons = { Production: Factory, Computing: Cpu, Projects: FlaskConical, Strategy: Swords, Fleet: Rocket };

interface Props {
  sections: readonly Section[];
  active: Section;
  projectCount: number;
  purchasable: number;
  unread: number;
  navRef: RefObject<HTMLElement>;
  tabRefs: MutableRefObject<Partial<Record<Section, HTMLButtonElement | null>>>;
  onSelect: (section: Section) => void;
}

// Ordinary simulation frames change none of these labels or focus targets.
export const SectionTabs = memo(function SectionTabs({
  sections, active, projectCount, purchasable, unread, navRef, tabRefs, onSelect,
}: Props) {
  useLocale();
  const projectSummary = tr('gameLayout.projectStatus', {
    count: numberValue(projectCount), purchasable: numberValue(purchasable), new: numberValue(unread),
  });

  return <nav ref={navRef} className="section-tabs" role="tablist" aria-label={tr("gameLayout.gameSections")}>
    {sections.map((section, index) => {
      const Icon = sectionIcons[section];
      return <button key={section} id={`section-tab-${section}`} ref={element => { tabRefs.current[section] = element; }}
        type="button" role="tab" aria-selected={active === section} aria-controls="game-section-panel"
        aria-describedby={section === 'Projects' ? 'projects-tab-summary' : undefined}
        title={section === 'Projects' ? projectSummary : undefined}
        tabIndex={active === section ? 0 : -1} onClick={() => onSelect(section)}
        onKeyDown={event => {
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? sections.length - 1
            : event.key === 'ArrowRight' ? (index + 1) % sections.length
            : event.key === 'ArrowLeft' ? (index + sections.length - 1) % sections.length : -1;
          if (next < 0) return;
          event.preventDefault();
          onSelect(sections[next]);
          tabRefs.current[sections[next]]?.focus({ preventScroll: true });
        }}>
        <span className="section-tab-symbol" aria-hidden="true">
          <Icon size={18} />
          {section === 'Projects' && projectCount > 0 && <span
            className={`project-tab-badge${purchasable ? ' is-purchasable' : ''}${unread ? ' has-new' : ''}`}>
            {purchasable > 0 && <Check size={10} strokeWidth={3} />}
            {localizedNumber(projectCount)}
            {unread > 0 && <span className="project-tab-new" />}
          </span>}
        </span>
        <span className="section-tab-label">{tr(sectionLabels[section])}</span>
        {section === 'Projects' && <span id="projects-tab-summary" hidden>{projectSummary}</span>}
      </button>;
    })}
  </nav>;
});
