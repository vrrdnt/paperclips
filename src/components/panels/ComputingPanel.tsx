import { tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { useId, useRef, useState } from 'react';
import { parseBatchAmount } from '../../browser/numericInput';
import { useSelectOnTap } from '../../hooks/useSelectOnTap';
import { Cpu, Brain, Lightbulb } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { addProc, addMem, addProcAmount, addMemAmount } from '../../game/actions';
import { localizedNumber as formatWithCommas } from '../../i18n';

interface Props { snap: DisplaySnapshot; }

const COMPUTE_BATCH_THRESHOLD = 20;

export function ComputingPanel({ snap: s }: Props) {
  useLocale();
  const [batchAmount, setBatchAmount] = useState('');
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const selectOnTap = useSelectOnTap();
  const batchErrorId = useId();

  if (!s.compFlag) return null;
  if (s.dismantle >= 7) return null;

  const opsPct = s.memory > 0 ? Math.min(100, (s.operations / (s.memory * 1000)) * 100) : 0;
  const trustAvailable = Math.max(0, s.trust - (s.processors + s.memory));
  const allocationAvailable = s.humanFlag === 1 ? trustAvailable : s.swarmGifts;
  const canAllocateCompute = trustAvailable > 0 || s.swarmGifts > 0;
  const showProcessorDisplay = s.dismantle < 6;
  const showBatchAllocation = s.humanFlag === 0 && allocationAvailable >= COMPUTE_BATCH_THRESHOLD;
  const parsedBatchAmount = parseBatchAmount(batchAmount);
  const batchAmountValid = parsedBatchAmount !== null && parsedBatchAmount <= allocationAvailable;
  const batchError = !!batchAmount.trim() && !batchAmountValid;

  function applyBatch(target: 'processors' | 'memory') {
    if (!batchAmountValid || parsedBatchAmount === null) return;
    if (target === 'processors') game.act(addProcAmount, parsedBatchAmount);
    else game.act(addMemAmount, parsedBatchAmount);
    setBatchAmount('');
    batchInputRef.current?.blur();
  }

  return (
    <SectionCard titleKey="computingPanel.computing" icon={<Cpu size={14} />}>
      {/* Ops */}
      <div className="stat-row">
        <span className="stat-label">{tr("computingPanel.operations")}</span>
        <span className="stat-value">{tr("computingPanel.text", { operations: formatWithCommas(s.operations), value2: formatWithCommas(s.memory * 1000) })}</span>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${opsPct}%` }} />
      </div>

      <hr className="divider" />

      <ActionGroup aria-label={tr('computingPanel.computing')} aria-describedby="compute-available">
        {/* Processors + Memory */}
        <div className="stat-row" id="compute-available">
          <span className="stat-label">{s.humanFlag === 1 ? tr("computingPanel.trustAvailable") : tr("computingPanel.swarmGifts")}</span>
          <span className="stat-value">{formatWithCommas(allocationAvailable)}</span>
        </div>

        <div className="compute-allocations">
          {showProcessorDisplay && (
            <div>
              <div className="stat-row">
                <span className="stat-label"><Cpu size={10} />{' ' + tr("computingPanel.processors")}</span>
                <span className="stat-value">{s.processors}</span>
              </div>
              <Btn holdRepeat onClick={() => { game.act(addProc); }} disabled={!canAllocateCompute}
                aria-label={tr("computingPanel.addProcessor")}>
                +
              </Btn>
            </div>
          )}
          <div>
            <div className="stat-row">
              <span className="stat-label"><Brain size={10} />{' ' + tr("computingPanel.memory")}</span>
              <span className="stat-value">{s.memory}</span>
            </div>
            <Btn holdRepeat onClick={() => { game.act(addMem); }} disabled={!canAllocateCompute}
              aria-label={tr("computingPanel.addMemory")}>
              +
            </Btn>
          </div>
        </div>

        {/* Batch allocation */}
        {showBatchAllocation && (
          <ActionGroup className="compute-batch-control" aria-label={tr('computingPanel.batchAllocation')}
            aria-description={tr('computingPanel.max', { value1: formatWithCommas(Math.floor(allocationAvailable)) })}>
            <div className="stat-row compute-batch-head">
              <span className="stat-label">{tr("computingPanel.batchAllocation")}</span>
              <span className="stat-value dim">{tr("computingPanel.max", { value1: formatWithCommas(Math.floor(allocationAvailable)) })}</span>
            </div>
            <div className="compute-batch-entry">
              <input
                ref={batchInputRef}
                className="compute-batch-input"
                type="text"
                inputMode="numeric"
                value={batchAmount}
                placeholder={tr("computingPanel.amount")}
                aria-label={tr("computingPanel.batchAllocationAmount")}
                aria-invalid={batchError}
                aria-describedby={batchError ? batchErrorId : undefined}
                onChange={event => setBatchAmount(event.currentTarget.value)}
                {...selectOnTap}
              />
              <Btn onClick={() => setBatchAmount(String(Math.floor(allocationAvailable)))}>{tr("computingPanel.max2")}</Btn>
            </div>
            {batchError && <span id={batchErrorId} className="amount-error">
              {tr('computingPanel.invalidBatch', { max: formatWithCommas(Math.floor(allocationAvailable)) })}
            </span>}
            <div className="compute-batch-actions">
              {showProcessorDisplay && (
                <Btn onClick={() => applyBatch('processors')} disabled={!batchAmountValid}>
                  <Cpu size={12} />{tr("computingPanel.processors")}</Btn>
              )}
              <Btn onClick={() => applyBatch('memory')} disabled={!batchAmountValid}>
                <Brain size={12} />{tr("computingPanel.memory")}</Btn>
            </div>
          </ActionGroup>
        )}
      </ActionGroup>

      {/* Trust — human phase only */}
      {s.humanFlag === 1 && (
        <>
          <hr className="divider" />
          <div className="stat-row">
            <span className="stat-label">{tr("computingPanel.trust")}</span>
            <span className="stat-value">{s.trust}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">{tr("computingPanel.nextTrustAt")}</span>
            <span className="stat-value dim">{tr("computingPanel.clips", { nextTrust: formatWithCommas(s.nextTrust) })}</span>
          </div>
        </>
      )}

      {/* Creativity */}
      {s.creativityOn && (
        <>
          <hr className="divider" />
          <div className="stat-row">
            <span className="stat-label"><Lightbulb size={10} />{tr("computingPanel.creativity")}</span>
            <span className="stat-value">{formatWithCommas(Math.floor(s.creativity))}</span>
          </div>
        </>
      )}
    </SectionCard>
  );
}
