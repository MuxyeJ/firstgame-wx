import { Node } from 'cc';
import type { PlayerStats } from './PlayerStats';
import type { RunState } from './RunState';

export class GameContext {
    public static playerNode: Node | null = null;
    public static playerStats: PlayerStats | null = null;
    public static runState: RunState | null = null;
    public static isGameOver = false;
    public static isRunPaused = false;

    public static reset() {
        GameContext.playerNode = null;
        GameContext.playerStats = null;
        GameContext.runState = null;
        GameContext.isGameOver = false;
        GameContext.isRunPaused = false;
    }

    public static registerPlayer(playerStats: PlayerStats) {
        GameContext.playerStats = playerStats;
        GameContext.playerNode = playerStats.node;
        GameContext.isGameOver = false;
    }

    public static registerRunState(runState: RunState) {
        GameContext.runState = runState;
    }

    public static markGameOver() {
        GameContext.isGameOver = true;
        GameContext.isRunPaused = false;
    }

    public static pauseRun() {
        if (GameContext.isGameOver) {
            return;
        }

        GameContext.isRunPaused = true;
    }

    public static resumeRun() {
        GameContext.isRunPaused = false;
    }
}
