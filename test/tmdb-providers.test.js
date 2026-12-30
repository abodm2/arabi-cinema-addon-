"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { PLATFORMS, matchPlatformProvider, findExactSeriesMatch, platformCatalogs, toExternalStreams } = require("../lib/tmdb-providers");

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

test("TVmaze to TMDB matching requires an exact normalized series title", () => {
  const results = [{ id: 1, name: "From", first_air_date: "2022-03-20" }, { id: 2, name: "From Another World", first_air_date: "2022-01-01" }];
  assert.equal(findExactSeriesMatch(results, "From", "2022"), results[0]);
  assert.equal(findExactSeriesMatch(results, "from", "2022"), results[0]);
  assert.equal(findExactSeriesMatch(results, "Fromland", "2022"), null);
});

test("exact title matching prefers the same premiere year", () => {
  const results = [{ id: 1, name: "Example", first_air_date: "2019-01-01" }, { id: 2, name: "Example", first_air_date: "2024-02-01" }];
  assert.equal(findExactSeriesMatch(results, "Example", "2024")?.id, 2);
});
test("creates external official links without presenting them as direct playable URLs", () => {
  const streams = toExternalStreams([
    { name: "TMDB watch page", url: "https://www.themoviedb.org/tv/123/watch?locale=SA" },
    { name: "Netflix", url: "https://www.netflix.com/sa/" },
    { name: "Duplicate", url: "https://www.netflix.com/sa/" },
    { name: "Unsafe", url: "http://example.com/watch" },
    { name: "Invalid", url: "not-a-url" }
  ]);
  assert.equal(streams.length, 2);
  assert.equal(streams[0].externalUrl, "https://www.themoviedb.org/tv/123/watch?locale=SA");
  assert.equal(streams[1].externalUrl, "https://www.netflix.com/sa/");
  assert.equal(streams.every(stream => !Object.hasOwn(stream, "url")), true);
});
