"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { youtubeSearchLink } = require("../lib/links");

test("YouTube discovery link is a search link, not a claimed playback stream", () => {
  const link = youtubeSearchLink("فيلم عربي", "movie");
  assert.equal(link.category, "other");
  assert.match(link.url, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
  assert.match(decodeURIComponent(link.url), /فيلم عربي/);
  assert.match(link.name, /ابحث/);
});

test("YouTube discovery link supports series and rejects empty titles", () => {
  assert.match(decodeURIComponent(youtubeSearchLink("Example", "series").url), /مسلسل/);
  assert.equal(youtubeSearchLink("   "), null);
});
