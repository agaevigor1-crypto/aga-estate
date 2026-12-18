const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  module._compile(output, filename);
};
const {matchesListingSearch, listingCandidateTerms} = require('../app/lib/listing-search.ts');
const {readPropertyLocation, isWithinBounds} = require('../app/lib/property-location.ts');
const {findListingSuggestions} = require('../app/lib/listing-suggestions.ts');
const {readFilters, matchesFilters} = require('../app/catalog/filters.ts');
const listing = {title:'Квартира рядом с метро', district:'Юнусабадский', complex:'OZ Mahall',
  rooms:2, area:75, floor:10, totalFloors:16, category:'sale', propertyType:'apartment',
  dealType:'sale', currency:'USD', price:97000, renovation:'Евроремонт'};

test('case, fragments, typo and multiple terms', () => {
  for (const query of ['ЮНУСАБАД', 'юнуса', 'Mah', 'кваритра', 'квартира на юнусабаде', '2 комн'])
    assert.equal(matchesListingSearch(query, listing), true, query);
  assert.equal(matchesListingSearch('Чиланзар', listing), false);
  assert.equal(matchesListingSearch('юнусабад другой', listing), false);
});
test('Russian, Uzbek and English names and terms', () => {
  for (const query of ['Yunusobod', 'YUNUSABAD', 'apartment Yunusobod', '2 xona', 'sotuv kvartira', 'rent']) {
    assert.equal(matchesListingSearch(query, listing), query !== 'rent', query);
  }
  assert.equal(matchesListingSearch('Chilonzor', {district:'Чиланзарский'}), true);
  assert.equal(matchesListingSearch('Mirzo Ulug‘bek', {district:'Мирзо-Улугбекский'}), true);
});
test('search combines with existing filters and own draft fields', () => {
  assert.equal(matchesFilters(listing, readFilters(new URLSearchParams('q=yunusobod&rooms=2'))), true);
  assert.equal(matchesFilters(listing, readFilters(new URLSearchParams('q=yunusobod&rooms=3'))), false);
  assert.equal(matchesListingSearch('ijara', {category:'rent', district:'Мирабадский'}), true);
  assert.equal(matchesListingSearch('Mirobod', {category:'rent', district:'Мирабадский'}), true);
});
test('suggestions use matching listings and respect the limit', () => {
  const rows = Array.from({length: 8}, (_, i) => ({...listing, id: String(i)}));
  assert.deepEqual(findListingSuggestions('юн', rows), []);
  assert.equal(findListingSuggestions('Yunusobod', rows).length, 6);
  assert.equal(findListingSuggestions('Chilonzor', rows).length, 0);
  assert.equal(findListingSuggestions('Mah', rows, 2).length, 2);
});
test('database candidates include district aliases and exclude filter syntax', () => {
  const terms = listingCandidateTerms('квартира Yunusobod');
  assert.ok(terms.includes('Yunusobod'));
  assert.ok(terms.includes('Юнусабадский'));
  assert.ok(terms.every(term => /^[\p{L}\p{N}]+$/u.test(term)));
  assert.ok(listingCandidateTerms('x%,is_published.eq.false').every(term => /^[\p{L}\p{N}]+$/u.test(term)));
  assert.deepEqual(listingCandidateTerms(' ,% '), []);
});
test('map bounds handle wrapped longitudes and invalid coordinates', () => {
  const bounds = {south: -10, north: 10, west: 170, east: -170};
  assert.equal(isWithinBounds({lat: 0, lng: 179}, bounds), true);
  assert.equal(isWithinBounds({lat: 0, lng: -179}, bounds), true);
  assert.equal(isWithinBounds({lat: 0, lng: 0}, bounds), false);
  assert.equal(isWithinBounds({lat: 11, lng: 179}, bounds), false);
  assert.equal(isWithinBounds({lat: NaN, lng: 179}, bounds), false);
  assert.equal(isWithinBounds({lat: 0, lng: -179}, {...bounds, east: 190}), true);
  assert.equal(readPropertyLocation({lat: 91, lng: 0}), null);
});
