"use strict";

const { youtubeSearchLink } = require("./links");

const TMDB_API = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const REGION = "SA";
const PAGE_SIZE = 20;
const ADDON_VERSION = "1.4.7";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map();

const PLATFORMS = [
  { id: "netflix", name: "Netflix", aliases: ["netflix", "نتفليكس", "نتفلكس"], url: "https://www.netflix.com/sa/" },
  { id: "prime_video", name: "Prime Video", aliases: ["amazon prime video", "prime video", "برايم فيديو", "امازون برايم فيديو"], url: "https://www.primevideo.com/" },
  { id: "disney_plus", name: "Disney+", aliases: ["disney plus", "disney+", "ديزني بلس", "ديزني+"], url: "https://www.disneyplus.com/en-sa" },
  { id: "apple_tv_plus", name: "Apple TV+", aliases: ["apple tv", "apple tv plus", "ابل تي في", "أبل تي في", "ابل تي في بلس"], url: "https://tv.apple.com/" },
  { id: "shahid", name: "شاهد", aliases: ["shahid", "shahid vip", "شاهد", "شاهد vip"], url: "https://shahid.mbc.net/" },
  { id: "osn_plus", name: "OSN+", aliases: ["osn+", "osn plus", "او اس ان+", "او اس ان بلس"], url: "https://osnplus.com/" },
  { id: "starzplay", name: "STARZPLAY", aliases: ["starzplay", "ستارزبلاي"], url: "https://starzplay.com/" },
  { id: "stc_tv", name: "stc tv", aliases: ["stc tv", "اس تي سي تي في", "إس تي سي تي في"], url: "https://www.stctv.com/" },
  { id: "tod", name: "TOD", aliases: ["tod", "تود"], url: "https://www.tod.tv/" }
];

function getCredentials() {
  return {
    bearer: process.env.TMDB_BEARER_TOKEN || "",
    apiKey: process.env.TMDB_API_KEY || ""
  };
}

async function tmdb(path, params = {}) {
  const { bearer, apiKey } = getCredentials();
  if (!bearer && !apiKey) {
    throw new Error("TMDB_BEARER_TOKEN or TMDB_API_KEY is not configured");
  }
  const url = new URL(`${TMDB_API}${path}`);
  if (!bearer) url.searchParams.set("api_key", apiKey);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(name, String(value));
    }
  }
  const headers = { "User-Agent": "ArabiCinema-Stremio-Addon/1.4.7" };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`TMDB request failed: ${response.status}`);
  return response.json();
}

function cached(key) {
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.time > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function saveCache(key, value) {
  if (cache.size >= 300 && !cache.has(key)) cache.delete(cache.keys().next().value);
  cache.set(key, { time: Date.now(), value });
  return value;
}

function normalize(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}+]/gu, "");
}

function matchPlatformProvider(platform, providers) {
  return providers.find(provider => {
    const providerName = normalize(provider?.provider_name);
    return providerName && platform.aliases.some(alias => providerName === normalize(alias));
  });
}

async function getSaudiProviders(type) {
  const key = `providers:${type}`;
  const hit = cached(key);
  if (hit) return hit;
  const data = await tmdb(`/watch/providers/${type}`, { watch_region: REGION, language: "ar-SA" });
  const providers = data.results || [];
  return saveCache(key, PLATFORMS.map(platform => {
    const match = matchPlatformProvider(platform, providers);
    return match ? { ...platform, providerId: match.provider_id, logo: match.logo_path ? `${IMAGE_BASE}${match.logo_path}` : undefined } : null;
  }).filter(Boolean));
}

function animeCatalogs() {
  return [
    { type: "movie", id: "anime_movies", name: "أفلام أنمي يابانية" },
    { type: "series", id: "anime_series", name: "مسلسلات أنمي يابانية" }
  ];
}

