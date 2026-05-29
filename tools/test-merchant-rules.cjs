const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadRules() {
  const sourcePath = 'assets/scripts/MerchantRules.ts';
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
  DEFAULT_SHOP_ITEM_COUNT,
  SHOP_DAILY_PAID_REFRESH_LIMIT,
  SHOP_PAID_REFRESH_COST,
  formatShopCountdown,
  getRemainingPaidShopRefreshes,
  getLootSellPrice,
  getShopRefreshCost,
  getShopSecondsUntilAutoRefresh,
} = loadRules();

assert.equal(DEFAULT_SHOP_ITEM_COUNT, 6);
assert.equal(SHOP_DAILY_PAID_REFRESH_LIMIT, 3);
assert.equal(getShopRefreshCost(), SHOP_PAID_REFRESH_COST);
assert.equal(getRemainingPaidShopRefreshes(0), 3);
assert.equal(getRemainingPaidShopRefreshes(2), 1);
assert.equal(getRemainingPaidShopRefreshes(9), 0);
assert.equal(getShopSecondsUntilAutoRefresh(10_000, 1_000), 9);
assert.equal(getShopSecondsUntilAutoRefresh(1_000, 10_000), 0);
assert.equal(formatShopCountdown(3661), '01:01:01');

assert.equal(getLootSellPrice({
  id: 'normal_weapon',
  name: '普通武器',
  category: 'equipment',
  rarity: 'normal',
  price: 101,
  description: '',
  sourceTier: 'normalEquipment',
}), 50);
assert.equal(getLootSellPrice(null), 0);

console.log('MerchantRules tests passed');
