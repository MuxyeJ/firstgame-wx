import { EquipmentSetDefinition, EquipmentSlot, LootDropTier, LootRarity, TreasureDefinition, WeightedValue } from './LootTypes';

export const EQUIPMENT_SLOT_NAMES: Record<EquipmentSlot, string> = {
    helmet: '头盔',
    armor: '铠甲',
    glove: '护手',
    leg: '护腿',
    shoe: '鞋子',
    weapon: '武器',
};

export const EQUIPMENT_SLOT_PRICE_RATIOS: Record<EquipmentSlot, number> = {
    helmet: 0.16,
    armor: 0.22,
    glove: 0.14,
    leg: 0.14,
    shoe: 0.12,
    weapon: 0.22,
};

export const EQUIPMENT_SLOT_DROP_WEIGHTS: WeightedValue<EquipmentSlot>[] = [
    { value: 'shoe', weight: 22 },
    { value: 'glove', weight: 18 },
    { value: 'leg', weight: 18 },
    { value: 'helmet', weight: 16 },
    { value: 'armor', weight: 13 },
    { value: 'weapon', weight: 13 },
];

export const BOSS_DROP_TIERS: WeightedValue<LootDropTier>[] = [
    { value: 'normalEquipment', weight: 55 },
    { value: 'rareEquipment', weight: 25 },
    { value: 'epicEquipment', weight: 10 },
    { value: 'legendarySet', weight: 6 },
    { value: 'legendaryTreasure', weight: 4 },
];

export const BASIC_EQUIPMENT_SETS: Record<'normalEquipment' | 'rareEquipment' | 'epicEquipment', EquipmentSetDefinition> = {
    normalEquipment: {
        id: 'scorched_traveler',
        name: '焦土旅人',
        rarity: 'normal',
        totalPrice: 900,
        setWeight: 1,
        theme: '朴素黑灰布甲，带少量焦痕。',
        feature: '基础过渡装备，适合前期拾取。',
        pieces: {
            helmet: '焦土头巾',
            armor: '焦土布甲',
            glove: '焦土护腕',
            leg: '焦土绑腿',
            shoe: '焦土草鞋',
            weapon: '焦土短刀',
        },
    },
    rareEquipment: {
        id: 'red_sand_samurai',
        name: '赤砂武士',
        rarity: 'rare',
        totalPrice: 2200,
        setWeight: 1,
        theme: '红砂色轻甲，带少量火纹。',
        feature: '中期过渡装备，价值更高。',
        pieces: {
            helmet: '赤砂斗笠',
            armor: '赤砂轻铠',
            glove: '赤砂护手',
            leg: '赤砂护腿',
            shoe: '赤砂战靴',
            weapon: '赤砂长刀',
        },
    },
    epicEquipment: {
        id: 'hellfire_guard',
        name: '狱火亲卫',
        rarity: 'epic',
        totalPrice: 6200,
        setWeight: 1,
        theme: '深红重甲，局部有火光装饰。',
        feature: '高价值装备，接近传说品质。',
        pieces: {
            helmet: '狱火头盔',
            armor: '狱火重铠',
            glove: '狱火臂甲',
            leg: '狱火腿甲',
            shoe: '狱火战靴',
            weapon: '狱火太刀',
        },
    },
};

