import { _decorator, Component, director, Node, sys } from 'cc';
import type { EquipmentSlot, LootItem } from './LootTypes';
import type { LootPool } from './LootPool';
import type { MetaInventorySaveData, RunBestRecordInput, StartRunResult } from './MetaInventoryTypes';
import {
    DEFAULT_SHOP_ITEM_COUNT,
    formatShopCountdown,
    getLootSellPrice,
    getRemainingPaidShopRefreshes,
    getShopRefreshCost,
    getShopSecondsUntilAutoRefresh,
    SHOP_AUTO_REFRESH_INTERVAL_MS,
} from './MerchantRules';
import {
    calculateCollectionValue,
    consumeStamina,
    DEFAULT_MAX_STAMINA,
    DEFAULT_RUN_STAMINA_COST,
    DEFAULT_STAMINA_RECOVERY_INTERVAL_MS,
    getSecondsUntilNextStamina,
    recoverStamina,
} from './MetaProgressionRules';
import type { RunSettlementResult } from './SettlementRules';
const { ccclass, property } = _decorator;

const SAVE_KEY = 'first-wx-game-meta-inventory-v1';
const SAVE_VERSION = 5;

@ccclass('MetaInventory')
export class MetaInventory extends Component {
    private static _primary: MetaInventory | null = null;
    private static _globalRunInProgress = false;

    @property
    public debugLogSave = false;

    @property
    public debugIgnoreStaminaCost = false;

    @property
    public debugRefillStaminaOnLoad = false;

    @property
    public runStaminaCost = DEFAULT_RUN_STAMINA_COST;

    @property
    public backpackCapacity = 60;

    public outsideGold = 0;
    public currentStamina = DEFAULT_MAX_STAMINA;
    public maxStamina = DEFAULT_MAX_STAMINA;
    public lastStaminaRecoverAt = 0;
    public equippedTreasureId = '';
    public highestKillCount = 0;
    public highestSurvivalTime = 0;
    public shopRefreshCost = 0;
    public shopRefreshCount = 0;
    public shopNextAutoRefreshAt = 0;
    public shopPaidRefreshCount = 0;
    public playerAvatarUrl = '';

    private readonly _equipmentItems: LootItem[] = [];
    private readonly _treasureItems: LootItem[] = [];
    private readonly _shopItems: LootItem[] = [];
    private _equippedEquipment: Partial<Record<EquipmentSlot, string>> = {};
    private _isRunInProgress = false;

    onLoad() {
        this.registerPrimary();
        this.loadSave();
    }

    onDestroy() {
        if (MetaInventory._primary === this) {
            MetaInventory._primary = null;
        }
    }

    public static get primary(): MetaInventory | null {
        if (MetaInventory._primary && MetaInventory._primary.isValid) {
            return MetaInventory._primary;
        }

        MetaInventory._primary = null;
        return null;
    }

    public static resolve(root?: Node | null): MetaInventory | null {
        const primary = MetaInventory.primary;
        if (primary) {
            return primary;
        }

        const searchRoot = root || director.getScene();
        return searchRoot ? MetaInventory.findInChildren(searchRoot) : null;
    }

    public loadSave() {
        const raw = sys.localStorage.getItem(SAVE_KEY);
        if (!raw) {
            this.resetToEmpty();
            return;
        }

        try {
            const data = JSON.parse(raw) as Partial<MetaInventorySaveData>;
            const previousVersion = Math.max(0, Math.floor(data.version || 0));
            this.outsideGold = Math.max(0, Math.floor(data.outsideGold || 0));
            this.backpackCapacity = Math.max(1, Math.floor(data.backpackCapacity || this.backpackCapacity || 60));
            this.loadStaminaFields(data);
            const repairedLegacyStamina = this.repairLegacyStaminaIfNeeded(previousVersion);
            this.equippedTreasureId = typeof data.equippedTreasureId === 'string' ? data.equippedTreasureId : '';
            this._equippedEquipment = this.sanitizeEquippedEquipment(data.equippedEquipment);
            this.highestKillCount = Math.max(0, Math.floor(data.highestKillCount || 0));
            this.highestSurvivalTime = Math.max(0, data.highestSurvivalTime || 0);
            this.shopRefreshCost = Math.max(0, Math.floor(data.shopRefreshCost || 0));
            this.shopRefreshCount = Math.max(0, Math.floor(data.shopRefreshCount || 0));
            this.shopNextAutoRefreshAt = Math.max(0, Math.floor(data.shopNextAutoRefreshAt || 0));
            this.shopPaidRefreshCount = Math.max(0, Math.floor((data.shopPaidRefreshCount ?? data.shopRefreshCount) || 0));
            this.playerAvatarUrl = typeof data.playerAvatarUrl === 'string' ? data.playerAvatarUrl : '';
            this.replaceItems(this._equipmentItems, data.equipmentItems);
            this.replaceItems(this._treasureItems, data.treasureItems);
            this.replaceItems(this._shopItems, data.shopItems);
            this.ensureLootUids();
            this.ensureEquippedTreasureExists();
            this.refreshStaminaRecovery(false);
            this.refillStaminaOnLoadIfNeeded();
            if (repairedLegacyStamina) {
                this.saveNow();
            }
        } catch (error) {
            console.warn('局外存档读取失败，已使用空存档。', error);
            this.resetToEmpty();
        }
    }

