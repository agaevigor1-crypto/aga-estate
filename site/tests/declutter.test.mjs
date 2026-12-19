import test from "node:test";
import assert from "node:assert/strict";
import {
  runQueue,
  adjust,
  processPhoto,
  removal,
} from "../app/admin/declutter.ts";
for (const size of [1, 10, 20, 30]) {
  test("cancel, resume, deduplicate and retry " + size, async () => {
    const items = Array.from({ length: size }, (_, i) => i);
    const seen = new Set(),
      failed = [];
    const task = new AbortController();
    await runQueue(
      items,
      task.signal,
      async (i) => {
        seen.add(i);
        task.abort();
      },
      assert.fail,
    );
    assert.deepEqual([...seen], [0]);
    seen.clear();
    let calls = 0;
    await runQueue(
      items.concat(items),
      new AbortController().signal,
      async (i) => {
        calls++;
        if (i === 0) throw Error("offline");
        seen.add(i);
      },
      (i) => failed.push(i),
    );
    assert.equal(calls, size);
    assert.deepEqual(failed, [0]);
    await runQueue(
      failed,
      new AbortController().signal,
      async (i) => seen.add(i),
      assert.fail,
    );
    assert.equal(seen.size, size);
  });
}
test("preserve blacks, whites, alpha and lift dim neutral pixels", () => {
  const data = new Uint8ClampedArray([
    0, 0, 0, 255, 255, 255, 255, 255, 64, 64, 64, 255,
  ]);
  adjust(data);
  assert.deepEqual([...data.slice(0, 8)], [0, 0, 0, 255, 255, 255, 255, 255]);
  assert.ok(
    data[8] > 64 &&
      data[8] === data[9] &&
      data[9] === data[10] &&
      data[11] === 255,
  );
});
test("no provider and reject spoofed images", async () => {
  assert.equal(removal, null);
  await assert.rejects(
    processPhoto(new File(["<svg/>"], "photo.jpg", { type: "image/jpeg" }), {}),
    /JPEG/,
  );
});

test("access requires flag, verified moderator and matching administrator", async (t) => {
  const { POST } = await import("../app/api/declutter/access/route.ts");
  const previous = { ...process.env };
  t.after(() => {
    process.env = previous;
  });
  const request = new Request("http://localhost/", {
    method: "POST",
    headers: { Authorization: "Bearer dummy" },
  });
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "dummy";
  process.env.DECLUTTER_ADMIN_ID = "admin";
  process.env.NEXT_PUBLIC_DECLUTTER = "0";
  assert.equal((await POST(request)).status, 404);
  process.env.NEXT_PUBLIC_DECLUTTER = "1";
  assert.equal((await POST(new Request("http://localhost/"))).status, 404);
  let user = { id: "other", app_metadata: { aga_moderator: true } };
  t.mock.method(globalThis, "fetch", async () => Response.json(user));
  assert.equal((await POST(request)).status, 404);
  user = { id: "admin", app_metadata: { aga_moderator: false } };
  assert.equal((await POST(request)).status, 404);
  user.app_metadata.aga_moderator = true;
  assert.equal((await POST(request)).status, 204);
});
