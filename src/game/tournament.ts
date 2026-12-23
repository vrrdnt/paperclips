import { strategyText, tournamentSummaryText } from '../i18n/gameText';
import { message, numberValue } from '../i18n/message';
import { GameState } from './state';
import { random } from './random';
import { A, activeArtifactMultiplier } from './artifacts';
import { displayMessage } from './messages';

export const STRATEGIES = ['RANDOM', 'A100', 'B100', 'GREEDY', 'GENEROUS', 'MINIMAX', 'TIT FOR TAT', 'BEAT LAST'] as const;

export function validStrategies(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 &&
    value.every(name => STRATEGIES.includes(name)) && new Set(value).size === value.length;
}

export interface TournamentScore {
  name: string;
  score: number;
}

export interface TournamentSimulation {
  payoff: number[][];
  choiceNames: [string, string];
  scores: TournamentScore[];
  winner: TournamentScore;
  picked: TournamentScore;
  yomiGain: number;
  hMove: number;
  vMove: number;
  hMovePrev: number;
  vMovePrev: number;
}

const CHOICE_PAIRS: [string, string][] = [
  ['cooperate', 'defect'], ['swerve', 'straight'], ['macro', 'micro'],
  ['fight', 'back_down'], ['bet', 'fold'], ['raise_price', 'lower_price'],
  ['opera', 'football'], ['go', 'stay'], ['heads', 'tails'],
  ['particle', 'wave'], ['discrete', 'continuous'], ['peace', 'war'],
  ['search', 'evaluate'], ['lead', 'follow'], ['accept', 'reject'],
  ['accept', 'deny'], ['attack', 'decay'],
];

export function normalizeSelectedStrategy(s: GameState): string {
  if (!s.strategies.includes(s.selectedStrategy)) {
    s.selectedStrategy = s.strategies[0] ?? 'RANDOM';
  }
  return s.selectedStrategy;
}

/** Zero-based entrants for a zero-based round. After the opening row
 * the opponent rotation starts at entrant 1 and wraps through 0. */
export function tournamentMatch(round: number, count: number): [number, number] {
  return [Math.floor(round / count), round < count ? round : (round + 1) % count];
}

export function simulateTournament(
  s: GameState,
  pickedStrat: string,
  strategicAttachment: boolean,
): TournamentSimulation {
  const payoff = [
    [Math.ceil(random(s) * 10), Math.ceil(random(s) * 10)],
    [Math.ceil(random(s) * 10), Math.ceil(random(s) * 10)],
  ];
  const choiceNames = CHOICE_PAIRS[Math.floor(random(s) * CHOICE_PAIRS.length)];
  const active = [...s.strategies];
  const totals: Record<string, number> = {};
  for (const name of active) totals[name] = 0;

  let hMove = s.hMove;
  let vMove = s.vMove;
  let hMovePrev = s.hMovePrev;
  let vMovePrev = s.vMovePrev;
  const rounds = active.length * active.length;

  for (let roundNum = 0; roundNum < rounds; roundNum++) {
    const [h, v] = tournamentMatch(roundNum, active.length);
    const hName = active[h];
    const vName = active[v];
    for (let r = 0; r < 10; r++) {
      hMovePrev = hMove;
      vMovePrev = vMove;
      // In a self-match both original entries reference the same strategy
      // object; assigning the vertical position also changes the horizontal one.
      hMove = pickMove(s, hName, h === v ? 2 : 1, payoff, hMovePrev, vMovePrev);
      vMove = pickMove(s, vName, 2, payoff, hMovePrev, vMovePrev);

      if (hMove === 1 && vMove === 1) {
        totals[hName] += payoff[0][0];
        totals[vName] += payoff[0][0];
      } else if (hMove === 1 && vMove === 2) {
        totals[hName] += payoff[0][1];
        totals[vName] += payoff[1][0];
      } else if (hMove === 2 && vMove === 1) {
        totals[hName] += payoff[1][0];
        totals[vName] += payoff[0][1];
      } else {
        totals[hName] += payoff[1][1];
        totals[vName] += payoff[1][1];
      }
    }
  }

  const scores = rankScores(active.map(name => ({ name, score: totals[name] })));
  const picked = scores.find(score => score.name === pickedStrat) ?? scores[0];

  return {
    payoff,
    choiceNames,
    scores,
    winner: scores[0],
    picked,
    yomiGain: calculateYomiGain(scores, picked, s.yomiBoost, strategicAttachment),
    hMove,
    vMove,
    hMovePrev,
    vMovePrev,
  };
}