    public saveNow() {
        const data: MetaInventorySaveData = {
            version: SAVE_VERSION,
            outsideGold: this.outsideGold,
            backpackCapacity: this.getBackpackCapacity(),
            currentStamina: this.currentStamina,
            maxStamina: this.maxStamina,
            lastStaminaRecoverAt: this.lastStaminaRecoverAt,
            equipmentItems: this._equipmentItems,
            treasureItems: this._treasureItems,
            equippedTreasureId: this.equippedTreasureId,
            equippedEquipment: this._equippedEquipment,
            highestKillCount: this.highestKillCount,
            highestSurvivalTime: this.highestSurvivalTime,
            shopItems: this._shopItems,
            shopRefreshCost: this.shopRefreshCost,
            shopRefreshCount: this.shopRefreshCount,
            shopNextAutoRefreshAt: this.shopNextAutoRefreshAt,
            shopPaidRefreshCount: this.shopPaidRefreshCount,
            playerAvatarUrl: this.playerAvatarUrl,
        };
        sys.localStorage.setItem(SAVE_KEY, JSON.stringify(data));

        if (this.debugLogSave) {
            console.log(`局外存档已保存，金币：${this.outsideGold}，体力：${this.currentStamina}/${this.maxStamina}`);
        }
    }

    public applySettlement(result: RunSettlementResult, runRecord?: RunBestRecordInput) {
        this.outsideGold += Math.max(0, Math.floor(result.goldToSave));
        let skippedLootCount = 0;
        let savedEquipmentCount = 0;
        let savedTreasureCount = 0;

        for (const loot of result.keptEquipment) {
            if (this.tryAddOwnedLoot(loot)) {
                savedEquipmentCount += 1;
                continue;
            }
            skippedLootCount += 1;
        }

        for (const treasure of result.keptTreasures) {
            if (!this._treasureItems.some((item) => item.id === treasure.id)) {
                if (!this.tryAddOwnedLoot(treasure)) {
                    skippedLootCount += 1;
                } else {
                    savedTreasureCount += 1;
                }
            }
        }

        this.autoEquipBestTreasure();
        if (runRecord) {
            this.recordRunBest(runRecord);
        }
        if (skippedLootCount > 0) {
            console.warn(`背包已满，${skippedLootCount} 件战利品未能带回。`);
        }
        if (this.debugLogSave) {
            console.log(`结算保存：金币 +${result.goldToSave}，装备 +${savedEquipmentCount}，宝物 +${savedTreasureCount}，当前背包 ${this.getBackpackUsedCount()}/${this.getBackpackCapacity()}。`);
        }
        this.saveNow();
    }

    public refillStaminaForDebug() {
        this.currentStamina = this.maxStamina;
        this.lastStaminaRecoverAt = Date.now();
        this.saveNow();
    }

    public refreshStaminaRecovery(saveIfChanged = true): number {
        const before = this.currentStamina;
        const result = recoverStamina({
            currentStamina: this.currentStamina,
            maxStamina: this.maxStamina,
            lastStaminaRecoverAt: this.lastStaminaRecoverAt,
        });
        this.currentStamina = result.currentStamina;
        this.maxStamina = result.maxStamina;
        this.lastStaminaRecoverAt = result.lastStaminaRecoverAt;

        if (saveIfChanged && this.currentStamina !== before) {
            this.saveNow();
        }

        return result.recovered;
    }

    public canStartRun(cost = this.runStaminaCost): boolean {
        this.refreshStaminaRecovery(false);
        return this.debugIgnoreStaminaCost || this.currentStamina >= Math.max(0, Math.floor(cost));
    }

