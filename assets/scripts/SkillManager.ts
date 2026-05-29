import { _decorator, Component, randomRangeInt } from 'cc';
import { AutoAttack } from './AutoAttack';
import { EnemyKilledEvent, GameEvents, PlayerHpChangedEvent, RunLevelUpReadyEvent } from './GameEvents';
import { GameContext } from './GameContext';
import { OrbitBladeAttack } from './OrbitBladeAttack';
import { PlayerMove } from './PlayerMove';
import { PlayerStats } from './PlayerStats';
import { RunState } from './RunState';
import { SkillSelectionPanel } from './SkillSelectionPanel';
const { ccclass, property } = _decorator;

export interface SkillDefinition {
    id: string;
    name: string;
    description: string;
    maxLevel: number;
    apply: (manager: SkillManager, nextLevel: number) => void;
}

@ccclass('SkillManager')
export class SkillManager extends Component {
    @property(PlayerStats)
    public playerStats: PlayerStats | null = null;

    @property(PlayerMove)
    public playerMove: PlayerMove | null = null;

    @property(AutoAttack)
    public autoAttack: AutoAttack | null = null;

    @property(OrbitBladeAttack)
    public orbitBladeAttack: OrbitBladeAttack | null = null;

    @property(RunState)
    public runState: RunState | null = null;

    @property(SkillSelectionPanel)
    public selectionPanel: SkillSelectionPanel | null = null;

    @property
    public debugLogSkills = false;

    public readonly skillLevels = new Map<string, number>();

    private _currentChoices: SkillDefinition[] = [];
    private _skills: SkillDefinition[] = [];
    private _basePlayerMaxHp = 0;
    private _baseAttackDamage = 0;
    private _baseInvincibleTime = 0;
    private _baseMoveSpeed = 0;
    private _baseAttackInterval = 0;
    private _baseSlashHitRadius = 0;
    private _baseSlashDamageBonus = 0;
    private _baseEnemyDamageBonus = 0;
    private _baseSlashKnockbackBonus = 0;
    private _baseOrbitBladeCount = 1;
    private _baseOrbitDamagePerHit = 0;
    private _baseOrbitRadius = 0;
    private _hasCapturedBaseValues = false;
    private _lastStandUsedCount = 0;
    private _isApplyingSurvivalHeal = false;

    onLoad() {
        this.findReferencesIfNeeded();
        this.captureBaseValuesIfNeeded();
        this._skills = this.createSkillDefinitions();
        if (this.selectionPanel) {
            this.selectionPanel.hide();
            this.selectionPanel.setup(this);
        }
    }

    onEnable() {
        GameEvents.onRunLevelUpReady(this.onRunLevelUpReady, this);
        GameEvents.onEnemyKilled(this.onEnemyKilled, this);
        GameEvents.onPlayerHpChanged(this.onPlayerHpChanged, this);
    }

    onDisable() {
        GameEvents.offRunLevelUpReady(this.onRunLevelUpReady, this);
        GameEvents.offEnemyKilled(this.onEnemyKilled, this);
        GameEvents.offPlayerHpChanged(this.onPlayerHpChanged, this);
    }

    public getSkillLevel(skillId: string): number {
        return this.skillLevels.get(skillId) || 0;
    }

    public chooseSkill(index: number) {
        const skill = this._currentChoices[index];
        if (!skill || !this.runState) {
            return;
        }

        const nextLevel = this.getSkillLevel(skill.id) + 1;
        this.skillLevels.set(skill.id, nextLevel);
        skill.apply(this, nextLevel);
        GameEvents.emitSkillAcquired({
            skillId: skill.id,
            skillName: skill.name,
            level: nextLevel,
            isCombination: false,
        });
        this._currentChoices = [];

        if (this.selectionPanel) {
            this.selectionPanel.hide();
        }

        this.runState.completeLevelUp();
        GameContext.resumeRun();
    }