async function getAnimeCatalog(type, search = "", skip = 0) {
  const normalizedSearch = String(search || "").trim().slice(0, 100);
  const page = Math.floor(Math.max(0, Number.parseInt(skip, 10) || 0) / PAGE_SIZE) + 1;
  const cacheKey = `anime:${type}:${normalizedSearch}:${page}`;
  const hit = cached(cacheKey);
  if (hit) return hit;

  const endpointType = type === "series" ? "tv" : "movie";
  let results;
  if (normalizedSearch) {
    const data = await tmdb(`/search/${endpointType}`, {
      query: normalizedSearch,
      include_adult: false,
      language: "ar-SA",
      page
    });
    results = (data.results || []).filter(item =>
      item.original_language === "ja" &&
      Array.isArray(item.genre_ids) &&
      item.genre_ids.includes(16)
    );
  } else {
    const data = await tmdb(`/discover/${endpointType}`, {
      with_genres: 16,
      with_original_language: "ja",
      sort_by: "popularity.desc",
      include_adult: false,
      language: "ar-SA",
      page
    });
    results = data.results || [];
  }

  return saveCache(cacheKey, results.map(item => ({
    id: `tmdb_${endpointType}_${item.id}`,
    type: endpointType === "movie" ? "movie" : "series",
    name: item.title || item.name || "بدون عنوان",
    poster: item.poster_path ? `${IMAGE_BASE}${item.poster_path}` : undefined,
    background: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : undefined,
    description: [
      item.overview || "",
      "أنمي ياباني — بيانات وصور TMDB. روابط المشاهدة التجارية تفتح المنصات الرسمية فقط عند توفرها في السعودية."
    ].filter(Boolean).join("\\n\\n"),
    releaseInfo: (item.release_date || item.first_air_date || "").slice(0, 4)
  })));
}

function platformCatalogs(type) {
  const stremioType = type === "tv" ? "series" : "movie";
  return PLATFORMS.map(platform => ({
    type: stremioType,
    id: `sa_${platform.id}_${type === "movie" ? "movies" : "series"}`,
    name: `${platform.name} · ${type === "movie" ? "أفلام" : "مسلسلات"}`,
  }));
}

async function getPlatformCatalog(type, platformId, search = "", skip = 0) {
  const normalizedSearch = String(search || "").trim().slice(0, 100);
  const platforms = await getSaudiProviders(type);
  const platform = platforms.find(item => item.id === platformId);
  if (!platform) return [];
  const page = Math.floor(Math.max(0, Number.parseInt(skip, 10) || 0) / PAGE_SIZE) + 1;
  const cacheKey = `catalog:${type}:${platformId}:${normalizedSearch}:${page}`;
  const hit = cached(cacheKey);
  if (hit) return hit;
  const data = await tmdb(`/discover/${type}`, {
    watch_region: REGION,
    with_watch_providers: platform.providerId,
    with_watch_monetization_types: "flatrate|free|ads|rent|buy",
    sort_by: "popularity.desc",
    include_adult: false,
    language: "ar-SA",
    ...(normalizedSearch ? { with_text_query: normalizedSearch } : {}),
    page,
  });
  return saveCache(cacheKey, (data.results || []).map(item => ({
    id: `tmdb_${type}_${item.id}`,
    type: type === "movie" ? "movie" : "series",
    name: item.title || item.name || "بدون عنوان",
    poster: item.poster_path ? `${IMAGE_BASE}${item.poster_path}` : undefined,
    background: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : undefined,
    description: [item.overview || "", "توفر المشاهدة في السعودية: بيانات JustWatch عبر TMDB."].filter(Boolean).join("\n\n"),
    releaseInfo: (item.release_date || item.first_air_date || "").slice(0, 4),
  })));
}

