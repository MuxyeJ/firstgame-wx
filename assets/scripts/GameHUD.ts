import { _decorator, Component, Label, Node } from 'cc';
import { GameContext } from './GameContext';
import { BossHpChangedEvent, GameEvents, PlayerHpChangedEvent, RunWaveChangedEvent, SkillAcquiredEvent } from './GameEvents';
import { RunState } from './RunState';
const { ccclass, property } = _decorator;

@ccclass('GameHUD')
export class GameHUD extends Component {
    @property(Label)
    public hpLabel: Label | null = null;

    @property(Label)
    public scoreLabel: Label | null = null;

    @property(Label)
    public progressLabel: Label | null = null;

    @property(Label)
    public killLabel: Label | null = null;

    @property(Label)
    public goldLabel: Label | null = null;

    @property(Label)
    public timeLabel: Label | null = null;

    @property(Label)
    public waveLabel: Label | null = null;

    @property(Label)
    public bossHpLabel: Label | null = null;

    @property
    public waveAnnouncementDuration = 2.5;

    private _waveAnnouncementTimer = 0;
    private _hasReceivedWaveEvent = false;

    onEnable() {
        this.findAnnouncementLabelIfNeeded();
        GameEvents.onPlayerHpChanged(this.onPlayerHpChanged, this);
        GameEvents.onRunStatsChanged(this.refreshRunStats, this);
        GameEvents.onRunTimeChanged(this.refreshRunTime, this);
        GameEvents.onRunWaveChanged(this.refreshWave, this);
        GameEvents.onSkillAcquired(this.refreshSkillAcquired, this);
        GameEvents.onBossSpawned(this.refreshBossSpawned, this);
        GameEvents.onBossHpChanged(this.refreshBossHp, this);
        GameEvents.onBossKilled(this.refreshBossKilled, this);
        this.hideWaveAnnouncement();
        this.hideBossHp();
        this.refreshAll();
    }

    start() {
        this.scheduleOnce(() => {
            if (!this._hasReceivedWaveEvent) {
                this.showWaveAnnouncement('第1轮怪潮来袭');
            }
        }, 0);
    }

    onDisable() {
        GameEvents.offPlayerHpChanged(this.onPlayerHpChanged, this);
        GameEvents.offRunStatsChanged(this.refreshRunStats, this);
        GameEvents.offRunTimeChanged(this.refreshRunTime, this);
        GameEvents.offRunWaveChanged(this.refreshWave, this);
        GameEvents.offSkillAcquired(this.refreshSkillAcquired, this);
        GameEvents.offBossSpawned(this.refreshBossSpawned, this);
        GameEvents.offBossHpChanged(this.refreshBossHp, this);
        GameEvents.offBossKilled(this.refreshBossKilled, this);
    }

    update(deltaTime: number) {
        if (this._waveAnnouncementTimer <= 0) {
            return;
        }

        this._waveAnnouncementTimer -= deltaTime;
        if (this._waveAnnouncementTimer <= 0) {
            this.hideWaveAnnouncement();
        }
    }

    private refreshAll() {
        const playerStats = GameContext.playerStats;
        if (playerStats) {
            this.setHp(playerStats.hp, playerStats.maxHp);
        }

        const runState = GameContext.runState;
        if (runState) {
            this.refreshRunStats(runState);
            this.refreshRunTime(runState);
        }
    }

    private onPlayerHpChanged(event: PlayerHpChangedEvent) {
        this.setHp(event.hp, event.maxHp);
    }

    private setHp(hp: number, maxHp: number) {
        if (this.hpLabel) {
            this.hpLabel.string = `生命：${Math.ceil(hp)}/${Math.ceil(maxHp)}`;
        }
    }

    private refreshRunStats(runState: RunState) {
        const progressText = `进度：${runState.levelProgress}/${runState.nextLevelScore}`;
        if (this.scoreLabel) {
            this.scoreLabel.string = progressText;
        }
        if (this.progressLabel) {
            this.progressLabel.string = progressText;
        }
        if (this.killLabel) {
            this.killLabel.string = `击杀：${runState.killCount}`;
        }
        if (this.goldLabel) {
            this.goldLabel.string = `金币：${runState.gold}`;
        }
    }

    private refreshRunTime(_runState: RunState) {
        if (this.timeLabel && !this.waveLabel) {
            this.timeLabel.string = '';
        }
    }

    private refreshWave(event: RunWaveChangedEvent) {
        this._hasReceivedWaveEvent = true;
        if (event.isResting) {
            this.hideWaveAnnouncement();
            return;
        }

        if (event.isBossActive) {
            this.showWaveAnnouncement(`第${event.round}轮首领来袭`);
            return;
        }

        if (event.wave !== 1) {
            return;
        }

        this.showWaveAnnouncement(`第${event.round}轮怪潮来袭`);
    }

    private refreshSkillAcquired(event: SkillAcquiredEvent) {
        const prefix = event.isCombination ? '组合激活' : '已获得';
        this.showWaveAnnouncement(`${prefix}：${event.skillName} Lv.${event.level}`);
    }

    private refreshBossSpawned() {
        this.showWaveAnnouncement('首领来袭');
    }

    private refreshBossHp(event: BossHpChangedEvent) {
        this.findBossHpLabelIfNeeded();
        if (!this.bossHpLabel) {
            return;
        }

        this.bossHpLabel.node.active = true;
        this.bossHpLabel.string = `首领：${Math.ceil(event.hp)}/${Math.ceil(event.maxHp)}`;
    }

    private refreshBossKilled() {
        this.hideBossHp();
        this.showWaveAnnouncement('首领已击败');
    }

    private showWaveAnnouncement(text: string) {
        this.findAnnouncementLabelIfNeeded();
        const label = this.waveLabel || this.timeLabel;
        if (!label) {
            return;
        }

        label.node.active = true;
        label.string = text;
        this._waveAnnouncementTimer = Math.max(0.1, this.waveAnnouncementDuration);
    }

    private hideWaveAnnouncement() {
        this._waveAnnouncementTimer = 0;
        this.findAnnouncementLabelIfNeeded();
        const label = this.waveLabel || this.timeLabel;
        if (label) {
            label.node.active = false;
        }
    }

    private findAnnouncementLabelIfNeeded() {
        if (!this.waveLabel) {
            this.waveLabel = this.findLabelByName(this.node, 'WaveLabel');
        }
        if (!this.timeLabel) {
            this.timeLabel = this.findLabelByName(this.node, 'TimeLabel');
        }
    }

    private findBossHpLabelIfNeeded() {
        if (!this.bossHpLabel) {
            this.bossHpLabel = this.findLabelByName(this.node, 'BossHpLabel');
        }
    }

    private hideBossHp() {
        this.findBossHpLabelIfNeeded();
        if (this.bossHpLabel) {
            this.bossHpLabel.node.active = false;
        }
    }

    private findLabelByName(root: Node, name: string): Label | null {
        if (root.name === name) {
            return root.getComponent(Label);
        }

        for (const child of root.children) {
            const found = this.findLabelByName(child, name);
            if (found) {
                return found;
            }
        }

        return null;
    }
}
