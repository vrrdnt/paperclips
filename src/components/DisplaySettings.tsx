import { SlidersHorizontal, X } from 'lucide-react';
import { setDisplay, useDisplay } from '../browser/display';
import { tr } from '../i18n';
import { useLocale } from '../i18n/react';
import { Btn } from './ui/Btn';
import { Dialog } from './ui/Dialog';

export function DisplaySettings({ onClose }: { onClose: () => void }) {
  useLocale();
  const options = useDisplay();
  const title = tr('settings.title');
  return <Dialog className="display-settings" title={title} onClose={onClose}>
    <div className="dialog-heading">
      <h2><SlidersHorizontal size={17} aria-hidden="true" />{title}</h2>
      <Btn className="dialog-close" onClick={onClose} aria-label={tr('console.close')}><X size={16} aria-hidden="true" /></Btn>
    </div>
    {(['graphics', 'reduceMotion', 'contrast'] as const).map(option =>
      <label className="display-option" key={option}>
        <input type="checkbox" checked={options[option]} aria-labelledby={option} aria-describedby={option + '-hint'}
          onChange={e => setDisplay({ ...options, [option]: e.target.checked })} />
        <span><strong id={option}>{tr(`settings.${option}`)}</strong>
          <span id={option + '-hint'}>{tr(`settings.${option}Hint`)}</span></span>
      </label>)}
    <p>{tr('settings.device')}</p>
  </Dialog>;
}
