import assert from "node:assert/strict";
import test from "node:test";
import { median, weeklyTrend } from "../app/lib/price-trend.ts";

const flat = (perMeter, ageBand) => ({ price: perMeter * 50, area: 50, ageBand });

test("медиана для чётного и нечётного числа", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1000, 2000]), 1500);
});

test("новые дорогие объявления поднимают медиану, дешёвые опускают", () => {
  const old = [1000, 1000, 1200, 1200].map(v => flat(v, "month"));
  assert.equal(weeklyTrend([...old, flat(1300, "week")]), 9);
  assert.equal(weeklyTrend([...old, flat(900, "week")]), -9);
});

test("после массовой загрузки стрелки нет", () => {
  const old = [1000, 1000, 1000].map(v => flat(v, "month"));
  assert.equal(weeklyTrend([...old, ...[1200, 1200, 1200, 1200].map(v => flat(v, "week"))]), null);
});

test("без новых объявлений изменение 0, при малой базе стрелки нет", () => {
  assert.equal(weeklyTrend([1000, 1100, 1200].map(v => flat(v, "old"))), 0);
  assert.equal(weeklyTrend([flat(1000, "old"), flat(1000, "old"), flat(1500, "week"), flat(1500, "week")]), null);
  assert.equal(weeklyTrend([flat(1000, null), flat(1000, null), flat(1000, null)]), null);
});
