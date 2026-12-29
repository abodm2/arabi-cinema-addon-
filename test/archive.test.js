"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isPublicDomainLicense,
  escapeSearchText,
  choosePublicMp4,
  normalizeSubjects
} = require("../lib/archive");

test("accepts only the two supported Creative Commons public-domain markers", () => {
  assert.equal(isPublicDomainLicense("https://creativecommons.org/publicdomain/mark/1.0/"), true);
  assert.equal(isPublicDomainLicense("https://creativecommons.org/publicdomain/zero/1.0"), true);
  assert.equal(isPublicDomainLicense("https://creativecommons.org/licenses/by/4.0/"), false);
  assert.equal(isPublicDomainLicense("https://creativecommons.org.example.com/publicdomain/mark/1.0"), false);
  assert.equal(isPublicDomainLicense("not a URL"), false);
});

test("supports arrays of license values without accepting unrelated licenses", () => {
  assert.equal(isPublicDomainLicense(["https://example.com/license", "https://creativecommons.org/publicdomain/zero/1.0/"]), true);
  assert.equal(isPublicDomainLicense(["https://creativecommons.org/licenses/by/4.0/"]), false);
});

test("sanitizes search input while preserving Arabic and ordinary words", () => {
  assert.equal(escapeSearchText("  فيلم عربي: اختبار/بحث  "), "فيلم عربي اختبار بحث");
  assert.equal(escapeSearchText(""), "");
});

test("chooses a non-private MP4 and ignores other formats", () => {
  const file = choosePublicMp4([
    { name: "private.mp4", private: "true", size: "900" },
    { name: "trailer.avi", size: "100" },
    { name: "small.mp4", size: "200" },
    { name: "large.mp4", size: "500" }
  ]);
  assert.equal(file.name, "large.mp4");
  assert.equal(choosePublicMp4([{ name: "only.mkv" }]), null);
});

test("normalizes Internet Archive subjects", () => {
  assert.deepEqual(normalizeSubjects(["Drama", "History"]), ["Drama", "History"]);
  assert.deepEqual(normalizeSubjects("Drama; History"), ["Drama", "History"]);
  assert.deepEqual(normalizeSubjects(null), []);
});
