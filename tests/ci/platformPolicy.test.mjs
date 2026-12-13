import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import platformConfig from "../../config/platforms.json" with { type: "json" };

test("the infrastructure registry contains exactly the five selected platforms", () => {
  assert.deepEqual(
    Object.keys(platformConfig.providers).sort(),
    ["cloudflare", "netlify", "render", "supabase", "vercel"].sort(),
  );
});

test("GitHub is kept separate as the source-control control plane", () => {
  assert.equal(platformConfig.sourceControl.provider, "github");
  assert.equal(platformConfig.sourceControl.runtimeTraffic, false);
  assert.equal(platformConfig.platformPolicy.count, 5);
});

test("Cloud Run is not present in the provider or preview policy", () => {
  const serialized = JSON.stringify(platformConfig).toLowerCase();
  assert.equal(serialized.includes("cloud-run"), false);
  assert.deepEqual(platformConfig.previewPolicy.providers, ["vercel", "netlify"]);
});

test("API requests route to Netlify and WebSocket upgrades stay on Render", () => {
  const api = platformConfig.routes.find((route) => route.match === "/api/*");
  const websocket = platformConfig.routes.find((route) => route.protocols.includes("websocket"));
  assert.equal(api.destination, "netlify");
  assert.equal(api.cache, false);
  assert.equal(websocket.destination, "render");
});

test("the retired Cloud Run workflow is absent", async () => {
  await assert.rejects(
    readFile(new URL("../../.github/workflows/cloud-run-preview.yml", import.meta.url)),
    { code: "ENOENT" },
  );
});