    public resetSkillsForNewRun() {
        this.findReferencesIfNeeded();
        this.captureBaseValuesIfNeeded();
        this.skillLevels.clear();
        this._currentChoices = [];
        this._lastStandUsedCount = 0;
        this._isApplyingSurvivalHeal = false;

        if (this.playerStats) {
            this.playerStats.maxHp = this._basePlayerMaxHp;
            this.playerStats.attackDamage = this._baseAttackDamage;
            this.playerStats.invincibleTime = this._baseInvincibleTime;
        }

        if (this.playerMove) {
            this.playerMove.moveSpeed = this._baseMoveSpeed;
            this.playerMove.resetInputState();
        }

        if (this.autoAttack) {
            this.autoAttack.attackInterval = this._baseAttackInterval;
            this.autoAttack.slashHitRadius = this._baseSlashHitRadius;
            this.autoAttack.slashDamageBonus = this._baseSlashDamageBonus;
            this.autoAttack.enemyDamageBonus = this._baseEnemyDamageBonus;
            this.autoAttack.slashKnockbackBonus = this._baseSlashKnockbackBonus;
            this.autoAttack.enableBurn = false;
            this.autoAttack.enableSlow = false;
            this.autoAttack.resetForNewRun();
        }

        if (this.orbitBladeAttack) {
            this.orbitBladeAttack.bladeCount = this._baseOrbitBladeCount;
            this.orbitBladeAttack.damagePerHit = this._baseOrbitDamagePerHit;
            this.orbitBladeAttack.orbitRadius = this._baseOrbitRadius;
            this.orbitBladeAttack.resetForNewRun();
        }

        if (this.selectionPanel) {
            this.selectionPanel.hide();
        }
    }

    public increaseAttackDamage(amount: number) {
        const stats = this.requirePlayerStats();
        if (stats) {
            stats.attackDamage += amount;
        }
    }