    public consumeRunStamina(cost = this.runStaminaCost): boolean {
        const beforeStamina = this.currentStamina;
        const finalCost = Math.max(0, Math.floor(cost));
        const result = consumeStamina({
            currentStamina: this.currentStamina,
            maxStamina: this.maxStamina,
            lastStaminaRecoverAt: this.lastStaminaRecoverAt,
        }, finalCost, Date.now(), DEFAULT_STAMINA_RECOVERY_INTERVAL_MS, this.debugIgnoreStaminaCost);

        this.currentStamina = result.currentStamina;
        this.maxStamina = result.maxStamina;
        this.lastStaminaRecoverAt = result.lastStaminaRecoverAt;

        if (result.success) {
            this.saveNow();
        }

        if (this.debugLogSave) {
            console.log(`体力消耗请求：${beforeStamina}/${this.maxStamina} - ${finalCost}，结果：${result.success ? '成功' : '失败'}，当前：${this.currentStamina}/${this.maxStamina}`);
        }

        return result.success;
    }

    public beginRunWithStaminaCost(cost = this.runStaminaCost): StartRunResult {
        const primary = MetaInventory.primary;
        if (primary && primary !== this) {
            return primary.beginRunWithStaminaCost(cost);
        }

        const finalCost = Math.max(0, Math.floor(cost));
        if (this.debugLogSave) {
            console.log(`请求开始战斗，当前体力：${this.currentStamina}/${this.maxStamina}，本局消耗：${finalCost}`);
        }

        if (this._isRunInProgress || MetaInventory._globalRunInProgress) {
            if (this.debugLogSave) {
                console.log('已有一局正在进行，忽略重复开始请求。');
            }
            return 'already-running';
        }

        if (!this.consumeRunStamina(finalCost)) {
            return 'not-enough-stamina';
        }

        this._isRunInProgress = true;
        MetaInventory._globalRunInProgress = true;
        return 'started';
    }

    public markRunEnded() {
        const primary = MetaInventory.primary;
        if (primary && primary !== this) {
            primary.markRunEnded();
            return;
        }

        this._isRunInProgress = false;
        MetaInventory._globalRunInProgress = false;
        if (this.debugLogSave) {
            console.log(`本局已结束，体力保持：${this.currentStamina}/${this.maxStamina}`);
        }
    }

    public getStaminaText(): string {
        this.refreshStaminaRecovery(false);
        return `${this.currentStamina}/${this.maxStamina}`;
    }

    public getSecondsUntilNextStamina(): number {
        return getSecondsUntilNextStamina({
            currentStamina: this.currentStamina,
            maxStamina: this.maxStamina,
            lastStaminaRecoverAt: this.lastStaminaRecoverAt,
        });
    }

    public getCollectionValue(): number {
        return calculateCollectionValue(this._equipmentItems, this._treasureItems);
    }

    public getBackpackCapacity(): number {
        this.backpackCapacity = Math.max(1, Math.floor(this.backpackCapacity || 60));
        return this.backpackCapacity;
    }

    public getBackpackUsedCount(): number {
        return this._equipmentItems.length + this._treasureItems.length;
    }

    public hasBackpackSpace(count = 1): boolean {
        return this.getBackpackUsedCount() + Math.max(0, Math.floor(count)) <= this.getBackpackCapacity();
    }

    public getEquippedEquipmentItems(): Readonly<Partial<Record<EquipmentSlot, LootItem>>> {
        const result: Partial<Record<EquipmentSlot, LootItem>> = {};
        const slots: EquipmentSlot[] = ['helmet', 'armor', 'glove', 'leg', 'shoe', 'weapon'];
        for (const slot of slots) {
            const equippedUid = this._equippedEquipment[slot];
            if (!equippedUid) {
                continue;
            }

            const item = this.findEquipmentByUidOrId(equippedUid);
            if (item) {
                result[slot] = item;
            }
        }
        return result;
    }

    public getEquippedTreasureCarryRate(): number {
        return this.getBestTreasureCarryRate();
    }

    public getBestTreasureCarryRate(): number {
        let bestRate = 0;
        for (const treasure of this._treasureItems) {
            bestRate = Math.max(bestRate, treasure.carryRate || 0);
        }

        return Math.max(0, Math.min(1, bestRate));
    }