function rankScores(scores: TournamentScore[]): TournamentScore[] {
  const temp = [...scores];
  const results: TournamentScore[] = [];
  for (let n = 0; n < scores.length; n++) {
    let tempHigh = 0;
    let tempWinnerPtr = 0;
    for (let i = 0; i < temp.length; i++) {
      if (temp[i].score > tempHigh) {
        tempWinnerPtr = i;
        tempHigh = temp[i].score;
      }
    }
    results.push(temp[tempWinnerPtr]);
    temp.splice(tempWinnerPtr, 1);
  }
  return results;
}

function calculateYomiGain(
  scores: TournamentScore[],
  picked: TournamentScore,
  yomiBoost: number,
  strategicAttachment: boolean,
): number {
  const placement = scores.findIndex(score => score.name === picked.name);
  const beatBoost = Math.max(1, scores.length - placement - 1);
  let yomiGain = picked.score * yomiBoost * beatBoost;

  if (strategicAttachment) {
    const winningScore = scores[0]?.score ?? 0;
    const placeScore = findPlaceScore(scores);
    const showScore = findShowScore(scores, placeScore);
    if (picked.score === winningScore) yomiGain += 50000;
    else if (picked.score === placeScore) yomiGain += 30000;
    else if (picked.score === showScore) yomiGain += 20000;
  }

  return yomiGain;
}

function findPlaceScore(scores: TournamentScore[]): number {
  for (let i = 1; i < scores.length; i++) {
    if (scores[i].score < scores[i - 1].score) return scores[i].score;
  }
  return 0;
}

function findShowScore(scores: TournamentScore[], placeScore: number): number {
  for (let i = 1; i < scores.length; i++) {
    if (scores[i].score < placeScore) return scores[i].score;
  }
  return 0;
}

function pickMove(
  s: GameState,
  name: string,
  currentPos: number,
  payoff: number[][],
  hMovePrev: number,
  vMovePrev: number,
): number {
  switch (name) {
    case 'A100':
      return 1;
    case 'B100':
      return 2;
    case 'GREEDY':
      return findBiggestPayoff(payoff) < 3 ? 1 : 2;
    case 'GENEROUS': {
      const biggest = findBiggestPayoff(payoff);
      return biggest === 1 || biggest === 3 ? 1 : 2;
    }
    case 'MINIMAX': {
      const biggest = findBiggestPayoff(payoff);
      return biggest === 1 || biggest === 3 ? 2 : 1;
    }
    case 'TIT FOR TAT':
      return currentPos === 1 ? vMovePrev : hMovePrev;
    case 'BEAT LAST':
      return whatBeatsLast(currentPos, payoff, hMovePrev, vMovePrev);
    default:
      return random(s) < 0.5 ? 1 : 2;
  }
}

export const TOURNAMENT_MATCH_TICKS = 100;
export const AUTO_TOURNEY_DELAY_TICKS = 300;

export const MODELING = { book: 223, parallel: 224 } as const;

export function modelingSpeed(s: Pick<GameState, 'projectFlags'>) {
  if (s.projectFlags[MODELING.book] !== 1) return 1;
  return s.projectFlags[MODELING.parallel] === 1 ? 4 : 2;
}

type TournamentState = Pick<GameState,
  'strategyEngineFlag' | 'dismantle' | 'currentTournament' | 'operations' | 'newTourneyCost'>;

export function canRunTourney(s: TournamentState): boolean {
  return !!s.strategyEngineFlag && s.dismantle < 4 &&
    (s.currentTournament?.ticksRemaining ?? 0) <= 0 &&
    (s.currentTournament?.pendingYomi ?? 0) <= 0 && s.operations >= s.newTourneyCost;
}

