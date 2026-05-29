import { _decorator, Color, Component, Graphics, Label, Node, Sprite, SpriteFrame, UITransform, Vec3 } from 'cc';
import { DropArtConfig } from './DropArtConfig';
import { FrameAnimator } from './FrameAnimator';
import { GameContext } from './GameContext';
import { LootItem, LootRarity } from './LootTypes';
import { RunInventory } from './RunInventory';
const { ccclass, property } = _decorator;

type DropKind = 'coin' | 'loot';

@ccclass('WorldDropItem')
export class WorldDropItem extends Component {
    @property
    public pickupRadius = 80;

    @property
    public magnetRadius = 190;

    @property
    public magnetSpeed = 520;

    @property
    public collectDelay = 1;

    @property
    public bobSpeed = 3;

    @property
    public bobHeight = 8;

    private _kind: DropKind = 'coin';
    private _coinAmount = 1;
    private _loot: LootItem | null = null;
    private _runInventory: RunInventory | null = null;
    private _artConfig: DropArtConfig | null = null;
    private _baseY = 0;
    private _age = 0;
    private _isCollected = false;
    private readonly _selfWorld = new Vec3();
    private readonly _playerWorld = new Vec3();
    private readonly _nextPosition = new Vec3();

    start() {
        this._baseY = this.node.position.y;
    }

    update(deltaTime: number) {
        if (this._isCollected || GameContext.isGameOver || !GameContext.playerNode) {
            return;
        }

        this._age += deltaTime;
        this.node.getWorldPosition(this._selfWorld);
        GameContext.playerNode.getWorldPosition(this._playerWorld);

        if (this._age < this.collectDelay) {
            this.playDropIdleBounce();
            return;
        }

        const distance = Vec3.distance(this._selfWorld, this._playerWorld);
        if (distance <= this.pickupRadius) {
            this.collect();
            return;
        }

        if (distance <= this.magnetRadius) {
            this.moveTowardPlayer(deltaTime, distance);
            return;
        }

        this.playDropIdleBounce();
    }

    public setupCoin(amount: number, artConfig: DropArtConfig | null = null) {
        this._kind = 'coin';
        this._coinAmount = Math.max(1, Math.ceil(amount));
        this._artConfig = artConfig;
        this.pickupRadius = 105;
        this.magnetRadius = 260;
        this.collectDelay = 1;
        this.createCoinVisual();
    }

    public setupLoot(loot: LootItem, runInventory: RunInventory | null, artConfig: DropArtConfig | null = null) {
        this._kind = 'loot';
        this._loot = loot;
        this._runInventory = runInventory;
        this._artConfig = artConfig;
        this.pickupRadius = 120;
        this.magnetRadius = 250;
        this.collectDelay = 0.35;
        this.createLootVisual(loot);
    }

    private playDropIdleBounce() {
        this.node.setPosition(this.node.position.x, this._baseY + Math.sin(this._age * this.bobSpeed) * this.bobHeight, this.node.position.z);
    }

    private moveTowardPlayer(deltaTime: number, distance: number) {
        if (distance <= 0.001) {
            this.collect();
            return;
        }

        const step = Math.min(distance, this.magnetSpeed * deltaTime);
        this._nextPosition.set(this.node.worldPosition);
        this._nextPosition.x += (this._playerWorld.x - this._selfWorld.x) / distance * step;
        this._nextPosition.y += (this._playerWorld.y - this._selfWorld.y) / distance * step;
        this.node.setWorldPosition(this._nextPosition);
        this._baseY = this.node.position.y;
    }

    private collect() {
        if (this._isCollected) {
            return;
        }

        this._isCollected = true;
        if (this._kind === 'coin') {
            GameContext.runState?.addGold(this._coinAmount);
        } else if (this._loot) {
            this._runInventory?.addLoot(this._loot);
            console.log(`拾取装备：${this._loot.name}`);
        }

        this.node.destroy();
    }

    private createCoinVisual() {
        this.node.removeAllChildren();
        this.ensureTransform(112, 96);

        const frames = this._artConfig?.coinFrames || [];
        if (frames.length > 0) {
            this.playSpriteFramesOnNode(this.node, frames, true, this._artConfig?.coinFps || 8);
            return;
        }

        this.createCoinFallback();
    }

    private createCoinFallback() {
        const graphics = this.node.getComponent(Graphics) || this.node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(255, 210, 60, 255);
        graphics.circle(-18, -4, 18);
        graphics.circle(6, 2, 22);
        graphics.circle(24, -8, 16);
        graphics.fill();
        graphics.strokeColor = new Color(120, 70, 0, 255);
        graphics.lineWidth = 4;
        graphics.circle(-18, -4, 18);
        graphics.circle(6, 2, 22);
        graphics.circle(24, -8, 16);
        graphics.stroke();
    }

