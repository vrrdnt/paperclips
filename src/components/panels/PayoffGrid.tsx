import { memo, Fragment } from 'react';
import { tr, translate, localizedNumber } from '../../i18n';
import { choiceText } from '../../i18n/gameText';
import { useLocale } from '../../i18n/react';
import { useTournamentAnimation, type TournamentCell } from '../../hooks/useTournamentAnimation';
import type { GameState } from '../../game/state';

type GridProps = Pick<NonNullable<GameState['currentTournament']>, 'payoff' | 'choiceNames'> & { running: boolean };

function choice(name: string) {
  return translate(choiceText(name)).split('_').map((word, i, words) => (
    <Fragment key={i}>{word}{i < words.length - 1 && <>_<wbr /></>}</Fragment>
  ));
}

// The top and left labels describe each pair of choices. Inside each square,
// the first score belongs to the row player and the second to the column player.
export const PayoffGrid = memo(function PayoffGrid({ payoff, choiceNames, running }: GridProps) {
  useLocale();
  const flash = useTournamentAnimation(running, payoff);
  const [a, b] = choiceNames;
  function cell(id: TournamentCell, row: number, column: number) {
    const first = localizedNumber(payoff[row][column]);
    const second = localizedNumber(payoff[column][row]);
    return <td data-highlighted={flash === id || undefined}
      aria-label={tr('strategyPanel.cellScores', { first, second })}>
      <span aria-hidden="true" className="payoff-pair" dir="ltr">
        <strong>{first}</strong><span className="payoff-divider">/</span><span>{second}</span>
      </span>
    </td>;
  }
  const title = tr('strategyPanel.payoffMatrix');
  return (
    <div className="payoff-grid-scroll" role="region" aria-label={title} tabIndex={0}>
      <table className="payoff-grid" aria-label={title}>
        <thead>
          <tr>
            <td className="payoff-legend">{tr('strategyPanel.scoreKey')}</td>
            <th scope="col">{choice(a)}</th>
            <th scope="col">{choice(b)}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{choice(a)}</th>
            {cell('AA', 0, 0)}
            {cell('AB', 0, 1)}
          </tr>
          <tr>
            <th scope="row">{choice(b)}</th>
            {cell('BA', 1, 0)}
            {cell('BB', 1, 1)}
          </tr>
        </tbody>
      </table>
    </div>
  );
});
