const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadSettlementRules() {
  const sourcePath = 'assets/scripts/SettlementRules.ts';
  const source = fs.readFileSync(sourcePath, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const module = { exports: {} };
  vm.runInNewContext(
    output,
    {
      module,
      exports: module.exports,
      require,
      console,
    },
    { filename: sourcePath },
  );
  return module.exports;
}

const { calculateSettlement } = loadSettlementRules();

const equipment = [
  { id: 'e1', name: '装备1', category: 'equipment', rarity: 'normal', price: 100, description: '', sourceTier: 'normalEquipment' },
  { id: 'e2', name: '装备2', category: 'equipment', rarity: 'rare', price: 200, description: '', sourceTier: 'rareEquipment' },
  { id: 'e3', name: '装备3', category: 'equipment', rarity: 'epic', price: 300, description: '', sourceTier: 'epicEquipment' },
];
const treasure = {
  id: 't1',
  name: '宝物1',
  category: 'treasure',
  rarity: 'legendary',
  price: 999,
  description: '',
  sourceTier: 'legendaryTreasure',
  carryRate: 0.75,
};

const noTreasure = calculateSettlement({
  runGold: 12,
  bossKillCount: 2,
  loots: equipment,
  equippedTreasureCarryRate: 0,
  randomSeed: 1,
});
assert.equal(noTreasure.goldToSave, 72);
assert.equal(noTreasure.keptTreasures.length, 0);
assert.equal(noTreasure.keptEquipment.length, 2);
assert.equal(noTreasure.lostEquipment.length, 1);
assert.equal(noTreasure.carryRate, 0.5);
assert.equal(noTreasure.keptEquipment.some((loot) => loot.rarity === 'normal'), true);
assert.equal(noTreasure.lostEquipment.some((loot) => loot.rarity === 'normal'), false);

const withTreasure = calculateSettlement({
  runGold: 5,
  bossKillCount: 0,
  loots: [...equipment, treasure],
  equippedTreasureCarryRate: 0.75,
  randomSeed: 2,
});
assert.equal(withTreasure.goldToSave, 5);
assert.equal(withTreasure.keptTreasures.length, 1);
assert.equal(withTreasure.keptEquipment.length, 3);
assert.equal(withTreasure.lostEquipment.length, 0);
assert.equal(withTreasure.carryRate, 0.75);

const overCarryRate = calculateSettlement({
  runGold: -10,
  bossKillCount: -1,
  loots: equipment,
  equippedTreasureCarryRate: 2,
  randomSeed: 3,
});
assert.equal(overCarryRate.goldToSave, 0);
assert.equal(overCarryRate.keptEquipment.length, 3);
assert.equal(overCarryRate.lostEquipment.length, 0);
assert.equal(overCarryRate.carryRate, 1);

console.log('SettlementRules tests passed');
