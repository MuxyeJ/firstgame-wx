# 死亡结算 MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 玩家死亡后按 `GAME_DESIGN.md` 规则结算本局金币与 Boss 战利品，并把保留收益保存到局外数据。

**Architecture:** 结算规则放在纯 TypeScript 模块中，不依赖 Cocos，方便测试和后续调整。Cocos 组件只负责监听死亡、读取本局数据、保存局外数据、刷新中文结算面板。

**Tech Stack:** Cocos Creator 3.8.8, TypeScript, Cocos `sys.localStorage`, Node 脚本做规则层测试。

---

### Task 1: 结算规则纯逻辑

**Files:**
- Create: `tools/test-settlement-rules.cjs`
- Create: `assets/scripts/SettlementRules.ts`
- Modify: `assets/scripts/LootDatabase.ts`

- [ ] **Step 1: 写失败测试**

创建 `tools/test-settlement-rules.cjs`，用 TypeScript API 转译 `SettlementRules.ts` 并验证：

```javascript
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadSettlementRules() {
  const sourcePath = 'assets/scripts/SettlementRules.ts';
  const source = fs.readFileSync(sourcePath, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(output, { module, exports: module.exports, require }, { filename: sourcePath });
  return module.exports;
}

const { calculateSettlement } = loadSettlementRules();

const equipment = [
  { id: 'e1', name: '装备1', category: 'equipment', rarity: 'normal', price: 100, description: '', sourceTier: 'normalEquipment' },
  { id: 'e2', name: '装备2', category: 'equipment', rarity: 'rare', price: 200, description: '', sourceTier: 'rareEquipment' },
  { id: 'e3', name: '装备3', category: 'equipment', rarity: 'epic', price: 300, description: '', sourceTier: 'epicEquipment' },
];
const treasure = { id: 't1', name: '宝物1', category: 'treasure', rarity: 'legendary', price: 999, description: '', sourceTier: 'legendaryTreasure', carryRate: 0.75 };

const noTreasure = calculateSettlement({ runGold: 12, bossKillCount: 2, loots: equipment, equippedTreasureCarryRate: 0, randomSeed: 1 });
assert.equal(noTreasure.goldToSave, 72);
assert.equal(noTreasure.keptTreasures.length, 0);
assert.equal(noTreasure.keptEquipment.length, 1);
assert.equal(noTreasure.lostEquipment.length, 2);
assert.equal(noTreasure.carryRate, 0.5);

const withTreasure = calculateSettlement({ runGold: 5, bossKillCount: 0, loots: [...equipment, treasure], equippedTreasureCarryRate: 0.75, randomSeed: 2 });
assert.equal(withTreasure.goldToSave, 5);
assert.equal(withTreasure.keptTreasures.length, 1);
assert.equal(withTreasure.keptEquipment.length, 3);
assert.equal(withTreasure.lostEquipment.length, 0);
assert.equal(withTreasure.carryRate, 0.75);

console.log('SettlementRules tests passed');
```

Run: `node tools/test-settlement-rules.cjs`

Expected: FAIL because `assets/scripts/SettlementRules.ts` does not exist.

- [ ] **Step 2: 实现最小规则**

创建 `SettlementRules.ts`，提供 `calculateSettlement(input)`：

- 局内金币 1:1 带回。
- 每击败 1 个 Boss 额外结算 30 金币。
- 宝物直接进入收藏，不参与装备掉落。
- 未佩戴宝物时，装备默认保留一半，向下取整。
- 佩戴宝物时，按 `carryRate` 保留装备，向上取整。
- 使用可传入 `randomSeed` 的确定性洗牌，方便测试。

- [ ] **Step 3: 修正宝物带出率**

把 `LootDatabase.ts` 中传说宝物的 `carryRate` 调整为设计文档范围：

`0.6, 0.68, 0.75, 0.82, 0.9, 1`

- [ ] **Step 4: 跑测试**

Run: `node tools/test-settlement-rules.cjs`

Expected: PASS with `SettlementRules tests passed`.

### Task 2: 局外存档数据

**Files:**
- Create: `assets/scripts/MetaInventory.ts`

- [ ] **Step 1: 创建局外存档组件**

`MetaInventory` 作为场景管理节点组件，字段包括：

- `outsideGold`
- `equipmentItems`
- `treasureItems`
- `equippedTreasureId`

公开方法：

- `loadSave()`
- `saveNow()`
- `applySettlement(result)`
- `getEquippedTreasureCarryRate()`

存储使用 Cocos `sys.localStorage`，key 为 `first-wx-game-meta-inventory-v1`。

- [ ] **Step 2: 容错**

读档失败、字段缺失、旧格式时，回退到空存档，不让游戏报错卡住。

### Task 3: 死亡结算流程

**Files:**
- Create: `assets/scripts/RunSettlement.ts`
- Modify: `assets/scripts/GameEvents.ts`
- Modify: `assets/scripts/PlayerStats.ts`

- [ ] **Step 1: 增加结算事件**

在 `GameEvents.ts` 中新增：

- `RunSettlementCompletedEvent`
- `RUN_SETTLEMENT_COMPLETED`
- `onRunSettlementCompleted`
- `offRunSettlementCompleted`
- `emitRunSettlementCompleted`

- [ ] **Step 2: 创建 RunSettlement**

`RunSettlement` 挂在 `GameManagers`，引用：

- `RunState`
- `RunInventory`
- `MetaInventory`

监听 `PLAYER_DIED`，只结算一次，调用 `calculateSettlement()`，保存到 `MetaInventory`，然后发出结算事件。

- [ ] **Step 3: PlayerStats 不再只依赖 GameOverNode**

保留 `gameOverNode` 兼容旧流程，但新流程由 `RunSettlement` 和 `SettlementPanel` 显示结算面板。

### Task 4: 中文结算面板

**Files:**
- Create: `assets/scripts/SettlementPanel.ts`

- [ ] **Step 1: 创建 UI 绑定脚本**

字段包括：

- `titleLabel`
- `summaryLabel`
- `equipmentLabel`
- `treasureLabel`
- `confirmButtonNode`

监听 `RUN_SETTLEMENT_COMPLETED`，显示：

- `本局结算`
- `击杀：x`
- `金币：+x`
- `首领：x`
- `装备保留：x`
- `装备损失：x`
- `宝物收藏：x`

- [ ] **Step 2: 确认按钮**

提供公开方法 `confirm()`，点击后隐藏面板。第一版不重开场景，避免破坏当前测试流程。

### Task 5: 验证与 Cocos 面板步骤

**Files:**
- No new code files.

- [ ] **Step 1: 编译检查**

Run: `npm exec -- tsc --noEmit --pretty false`

Expected: Exit code 0.

- [ ] **Step 2: 规则测试**

Run: `node tools/test-settlement-rules.cjs`

Expected: `SettlementRules tests passed`.

- [ ] **Step 3: 输出 Cocos 面板步骤**

告诉用户创建：

- `GameManagers > MetaInventory`
- `GameManagers > RunSettlement`
- `UIRoot > SettlementPanel`

并说明每个 Label / Button 如何拖拽绑定。
