const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  module._compile(ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText, filename);
};
const {readListingText} = require('../app/lib/quick-fill.ts');
const {resolveLocation} = require('../app/lib/location.ts');

test('fills the form from a short channel listing', () => {
  const found = readListingText('2/5/9 Юнусабад, метро Минор, 58,5 м², ремонт, мебель, техника. Можно в ипотеку. Цена 75 000');
  assert.deepEqual([found.category, found.rooms, found.floor, found.totalFloors, found.area, found.price, found.mortgage],
    ['sale', '2', '5', '9', '58.5', '75000', true]);
  assert.equal(resolveLocation(found.district)?.district, 'yunusabadskiy');
  assert.deepEqual(found.amenities, ['furniture', 'appliances']);
  assert.equal(found.title, '2-комнатная квартира, 58,5 м², Юнусабадский район');
});

test('reads labelled fields, a named complex and the phone', () => {
  const found = readListingText('Продаётся квартира\nРайон: Яккасарайский\nЖК: Nukus Avenue\nКомнат: 4\nЭтаж: 5\nЭтажность: 9\nПлощадь: 100 м2\nЦена продажи: 227.000 у.е.\n+998 90 123-45-67');
  assert.deepEqual([found.category, found.complex, found.rooms, found.floor, found.totalFloors, found.area, found.price, found.phone],
    ['newbuild', 'Nukus Avenue', '4', '5', '9', '100', '227000', '+998901234567']);
});

test('owner rules: converted rooms, new buildings and rent', () => {
  assert.equal(readListingText('1 в 2/2/5, 35 м², цена 50000').rooms, '2');
  assert.equal(readListingText('Комнат: 2 в 3, этаж: 3 из 4').rooms, '3');
  assert.equal(readListingText('Новостройка, 2/3/9, 50 м², цена 60000').category, 'sale');
  const rent = readListingText('Аренда, 2 комнаты, 45 м², цена 600$');
  assert.deepEqual([rent.category, rent.price], ['rent', '600']);
});

test('mistakes found on real listings', () => {
  assert.equal(readListingText('18 квартал 2, Общая площадь: 56 м²').area, '56');
  assert.equal(readListingText('Идеально под аренду за 1000$. Цена: 98.000 у.е.').price, '98000');
  assert.equal(readListingText('Проживает арендатор по 1.600$. Цена: 245 000 у.е.').category, 'sale');
  assert.equal(readListingText('Старая цена: $170 000\nНовая цена: $160 000').price, '160000');
  assert.equal(readListingText('Цена: 295 000  285 000').price, '285000');
  assert.equal(resolveLocation(readListingText('Яккасарайский район, метро Космонавтов').district)?.district, 'yakkasarayskiy');
});

test('uncertain values stay empty', () => {
  const found = readListingText('Квартира рядом с метро, 5 минут пешком, звоните');
  assert.deepEqual([found.price, found.district, found.rooms, found.area, found.floor, found.title], Array(6).fill(undefined));
  assert.equal(readListingText('Юнусабад или Чиланзар, 2/3/4').district, undefined);
  assert.equal(readListingText('Продажа, цена 850 000 000').price, undefined);
  assert.equal(readListingText('2/3/4, ипотеки нет').mortgage, false);
  assert.equal(readListingText('2/9/4').floor, undefined);
});
