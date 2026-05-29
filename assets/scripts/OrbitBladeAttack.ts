import { _decorator, Color, Component, Graphics, Node, Sprite, SpriteFrame, UITransform, Vec3 } from 'cc';
import { Enemy } from './Enemy';
import { GameContext } from './GameContext';
import { PlayerStats } from './PlayerStats';
const { ccclass, property } = _decorator;

@ccclass('OrbitBladeAttack')
export class OrbitBladeAttack extends Component {
    @property
    public isUnlocked = false;

    @property
    public bladeCount = 1;

    @property
    public orbitRadius = 115;

    @property
    public orbitSpeed = 220;

    @property
    public rotateClockwise = true;

    @property
    public damagePerHit = 5;

    @property
    public hitInterval = 0.35;

    @property
    public hitRadius = 55;

    @property
    public bladeScale = 1;

    @property
    public bladeSpriteWidth = 96;

    @property
    public bladeSpriteHeight = 96;

    @property
    public bladeAngleOffset = 0;

    @property
    public enableBurn = false;

    @property
    public burnDamagePerTick = 2;

    @property
    public burnDuration = 2;

    @property
    public burnTickInterval = 0.5;

    @property
    public enableSlow = false;

    @property
    public slowMultiplier = 0.55;

    @property
    public slowDuration = 1.2;

    @property(SpriteFrame)
    public normalBladeFrame: SpriteFrame | null = null;

    @property([Node])
    public bladeVisuals: Node[] = [];

    private _playerStats: PlayerStats | null = null;
    private _angle = 0;
    private _playerWorldPosition = new Vec3();
    private _bladeWorldPosition = new Vec3();
    private _enemyWorldPosition = new Vec3();
    private readonly _hitCooldowns = new Map<Enemy, number>();

    onLoad() {
        this._playerStats = this.getComponent(PlayerStats);
        this.refreshVisualActive();
    }

    update(deltaTime: number) {
        if (!this.isUnlocked || GameContext.isRunPaused || (this._playerStats && this._playerStats.isDead)) {
            return;
        }

        this.ensureBladeVisuals();
        this.updateHitCooldowns(deltaTime);
        const speed = Math.abs(this.orbitSpeed);
        this._angle += (this.rotateClockwise ? -speed : speed) * deltaTime;
        this.updateBladePositions();
        this.applyBladeDamage();
    }

    public unlock() {
        this.isUnlocked = true;
        this.ensureBladeVisuals();
        this.refreshVisualActive();
        this.updateBladePositions();
    }

    public addBlade(count = 1) {
        this.bladeCount = Math.max(1, this.bladeCount + count);
        this.ensureBladeVisuals();
        this.refreshVisualActive();
    }

    public enableBurnEffect() {
        this.enableBurn = true;
    }

    public enableSlowEffect() {
        this.enableSlow = true;
    }

    public increaseDamage(amount: number) {
        this.damagePerHit += Math.max(0, amount);
    }

    public increaseRadius(amount: number) {
        this.orbitRadius += Math.max(0, amount);
    }

    public resetForNewRun() {
        this.isUnlocked = false;
        this._angle = 0;
        this._hitCooldowns.clear();
        this.enableBurn = false;
        this.enableSlow = false;
        this.refreshVisualActive();
    }

    private ensureBladeVisuals() {
        const targetCount = Math.max(1, Math.floor(this.bladeCount));
        for (let i = 0; i < targetCount; i += 1) {
            if (!this.bladeVisuals[i] || !this.bladeVisuals[i].isValid) {
                this.bladeVisuals[i] = this.createFallbackBlade(i);
            }
        }

        for (let i = 0; i < this.bladeVisuals.length; i += 1) {
            const visual = this.bladeVisuals[i];
            if (visual) {
                visual.active = this.isUnlocked && i < targetCount;
            }
        }
    }

    private createFallbackBlade(index: number): Node {
        const blade = new Node(`OrbitBlade${index + 1}`);
        blade.layer = this.node.layer;
        blade.parent = this.node.parent || this.node;
        this.placeBladeBelowUi(blade);
        blade.addComponent(UITransform).setContentSize(this.bladeSpriteWidth, this.bladeSpriteHeight);

        const sprite = blade.addComponent(Sprite);
        sprite.enabled = false;
        const graphics = blade.addComponent(Graphics);
        this.refreshBladeVisual(blade);

        return blade;
    }

    private placeBladeBelowUi(blade: Node) {
        const parent = blade.parent;
        if (!parent) {
            return;
        }

        const uiRoot = parent.getChildByName('UIRoot');
        if (uiRoot) {
            blade.setSiblingIndex(Math.max(0, uiRoot.getSiblingIndex() - 1));
            return;
        }

        const playerIndex = this.node.getSiblingIndex();
        blade.setSiblingIndex(playerIndex + 1);
    }

