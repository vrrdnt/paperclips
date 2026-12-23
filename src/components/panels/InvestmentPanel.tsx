import { memo } from 'react';
import { BarChart2 } from 'lucide-react';
import { localizedNumber, localizedShort, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { useKeyboardRecovery } from '../../hooks/useKeyboardRecovery';
import { game } from '../../game/runtime';
import type { Stock } from '../../game/state';
import { investDeposit, investWithdraw, investUpgrade } from '../../game/actions';
import { holdingsValue, transferQuote } from '../../game/systems/investments';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { SectionCard } from '../ui/SectionCard';
import { Sparkline } from '../ui/Sparkline';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { HoldingsTable, Profit } from './HoldingsTable';

interface Props {
  snap: DisplaySnapshot;
  portfolioHistory: number[];
  onInspect: (stock: Stock) => void;
}

const RISK_OPTIONS = ['low', 'med', 'hi'] as const;

const Portfolio = memo(function Portfolio({
  stocks, bankroll, history,
}: Pick<DisplaySnapshot, 'stocks' | 'bankroll'> & { history: number[] }) {
  useLocale();
  const invested = holdingsValue(stocks);
  const profit = stocks.reduce((sum, stock) => sum + stock.profit, 0);
  return <>
    <div className="stat-row">
      <span className="stat-label">{tr('investmentPanel.portfolio')}</span>
      <span className="stat-value-lg">${localizedNumber(bankroll + invested, 2)}</span>
    </div>
    {history.length > 0 && <Sparkline data={history} metric="portfolio" />}
    <hr className="divider" />
    <div className="stat-row" id="investment-cash">
      <span className="stat-label">{tr('investmentPanel.cash')}</span>
      <span className="stat-value">${localizedNumber(bankroll, 2)}</span>
    </div>
    {stocks.length > 0 && <>
      <div className="stat-row">
        <span className="stat-label">{tr('investmentPanel.invested')}</span>
        <span className="stat-value">${localizedNumber(invested, 2)}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">{tr('investmentPanel.pAmpL')}</span>
        <span className="stat-value"><Profit value={profit} /></span>
      </div>
    </>}
    <hr className="divider" />
  </>;
});

const EngineControls = memo(function EngineControls({
  investLevel, investUpgradeCost, investRisk, canUpgrade,
}: Pick<DisplaySnapshot, 'investLevel' | 'investUpgradeCost' | 'investRisk'> & { canUpgrade: boolean }) {
  useLocale();
  const level = tr('investmentPanel.engineLevel', { investLevel });
  return <>
    <ActionGroup className="stat-row investment-engine" aria-label={level}>
      <span className="stat-label">{level}</span>
      <Btn holdRepeat onClick={() => { game.act(investUpgrade); }} disabled={!canUpgrade}>
        {tr('investmentPanel.upgradeYomi', { investUpgradeCost: localizedNumber(investUpgradeCost) })}
      </Btn>
    </ActionGroup>
    <div className="stat-row">
      <label className="stat-label" htmlFor="investment-risk">{tr('investmentPanel.risk')}</label>
      <select id="investment-risk" className="strat-select investment-risk-select" value={investRisk}
        onChange={event => {
          const risk = event.currentTarget.value as typeof investRisk;
          game.act(state => { state.investRisk = risk; });
        }}>
        {RISK_OPTIONS.map(risk => <option key={risk} value={risk}>{tr(`investment.risk.${risk}`)}</option>)}
      </select>
    </div>
  </>;
});

const Transfer = memo(function Transfer({ kind, credit, bonus }: ReturnType<typeof transferQuote> & {
  kind: 'deposit' | 'withdraw';
}) {
  useLocale();
  const label = tr(kind === 'deposit' ? 'investmentPanel.depositAll' : 'investmentPanel.withdraw');
  const amount = '$' + localizedNumber(credit, 2);
  const abbreviated = amount.length > 14;
  const description = [bonus && `${kind}-bonus`, `${kind}-credit`, 'transfer-rule'].filter(Boolean).join(' ');
  return <Btn disabled={credit <= 0} aria-label={label} aria-describedby={description} title={abbreviated ? amount : undefined}
    onClick={() => {
      game.act(kind === 'deposit' ? investDeposit : investWithdraw);
      game.save();
    }}>
    <span>{label}{bonus && <strong id={`${kind}-bonus`}> ×2</strong>}</span>
    <span id={`${kind}-credit`} hidden={abbreviated}>{amount}</span>
    {abbreviated && <span aria-hidden="true">${localizedShort(credit)}</span>}
  </Btn>;
});

export function InvestmentPanel({ snap: s, portfolioHistory, onInspect }: Props) {
  useLocale();
  // The engine always sells the oldest holding first. Keep keyboard
  // navigation in the table if it sells the row that had focus.
  const recovery = useKeyboardRecovery((_, group) => () => {
    (group.querySelector<HTMLButtonElement>('.stock-open') ?? document.getElementById('investment-risk'))?.focus();
  });
  return <SectionCard className="investment-panel" titleKey="investmentPanel.investments" icon={<BarChart2 size={14} />}>
    <Portfolio stocks={s.stocks} bankroll={s.bankroll} history={portfolioHistory} />
    <EngineControls investLevel={s.investLevel} investUpgradeCost={s.investUpgradeCost}
      investRisk={s.investRisk} canUpgrade={s.yomi >= s.investUpgradeCost} />
    <ActionGroup className="investment-transfers" aria-label={tr('investmentPanel.investments')} aria-describedby="investment-cash">
      <Transfer kind="deposit" {...transferQuote(s, 'deposit')} />
      <Transfer kind="withdraw" {...transferQuote(s, 'withdraw')} />
    </ActionGroup>
    <div {...recovery}>
      <p id="transfer-rule" className="transfer-rule">{tr('investmentPanel.transferRule')}</p>
      <HoldingsTable stocks={s.stocks} onInspect={onInspect} />
    </div>
  </SectionCard>;
}
