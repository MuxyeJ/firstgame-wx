import { EventTarget } from 'cc';
import type { Enemy } from './Enemy';
import type { RunState } from './RunState';
import type { RunSettlementResult } from './SettlementRules';

export interface EnemyKilledEvent {
    enemy: Enemy;
    scoreReward: number;
    goldReward: number;
}

export interface PlayerHpChangedEvent {
    hp: number;
    maxHp: number;
}

export interface PlayerMoveEvent {
    isMoving: boolean;
    directionX: number;
    directionY: number;
}

export interface PlayerAttackEvent {
    attackRange: number;
    attackInterval: number;
}

export interface PlayerDiedEvent {
    playerNodeName: string;
}

export interface RunLevelUpReadyEvent {
    runState: RunState;
    level: number;
    progress: number;
    required: number;
}

export interface RunWaveChangedEvent {
    round: number;
    wave: number;
    totalWaves: number;
    isResting: boolean;
    isBossActive?: boolean;
}

export interface RunRestStartedEvent {
    round: number;
    completedWave: number;
    restDuration: number;
}

export interface SkillAcquiredEvent {
    skillId: string;
    skillName: string;
    level: number;
    isCombination?: boolean;
}

export interface BossSpawnedEvent {
    bossNodeName: string;
    round: number;
    enemy: Enemy;
    hp: number;
    maxHp: number;
}

export interface BossHpChangedEvent {
    round: number;
    hp: number;
    maxHp: number;
}

export interface BossKilledEvent {
    bossNodeName: string;
    round: number;
    enemy: Enemy;
}

export interface RunSettlementCompletedEvent {
    result: RunSettlementResult;
    killCount: number;
    runGold: number;
    elapsedTime: number;
    totalOutsideGold: number;
}

export class GameEvents {
    public static readonly ENEMY_KILLED = 'enemy-killed';
    public static readonly PLAYER_HP_CHANGED = 'player-hp-changed';
    public static readonly RUN_STATS_CHANGED = 'run-stats-changed';
    public static readonly RUN_TIME_CHANGED = 'run-time-changed';
    public static readonly PLAYER_MOVE_CHANGED = 'player-move-changed';
    public static readonly PLAYER_ATTACK = 'player-attack';
    public static readonly PLAYER_DIED = 'player-died';
    public static readonly PLAYER_DEATH_ANIMATION_COMPLETE = 'player-death-animation-complete';
    public static readonly RUN_LEVEL_UP_READY = 'run-level-up-ready';
    public static readonly RUN_WAVE_CHANGED = 'run-wave-changed';
    public static readonly RUN_REST_STARTED = 'run-rest-started';
    public static readonly SKILL_ACQUIRED = 'skill-acquired';
    public static readonly BOSS_SPAWNED = 'boss-spawned';
    public static readonly BOSS_HP_CHANGED = 'boss-hp-changed';
    public static readonly BOSS_KILLED = 'boss-killed';
    public static readonly RUN_SETTLEMENT_COMPLETED = 'run-settlement-completed';

    private static readonly _target = new EventTarget();

    public static onEnemyKilled(callback: (event: EnemyKilledEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.ENEMY_KILLED, callback, target);
    }

    public static offEnemyKilled(callback: (event: EnemyKilledEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.ENEMY_KILLED, callback, target);
    }

    public static emitEnemyKilled(event: EnemyKilledEvent) {
        GameEvents._target.emit(GameEvents.ENEMY_KILLED, event);
    }

    public static onPlayerHpChanged(callback: (event: PlayerHpChangedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.PLAYER_HP_CHANGED, callback, target);
    }

    public static offPlayerHpChanged(callback: (event: PlayerHpChangedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.PLAYER_HP_CHANGED, callback, target);
    }

    public static emitPlayerHpChanged(event: PlayerHpChangedEvent) {
        GameEvents._target.emit(GameEvents.PLAYER_HP_CHANGED, event);
    }

    public static onPlayerMoveChanged(callback: (event: PlayerMoveEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.PLAYER_MOVE_CHANGED, callback, target);
    }

    public static offPlayerMoveChanged(callback: (event: PlayerMoveEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.PLAYER_MOVE_CHANGED, callback, target);
    }

    public static emitPlayerMoveChanged(event: PlayerMoveEvent) {
        GameEvents._target.emit(GameEvents.PLAYER_MOVE_CHANGED, event);
    }

    public static onPlayerAttack(callback: (event: PlayerAttackEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.PLAYER_ATTACK, callback, target);
    }

    public static offPlayerAttack(callback: (event: PlayerAttackEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.PLAYER_ATTACK, callback, target);
    }

    public static emitPlayerAttack(event: PlayerAttackEvent) {
        GameEvents._target.emit(GameEvents.PLAYER_ATTACK, event);
    }

    public static onPlayerDied(callback: (event: PlayerDiedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.PLAYER_DIED, callback, target);
    }

    public static offPlayerDied(callback: (event: PlayerDiedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.PLAYER_DIED, callback, target);
    }

