"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { stripHtml, toSeriesPreview, toSeriesCatalog, toSeriesMeta } = require("../lib/tvmaze");

test("strips HTML from TVmaze summaries and decodes common entities", () => {
  assert.equal(stripHtml("<p>Hello &amp; <b>world</b></p>"), "Hello & world");
});

test("creates a Stremio series preview with a stable TVmaze id", () => {
  const preview = toSeriesPreview({
    id: 42, name: "Example Show", premiered: "2020-01-02",
    image: { medium: "https://example.com/poster.jpg" }, genres: ["Drama"]
  });
  assert.equal(preview.id, "tvmaze_42");
  assert.equal(preview.type, "series");
  assert.equal(preview.name, "Example Show");
  assert.equal(preview.releaseInfo, "2020");
});

test("maps numbered TVmaze episodes and includes source attribution", () => {
  const meta = toSeriesMeta({
    id: 42, name: "Example Show", summary: "<p>A <em>sample</em> series.</p>",
    genres: ["Drama"], image: { original: "https://example.com/poster.jpg" }
  }, [
    { id: 101, name: "Pilot", season: 1, number: 1, airdate: "2020-01-02" },
    { id: 102, name: "Special", season: null, number: null }
  ]);
  assert.equal(meta.id, "tvmaze_42");
  assert.equal(meta.type, "series");
  assert.equal(meta.videos.length, 1);
  assert.equal(meta.videos[0].id, "tvmaze_42_101");
  assert.equal(meta.videos[0].season, 1);
  assert.equal(meta.videos[0].episode, 1);
  assert.match(meta.description, /TVmaze \(CC BY-SA\)/);
  assert.match(meta.description, /لا يوفر هذا القسم روابط تشغيل/);
  assert.equal(meta.links[0].url, "https://www.tvmaze.com/shows/42");
});

test("rejects incomplete show records", () => {
  assert.equal(toSeriesPreview({ name: "Missing ID" }), null);
  assert.equal(toSeriesMeta(null, []), null);
});

test("provides a browsable first page of TVmaze shows without requiring search text", () => {
  const catalog = toSeriesCatalog([
    { id: 1, name: "First Show" },
    { id: 2, name: "Second Show" }
  ]);
  assert.equal(catalog.length, 2);
  assert.equal(catalog[0].id, "tvmaze_1");
  assert.equal(catalog[1].name, "Second Show");
});
