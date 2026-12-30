"use strict";

function youtubeSearchLink(title, type = "movie") {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return null;
  const kind = type === "series" ? "مسلسل" : "فيلم";
  const query = `${cleanTitle} ${kind} official official channel`;
  return {
    name: "ابحث عن نسخة رسمية على YouTube",
    category: "other",
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
  };
}

module.exports = { youtubeSearchLink };
