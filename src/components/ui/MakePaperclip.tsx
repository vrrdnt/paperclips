import { memo } from 'react';
import { clipClick } from '../../game/actions';
import { game } from '../../game/runtime';
import { useKeyboardRecovery } from '../../hooks/useKeyboardRecovery';
import { tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Btn } from './Btn';

export const MakePaperclip = memo(function MakePaperclip({ available }: { available: boolean }) {
  useLocale();
  const recovery = useKeyboardRecovery();
  return <div {...recovery} className="manual-press" role="group"
    aria-label={tr(available ? 'businessPanel.makePaperclip' : 'workshop.noWire')}>
    <Btn variant="primary" full holdRepeat onClick={() => game.act(clipClick)} disabled={!available}>
      {tr('businessPanel.makePaperclip')}
    </Btn>
  </div>;
});