    public static emitPlayerDied(event: PlayerDiedEvent) {
        GameEvents._target.emit(GameEvents.PLAYER_DIED, event);
    }

    public static onPlayerDeathAnimationComplete(callback: () => void, target?: unknown) {
        GameEvents._target.on(GameEvents.PLAYER_DEATH_ANIMATION_COMPLETE, callback, target);
    }

    public static offPlayerDeathAnimationComplete(callback: () => void, target?: unknown) {
        GameEvents._target.off(GameEvents.PLAYER_DEATH_ANIMATION_COMPLETE, callback, target);
    }

    public static emitPlayerDeathAnimationComplete() {
        GameEvents._target.emit(GameEvents.PLAYER_DEATH_ANIMATION_COMPLETE);
    }

    public static onRunStatsChanged(callback: (runState: RunState) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.RUN_STATS_CHANGED, callback, target);
    }

    public static offRunStatsChanged(callback: (runState: RunState) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.RUN_STATS_CHANGED, callback, target);
    }

    public static emitRunStatsChanged(runState: RunState) {
        GameEvents._target.emit(GameEvents.RUN_STATS_CHANGED, runState);
    }

    public static onRunTimeChanged(callback: (runState: RunState) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.RUN_TIME_CHANGED, callback, target);
    }

    public static offRunTimeChanged(callback: (runState: RunState) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.RUN_TIME_CHANGED, callback, target);
    }

    public static emitRunTimeChanged(runState: RunState) {
        GameEvents._target.emit(GameEvents.RUN_TIME_CHANGED, runState);
    }

    public static onRunLevelUpReady(callback: (event: RunLevelUpReadyEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.RUN_LEVEL_UP_READY, callback, target);
    }

    public static offRunLevelUpReady(callback: (event: RunLevelUpReadyEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.RUN_LEVEL_UP_READY, callback, target);
    }

    public static emitRunLevelUpReady(event: RunLevelUpReadyEvent) {
        GameEvents._target.emit(GameEvents.RUN_LEVEL_UP_READY, event);
    }

    public static onRunWaveChanged(callback: (event: RunWaveChangedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.RUN_WAVE_CHANGED, callback, target);
    }

    public static offRunWaveChanged(callback: (event: RunWaveChangedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.RUN_WAVE_CHANGED, callback, target);
    }

    public static emitRunWaveChanged(event: RunWaveChangedEvent) {
        GameEvents._target.emit(GameEvents.RUN_WAVE_CHANGED, event);
    }

    public static onRunRestStarted(callback: (event: RunRestStartedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.RUN_REST_STARTED, callback, target);
    }

    public static offRunRestStarted(callback: (event: RunRestStartedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.RUN_REST_STARTED, callback, target);
    }

    public static emitRunRestStarted(event: RunRestStartedEvent) {
        GameEvents._target.emit(GameEvents.RUN_REST_STARTED, event);
    }

    public static onSkillAcquired(callback: (event: SkillAcquiredEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.SKILL_ACQUIRED, callback, target);
    }

    public static offSkillAcquired(callback: (event: SkillAcquiredEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.SKILL_ACQUIRED, callback, target);
    }

    public static emitSkillAcquired(event: SkillAcquiredEvent) {
        GameEvents._target.emit(GameEvents.SKILL_ACQUIRED, event);
    }

    public static onBossSpawned(callback: (event: BossSpawnedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.BOSS_SPAWNED, callback, target);
    }

    public static offBossSpawned(callback: (event: BossSpawnedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.BOSS_SPAWNED, callback, target);
    }

    public static emitBossSpawned(event: BossSpawnedEvent) {
        GameEvents._target.emit(GameEvents.BOSS_SPAWNED, event);
    }

    public static onBossHpChanged(callback: (event: BossHpChangedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.BOSS_HP_CHANGED, callback, target);
    }

    public static offBossHpChanged(callback: (event: BossHpChangedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.BOSS_HP_CHANGED, callback, target);
    }

    public static emitBossHpChanged(event: BossHpChangedEvent) {
        GameEvents._target.emit(GameEvents.BOSS_HP_CHANGED, event);
    }

    public static onBossKilled(callback: (event: BossKilledEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.BOSS_KILLED, callback, target);
    }

    public static offBossKilled(callback: (event: BossKilledEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.BOSS_KILLED, callback, target);
    }

    public static emitBossKilled(event: BossKilledEvent) {
        GameEvents._target.emit(GameEvents.BOSS_KILLED, event);
    }

    public static onRunSettlementCompleted(callback: (event: RunSettlementCompletedEvent) => void, target?: unknown) {
        GameEvents._target.on(GameEvents.RUN_SETTLEMENT_COMPLETED, callback, target);
    }

    public static offRunSettlementCompleted(callback: (event: RunSettlementCompletedEvent) => void, target?: unknown) {
        GameEvents._target.off(GameEvents.RUN_SETTLEMENT_COMPLETED, callback, target);
    }

    public static emitRunSettlementCompleted(event: RunSettlementCompletedEvent) {
        GameEvents._target.emit(GameEvents.RUN_SETTLEMENT_COMPLETED, event);
    }
}
