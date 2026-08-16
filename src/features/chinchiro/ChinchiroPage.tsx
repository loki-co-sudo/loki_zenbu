import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import {
  playChinchiroRollSample,
  playHandConfirm,
  playLoseSound,
  playPinzoroFanfare,
  unlockAudio,
  vibrate,
} from '@/shared/audio/sound';
import {
  MAX_ROLLS,
  activePlayers,
  applySettlement,
  handRank,
  isEliminated,
  isGameOver,
  isLokiPlayerName,
  judgeDiceRoll,
  LOKI_BLESSING_ROLL,
  nextParentIndex,
  rollThreeDice,
  rollThreeDiceWithLuckBoost,
  settleRound,
  type ChildSettlement,
  type DiceRoll,
  type Hand,
  type Player,
} from './chinchiroEngine';
import { useChinchiroSettings } from './chinchiroStore';
import { useSecrets } from '@/shared/secrets/secretsStore';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { useHydrated } from '@/shared/storage/persist';
import { Die, randomDiceSpin, type DiceSpin } from '@/shared/ui/Die';
import { prefersReducedMotion } from '@/shared/ui/prefersReducedMotion';
import { NumberField } from '@/shared/ui/NumberField';
import { animateDiceCollision } from './diceCollisionPhysics';
import styles from './ChinchiroPage.module.css';

/** サイコロ(正方形)の一辺の半分(px)。`shared/ui/Die.module.css` の .dieUnit のサイズと合わせる。 */
const DIE_HALF_EXTENT_PX = 30;

type Phase = 'setup' | 'handoff' | 'rolling' | 'turn-result' | 'round-result' | 'game-over';

const ROLL_ANIMATION_MS = 900;
const SWIPE_DOWN_THRESHOLD_PX = 40;
/** 役が決まってから結果画面に切り替わるまでの間、出た目を眺められる余韻の時間。 */
const RESULT_REVEAL_DELAY_MS = 2000;
/** ふる前、器に置かれているだけの状態の見た目(役に見えない組み合わせを選んでいる)。 */
const IDLE_DICE_VALUES: [number, number, number] = [2, 3, 5];
const IDLE_SPIN: DiceSpin = { x: 0, y: 0, z: 0 };
/** ふる前、3つを横一列に見せるための固定オフセット(px)。ダイス幅60px + 元のflex gap 16px。 */
const IDLE_GAP_PX = 76;

function randomDiceSpins(): DiceSpin[] {
  return [0, 1, 2].map(() => randomDiceSpin());
}

function handLabel(hand: Hand): string {
  switch (hand.kind) {
    case 'pinzoro':
      return 'ピンゾロ';
    case 'arashi':
      return `アラシ(${hand.number})`;
    case 'shigoro':
      return 'シゴロ';
    case 'me':
      return `出目${hand.number}`;
    case 'hifumi':
      return 'ヒフミ';
    case 'menashi':
      return '目なし';
  }
}

function buildChildOrder(players: Player[], parentIndex: number): Player[] {
  const n = players.length;
  const order: Player[] = [];
  for (let step = 1; step <= n; step++) {
    const idx = (parentIndex + step) % n;
    const p = players[idx]!;
    if (idx !== parentIndex && !isEliminated(p)) order.push(p);
  }
  return order;
}