    private refreshVisualActive() {
        for (const visual of this.bladeVisuals) {
            if (visual) {
                visual.active = this.isUnlocked;
            }
        }
    }

    private updateHitCooldowns(deltaTime: number) {
        for (const [enemy, timer] of this._hitCooldowns) {
            if (enemy.isDead || !enemy.node.activeInHierarchy) {
                this._hitCooldowns.delete(enemy);
                continue;
            }

            const nextTimer = timer - deltaTime;
            if (nextTimer <= 0) {
                this._hitCooldowns.delete(enemy);
            } else {
                this._hitCooldowns.set(enemy, nextTimer);
            }
        }
    }

    private updateBladePositions() {
        const activeCount = Math.max(1, Math.floor(this.bladeCount));
        this.node.getWorldPosition(this._playerWorldPosition);
        for (let i = 0; i < this.bladeVisuals.length; i += 1) {
            const visual = this.bladeVisuals[i];
            if (!visual || !visual.active) {
                continue;
            }

            const sprite = visual.getComponent(Sprite);
            if (sprite && sprite.enabled) {
                this.applyBladeSpriteSize(visual, sprite);
            }

            const angle = (this._angle + i * 360 / activeCount) * Math.PI / 180;
            const x = this._playerWorldPosition.x + Math.cos(angle) * this.orbitRadius;
            const y = this._playerWorldPosition.y + Math.sin(angle) * this.orbitRadius;
            visual.setWorldPosition(x, y, this._playerWorldPosition.z);
            visual.setRotationFromEuler(0, 0, angle * 180 / Math.PI + 90 + this.bladeAngleOffset);
            visual.setScale(this.bladeScale, this.bladeScale, 1);
        }
    }

    private applyBladeDamage() {
        for (const visual of this.bladeVisuals) {
            if (!visual || !visual.activeInHierarchy) {
                continue;
            }

            visual.getWorldPosition(this._bladeWorldPosition);
            for (const enemy of Enemy.activeEnemies.slice()) {
                if (this._hitCooldowns.has(enemy) || enemy.isDead || !enemy.node.activeInHierarchy) {
                    continue;
                }

                enemy.node.getWorldPosition(this._enemyWorldPosition);
                if (Vec3.squaredDistance(this._bladeWorldPosition, this._enemyWorldPosition) > this.hitRadius * this.hitRadius) {
                    continue;
                }

                enemy.takeDamage(this.damagePerHit, this.node.worldPosition);
                if (this.enableBurn) {
                    enemy.applyBurn(this.burnDamagePerTick, this.burnDuration, this.burnTickInterval);
                }
                if (this.enableSlow) {
                    enemy.applySlow(this.slowMultiplier, this.slowDuration);
                }
                this._hitCooldowns.set(enemy, this.hitInterval);
            }
        }
    }

    private refreshBladeGraphics() {
        for (const visual of this.bladeVisuals) {
            if (visual) {
                this.refreshBladeVisual(visual);
            }
        }
    }

    private refreshBladeVisual(visual: Node) {
        const spriteFrame = this.getCurrentBladeFrame();
        let sprite = visual.getComponent(Sprite);
        const graphics = visual.getComponent(Graphics);

        if (spriteFrame) {
            if (!sprite) {
                sprite = visual.addComponent(Sprite);
            }

            this.applyBladeSpriteSize(visual, sprite);
            sprite.spriteFrame = spriteFrame;
            sprite.enabled = true;
            if (graphics) {
                graphics.enabled = false;
            }
            return;
        }

        if (sprite) {
            sprite.enabled = false;
        }
        if (graphics) {
            graphics.enabled = true;
            const transform = visual.getComponent(UITransform) || visual.addComponent(UITransform);
            transform.setContentSize(96, 48);
            this.drawBladeGraphics(graphics);
        }
    }

    private applyBladeSpriteSize(visual: Node, sprite: Sprite) {
        const transform = visual.getComponent(UITransform) || visual.addComponent(UITransform);
        transform.setContentSize(Math.max(16, this.bladeSpriteWidth), Math.max(16, this.bladeSpriteHeight));
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    }

    private getCurrentBladeFrame(): SpriteFrame | null {
        return this.normalBladeFrame;
    }

    private drawBladeGraphics(graphics: Graphics) {
        graphics.clear();

        graphics.fillColor = new Color(80, 210, 255, 210);
        graphics.strokeColor = new Color(180, 245, 255, 255);
        graphics.lineWidth = 6;

        graphics.moveTo(-50, 0);
        graphics.bezierCurveTo(-20, 30, 35, 28, 58, 0);
        graphics.bezierCurveTo(35, -28, -20, -30, -50, 0);
        graphics.fill();
        graphics.stroke();
    }
}