    public increaseSlashHitRadius(amount: number) {
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.slashHitRadius += amount;
        }
    }

    public reduceAttackInterval(amount: number) {
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.attackInterval = Math.max(0.25, attack.attackInterval - amount);
        }
    }

    public increaseMaxHp(maxHpAmount: number, healAmount: number) {
        const stats = this.requirePlayerStats();
        if (!stats) {
            return;
        }

        stats.maxHp += maxHpAmount;
        stats.heal(healAmount);
    }

    public increaseMoveSpeed(amount: number) {
        const move = this.requirePlayerMove();
        if (move) {
            move.moveSpeed += amount;
        }
    }

    public increaseKnockback(amount: number) {
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.slashKnockbackBonus += amount;
        }
    }

    public increaseGoldMultiplier(amount: number) {
        const run = this.requireRunState();
        if (run) {
            run.addGoldMultiplier(amount);
        }
    }

    public increaseInvincibleTime(amount: number) {
        const stats = this.requirePlayerStats();
        if (stats) {
            stats.invincibleTime += amount;
        }
    }

    public increaseSlashDamageBonus(amount: number) {
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.slashDamageBonus += amount;
        }
    }

    public increaseEnemyDamageBonus(amount: number) {
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.enemyDamageBonus += amount;
        }
    }

    public unlockOrbitBlade() {
        const orbitBlade = this.requireOrbitBladeAttack();
        if (!orbitBlade) {
            return;
        }

        orbitBlade.unlock();
        if (this.getSkillLevel('fire_burn') > 0) {
            orbitBlade.enableBurnEffect();
        }
        if (this.getSkillLevel('thunder_slow') > 0) {
            orbitBlade.enableSlowEffect();
        }
    }

    public enableFireBurn(nextLevel: number) {
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.enableBurn = true;
            attack.burnDamagePerTick = 2 + Math.max(0, nextLevel - 1);
        }

        const orbitBlade = this.requireOrbitBladeAttack();
        if (orbitBlade && orbitBlade.isUnlocked) {
            orbitBlade.enableBurnEffect();
            orbitBlade.burnDamagePerTick = 2 + Math.max(0, nextLevel - 1);
        }
    }

    public enableThunderSlow(nextLevel: number) {
        const slowDuration = 1.1 + Math.max(0, nextLevel - 1) * 0.2;
        const attack = this.requireAutoAttack();
        if (attack) {
            attack.enableSlow = true;
            attack.slowDuration = slowDuration;
        }

        const orbitBlade = this.requireOrbitBladeAttack();
        if (orbitBlade && orbitBlade.isUnlocked) {
            orbitBlade.enableSlowEffect();
            orbitBlade.slowDuration = slowDuration;
        }
    }

    public getKillHealAmount(): number {
        const level = this.getSkillLevel('hunter_feast');
        return level > 0 ? 1 + level : 0;
    }

    public getLastStandMaxTriggers(): number {
        return this.getSkillLevel('last_stand');
    }

    public getLastStandHealAmount(): number {
        const level = this.getSkillLevel('last_stand');
        return level > 0 ? 20 + level * 5 : 0;
    }

    private onRunLevelUpReady(event: RunLevelUpReadyEvent) {
        this.findReferencesIfNeeded();
        this.runState = event.runState;
        const choices = this.pickSkillChoices(3);
        if (choices.length <= 0 || !this.selectionPanel) {
            if (this.runState) {
                this.runState.completeLevelUp();
            }
            return;
        }

        this._currentChoices = choices;
        GameContext.pauseRun();
        this.selectionPanel.show(choices, this.skillLevels);

        if (this.debugLogSkills) {
            console.log(`[技能管理] 升级触发：进度 ${event.progress}/${event.required}，选项=${choices.map((skill) => skill.name).join('、')}`);
        }
    }

    private pickSkillChoices(count: number): SkillDefinition[] {
        const pool = this._skills.filter((skill) => this.getSkillLevel(skill.id) < skill.maxLevel);
        const choices: SkillDefinition[] = [];

        while (choices.length < count && pool.length > 0) {
            const index = randomRangeInt(0, pool.length);
            const [skill] = pool.splice(index, 1);
            choices.push(skill);
        }

        return choices;
    }

    private onEnemyKilled(_event: EnemyKilledEvent) {
        const healAmount = this.getKillHealAmount();
        if (healAmount <= 0) {
            return;
        }

        const stats = this.requirePlayerStats();
        if (!stats || stats.isDead) {
            return;
        }

        stats.heal(healAmount);
    }

    private onPlayerHpChanged(event: PlayerHpChangedEvent) {
        if (this._isApplyingSurvivalHeal || GameContext.isGameOver) {
            return;
        }

        const maxTriggers = this.getLastStandMaxTriggers();
        if (maxTriggers <= 0 || this._lastStandUsedCount >= maxTriggers) {
            return;
        }

        if (event.maxHp <= 0 || event.hp <= 0 || event.hp / event.maxHp > 0.3) {
            return;
        }

        const healAmount = this.getLastStandHealAmount();
        const stats = this.requirePlayerStats();
        if (!stats || stats.isDead || healAmount <= 0) {
            return;
        }

        this._lastStandUsedCount += 1;
        this._isApplyingSurvivalHeal = true;
        stats.heal(healAmount);
        this._isApplyingSurvivalHeal = false;

        if (this.debugLogSkills) {
            console.log(`临危翻身触发：回复 ${healAmount} 点生命，本局已触发 ${this._lastStandUsedCount}/${maxTriggers} 次。`);
        }
    }

    private findReferencesIfNeeded() {
        if (!this.playerStats) {
            this.playerStats = GameContext.playerStats || this.getComponent(PlayerStats);
        }
        if (!this.playerMove && GameContext.playerNode) {
            this.playerMove = GameContext.playerNode.getComponent(PlayerMove);
        }
        if (!this.autoAttack && GameContext.playerNode) {
            this.autoAttack = GameContext.playerNode.getComponent(AutoAttack);
        }
        if (!this.orbitBladeAttack && GameContext.playerNode) {
            this.orbitBladeAttack = GameContext.playerNode.getComponent(OrbitBladeAttack);
            if (!this.orbitBladeAttack) {
                this.orbitBladeAttack = GameContext.playerNode.addComponent(OrbitBladeAttack);
            }
        }
        if (!this.runState) {
            this.runState = GameContext.runState || this.getComponent(RunState);
        }
    }

    private captureBaseValuesIfNeeded() {
        if (this._hasCapturedBaseValues) {
            return;
        }

        this.findReferencesIfNeeded();
        if (!this.playerStats || !this.playerMove || !this.autoAttack) {
            return;
        }

        this._basePlayerMaxHp = this.playerStats.maxHp;
        this._baseAttackDamage = this.playerStats.attackDamage;
        this._baseInvincibleTime = this.playerStats.invincibleTime;
        this._baseMoveSpeed = this.playerMove.moveSpeed;
        this._baseAttackInterval = this.autoAttack.attackInterval;
        this._baseSlashHitRadius = this.autoAttack.slashHitRadius;
        this._baseSlashDamageBonus = this.autoAttack.slashDamageBonus;
        this._baseEnemyDamageBonus = this.autoAttack.enemyDamageBonus;
        this._baseSlashKnockbackBonus = this.autoAttack.slashKnockbackBonus;

        if (this.orbitBladeAttack) {
            this._baseOrbitBladeCount = this.orbitBladeAttack.bladeCount;
            this._baseOrbitDamagePerHit = this.orbitBladeAttack.damagePerHit;
            this._baseOrbitRadius = this.orbitBladeAttack.orbitRadius;
        }

        this._hasCapturedBaseValues = true;
    }

    private requirePlayerStats(): PlayerStats | null {
        this.findReferencesIfNeeded();
        return this.playerStats;
    }

    private requirePlayerMove(): PlayerMove | null {
        this.findReferencesIfNeeded();
        return this.playerMove;
    }

    private requireAutoAttack(): AutoAttack | null {
        this.findReferencesIfNeeded();
        return this.autoAttack;
    }

    private requireOrbitBladeAttack(): OrbitBladeAttack | null {
        this.findReferencesIfNeeded();
        return this.orbitBladeAttack;
    }

    private requireRunState(): RunState | null {
        this.findReferencesIfNeeded();
        return this.runState;
    }

    private createSkillDefinitions(): SkillDefinition[] {
        return [
            {
                id: 'sharp_claw',
                name: '锋利爪刃',
                description: '攻击力提升 4 点。',
                maxLevel: 5,
                apply: (manager) => manager.increaseAttackDamage(4),
            },
            {
                id: 'wide_crescent',
                name: '月牙扩大',
                description: '刀光命中范围提升 18 点。',
                maxLevel: 5,
                apply: (manager) => manager.increaseSlashHitRadius(18),
            },
            {
                id: 'swift_slash',
                name: '疾风出刀',
                description: '攻击冷却减少 0.08 秒。',
                maxLevel: 5,
                apply: (manager) => manager.reduceAttackInterval(0.08),
            },
            {
                id: 'life_boost',
                name: '生命强化',
                description: '最大生命提升 20，并回复 20 点生命。',
                maxLevel: 5,
                apply: (manager) => manager.increaseMaxHp(20, 20),
            },
            {
                id: 'hunter_feast',
                name: '猎食本能',
                description: '击杀敌人时回复生命，每级提高回复量。',
                maxLevel: 5,
                apply: () => undefined,
            },
            {
                id: 'last_stand',
                name: '临危翻身',
                description: '生命低于 30% 时自动回复一次，每级增加次数和回复量。',
                maxLevel: 3,
                apply: () => undefined,
            },
            {
                id: 'nimble_steps',
                name: '灵巧步伐',
                description: '移动速度提升 18 点。',
                maxLevel: 5,
                apply: (manager) => manager.increaseMoveSpeed(18),
            },
            {
                id: 'knockback_slash',
                name: '震退斩击',
                description: '刀光击退距离提升 10 点。',
                maxLevel: 5,
                apply: (manager) => manager.increaseKnockback(10),
            },
            {
                id: 'gold_instinct',
                name: '贪财本能',
                description: '击杀金币奖励提升 20%。',
                maxLevel: 5,
                apply: (manager) => manager.increaseGoldMultiplier(0.2),
            },
            {
                id: 'thick_fur',
                name: '厚实皮毛',
                description: '受击无敌时间提升 0.08 秒。',
                maxLevel: 5,
                apply: (manager) => manager.increaseInvincibleTime(0.08),
            },
            {
                id: 'blue_flame_slash',
                name: '蓝焰刀光',
                description: '刀光伤害提升 3 点。',
                maxLevel: 5,
                apply: (manager) => manager.increaseSlashDamageBonus(3),
            },
            {
                id: 'duck_hunter',
                name: '猎鸭专注',
                description: '对普通鸭子怪额外造成 4 点伤害。',
                maxLevel: 5,
                apply: (manager) => manager.increaseEnemyDamageBonus(4),
            },
            {
                id: 'orbit_blade',
                name: '旋刃解放',
                description: '解锁旋转能量刃，围绕玩家持续伤害附近敌人。',
                maxLevel: 1,
                apply: (manager) => manager.unlockOrbitBlade(),
            },
            {
                id: 'fire_burn',
                name: '火之灼',
                description: '刀光命中后点燃敌人；若已解锁旋刃，旋刃也会附带灼烧。',
                maxLevel: 3,
                apply: (manager, nextLevel) => manager.enableFireBurn(nextLevel),
            },
            {
                id: 'thunder_slow',
                name: '雷之麻痹',
                description: '刀光命中后让敌人短暂减速；若已解锁旋刃，旋刃也会附带麻痹。',
                maxLevel: 3,
                apply: (manager, nextLevel) => manager.enableThunderSlow(nextLevel),
            },
        ];
    }
}
