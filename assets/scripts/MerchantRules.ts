import type { LootItem } from './LootTypes';

export const DEFAULT_SHOP_ITEM_COUNT = 6;
export const SHOP_AUTO_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const SHOP_PAID_REFRESH_COST = 1000;
export const SHOP_DAILY_PAID_REFRESH_LIMIT = 3;
export const SELL_PRICE_RATE = 0.5;

export function getShopRefreshCost(): number {
    return SHOP_PAID_REFRESH_COST;
}

export function getRemainingPaidShopRefreshes(paidRefreshCount: number): number {
    return Math.max(0, SHOP_DAILY_PAID_REFRESH_LIMIT - Math.max(0, Math.floor(paidRefreshCount)));
}

export function getShopSecondsUntilAutoRefresh(nextRefreshAt: number, now = Date.now()): number {
    return Math.max(0, Math.ceil((Math.max(0, nextRefreshAt) - now) / 1000));
}

export function formatShopCountdown(seconds: number): string {
    const safeSeconds = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(secs)}`;
}

export function getLootSellPrice(item: LootItem | null | undefined): number {
    if (!item) {
        return 0;
    }

    return Math.max(1, Math.floor(Math.max(0, item.price) * SELL_PRICE_RATE));
}

function pad2(value: number): string {
    return value < 10 ? `0${value}` : `${value}`;
}
