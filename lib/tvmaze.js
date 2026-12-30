"use strict";

const { youtubeSearchLink } = require("./links");

function stripHtml(value) {
  return String(value || "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

function isNumericId(value) {
  return value !== undefined && value !== null && /^\d+$/.test(String(value));
}

function toSeriesPreview(show) {
  if (!show || !isNumericId(show.id) || !show.name) return null;
  return {
    id: `tvmaze_${Number(show.id)}`,
    type: "series",
    name: String(show.name),
    poster: show.image?.medium || show.image?.original,
    description: [
      show.premiered ? `بداية العرض: ${show.premiered}` : "",
      Array.isArray(show.genres) && show.genres.length ? `التصنيفات: ${show.genres.join("، ")}` : "",
      "بيانات المسلسل مقدمة من TVmaze."
    ].filter(Boolean).join("\n"),
    releaseInfo: show.premiered ? String(show.premiered).slice(0, 4) : undefined
  };
}

function toSeriesCatalog(shows, skip = 0) {
  const offset = Math.max(0, Math.min(100, Number.parseInt(skip, 10) || 0));
  return (Array.isArray(shows) ? shows : [])
    .slice(offset, offset + 10)
    .map(toSeriesPreview)
    .filter(Boolean);
}

function toSeriesMeta(show, episodes) {
  const preview = toSeriesPreview(show);
  if (!preview) return null;
  const videos = (Array.isArray(episodes) ? episodes : [])
    .filter(episode => episode && isNumericId(episode.id) &&
      episode.season !== null && episode.season !== undefined &&
      episode.number !== null && episode.number !== undefined &&
      Number.isInteger(Number(episode.season)) &&
      Number.isInteger(Number(episode.number)))
    .slice(0, 300)
    .map(episode => ({
      id: `tvmaze_${Number(show.id)}_${Number(episode.id)}`,
      title: String(episode.name || `الحلقة ${episode.number}`),
      season: Number(episode.season),
      episode: Number(episode.number),
      released: episode.airdate || undefined,
      thumbnail: episode.image?.medium || episode.image?.original || undefined,
      overview: stripHtml(episode.summary)
    }));
  const summary = stripHtml(show.summary);
  return {
    ...preview,
    description: [
      summary,
      show.premiered ? `تاريخ البداية: ${show.premiered}` : "",
      show.ended ? `تاريخ النهاية: ${show.ended}` : "",
      show.language ? `اللغة: ${show.language}` : "",
      "مصدر بيانات المسلسل والحلقات: TVmaze (CC BY-SA).",
      "هذه بيانات تعريفية فقط؛ لا يوفر هذا القسم روابط تشغيل للحلقات."
    ].filter(Boolean).join("\n\n"),
    background: show.image?.original || undefined,
    genres: Array.isArray(show.genres) ? show.genres : [],
    videos,
    links: [
      {
        name: "تفاصيل المسلسل على TVmaze",
        category: "other",
        url: `https://www.tvmaze.com/shows/${Number(show.id)}`
      },
      youtubeSearchLink(show.name, "series")
    ].filter(Boolean)
  };
}

module.exports = { isNumericId, stripHtml, toSeriesPreview, toSeriesCatalog, toSeriesMeta };
