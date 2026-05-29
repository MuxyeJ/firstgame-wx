const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadRules() {
  const sourcePath = 'assets/scripts/MetaProgressionRules.ts';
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

const {
  DEFAULT_STAMINA_RECOVERY_INTERVAL_MS,
  calculateCollectionValue,
  consumeStamina,
  getSecondsUntilNextStamina,
  recoverStamina,
} = loadRules();

const now = 10_000_000;

const recovered = recoverStamina({
  currentStamina: 10,
  maxStamina: 30,
  lastStaminaRecoverAt: now - DEFAULT_STAMINA_RECOVERY_INTERVAL_MS * 3,
}, now);
assert.equal(recovered.currentStamina, 13);
assert.equal(recovered.recovered, 3);

const capped = recoverStamina({
  currentStamina: 29,
  maxStamina: 30,
  lastStaminaRecoverAt: now - DEFAULT_STAMINA_RECOVERY_INTERVAL_MS * 5,
}, now);
assert.equal(capped.currentStamina, 30);
assert.equal(capped.recovered, 1);
assert.equal(capped.lastStaminaRecoverAt, now);

const consumed = consumeStamina({
  currentStamina: 30,
  maxStamina: 30,
  lastStaminaRecoverAt: now - 5000,
}, 5, now);
assert.equal(consumed.success, true);
assert.equal(consumed.currentStamina, 25);
assert.equal(consumed.lastStaminaRecoverAt, now);

const blocked = consumeStamina({
  currentStamina: 4,
  maxStamina: 30,
  lastStaminaRecoverAt: now,
}, 5, now);
assert.equal(blocked.success, false);
assert.equal(blocked.currentStamina, 4);

assert.equal(getSecondsUntilNextStamina({
  currentStamina: 10,
  maxStamina: 30,
  lastStaminaRecoverAt: now - 1000,
}, now), Math.ceil((DEFAULT_STAMINA_RECOVERY_INTERVAL_MS - 1000) / 1000));

const equipment = [
  { id: 'n1', name: '普通装备', category: 'equipment', rarity: 'normal' },
  { id: 'l1', name: '传说装备', category: 'equipment', rarity: 'legendary' },
];
const treasures = [
  { id: 't1', name: '小恶魔背包', category: 'treasure', rarity: 'legendary' },
];
assert.equal(calculateCollectionValue(equipment, treasures), 110);

console.log('MetaProgressionRules tests passed');
