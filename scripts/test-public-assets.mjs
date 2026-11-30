import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const expectedScreenshots = [
  "buzz-social-discovery.jpg",
  "fintel-market-intelligence.jpg",
  "gdp-research-dashboard.jpg",
  "kenya-financial-analytics.jpg",
  "kenya-investment-intelligence-dashboard.jpg",
  "kenya-yield-curve-risk-engine.jpg",
  "nkaulele-contractors-home-2026.jpg",
  "standpoint-yield-curve-nov-2026.jpg"
].sort();

const publicEntries = (await readdir("public/assets")).sort();
assert.deepEqual(publicEntries, ["campus-gallery.avif", "previews"]);

const publicScreenshots = (await readdir("public/assets/previews")).sort();
assert.deepEqual(publicScreenshots, expectedScreenshots);

const app = await readFile("src/App.jsx", "utf8");
for (const file of expectedScreenshots) {
  assert.ok(app.includes(`/assets/previews/${file}`), `App.jsx must reference project screenshot ${file}`);
}
assert.ok(app.includes("/assets/campus-gallery.avif"));
assert.ok(!app.includes("/assets/paul-hero"));
assert.ok(!app.includes("/assets/paul-campus"));
assert.ok(!app.includes("/assets/profile/"));

console.log("Public asset allowlist passed: 8 project screenshots and the separate campus gallery only.");
