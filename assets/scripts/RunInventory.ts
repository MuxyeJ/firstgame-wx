import { _decorator, Component } from 'cc';
import { LootItem } from './LootTypes';
const { ccclass } = _decorator;

@ccclass('RunInventory')
export class RunInventory extends Component {
    public bossKillCount = 0;

    private readonly _loots: LootItem[] = [];

    public resetRunInventory() {
        this.bossKillCount = 0;
        this._loots.length = 0;
    }

    public recordBossKill() {
        this.bossKillCount += 1;
    }

    public addLoot(loot: LootItem) {
        this._loots.push(loot);
    }

    public getLoots(): readonly LootItem[] {
        return this._loots;
    }
}
