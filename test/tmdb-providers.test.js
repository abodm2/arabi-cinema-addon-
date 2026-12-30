"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { PLATFORMS, matchPlatformProvider, platformCatalogs } = require("../lib/tmdb-providers");

test("Saudi platform list contains official services only", () => {
  assert.deepEqual(PLATFORMS.map(item => item.id), [
    "netflix", "prime_video", "disney_plus", "apple_tv_plus",
    "shahid", "osn_plus", "starzplay", "stc_tv", "tod"
  ]);
  assert.equal(PLATFORMS.some(item => /hbo|max/i.test(item.name)), false);
});

test("provider catalogs use valid Stremio movie and series types", () => {
  const movies = platformCatalogs("movie");
  const series = platformCatalogs("tv");
  assert.equal(movies.length, PLATFORMS.length);
  assert.equal(series.length, PLATFORMS.length);
  assert.ok(movies.every(item => item.type === "movie" && item.id.endsWith("_movies")));
  assert.ok(series.every(item => item.type === "series" && item.id.endsWith("_series")));
});


test("matches Arabic-localized Saudi provider names", () => {
  const cases = [
    ["disney_plus", "ديزني بلس", 337],
    ["stc_tv", "إس تي سي تي في", 999],
    ["starzplay", "ستارزبلاي", 537],
    ["shahid", "شاهد", 1000]
  ];
  for (const [platformId, providerName, providerId] of cases) {
    const platform = PLATFORMS.find(item => item.id === platformId);
    const match = matchPlatformProvider(platform, [{ provider_name: providerName, provider_id: providerId }]);
    assert.equal(match?.provider_id, providerId, platformId);
  }
});

test("provider matching remains exact after normalization", () => {
  const platform = PLATFORMS.find(item => item.id === "disney_plus");
  assert.equal(matchPlatformProvider(platform, [{ provider_name: "Disney Plus Extra", provider_id: 1 }]), undefined);
});
