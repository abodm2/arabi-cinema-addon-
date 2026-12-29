"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { PLATFORMS, platformCatalogs } = require("../lib/tmdb-providers");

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