export function runTourney(s: GameState, pickedStrat: string): boolean {
  if (!canRunTourney(s)) return false;
  s.selectedStrategy = s.strategies.includes(pickedStrat) ? pickedStrat : normalizeSelectedStrategy(s);
  s.standardOps -= s.newTourneyCost;
  s.operations = Math.floor(s.standardOps + s.tempOps);
  const result = simulateTournament(s, s.selectedStrategy, s.projectFlags[128] === 1);
  s.hMove = result.hMove;
  s.vMove = result.vMove;
  s.hMovePrev = result.hMovePrev;
  s.vMovePrev = result.vMovePrev;
  s.tourneyResult = result.scores.map((sc, i) => `${i + 1}. ${sc.name}: ${sc.score}`).join(' | ');
  s.tourneyCount++;
  s.autoTourneyTicks = 0;
  const totalRounds = s.strategies.length * s.strategies.length;
  s.currentTournament = {
    stratH: s.selectedStrategy, stratV: result.winner.name,
    payoff: result.payoff, choiceNames: result.choiceNames, totalRounds,
    results: result.scores.map(sc => `${sc.name}: ${sc.score}`),
    pendingYomi: result.yomiGain,
    baseYomi: result.yomiGain,
    ticksRemaining: totalRounds * TOURNAMENT_MATCH_TICKS,
    strategies: [...s.strategies],
  };
  return true;
}

/** Rewards and auto-run timing continue without any mounted React component. */
export function tickTournament(s: GameState): void {
  const tournament = s.currentTournament;
  if (!s.strategyEngineFlag || s.dismantle >= 4 || !tournament) {
    s.autoTourneyTicks = 0;
    return;
  }
  if (tournament.ticksRemaining > 0) {
    // Keep saves in 1× work units. Purchasing between ticks speeds up
    // only the remaining work, without rerolling scores or skipping payout.
    tournament.ticksRemaining = Math.max(0, tournament.ticksRemaining - modelingSpeed(s));
    if (tournament.ticksRemaining > 0) return;
    // Mobile allows equipping the lattice just before the tournament ends.
    // Preserve already-calculated rewards from older saves once; their original
    // activation state cannot reliably be recovered from the current loadout.
    const earned = tournament.baseYomi === undefined ? tournament.pendingYomi
      : Math.floor(tournament.baseYomi * activeArtifactMultiplier(s, A.ZERO_DETERMINANT_LATTICE));
    s.yomi += earned;
    tournament.pendingYomi = 0;
    if (tournament.baseYomi !== undefined) tournament.baseYomi = 0;
    displayMessage(s, message("log.strategicModelingResults", { tourneyResult: tournamentSummaryText(s.tourneyResult) }));
    displayMessage(s, message("log.selectedYomiEarned", { stratH: strategyText(tournament.stratH), earned: numberValue(earned) }));
    s.autoTourneyTicks = 0;
    return;
  }
  if (!s.autoTourneyFlag || !s.autoTourneyStatus) return;
  s.autoTourneyTicks = Math.min(AUTO_TOURNEY_DELAY_TICKS, s.autoTourneyTicks + 1);
  if (s.autoTourneyTicks >= AUTO_TOURNEY_DELAY_TICKS) runTourney(s, normalizeSelectedStrategy(s));
}

function findBiggestPayoff(payoff: number[][]): number {
  const aa = payoff[0][0];
  const ab = payoff[0][1];
  const ba = payoff[1][0];
  const bb = payoff[1][1];
  if (aa >= ab && aa >= ba && aa >= bb) return 1;
  if (ab >= aa && ab >= ba && ab >= bb) return 2;
  if (ba >= aa && ba >= ab && ba >= bb) return 3;
  return 4;
}

function whatBeatsLast(
  myPos: number,
  payoff: number[][],
  hMovePrev: number,
  vMovePrev: number,
): number {
  const opponentLastMove = myPos === 1 ? vMovePrev : hMovePrev;
  if (opponentLastMove === 1) {
    return payoff[0][0] > payoff[1][0] ? 1 : 2;
  }
  return payoff[0][1] > payoff[1][1] ? 1 : 2;
}
