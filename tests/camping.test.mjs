// Run with node --test tests/camping.test.mjs. No network or MongoDB needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const data = JSON.parse(
  readFileSync(new URL("../data/camping.json", import.meta.url), "utf8"),
);
test("Reviewed national import has distinct slugs, IDs and usable coordinates", () => {
  const slugs = new Set(),
    ids = new Set();
  for (const c of data) {
    assert.match(c.slug, /^[a-z0-9-]+$/);
    assert.ok(!slugs.has(c.slug), c.slug);
    slugs.add(c.slug);
    if (c.osm) {
      assert.ok(!ids.has(c.osm));
      ids.add(c.osm);
    }
    assert.ok(
      c.name &&
        c.city &&
        c.lat > 20.7 &&
        c.lat <= 36.01 &&
        c.lng >= -17.25 &&
        c.lng < -0.9,
      c.name,
    );
    assert.ok(c.region >= 1 && c.region <= 12 && c.checked);
    assert.match(c.source, /^https?:\/\//);
  }
  assert.ok(slugs.size > 250);
  assert.equal(new Set(data.map((c) => c.region)).size, 12);
});
test("Public contact and pricing evidence is present", () => {
  const numbers = new Set();
  for (const c of data) {
    if (c.phone) {
      assert.match(c.phone, /^\+212[567]\d{8}$/);
      assert.ok(!numbers.has(c.phone), c.name);
      numbers.add(c.phone);
      assert.ok(c.phoneVerified && c.phoneSource, c.name);
    }
    if (c.whatsapp) {
      assert.match(c.whatsapp, /^\+212[567]\d{8}$/);
      assert.ok(c.phoneSource && c.phoneVerified);
    }
    for (const r of c.rates)
      assert.ok(
        Number.isFinite(r.amount) && r.amount >= 0 && r.unit && r.source,
      );
    assert.ok(!c.affiliateUrl && !c.bookingUrl);
  }
});
test("Each packed image exists, is unique and includes its credit and license", () => {
  const urls = new Set();
  for (const c of data)
    for (const p of c.photos) {
      assert.match(p.url, /^\/camping\/photos\/[a-z0-9-]+\.webp$/);
      assert.ok(!urls.has(p.url));
      urls.add(p.url);
      assert.ok(p.author && p.license && p.licenseURL && p.source);
      assert.equal(
        readFileSync(new URL("../public" + p.url, import.meta.url)).toString(
          "ascii",
          8,
          12,
        ),
        "WEBP",
      );
    }
});