    public setEquippedTreasure(treasureId: string): boolean {
        const nextId = treasureId.trim();
        if (!nextId) {
            this.equippedTreasureId = '';
            this.saveNow();
            return true;
        }

        if (!this._treasureItems.some((item) => item.id === nextId)) {
            console.warn(`未拥有宝物，不能设为收藏效果：${nextId}`);
            return false;
        }

        this.equippedTreasureId = nextId;
        this.saveNow();
        return true;
    }

    public equipEquipment(uidOrId: string): boolean {
        const item = this.findEquipmentByUidOrId(uidOrId);
        if (!item || !item.slot) {
            console.warn(`未找到可穿戴装备：${uidOrId}`);
            return false;
        }

        this.ensureLootUid(item, this._equipmentItems.indexOf(item));
        this._equippedEquipment[item.slot] = item.uid || item.id;
        this.saveNow();
        return true;
    }

    public unequipEquipment(slot: EquipmentSlot): boolean {
        if (!this._equippedEquipment[slot]) {
            return false;
        }

        delete this._equippedEquipment[slot];
        this.saveNow();
        return true;
    }

    public getEquippedEquipment(): Readonly<Partial<Record<EquipmentSlot, string>>> {
        return this._equippedEquipment;
    }

    public getEquipmentItems(): readonly LootItem[] {
        return this._equipmentItems;
    }

    public getTreasureItems(): readonly LootItem[] {
        return this._treasureItems;
    }

    public getShopItems(): readonly LootItem[] {
        return this._shopItems;
    }

    public ensureShopItems(lootPool: LootPool | null, count = DEFAULT_SHOP_ITEM_COUNT): boolean {
        if (this.shouldAutoRefreshShop()) {
            return this.generateNewShopDay(lootPool, count);
        }

        if (this._shopItems.length > 0) {
            return true;
        }

        return this.generateNewShopDay(lootPool, count);
    }

    public refreshShopItems(lootPool: LootPool | null, count = DEFAULT_SHOP_ITEM_COUNT): boolean {
        const cost = this.getCurrentShopRefreshCost();
        if (this.getRemainingShopPaidRefreshes() <= 0) {
            return false;
        }
        if (this.outsideGold < cost) {
            return false;
        }

        if (!this.generateShopItems(lootPool, count, false)) {
            return false;
        }

        this.outsideGold -= cost;
        this.shopPaidRefreshCount += 1;
        this.shopRefreshCount += 1;
        this.shopRefreshCost = getShopRefreshCost();
        this.saveNow();
        return true;
    }

    public buyShopItem(index: number): 'success' | 'invalid-item' | 'not-enough-gold' | 'backpack-full' {
        const itemIndex = Math.floor(index);
        const item = this._shopItems[itemIndex];
        if (!item) {
            return 'invalid-item';
        }
        if (this.outsideGold < Math.max(0, item.price)) {
            return 'not-enough-gold';
        }
        if (!this.hasBackpackSpace(1)) {
            return 'backpack-full';
        }
        if (!this.tryAddOwnedLoot(item)) {
            return 'backpack-full';
        }

        this.outsideGold -= Math.max(0, item.price);
        this._shopItems.splice(itemIndex, 1);
        this.saveNow();
        return 'success';
    }

    public sellEquipment(uidOrId: string): 'success' | 'not-found' | 'equipped' {
        const item = this.findEquipmentByUidOrId(uidOrId);
        if (!item) {
            return 'not-found';
        }
        if (this.isEquipmentEquipped(item)) {
            return 'equipped';
        }

        const index = this._equipmentItems.indexOf(item);
        if (index < 0) {
            return 'not-found';
        }

        this.outsideGold += getLootSellPrice(item);
        this._equipmentItems.splice(index, 1);
        this.saveNow();
        return 'success';
    }

    public getCurrentShopRefreshCost(): number {
        this.shopRefreshCost = getShopRefreshCost();
        return this.shopRefreshCost;
    }

    public getRemainingShopPaidRefreshes(): number {
        return getRemainingPaidShopRefreshes(this.shopPaidRefreshCount);
    }

    public getShopSecondsUntilAutoRefresh(): number {
        return getShopSecondsUntilAutoRefresh(this.shopNextAutoRefreshAt);
    }

    public getShopCountdownText(): string {
        return formatShopCountdown(this.getShopSecondsUntilAutoRefresh());
    }

    public isEquipmentEquipped(item: LootItem | null): boolean {
        if (!item?.slot) {
            return false;
        }

        return this._equippedEquipment[item.slot] === (item.uid || item.id);
    }

    public resetSaveForDebug() {
        this._isRunInProgress = false;
        MetaInventory._globalRunInProgress = false;
        this.resetToEmpty();
        this.saveNow();
    }