export default function ChinchiroPage() {
  const { settings, updateSettings } = useChinchiroSettings();
  const isSecretEnabled = useSecrets((s) => s.isSecretEnabled);
  const discoverSecret = useSecrets((s) => s.discoverSecret);

  const [phase, setPhase] = useState<Phase>('setup');
  const [playerCount, setPlayerCount] = useState(3);
  const [names, setNames] = useState<string[]>(
    Array.from({ length: 6 }, (_, i) => `プレイヤー${i + 1}`),
  );

  const [isFreePlay, setIsFreePlay] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [parentIndex, setParentIndex] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [turnQueue, setTurnQueue] = useState<Player[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [currentRolls, setCurrentRolls] = useState<DiceRoll[]>([]);
  const [lastDice, setLastDice] = useState<DiceRoll | null>(null);
  const [diceSpins, setDiceSpins] = useState<DiceSpin[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [turnHand, setTurnHand] = useState<Hand | null>(null);
  const [turnResults, setTurnResults] = useState<{ playerId: string; hand: Hand }[]>([]);
  const [roundSettlement, setRoundSettlement] = useState<{
    childSettlements: ChildSettlement[];
    parentDelta: number;
  } | null>(null);

  const rollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rollLockRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);
  const multiTouchRef = useRef(false);
  const bowlRef = useRef<HTMLButtonElement | null>(null);
  const dieUnitRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);
  const resultRevealTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
      if (resultRevealTimeoutRef.current) clearTimeout(resultRevealTimeoutRef.current);
    },
    [],
  );

  // isRolling が true になった「後」(= Die が実際に DOM にマウントされた後)に始めないと、
  // ターン最初の1投目だけ ref が空で物理演算が空振りする。そのため handleRoll の中では
  // 呼ばず、DOM 反映後に走る effect 側で始める。
  useEffect(() => {
    if (!isRolling || diceSpins.length === 0 || prefersReducedMotion()) return;

    const bowlEl = bowlRef.current;
    if (!bowlEl) return;

    const rect = bowlEl.getBoundingClientRect();
    const paddingX = parseFloat(getComputedStyle(bowlEl).paddingLeft) || 0;
    const stageRadius = Math.max(50, rect.width / 2 - paddingX);

    return animateDiceCollision(dieUnitRefs.current, {
      stageRadius,
      dieHalfExtent: DIE_HALF_EXTENT_PX,
      durationMs: ROLL_ANIMATION_MS,
    });
  }, [isRolling, diceSpins]);

  const hydrated = useHydrated(useChinchiroSettings);
  if (!hydrated) return <HydrationPending />;

  const handlePlayerCountChange = (delta: number) => {
    setPlayerCount((prev) => Math.min(6, Math.max(2, prev + delta)));
  };

  const handleNameChange = (index: number, value: string) => {
    setNames((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const beginRound = (roundPlayers: Player[], parentIdx: number) => {
    const parent = roundPlayers[parentIdx]!;
    setTurnQueue(buildChildOrder(roundPlayers, parentIdx));
    setCurrentPlayer(parent);
    setCurrentRolls([]);
    setLastDice(null);
    setTurnHand(null);
    setTurnResults([]);
    setRoundSettlement(null);
    setPhase('handoff');
  };

  const handleStartGame = () => {
    const initialPlayers: Player[] = names.slice(0, playerCount).map((name, i) => ({
      id: `p${i}`,
      name: name.trim() || `プレイヤー${i + 1}`,
      score: settings.startingScore,
    }));
    setPlayers(initialPlayers);
    setParentIndex(0);
    setRoundNumber(1);
    beginRound(initialPlayers, 0);
  };

  /**
   * フリープレイ(T-720): 名前・人数・持ち点・掛け金の設定を一切挟まず、
   * サイコロを振って役が出るのを見るだけの1人用モード。対戦の「1手番」の
   * ロジック(最大3投・役が出たら打ち切り)だけをそのまま流用し、精算や
   * 手番の受け渡しは行わない。
   */
  const handleStartFreePlay = () => {
    setIsFreePlay(true);
    setCurrentPlayer({ id: 'freeplay', name: '', score: 0 });
    setCurrentRolls([]);
    setLastDice(null);
    setTurnHand(null);
    setTurnResults([]);
    rollLockRef.current = false;
    unlockAudio();
    setPhase('rolling');
  };

  const handleFreePlayRollAgain = () => {
    setCurrentRolls([]);
    setLastDice(null);
    setTurnHand(null);
    rollLockRef.current = false;
    setPhase('rolling');
  };

  const handleExitFreePlay = () => {
    setIsFreePlay(false);
    setCurrentPlayer(null);
    setPhase('setup');
  };

  const handleHandoffReady = () => {
    unlockAudio();
    rollLockRef.current = false;
    setPhase('rolling');
  };

  const finishRoll = (dice: DiceRoll) => {
    setIsRolling(false);
    const nextRolls = [...currentRolls, dice];
    setCurrentRolls(nextRolls);
    const judged = judgeDiceRoll(dice);
    const isFinal = judged !== null || nextRolls.length >= MAX_ROLLS;

    if (!isFinal) {
      rollLockRef.current = false;
      return;
    }

    const hand = judged ?? { kind: 'menashi' as const };
    setTurnHand(hand);
    setTurnResults((prev) => [...prev, { playerId: currentPlayer!.id, hand }]);

    if (!settings.muted) {
      if (hand.kind === 'pinzoro') playPinzoroFanfare();
      else if (hand.kind === 'hifumi' || hand.kind === 'menashi') playLoseSound();
      else playHandConfirm(Math.min(1, handRank(hand) / 900));
    }
    vibrate(hand.kind === 'pinzoro' ? [30, 40, 30, 40, 60] : hand.kind === 'hifumi' || hand.kind === 'menashi' ? 80 : 40);

    // 出た目を少し眺められる余韻を挟んでから結果画面へ(reduced-motionでは即座に切り替える)。
    const revealDelay = prefersReducedMotion() ? 0 : RESULT_REVEAL_DELAY_MS;
    resultRevealTimeoutRef.current = setTimeout(() => setPhase('turn-result'), revealDelay);
  };

  const handleRoll = (boosted = false) => {
    if (phase !== 'rolling' || rollLockRef.current || currentRolls.length >= MAX_ROLLS) return;
    rollLockRef.current = true;
    unlockAudio();

    // ユーザー提案の隠し要素(T-712「ロキの加護」): 名前が「ロキ」のプレイヤーの
    // 3投目だけは、通常のランダムではなく必ず強い役(ピンゾロ)にする。
    // 1・2投目は完全に通常通り(役が出れば打ち切りなので、そこで3投目に届かず発動しない)。
    const isThirdRoll = currentRolls.length === MAX_ROLLS - 1;
    const lokiBlessing =
      isThirdRoll && isSecretEnabled('loki-blessing') && isLokiPlayerName(currentPlayer!.name);

    // 隠し要素(「指先の悪戯」): フリープレイ限定で、2本指タップして振ると
    // `rollThreeDiceWithLuckBoost` の「アドバンテージ」(2回振って強い方を採用)
    // が働く。対戦相手がいる対局では相手を欺くことになるため使わない。
    const luckBoost = boosted && isFreePlay && isSecretEnabled('two-finger-luck');
    if (luckBoost) discoverSecret('two-finger-luck');

    const dice = lokiBlessing ? LOKI_BLESSING_ROLL : luckBoost ? rollThreeDiceWithLuckBoost() : rollThreeDice();
    if (lokiBlessing) discoverSecret('loki-blessing');
    setLastDice(dice);
    setDiceSpins(randomDiceSpins());
    setIsRolling(true);

    const reduced = prefersReducedMotion();
    // 演出そのものを飛ばす reduced-motion では、転がる音も鳴らさない(即座に結果を出す方針と揃える)。
    if (!settings.muted && !reduced) playChinchiroRollSample();

    const animMs = reduced ? 0 : ROLL_ANIMATION_MS;
    rollTimeoutRef.current = setTimeout(() => finishRoll(dice), animMs);
  };

  const handleTouchStart = (e: TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
    if (e.touches.length >= 2) multiTouchRef.current = true;
  };
  const handleTouchEnd = (e: TouchEvent) => {
    const wasMultiTouch = multiTouchRef.current;
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    multiTouchRef.current = false;

    if (wasMultiTouch) {
      // ここで既にhandleRollを呼ぶので、この直後にブラウザが発火する合成clickで
      // (onClickのhandleRoll(false)が)二重に呼ばれないようpreventDefaultで止める。
      // reduced-motionだとrollLockRef解除がほぼ即座(setTimeout 0)になるため、
      // 合成clickのタイミング次第ではロックをすり抜けてしまう可能性があった。
      e.preventDefault();
      handleRoll(true);
      return;
    }

    const endY = e.changedTouches[0]?.clientY;
    if (startY === null || endY === undefined) return;
    if (endY - startY >= SWIPE_DOWN_THRESHOLD_PX) {
      e.preventDefault();
      handleRoll(false);
    }
  };
  // touchend が来ずに touchcancel で終わるタッチ(システムのジェスチャー割り込みなど)でも
  // 2本指フラグをリセットしないと、次の普通の1本指タップに「指先の悪戯」が漏れて発動してしまう。
  const handleTouchCancel = () => {
    touchStartYRef.current = null;
    multiTouchRef.current = false;
  };

  const handleTurnResultNext = () => {
    if (turnQueue.length > 0) {
      const [next, ...rest] = turnQueue;
      setTurnQueue(rest);
      setCurrentPlayer(next!);
      setCurrentRolls([]);
      setLastDice(null);
      setTurnHand(null);
      setPhase('handoff');
      return;
    }

    const parent = players[parentIndex]!;
    const parentResult = turnResults.find((r) => r.playerId === parent.id)!.hand;
    const childOutcomes = turnResults
      .filter((r) => r.playerId !== parent.id)
      .map((r) => ({ childId: r.playerId, hand: r.hand }));
    const settlement = settleRound(parentResult, childOutcomes, settings.bet);
    const updatedPlayers = applySettlement(players, parent.id, settlement.childSettlements, settlement.parentDelta);
    setPlayers(updatedPlayers);
    setRoundSettlement(settlement);
    setPhase('round-result');
  };

  const handleRoundResultNext = () => {
    if (isGameOver(players)) {
      setPhase('game-over');
      return;
    }
    const nextIdx = nextParentIndex(players, parentIndex);
    setParentIndex(nextIdx);
    setRoundNumber((n) => n + 1);
    beginRound(players, nextIdx);
  };

  const handleRestart = () => {
    setPlayers([]);
    setPhase('setup');
  };

  if (phase === 'setup') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p className={styles.sectionLabel}>人数</p>
          <div className={styles.stepper}>
            <button
              type="button"
              className={styles.stepperButton}
              onClick={() => handlePlayerCountChange(-1)}
              aria-label="人数を減らす"
              disabled={playerCount <= 2}
            >
              −
            </button>
            <span className={styles.stepperValue} data-testid="chinchiro-player-count">
              {playerCount}人
            </span>
            <button
              type="button"
              className={styles.stepperButton}
              onClick={() => handlePlayerCountChange(1)}
              aria-label="人数を増やす"
              disabled={playerCount >= 6}
            >
              +
            </button>
          </div>

          <p className={styles.sectionLabel}>名前</p>
          <div className={styles.nameList}>
            {names.slice(0, playerCount).map((name, i) => (
              <input
                key={i}
                type="text"
                className={styles.nameInput}
                value={name}
                onChange={(e) => handleNameChange(i, e.target.value)}
                placeholder={`プレイヤー${i + 1}`}
                aria-label={`プレイヤー${i + 1}の名前`}
                data-testid={`chinchiro-name-${i}`}
              />
            ))}
          </div>

          <p className={styles.sectionLabel}>設定</p>
          <div className={styles.settingsRow}>
            <label className={styles.settingsField}>
              <span>持ち点</span>
              <NumberField
                className={styles.numberInput}
                value={settings.startingScore}
                min={10}
                step={10}
                onCommit={(n) => updateSettings({ startingScore: n })}
                withBackspace
                data-testid="chinchiro-starting-score"
              />
            </label>
            <label className={styles.settingsField}>
              <span>掛け金</span>
              <NumberField
                className={styles.numberInput}
                value={settings.bet}
                min={1}
                step={1}
                onCommit={(n) => updateSettings({ bet: n })}
                withBackspace
                data-testid="chinchiro-bet"
              />
            </label>
          </div>
          <button
            type="button"
            className={styles.muteToggle}
            aria-pressed={settings.muted}
            onClick={() => updateSettings({ muted: !settings.muted })}
            data-testid="chinchiro-mute-toggle"
          >
            {settings.muted ? '🔇 消音中' : '🔊 音を鳴らす'}
          </button>

          <Button variant="primary" block onClick={handleStartGame} data-testid="chinchiro-start">
            はじめる
          </Button>
          <Button variant="secondary" block onClick={handleStartFreePlay} data-testid="chinchiro-freeplay-start">
            フリープレイ
          </Button>
        </div>
      </div>
    );
  }

  if (phase === 'handoff' && currentPlayer) {
    const isParentTurn = currentPlayer.id === players[parentIndex]?.id;
    return (
      <div className={styles.page}>
        <div className={styles.handoffCard}>
          <p className={styles.roundLabel}>ラウンド {roundNumber}</p>
          <p className={styles.handoffName} data-testid="chinchiro-handoff-name">
            {currentPlayer.name} さんの番
          </p>
          <p className={styles.handoffRole}>{isParentTurn ? '親' : '子'}</p>
          <p className={styles.handoffHint}>他の人に出目が見えないように端末を渡してください。</p>
          <Button variant="primary" block onClick={handleHandoffReady} data-testid="chinchiro-handoff-ready">
            ふりはじめる
          </Button>
        </div>
      </div>
    );
  }

  if (phase === 'rolling' && currentPlayer) {
    return (
      <div className={styles.page}>
        {isFreePlay ? (
          <Button
            variant="ghost"
            className={styles.freePlayExit}
            onClick={handleExitFreePlay}
            data-testid="chinchiro-freeplay-exit"
          >
            ← やめる
          </Button>
        ) : null}
        <p className={styles.roundLabel}>
          {isFreePlay ? '' : `${currentPlayer.name} さん・`}
          {currentRolls.length}/{MAX_ROLLS}投目
        </p>
        <button
          type="button"
          className={styles.bowl}
          onClick={() => handleRoll(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          data-testid="chinchiro-bowl"
          ref={bowlRef}
        >
          <div className={styles.diceStage}>
            {[0, 1, 2].map((i) =>
              lastDice && diceSpins[i] ? (
                <div key={i} className={styles.dieSlot}>
                  <Die
                    ref={(el) => {
                      dieUnitRefs.current[i] = el;
                    }}
                    value={lastDice[i]!}
                    rolling={isRolling}
                    spin={diceSpins[i]!}
                    delayMs={i * 80}
                  />
                </div>
              ) : (
                <div key={i} className={styles.dieSlot} style={{ transform: `translateX(${(i - 1) * IDLE_GAP_PX}px)` }}>
                  <Die value={IDLE_DICE_VALUES[i]!} rolling={false} spin={IDLE_SPIN} delayMs={0} />
                </div>
              ),
            )}
          </div>
          <p className={`${styles.bowlHint} ${isRolling || turnHand !== null ? styles.bowlHintHidden : ''}`}>
            タップ、または下にスワイプで振る
          </p>
        </button>
        {currentRolls.length > 0 ? (
          <p className={styles.rollHistory} data-testid="chinchiro-roll-history">
            これまで: {currentRolls.map((r) => `[${r.join(',')}] 役なし`).join(' → ')}
          </p>
        ) : null}
      </div>
    );
  }

  if (phase === 'turn-result' && currentPlayer && turnHand) {
    return (
      <div className={styles.page}>
        {isFreePlay ? (
          <Button
            variant="ghost"
            className={styles.freePlayExit}
            onClick={handleExitFreePlay}
            data-testid="chinchiro-freeplay-exit"
          >
            ← やめる
          </Button>
        ) : null}
        <div className={styles.card}>
          {isFreePlay ? null : <p className={styles.roundLabel}>{currentPlayer.name} さん</p>}
          <div className={styles.diceRow}>
            {lastDice?.map((v, i) =>
              diceSpins[i] ? (
                <Die key={i} value={v} rolling={false} spin={diceSpins[i]!} delayMs={0} />
              ) : null,
            )}
          </div>
          <p
            className={`${styles.handResult} ${turnHand.kind === 'pinzoro' ? styles.handPinzoro : ''}`}
            data-testid="chinchiro-turn-hand"
          >
            {handLabel(turnHand)}
          </p>
          {isFreePlay ? (
            <Button variant="primary" block onClick={handleFreePlayRollAgain} data-testid="chinchiro-freeplay-again">
              もう一度ふる
            </Button>
          ) : (
            <Button variant="primary" block onClick={handleTurnResultNext} data-testid="chinchiro-turn-next">
              つぎへ
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'round-result' && roundSettlement) {
    const parent = players.find((_, i) => i === parentIndex)!;
    const parentHand = turnResults.find((r) => r.playerId === parent.id)?.hand;
    return (
      <div className={styles.page}>
        <div className={styles.card} data-testid="chinchiro-round-result">
          <p className={styles.sectionLabel}>ラウンド{roundNumber} 精算</p>
          <p className={styles.parentLine}>
            親: {parent.name}({parentHand ? handLabel(parentHand) : ''})
          </p>
          <ul className={styles.settlementList}>
            {roundSettlement.childSettlements.map((s) => {
              const child = players.find((p) => p.id === s.childId)!;
              const hand = turnResults.find((r) => r.playerId === s.childId)?.hand;
              return (
                <li key={s.childId} className={styles.settlementRow}>
                  <span>
                    {child.name}({hand ? handLabel(hand) : ''})
                  </span>
                  <span className={s.delta > 0 ? styles.deltaPlus : s.delta < 0 ? styles.deltaMinus : ''}>
                    {s.delta > 0 ? `+${s.delta}` : s.delta}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className={styles.sectionLabel}>持ち点</p>
          <ul className={styles.scoreList}>
            {players.map((p) => (
              <li key={p.id} className={styles.scoreRow}>
                <span>{p.name}</span>
                <span>{isEliminated(p) ? '脱落' : `${p.score}点`}</span>
              </li>
            ))}
          </ul>
          <Button variant="primary" block onClick={handleRoundResultNext} data-testid="chinchiro-round-next">
            {isGameOver(players) ? '結果を見る' : 'つぎのラウンドへ'}
          </Button>
        </div>
      </div>
    );
  }

  if (phase === 'game-over') {
    const winner = activePlayers(players)[0];
    return (
      <div className={styles.page}>
        <div className={styles.card} data-testid="chinchiro-game-over">
          <p className={styles.sectionLabel}>おわり</p>
          <p className={styles.winnerName}>{winner ? `${winner.name} の勝ち！` : ''}</p>
          <ul className={styles.scoreList}>
            {[...players]
              .sort((a, b) => b.score - a.score)
              .map((p) => (
                <li key={p.id} className={styles.scoreRow}>
                  <span>{p.name}</span>
                  <span>{isEliminated(p) ? '脱落' : `${p.score}点`}</span>
                </li>
              ))}
          </ul>
          <Button variant="primary" block onClick={handleRestart} data-testid="chinchiro-restart">
            もう一度
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