async function getTmdbMeta(type, id) {
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
  const data = await tmdb(`/${type}/${numericId}`, { language: "ar-SA" });
  const platforms = await getSaudiProviders(type);
  const providerData = await tmdb(`/${type}/${numericId}/watch/providers`);
  const sa = providerData.results?.[REGION];
  const availabilityTypes = [
    ["flatrate", "اشتراك"],
    ["free", "مجاني"],
    ["ads", "مجاني مع إعلانات"],
    ["rent", "إيجار"],
    ["buy", "شراء"]
  ];
  const availableByProvider = new Map();
  for (const [key, label] of availabilityTypes) {
    for (const item of (sa?.[key] || [])) {
      const existing = availableByProvider.get(item.provider_id) || [];
      if (!existing.includes(label)) existing.push(label);
      availableByProvider.set(item.provider_id, existing);
    }
  }
  const available = platforms.filter(platform => availableByProvider.has(platform.providerId));
  const title = data.title || data.name || "بدون عنوان";
  return {
    id: `tmdb_${type}_${numericId}`,
    type: type === "movie" ? "movie" : "series",
    name: title,
    poster: data.poster_path ? `${IMAGE_BASE}${data.poster_path}` : undefined,
    background: data.backdrop_path ? `https://image.tmdb.org/t/p/w780${data.backdrop_path}` : undefined,
    description: [data.overview || "", "بيانات الأفلام والمسلسلات والصور: TMDB. خيارات المشاهدة في السعودية تشمل الاشتراك والمشاهدة المجانية المدعومة بالإعلانات والإيجار والشراء عندما تتوفر وفق بيانات JustWatch عبر TMDB. تحقق من السعر والتوفر داخل المنصة الرسمية؛ قد تتغير البيانات."].filter(Boolean).join("\n\n"),
    releaseInfo: (data.release_date || data.first_air_date || "").slice(0, 4),
    genres: (data.genres || []).map(genre => genre.name),
    links: [
      { name: "تحقق من جميع خيارات المشاهدة في السعودية (TMDB / JustWatch)", category: "other", url: sa?.link || `https://www.themoviedb.org/${type}/${numericId}/watch` },
      youtubeSearchLink(title, type === "tv" ? "series" : "movie"),
      ...available.map(platform => ({
        name: `متاح عبر ${platform.name} — ${availableByProvider.get(platform.providerId).join(" / ")}`,
        category: "official",
        url: platform.url
      }))
    ].filter(Boolean)
  };
}

function normalizeTitle(value) {
  return String(value || "").normalize("NFKC").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, "");
}

function findExactSeriesMatch(results, title, premiered = "") {
  const wanted = normalizeTitle(title);
  if (!wanted || !Array.isArray(results)) return null;
  const exact = results.filter(item => normalizeTitle(item?.name) === wanted || normalizeTitle(item?.original_name) === wanted);
  if (!exact.length) return null;
  const year = String(premiered || "").slice(0, 4);
  return (year && exact.find(item => String(item?.first_air_date || "").startsWith(year))) || exact[0];
}

async function getTmdbMetaForSeriesTitle(title, premiered = "") {
  const credentials = getCredentials();
  if (!credentials.bearer && !credentials.apiKey) return null;
  const data = await tmdb("/search/tv", { query: title, include_adult: false, language: "en-US", page: 1 });
  const match = findExactSeriesMatch(data.results, title, premiered);
  if (!match?.id) return null;
  const meta = await getTmdbMeta("tv", match.id);
  if (!meta) return null;
  return { tmdbId: Number(match.id), links: [
    { name: "تحقق من منصات المشاهدة (TMDB / JustWatch)", category: "other", url: "https://www.themoviedb.org/tv/" + Number(match.id) + "/watch" },
    ...(meta.links || [])
  ] };
}
module.exports = { PLATFORMS, matchPlatformProvider, findExactSeriesMatch, getTmdbMetaForSeriesTitle, getSaudiProviders, platformCatalogs, animeCatalogs, getAnimeCatalog, getPlatformCatalog, getTmdbMeta };