    private createLootVisual(loot: LootItem) {
        this.node.removeAllChildren();
        this.ensureTransform(180, 230);

        const lightColumnFrames = this._artConfig?.lightColumnFrames || [];
        const equipmentArt = this._artConfig?.getEquipmentArt(loot);
        const equipmentFrames = equipmentArt?.frames || [];
        if (lightColumnFrames.length <= 0 && equipmentFrames.length <= 0) {
            this.createLootFallback(loot);
            return;
        }

        if (lightColumnFrames.length > 0) {
            const beam = new Node('LightColumn');
            beam.parent = this.node;
            beam.setSiblingIndex(0);
            beam.addComponent(UITransform).setContentSize(this.getLightColumnWidth(), this.getLightColumnHeight());
            const sprite = this.playSpriteFramesOnNode(beam, lightColumnFrames, true, this._artConfig?.lightColumnFps || 8);
            sprite.spriteFrame = this.pickBeamFrame(lightColumnFrames, loot.rarity);
            sprite.color = this.getRarityColor(loot.rarity, 210);
        }

        if (equipmentFrames.length > 0) {
            const icon = new Node('LootIcon');
            icon.parent = this.node;
            icon.setPosition(0, this.getEquipmentIconOffsetY(), 0);
            icon.addComponent(UITransform).setContentSize(this.getEquipmentIconWidth(), this.getEquipmentIconHeight());
            this.playSpriteFramesOnNode(icon, equipmentFrames, true, equipmentArt?.fps || 7);
        }

        this.createLootNameLabel(loot);
    }

    private createLootFallback(loot: LootItem) {
        const color = this.getRarityColor(loot.rarity, 180);
        const beam = new Node('LightColumn');
        beam.parent = this.node;
        beam.addComponent(UITransform).setContentSize(120, 180);
        const beamGraphics = beam.addComponent(Graphics);
        beamGraphics.clear();
        beamGraphics.fillColor = new Color(color.r, color.g, color.b, 70);
        beamGraphics.moveTo(-28, -72);
        beamGraphics.lineTo(28, -72);
        beamGraphics.lineTo(50, 82);
        beamGraphics.lineTo(-50, 82);
        beamGraphics.close();
        beamGraphics.fill();

        const icon = new Node('LootIcon');
        icon.parent = this.node;
        icon.setPosition(0, this.getEquipmentIconOffsetY(), 0);
        icon.addComponent(UITransform).setContentSize(this.getEquipmentIconWidth(), this.getEquipmentIconHeight());
        const iconGraphics = icon.addComponent(Graphics);
        iconGraphics.clear();
        iconGraphics.fillColor = color;
        const fallbackRadius = Math.min(this.getEquipmentIconWidth(), this.getEquipmentIconHeight()) * 0.5;
        iconGraphics.moveTo(0, fallbackRadius);
        iconGraphics.lineTo(fallbackRadius, 0);
        iconGraphics.lineTo(0, -fallbackRadius);
        iconGraphics.lineTo(-fallbackRadius, 0);
        iconGraphics.close();
        iconGraphics.fill();

        this.createLootNameLabel(loot);
    }

    private createLootNameLabel(loot: LootItem) {
        const labelNode = new Node('LootName');
        labelNode.parent = this.node;
        labelNode.setPosition(0, -105, 0);
        labelNode.addComponent(UITransform).setContentSize(190, 42);
        const label = labelNode.addComponent(Label);
        label.string = loot.name;
        label.fontSize = 18;
        label.lineHeight = 22;
        label.enableWrapText = true;
        label.color = new Color(255, 255, 255, 255);
    }

    private playSpriteFramesOnNode(node: Node, frames: SpriteFrame[], loop: boolean, fps: number): Sprite {
        const sprite = node.getComponent(Sprite) || node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const animator = node.getComponent(FrameAnimator) || node.addComponent(FrameAnimator);
        animator.sprite = sprite;
        animator.playOnLoad = false;
        animator.playFrames(frames, loop, fps, null, true);
        return sprite;
    }

    private pickBeamFrame(frames: SpriteFrame[], rarity: LootRarity): SpriteFrame {
        const index = rarity === 'rare' ? 1 : (rarity === 'epic' ? 2 : (rarity === 'legendary' ? 3 : 0));
        return frames[Math.min(index, frames.length - 1)];
    }

    private ensureTransform(width: number, height: number) {
        const transform = this.node.getComponent(UITransform) || this.node.addComponent(UITransform);
        transform.setContentSize(width, height);
    }

    private getEquipmentIconWidth(): number {
        return Math.max(16, this._artConfig?.equipmentIconWidth || 72);
    }

    private getEquipmentIconHeight(): number {
        return Math.max(16, this._artConfig?.equipmentIconHeight || 72);
    }

    private getEquipmentIconOffsetY(): number {
        return this._artConfig?.equipmentIconOffsetY ?? -45;
    }

    private getLightColumnWidth(): number {
        return Math.max(16, this._artConfig?.lightColumnWidth || 150);
    }

    private getLightColumnHeight(): number {
        return Math.max(16, this._artConfig?.lightColumnHeight || 230);
    }

    private getRarityColor(rarity: LootRarity, alpha = 220): Color {
        if (rarity === 'rare') {
            return new Color(80, 170, 255, alpha);
        }
        if (rarity === 'epic') {
            return new Color(180, 90, 255, alpha);
        }
        if (rarity === 'legendary') {
            return new Color(255, 190, 40, alpha);
        }

        return new Color(245, 245, 245, alpha);
    }
}