    public recordRunBest(record: RunBestRecordInput) {
        this.highestKillCount = Math.max(this.highestKillCount, Math.max(0, Math.floor(record.killCount)));
        this.highestSurvivalTime = Math.max(this.highestSurvivalTime, Math.max(0, record.elapsedTime));
    }

    public setPlayerAvatarUrl(url: string) {
        this.playerAvatarUrl = url.trim();
        this.saveNow();
    }

    private resetToEmpty() {
        this.outsideGold = 0;
        this.backpackCapacity = 60;
        this.currentStamina = DEFAULT_MAX_STAMINA;
        this.maxStamina = DEFAULT_MAX_STAMINA;
        this.lastStaminaRecoverAt = Date.now();
        this.equippedTreasureId = '';
        this.highestKillCount = 0;
        this.highestSurvivalTime = 0;
        this.shopRefreshCost = 0;
        this.shopRefreshCount = 0;
        this.shopNextAutoRefreshAt = 0;
        this.shopPaidRefreshCount = 0;
        this.playerAvatarUrl = '';
        this._equipmentItems.length = 0;
        this._treasureItems.length = 0;
        this._shopItems.length = 0;
        this._equippedEquipment = {};
        this.refillStaminaOnLoadIfNeeded();
    }

    private registerPrimary() {
        const primary = MetaInventory.primary;
        if (!primary) {
            MetaInventory._primary = this;
            return;
        }

        if (primary !== this && this.debugLogSave) {
            console.warn(`场景中检测到多个 MetaInventory，当前节点 ${this.getNodePath(this.node)} 将不作为主存档组件。`);
        }
    }

    private refillStaminaOnLoadIfNeeded() {
        if (!this.debugRefillStaminaOnLoad) {
            return;
        }

        this.currentStamina = this.maxStamina;
        this.lastStaminaRecoverAt = Date.now();
        this.saveNow();
    }

    private replaceItems(target: LootItem[], source: LootItem[] | undefined) {
        target.length = 0;
        if (!Array.isArray(source)) {
            return;
        }

        for (const item of source) {
            if (this.isValidLoot(item)) {
                target.push(this.cloneLoot(item));
            }
        }
    }

    private tryAddOwnedLoot(loot: LootItem): boolean {
        if (!this.hasBackpackSpace(1)) {
            return false;
        }

        const cloned = this.cloneLoot(loot);
        if (cloned.category === 'equipment') {
            this.ensureLootUid(cloned, this._equipmentItems.length);
            this._equipmentItems.push(cloned);
            return true;
        }

        if (cloned.category === 'treasure') {
            this.ensureLootUid(cloned, this._treasureItems.length);
            this._treasureItems.push(cloned);
            return true;
        }

        return false;
    }

    private generateShopItems(lootPool: LootPool | null, count: number, saveAfterGenerate: boolean): boolean {
        if (!lootPool) {
            return false;
        }

        const finalCount = Math.max(1, Math.floor(count || DEFAULT_SHOP_ITEM_COUNT));
        this._shopItems.length = 0;
        const items = lootPool.rollShopEquipmentItems(finalCount);
        for (let index = 0; index < items.length; index += 1) {
            const item = this.cloneLoot(items[index]);
            this.ensureLootUid(item, index);
            this._shopItems.push(item);
        }

        this.shopRefreshCost = getShopRefreshCost();
        if (saveAfterGenerate) {
            this.saveNow();
        }
        return this._shopItems.length > 0;
    }

    private generateNewShopDay(lootPool: LootPool | null, count: number): boolean {
        if (!this.generateShopItems(lootPool, count, false)) {
            return false;
        }

        this.shopPaidRefreshCount = 0;
        this.shopRefreshCount = 0;
        this.shopRefreshCost = getShopRefreshCost();
        this.shopNextAutoRefreshAt = Date.now() + SHOP_AUTO_REFRESH_INTERVAL_MS;
        this.saveNow();
        return true;
    }

    private shouldAutoRefreshShop(): boolean {
        return this._shopItems.length <= 0 || this.shopNextAutoRefreshAt <= 0 || Date.now() >= this.shopNextAutoRefreshAt;
    }

