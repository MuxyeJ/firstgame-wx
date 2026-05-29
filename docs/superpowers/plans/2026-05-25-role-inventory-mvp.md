# Role Inventory MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first role inventory foundation: 60-slot backpack capacity, unique loot instances, equipment wearing APIs, and a ScrollView-ready equipment backpack page.

**Architecture:** Keep ownership in `MetaInventory`: it stores permanent equipment, treasures, equipped equipment, and backpack capacity. The role page only displays and equips equipment; treasures are collection items whose best carry-rate effect is applied automatically by settlement. Cocos layout remains panel-driven, using `ScrollView + Layout` for long equipment lists.

**Tech Stack:** Cocos Creator 3.8.8, TypeScript, existing localStorage save data, no third-party libraries.

---

### Task 1: Backpack Data Rules

**Files:**
- Modify: `assets/scripts/LootTypes.ts`
- Modify: `assets/scripts/MetaInventoryTypes.ts`
- Modify: `assets/scripts/MetaInventory.ts`
- Modify: `assets/scripts/LootDatabase.ts`

- [x] Add optional `uid` to `LootItem` so duplicate equipment drops can be managed independently.
- [x] Add `backpackCapacity` to saved meta inventory data.
- [x] Add `backpackCapacity = 60` to `MetaInventory`.
- [x] Add helper methods:
  - `getBackpackCapacity()`
  - `getBackpackUsedCount()`
  - `hasBackpackSpace(count)`
  - `getEquippedEquipmentItems()`
  - `equipEquipment(uidOrId)`
  - `unequipEquipment(slot)`
- [x] Ensure old saved items receive a `uid` during load.
- [x] Ensure newly saved settlement loot receives a `uid`.
- [x] If the backpack is full, do not save extra loot.

### Task 2: Role Panel UI Scripts

**Files:**
- Create: `assets/scripts/InventoryItemSlot.ts`
- Create: `assets/scripts/EquipmentSlotView.ts`
- Create: `assets/scripts/RoleInventoryPanel.ts`

- [x] `InventoryItemSlot` displays one loot item and emits click callbacks.
- [x] `EquipmentSlotView` displays one equipped slot.
- [x] `RoleInventoryPanel` reads `MetaInventory`, refreshes a ScrollView content node with equipment only, and calls equip/unequip.
- [x] Keep all position, size, font, and layout decisions in Cocos panels.

### Task 3: Cocos Editor Wiring

**Files:**
- No scene file editing by code.

- [ ] Create `RolePanel` under `OutGameLobby`.
- [ ] Add a `ScrollView` for backpack slots.
- [ ] Add equipment slot nodes for six equipment slots.
- [ ] Bind `RoleInventoryPanel` references in Inspector.
- [ ] Bind the existing bottom `角色` button to open this panel through `OutGameLobby`.

### Task 4: Verification

**Commands:**
- `npm exec -- tsc --noEmit --pretty false`
- `node tools/test-meta-progression-rules.cjs`
- `node tools/test-settlement-rules.cjs`

**Manual checks:**
- Boss drops still save into the backpack.
- Backpacks display no more than `60` owned loot items.
- Equipment can be worn and persists after restart.
- Equipped items still occupy backpack capacity.
- Long backpack lists are scrollable in Cocos through `ScrollView`.
