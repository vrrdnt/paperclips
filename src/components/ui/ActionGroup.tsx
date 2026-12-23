import type { HTMLAttributes, ReactNode } from 'react';
import { useKeyboardRecovery } from '../../hooks/useKeyboardRecovery';

type Props = Pick<HTMLAttributes<HTMLDivElement>, 'className' | 'style' | 'aria-description' | 'aria-describedby'> & {
  'aria-label': string;
  children: ReactNode;
};

// A final purchase can disable or remove its own button. Keep keyboard
// focus here until the player chooses another control. In particular a
// held Enter must not undo the purchase or trigger a neighboring action.
export function ActionGroup(props: Props) {
  const recovery = useKeyboardRecovery();
  return <div {...props} {...recovery} role="group" data-action-group="" />;
}