    private loadStaminaFields(data: Partial<MetaInventorySaveData>) {
        const state = recoverStamina({
            currentStamina: typeof data.currentStamina === 'number' ? data.currentStamina : DEFAULT_MAX_STAMINA,
            maxStamina: typeof data.maxStamina === 'number' ? data.maxStamina : DEFAULT_MAX_STAMINA,
            lastStaminaRecoverAt: typeof data.lastStaminaRecoverAt === 'number' ? data.lastStaminaRecoverAt : Date.now(),
        });
        this.currentStamina = state.currentStamina;
        this.maxStamina = state.maxStamina;
        this.lastStaminaRecoverAt = state.lastStaminaRecoverAt;
    }

    private repairLegacyStaminaIfNeeded(previousVersion: number): boolean {
        if (previousVersion >= SAVE_VERSION) {
            return false;
        }

        const minPlayableStamina = Math.max(1, Math.floor(this.runStaminaCost || DEFAULT_RUN_STAMINA_COST));
        if (this.currentStamina >= minPlayableStamina) {
            return false;
        }

        this.currentStamina = this.maxStamina;
        this.lastStaminaRecoverAt = Date.now();
        if (this.debugLogSave) {
            console.warn(`检测到旧版本体力存档异常，已一次性修复为：${this.currentStamina}/${this.maxStamina}`);
        }
        return true;
    }

    private autoEquipBestTreasure() {
        let bestTreasure: LootItem | null = null;
        for (const treasure of this._treasureItems) {
            if (!bestTreasure || (treasure.carryRate || 0) > (bestTreasure.carryRate || 0)) {
                bestTreasure = treasure;
            }
        }

        this.equippedTreasureId = bestTreasure?.id || '';
    }

    private findEquipmentByUidOrId(uidOrId: string): LootItem | null {
        const key = uidOrId.trim();
        if (!key) {
            return null;
        }

        return this._equipmentItems.find((item) => item.uid === key || item.id === key) || null;
    }

    private ensureLootUids() {
        this._equipmentItems.forEach((item, index) => this.ensureLootUid(item, index));
        this._treasureItems.forEach((item, index) => this.ensureLootUid(item, index));
        this._shopItems.forEach((item, index) => this.ensureLootUid(item, index));

        const slots: EquipmentSlot[] = ['helmet', 'armor', 'glove', 'leg', 'shoe', 'weapon'];
        for (const slot of slots) {
            const value = this._equippedEquipment[slot];
            if (!value) {
                continue;
            }

            const item = this.findEquipmentByUidOrId(value);
            if (item?.uid) {
                this._equippedEquipment[slot] = item.uid;
            }
        }
    }

    private ensureLootUid(loot: LootItem, indexHint = 0) {
        if (loot.uid) {
            return;
        }

        const safeId = loot.id.replace(/[^a-zA-Z0-9_-]/g, '_');
        loot.uid = `${safeId}_${Date.now().toString(36)}_${Math.max(0, indexHint).toString(36)}_${Math.floor(Math.random() * 100000).toString(36)}`;
    }

    private ensureEquippedTreasureExists() {
        if (!this.equippedTreasureId) {
            this.autoEquipBestTreasure();
            return;
        }

        if (!this._treasureItems.some((item) => item.id === this.equippedTreasureId)) {
            this.autoEquipBestTreasure();
        }
    }

    private sanitizeEquippedEquipment(source: Partial<Record<EquipmentSlot, string>> | undefined): Partial<Record<EquipmentSlot, string>> {
        if (!source || typeof source !== 'object') {
            return {};
        }

        const result: Partial<Record<EquipmentSlot, string>> = {};
        const slots: EquipmentSlot[] = ['helmet', 'armor', 'glove', 'leg', 'shoe', 'weapon'];
        for (const slot of slots) {
            const value = source[slot];
            if (typeof value === 'string' && value) {
                result[slot] = value;
            }
        }
        return result;
    }

    private isValidLoot(item: LootItem | undefined): item is LootItem {
        return !!item && typeof item.id === 'string' && typeof item.name === 'string' && (item.category === 'equipment' || item.category === 'treasure');
    }

    private cloneLoot(loot: LootItem): LootItem {
        return { ...loot };
    }

    private static findInChildren(root: Node): MetaInventory | null {
        const component = root.getComponent(MetaInventory);
        if (component) {
            MetaInventory._primary = component;
            return component;
        }

        for (const child of root.children) {
            const found = MetaInventory.findInChildren(child);
            if (found) {
                return found;
            }
        }

        return null;
    }

    private getNodePath(node: Node): string {
        const names: string[] = [];
        let current: Node | null = node;
        while (current) {
            names.unshift(current.name);
            current = current.parent;
        }
        return names.join('/');
    }
}