export const LEGENDARY_EQUIPMENT_SETS: EquipmentSetDefinition[] = [
    {
        id: 'ashen_ronin',
        name: '灰烬浪人',
        rarity: 'legendary',
        totalPrice: 2600,
        setWeight: 24,
        theme: '破损斗笠、灰烬披挂。',
        feature: '带有灰烬粒子效果的传说套装部件。',
        pieces: {
            helmet: '灰烬斗笠',
            armor: '灰烬轻甲',
            glove: '灰烬护手',
            leg: '灰烬绑腿',
            shoe: '灰烬草鞋',
            weapon: '灰烬长刀',
        },
    },
    {
        id: 'lava_samurai',
        name: '熔岩武士',
        rarity: 'legendary',
        totalPrice: 2880,
        setWeight: 22,
        theme: '熔岩、黑曜石、恶魔角。',
        feature: '带有黑红熔岩残影的传说套装部件。',
        pieces: {
            helmet: '熔岩武士盔',
            armor: '熔岩武士铠',
            glove: '熔岩护手',
            leg: '熔岩护腿',
            shoe: '熔岩战靴',
            weapon: '黑曜炎刃',
        },
    },
    {
        id: 'red_oni_warrior',
        name: '赤鬼武者',
        rarity: 'legendary',
        totalPrice: 3400,
        setWeight: 19,
        theme: '赤鬼、尖角、燃烧面具。',
        feature: '适合后续功勋墙展示的高辨识度套装。',
        pieces: {
            helmet: '赤鬼头盔',
            armor: '赤鬼胸甲',
            glove: '赤鬼臂甲',
            leg: '赤鬼腿甲',
            shoe: '赤鬼战靴',
            weapon: '赤鬼斩刀',
        },
    },
    {
        id: 'blue_flame_duelist',
        name: '蓝焰剑客',
        rarity: 'legendary',
        totalPrice: 3600,
        setWeight: 17,
        theme: '蓝色火焰、轻巧皮甲。',
        feature: '和当前蓝色刀光风格统一的传说套装。',
        pieces: {
            helmet: '蓝焰面罩',
            armor: '蓝焰短铠',
            glove: '蓝焰护手',
            leg: '蓝焰护腿',
            shoe: '蓝焰轻靴',
            weapon: '蓝焰月刃',
        },
    },
    {
        id: 'duck_hunter',
        name: '猎鸭专家',
        rarity: 'legendary',
        totalPrice: 3000,
        setWeight: 18,
        theme: '潮流猎装、猫爪纹章。',
        feature: '为当前鸭子怪主题预留的趣味套装。',
        pieces: {
            helmet: '猎鸭墨镜',
            armor: '猎鸭夹克',
            glove: '猎鸭手套',
            leg: '猎鸭短裤',
            shoe: '猎鸭球鞋',
            weapon: '猎鸭弯刀',
        },
    },
];

export const LEGENDARY_TREASURES: TreasureDefinition[] = [
    {
        id: 'ember_lucky_coin',
        name: '余烬幸运币',
        rarity: 'legendary',
        price: 5200,
        shape: '一枚发热的古金币',
        carryRate: 0.6,
        finalDropRate: 200,
        description: '结算时提高少量装备带出率。',
    },
    {
        id: 'blue_moon_core',
        name: '蓝月核心',
        rarity: 'legendary',
        price: 6800,
        shape: '蓝色月牙状晶核',
        carryRate: 0.68,
        finalDropRate: 80,
        description: '后续可作为蓝色刀光技能升级材料。',
    },
    {
        id: 'rabbit_boss_chain',
        name: '首领金链',
        rarity: 'legendary',
        price: 7600,
        shape: '潮流兔首领掉落的金链',
        carryRate: 0.75,
        finalDropRate: 50,
        description: '高价值收藏品，可用于局外交易。',
    },
    {
        id: 'lava_badge',
        name: '熔岩徽章',
        rarity: 'legendary',
        price: 8400,
        shape: '带有熔岩裂纹的徽章',
        carryRate: 0.82,
        finalDropRate: 35,
        description: '象征击败首领的稀有战利品。',
    },
    {
        id: 'cat_hero_medal',
        name: '猫勇者勋章',
        rarity: 'legendary',
        price: 9800,
        shape: '刻着猫爪的金色勋章',
        carryRate: 0.9,
        finalDropRate: 25,
        description: '极高价值的传说宝物。',
    },
    {
        id: 'hell_chest_backpack',
        name: '地狱宝箱背包',
        rarity: 'legendary',
        price: 16000,
        shape: '会发光的宝箱背包',
        carryRate: 1,
        finalDropRate: 10,
        description: '最高保护的稀有收藏，获得后可完整带出本局装备。',
    },
];

export function getBasicSetByTier(tier: LootDropTier): EquipmentSetDefinition | null {
    if (tier === 'normalEquipment' || tier === 'rareEquipment' || tier === 'epicEquipment') {
        return BASIC_EQUIPMENT_SETS[tier];
    }

    return null;
}

export function getRarityByTier(tier: LootDropTier): LootRarity {
    if (tier === 'rareEquipment') {
        return 'rare';
    }
    if (tier === 'epicEquipment') {
        return 'epic';
    }
    if (tier === 'legendarySet' || tier === 'legendaryTreasure') {
        return 'legendary';
    }

    return 'normal';
}
