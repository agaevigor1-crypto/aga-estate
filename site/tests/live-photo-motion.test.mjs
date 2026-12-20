import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { photoMotionFromPoint, nextPhotoVisibility } from "../app/lib/live-photo-motion.mjs";

const bounds = { left: 10, top: 20, width: 200, height: 100 };

test("pointer motion is centered, bounded, and follows the opposite direction", () => {
  assert.deepEqual(photoMotionFromPoint(110, 70, bounds), { x: -0, y: -0, rotateX: 0, rotateY: -0 });
  assert.deepEqual(photoMotionFromPoint(210, 120, bounds), { x: -3, y: -3, rotateX: 0.8, rotateY: -0.8 });
  assert.deepEqual(photoMotionFromPoint(999, 999, bounds), { x: -3, y: -3, rotateX: 0.8, rotateY: -0.8 });
});

test("invalid or unmeasurable frames remain still", () => {
  const still = { x: 0, y: 0, rotateX: 0, rotateY: 0 };
  assert.deepEqual(photoMotionFromPoint(NaN, 0, bounds), still);
  assert.deepEqual(photoMotionFromPoint(0, 0, { ...bounds, width: 0 }), still);
  assert.deepEqual(photoMotionFromPoint(0, 0, { ...bounds, top: Infinity }), still);
});

test("mobile starts in view, stays stable at edges, and resets after leaving", () => {
  assert.equal(nextPhotoVisibility(false, 0.54, true), false);
  assert.equal(nextPhotoVisibility(false, 0.55, true), true);
  assert.equal(nextPhotoVisibility(true, 0.2, true), true);
  assert.equal(nextPhotoVisibility(true, 0.09, true), false);
  assert.equal(nextPhotoVisibility(true, 1, false), false);
});

test("the photo component imports the global styles used by its markup", async () => {
  const component = await readFile(new URL("../app/components/LiveListingPhoto.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/components/live-listing-photo.css", import.meta.url), "utf8");
  assert.match(component, /import "\.\/live-listing-photo\.css"/);
  for (const name of ["aga-live-photo", "aga-live-photo-motion", "aga-live-photo-image", "aga-live-photo-contain", "aga-live-photo-cover"]) {
    assert.ok(css.includes(`.${name}`), `Missing ${name} style`);
  }
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /hover: none/);
});
