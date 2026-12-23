import { memo } from 'react';
import { Swords } from 'lucide-react';
import { tr, translate, localizedNumber } from '../../i18n';
import { numberValue } from '../../i18n/message';
import { strategyText, tournamentSummaryText } from '../../i18n/gameText';
import { useLocale } from '../../i18n/react';
import { TICK_MS } from '../../game/engine';
import { game } from '../../game/runtime';
import { runTourney, toggleAutoTourney } from '../../game/actions';
import { AUTO_TOURNEY_DELAY_TICKS, TOURNAMENT_MATCH_TICKS, canRunTourney, tournamentMatch } from '../../game/tournament';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { SectionCard } from '../ui/SectionCard';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { PayoffGrid } from './PayoffGrid';
import { ModelingSpeed } from './ModelingSpeed';

type Tournament = NonNullable<DisplaySnapshot['currentTournament']>;
type ControlsProps = Pick<DisplaySnapshot, 'strategies' | 'selectedStrategy' | 'newTourneyCost'> & {
  auto: boolean | null;
  canStart: boolean;
  hasEntry: boolean;
};

const TournamentControls = memo(function TournamentControls({
  strategies, selectedStrategy, newTourneyCost, auto, canStart, hasEntry,
}: ControlsProps) {
  useLocale();
  return <>
    <div className={hasEntry ? 'strategy-queue' : undefined}>
      {hasEntry && <span id="strategy-queue">{tr('strategyPanel.nextTournament')}</span>}
      <select className="strat-select" aria-label={tr('strategyPanel.tournamentStrategy')}
        aria-describedby={hasEntry ? 'strategy-queue' : undefined}
        value={selectedStrategy}
        onChange={event => {
          const pick = event.currentTarget.value;
          game.act(state => { state.selectedStrategy = pick; });
        }}>
        {strategies.map(name => (
          <option key={name} value={name}>{translate(strategyText(name))}</option>
        ))}
      </select>
    </div>
    <ActionGroup className="row strategy-actions" aria-label={tr('strategyPanel.strategy')}
      aria-description={translate(strategyText(selectedStrategy))}>
      <Btn disabled={!canStart} onClick={() => {
        if (game.act(runTourney, selectedStrategy)) game.save();
      }}>{tr('strategyPanel.runTournamentOps', { newTourneyCost: localizedNumber(newTourneyCost) })}</Btn>
      {auto !== null && (
        <Btn onClick={() => { game.act(toggleAutoTourney); }} aria-pressed={auto}
          variant={auto ? 'success' : 'default'}>
          {tr('strategyPanel.auto', { value1: auto ? tr('businessPanel.on') : tr('businessPanel.off') })}
        </Btn>
      )}
    </ActionGroup>
  </>;
});

const RoundProgress = memo(function RoundProgress({
  round, totalRounds, strategies, stratH,
}: Pick<Tournament, 'totalRounds' | 'strategies' | 'stratH'> & { round: number }) {
  useLocale();
  // Use the entrants at the start, even if another strategy just unlocked.
  const [row, column] = tournamentMatch(round - 1, strategies.length);
  const matchup = tr('strategyPanel.vs', {
    value1: strategyText(strategies[row]), value2: strategyText(strategies[column]),
  });
  const label = tr('strategyPanel.round', { animRound: round, totalRounds, value3: matchup });
  return <div className="tournament-progress">
    <div className="tournament-entry">{tr('strategyPanel.entry', { pick: strategyText(stratH) })}</div>
    <div className="tournament-ticks" role="progressbar" aria-label={tr('strategyPanel.progress')}
      aria-valuemin={0} aria-valuemax={totalRounds} aria-valuenow={round} aria-valuetext={label}
      style={{ backgroundSize: `${100 / totalRounds}% 100%` }}>
      <div style={{ width: `${100 * round / totalRounds}%` }} />
    </div>
    <div>{label}</div>
  </div>;
});

function unpackScore(result: string) {
  // The save protocol stores "NAME: score". Preserve unrecognized legacy text.
  const match = /^(.+): (\d+(?:\.\d)?)$/.exec(result);
  const score = match ? Number(match[2]) : NaN;
  if (!match || !Number.isSafeInteger(score * 10)) return { name: result, score: null };
  return { name: match[1], score, decimals: match[2].includes('.') ? 1 : 0 };
}

const Standings = memo(function Standings({ tournament }: { tournament: Tournament }) {
  useLocale();
  const scores = tournament.results.map(unpackScore);
  const high = Math.max(1, scores[0]?.score ?? 0);
  return <ol className="tournament-standings" role="list" aria-label={tr('strategyPanel.scores')}>
    {scores.map(({ name, score, decimals }, index) => {
      const played = name === tournament.stratH;
      return <li key={index} data-played={played || undefined}>
        <span className="tournament-rank">{localizedNumber(index + 1)}</span>
        <span className="tournament-name">
          {translate(strategyText(name))}
          {played && <span className="tournament-mark">{tr('strategyPanel.yourPick')}</span>}
        </span>
        <span className="tournament-rule" aria-hidden="true">
          <span style={{ width: `${Math.min(100, 100 * (score ?? 0) / high)}%` }} />
        </span>
        <span className="tournament-points">{score === null ? '' : localizedNumber(score, decimals)}</span>
      </li>;
    })}
  </ol>;
});

function autoStatus(s: DisplaySnapshot): string {
  const shortage = Math.ceil(s.newTourneyCost - s.operations);
  if (shortage > 0) return tr('strategyPanel.autoWaiting', { amount: numberValue(shortage) });
  const seconds = Math.ceil((AUTO_TOURNEY_DELAY_TICKS - s.autoTourneyTicks) * TICK_MS / 1000);
  return seconds > 0 ? tr('strategyPanel.autoIn', { seconds }) : tr('strategyPanel.autoReady');
}

export function StrategyPanel({ snap: s }: { snap: DisplaySnapshot }) {
  useLocale();
  if (!s.strategyEngineFlag || s.dismantle >= 4) return null;
  const t = s.currentTournament;
  const running = !!t && t.ticksRemaining > 0;
  const auto = s.autoTourneyFlag === 1 ? s.autoTourneyStatus === 1 : null;

  return (
    <SectionCard titleKey="strategyPanel.strategy" icon={<Swords size={14} />}>
      <div className="stat-row">
        <span className="stat-label">{tr('strategyPanel.yomi')}</span>
        <span className="stat-value-lg">{localizedNumber(s.yomi)}</span>
      </div>
      <hr className="divider" />
      <div className="col strategy-board">
        <TournamentControls strategies={s.strategies} selectedStrategy={s.selectedStrategy}
          newTourneyCost={s.newTourneyCost} auto={auto} hasEntry={!!t}
          canStart={canRunTourney(s)} />
        <ModelingSpeed snap={s} />
        {t ? <>
          {running
            ? <RoundProgress round={t.totalRounds - Math.ceil(t.ticksRemaining / TOURNAMENT_MATCH_TICKS) + 1}
                totalRounds={t.totalRounds} strategies={t.strategies} stratH={t.stratH} />
            : <div className="tournament-result">
                <strong>{tr('strategyPanel.winnerMatchups', {
                  stratV: strategyText(t.stratV), totalRounds: t.totalRounds,
                })}</strong>
                {auto && <span>{autoStatus(s)}</span>}
              </div>}
          <PayoffGrid payoff={t.payoff} choiceNames={t.choiceNames} running={running} />
          {!running && <Standings tournament={t} />}
        </> : <div className="dim strategy-intro">{translate(tournamentSummaryText(s.tourneyResult))}</div>}
      </div>
    </SectionCard>
  );
}
