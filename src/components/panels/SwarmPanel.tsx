import { memo } from 'react';
import { useGraphics } from '../../browser/display';
import { Users } from 'lucide-react';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { entertainSwarm, setSlider, synchSwarm } from '../../game/actions';
import { TICK_MS } from '../../game/engine';
import { autonomousDurationText } from '../../game/offline';
import { game } from '../../game/runtime';
import { swarmForecast } from '../../game/systems/swarm';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { SectionCard } from '../ui/SectionCard';
import { Slider } from '../ui/Slider';
import { SwarmRelay } from '../ui/SwarmRelay';

type Forecast = ReturnType<typeof swarmForecast>;

const Balance = memo(function Balance({ position, probe, working, thinking, formation }: {
  position: number;
  probe: boolean;
  working: boolean;
  thinking: boolean;
  formation: number;
}) {
  useLocale();
  const graphics = useGraphics();
  const decimals = Number.isInteger(position / 2) ? 0 : Number.isInteger(position) ? 1 : 2;
  const work = localizedNumber(100 - position / 2, decimals);
  const think = localizedNumber(position / 2, decimals);
  return <div className="swarm-balance" data-focus={position < 100 ? 'work' : position > 100 ? 'think' : 'balanced'}>
    {graphics && <SwarmRelay position={position} probe={probe} working={working} thinking={thinking} formation={formation} />}
    <div className="swarm-balance-track">
      <Slider className="swarm-balance-slider" min={0} max={200} value={position}
        aria-label={tr('swarmPanel.swarmWorkVsThinkBalance')}
        aria-valuetext={tr('swarmPanel.focusSplit', { work, think })}
        onInput={value => { game.act(setSlider, value); }} />
    </div>
    <div className="swarm-balance-labels">
      <span className="swarm-balance-work">{tr('swarmPanel.work', { percent: work })}</span>
      <div>{tr(probe ? 'swarmPanel.probeFocus' : 'swarmPanel.droneFocus')}</div>
      <span className="swarm-balance-think">{tr('swarmPanel.think', { percent: think })}</span>
    </div>
  </div>;
});

function pauseReason(status: Forecast['status']) {
  if (status === 3) return tr('swarmPanel.bored');
  if (status === 5) return tr('swarmPanel.imbalance');
  if (status === 6) return tr('swarmPanel.noPower');
  if (status === 9) return tr('swarmPanel.reboot', { project: tr('projects.130.title').trim() });
  return tr('swarmPanel.notEnough');
}

function estimate(amount: number, seconds: number | null) {
  if (seconds === null) return tr('swarmPanel.giftsPaused');
  if (seconds === 0) return tr('swarmPanel.ready', { amount });
  const minutes = Math.ceil(seconds / 60);
  const time = seconds < 3600 ? autonomousDurationText(seconds * 1000) :
    tr('swarmPanel.hours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
  return tr('swarmPanel.estimate', { amount, time });
}

const Gifts = memo(function Gifts({ status, percent, amount, available, seconds }: Pick<Forecast, 'status' | 'percent' | 'amount'> & {
  available: number;
  seconds: number | null;
}) {
  useLocale();
  const detail = estimate(amount, seconds);
  return <div className="swarm-output">
    <div className="swarm-estimate">
      <span>{tr('computingPanel.swarmGifts')} <strong>{localizedNumber(available)}</strong></span>
      <span>{seconds === null && status === 0 ? tr('swarmPanel.workOnly') : detail}</span>
    </div>
    <div className="swarm-charge" role="meter" aria-label={tr('swarmPanel.nextGift')}
      aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
      aria-valuetext={tr('swarmPanel.giftProgress', { percent, detail })}>
      <div style={{ width: `${percent}%` }} />
    </div>
    {seconds === null && status !== 0 && <p>{pauseReason(status)}</p>}
  </div>;
});

export function SwarmPanel({ snap: s }: { snap: DisplaySnapshot }) {
  useLocale();
  const closing = s.dismantle >= 2;
  if (!s.swarmFlag || (closing && s.endTimer2 >= 150)) return null;
  const { size, status, percent, amount, ticks } = swarmForecast(s);
  const showStatus = !closing || s.endTimer2 < 100;
  const showGifts = !closing || s.endTimer2 < 50;
  const probe = s.spaceFlag === 1;
  const seconds = ticks === null ? null : ticks === 1 ? 0 : Math.ceil(ticks * TICK_MS / 1000);

  return <SectionCard className="swarm-panel" titleKey={probe ? 'swarmPanel.probeSwarm' : 'swarmPanel.droneSwarm'}
    icon={<Users size={14} />}>
    <div className="swarm-summary">
      <span>{tr('swarmPanel.swarmSize')} <strong>{localizedNumber(size)}</strong></span>
      {showStatus && status !== 7 && (
        <span className="swarm-condition" title={tr('swarmPanel.status')} data-status={status}>
          {tr(`swarm.status.${status}`)}
        </span>
      )}
    </div>
    <ActionGroup className="swarm-actions" aria-label={tr(probe ? 'swarmPanel.probeSwarm' : 'swarmPanel.droneSwarm')}
      aria-description={status === 7 ? tr('swarmPanel.notEnough') : tr(`swarm.status.${status}`)}>
      <Balance position={s.sliderPos} probe={probe} formation={Math.min(3, size)}
        working={size > 0 && s.powMod > 0 && s.sliderPos < 200}
        thinking={status === 0 && s.sliderPos > 0} />
      {showGifts && <Gifts status={status} percent={percent} amount={amount} available={s.swarmGifts} seconds={seconds} />}
      {showStatus && status === 3 && (
        <Btn variant="primary" onClick={() => { game.act(entertainSwarm); }} disabled={s.creativity < s.entertainCost}>
          {tr('swarmPanel.entertainCreat', { entertainCost: localizedNumber(s.entertainCost) })}
        </Btn>
      )}
      {showStatus && status === 5 && (
        <Btn variant="primary" onClick={() => { game.act(synchSwarm); }} disabled={s.yomi < s.synchCost}>
          {tr('swarmPanel.synchronizeYomi', { synchCost: localizedNumber(s.synchCost) })}
        </Btn>
      )}
    </ActionGroup>
  </SectionCard>;
}
