import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { tr, translate } from '../i18n';
import { useLocale } from '../i18n/react';
import { CHANGELOG, previewChanges, releaseSource } from '../changelog';
import { Btn } from './ui/Btn';
import { Dialog } from './ui/Dialog';

function searchText(text: string, locale: string) {
  return text.normalize('NFKC').toLocaleLowerCase(locale);
}

// The game header publishes new counts ten times a second. Only a search or
// language change should rebuild the release list while the player reads it.
export const ChangelogModal = memo(function ChangelogModal({ onClose }: { onClose: () => void }) {
  const locale = useLocale();
  const [filter, setFilter] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const releases = useMemo(() => CHANGELOG.map((entry, i) => {
    const title = translate(entry.title);
    const changes = entry.changes.map(translate);
    const version = tr('changelogModal.v', { version: entry.version });
    return { entry, title, changes, version, url: releaseSource(entry, CHANGELOG[i + 1]),
      search: searchText([version, entry.date, title, ...changes].join(' '), locale) };
  }), [locale]);
  const previewTitle = tr('changelog.preview.title');
  const preview = previewChanges.map(translate);
  const terms = searchText(filter, locale).trim().split(/\s+/);
  const matches = (text: string) => terms.every(term => text.includes(term));
  const current = matches(searchText([previewTitle, __APP_COMMIT__, ...preview].join(' '), locale));
  const earlier = releases.filter(item => matches(item.search));
  const count = earlier.length + Number(current);
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = 0; }, [filter, locale]);

  return <Dialog title={tr('changelogModal.changelog')} className="changelog-dialog" onClose={onClose}>
    <div className="changelog-modal-head">
      <div>
        <h2 className="changelog-title">{tr('changelogModal.changelog')}</h2>
        <div className="changelog-subtitle">
          {__APP_COMMIT__ ? tr('changelogModal.build', { revision: __APP_COMMIT__ }) : tr('changelogModal.versionHistory')}
        </div>
      </div>
      <Btn className="dialog-close" onClick={onClose} aria-label={tr('changelogModal.closeChangelog')}>
        <X size={16} aria-hidden="true" />
      </Btn>
    </div>
    <div className="changelog-search">
      <Search size={16} aria-hidden="true" />
      <input type="search" aria-label={tr('changelogModal.search')} placeholder={tr('changelogModal.placeholder')}
        value={filter} onChange={event => setFilter(event.target.value)} autoComplete="off"
        onKeyDown={event => {
          if (event.key !== 'Escape' || !filter || event.nativeEvent.isComposing) return;
          event.preventDefault();
          setFilter('');
        }} />
    </div>
    <div className="changelog-list" ref={list} tabIndex={0} role="region" aria-label={tr('changelogModal.versionHistory')}>
      <div role="status">{filter.trim() && (count
        ? tr('changelogModal.results', { count }) : tr('changelogModal.noMatches'))}</div>
      {current && <section className="changelog-preview">
        <h3>{previewTitle}</h3>
        <ul>{preview.map((text, i) => <li key={i}>{text}</li>)}</ul>
      </section>}
      {earlier.length > 0 && <h3 className="changelog-history">{tr('changelogModal.history')}</h3>}
      {earlier.map(({ entry, title, changes, version, url }) => (
        <section className="changelog-entry" key={entry.version}>
          <div className="changelog-entry-head">
            <a className="changelog-version" href={url} target="_blank" rel="noopener noreferrer"
              aria-label={tr('changelogModal.releaseLink', { version: entry.version })}>
              {version}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <time dateTime={entry.date}>{entry.date}</time>
          </div>
          <h4>{title}</h4>
          <ul>{changes.map((text, i) => <li key={i}>{text}</li>)}</ul>
        </section>
      ))}
    </div>
  </Dialog>;
});
