"use strict";

const { addonBuilder, serveHTTP } = require("stremio-addon-sdk");
const { getSaudiProviders, platformCatalogs, getPlatformCatalog, getTmdbMeta, getTmdbMetaForSeriesTitle, toExternalStreams } = require("./lib/tmdb-providers");
const {
  isPublicDomainLicense,
  escapeSearchText,
  choosePublicMp4,
  normalizeSubjects
} = require("./lib/archive");
const { isNumericId, toSeriesPreview, toSeriesMeta } = require("./lib/tvmaze");

const ARCHIVE_API = "https://archive.org";
const TVMAZE_API = "https://api.tvmaze.com";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const PAGE_SIZE = 40;
const cache = new Map();

const manifest = {
  id: "com.arabicinema.addon",
  version: "1.3.2",
  name: "عربي سينما | Arabi Cinema",
  description: "أفلام عربية وكلاسيكية من Internet Archive، واكتشاف منصات المشاهدة الرسمية في السعودية، وبيانات مسلسلات TVmaze دون روابط تشغيل غير موثقة.",
  resources: ["catalog", "meta", "stream"],
  types: ["movie", "series"],
  catalogs: [
    {
      type: "movie",
      id: "arabic_movies",
      name: "أفلام عربية من الأرشيف",
      extra: [{ name: "search", isRequired: false }]
    },
    {
      type: "movie",
      id: "world_movies",
      name: "أفلام عالمية كلاسيكية",
      extra: [{ name: "search", isRequired: false }]
    },
    ...platformCatalogs("movie"),
    ...platformCatalogs("tv"),
    {
      type: "series",
      id: "tvmaze_series",
      name: "مسلسلات عالمية - بيانات TVmaze",
      extra: [{ name: "search", isRequired: false }]
    }
  ],
  idPrefixes: ["ac_", "tmdb_movie_", "tmdb_tv_", "tvmaze_"]
};

const builder = new addonBuilder(manifest);

function cached(key) {
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.time > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function saveCache(key, value) {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { time: Date.now(), value });
  return value;
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "ArabiCinema-Stremio-Addon/1.3.2" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`Upstream request failed: ${response.status}`);
  return response.json();
}

async function searchArchive(catalogId, searchText = "", skip = 0) {
  const normalizedSearch = escapeSearchText(searchText);
  const safeSkip = Math.max(0, Math.min(1000, Number.parseInt(skip, 10) || 0));
  const page = Math.floor(safeSkip / PAGE_SIZE) + 1;
  const pageOffset = safeSkip % PAGE_SIZE;
  const cacheKey = `catalog:${catalogId}:${normalizedSearch}:${page}`;
  const hit = cached(cacheKey);
  if (hit) return hit.slice(pageOffset);

  const filters = [
    "mediatype:movies",
    "(licenseurl:http*creativecommons.org/publicdomain/mark/1.0* OR licenseurl:http*creativecommons.org/publicdomain/zero/1.0*)"
  ];

  if (catalogId === "arabic_movies") {
    filters.push("(language:ara OR language:Arabic OR language:ar)");
  }
  if (normalizedSearch) {
    filters.push(`title:"${normalizedSearch}"`);
  }

  const params = new URLSearchParams();
  params.set("q", filters.join(" AND "));
  ["identifier", "title", "year", "description", "licenseurl", "language"].forEach(
    field => params.append("fl[]", field)
  );
  params.set("rows", String(PAGE_SIZE));
  params.set("page", String(page));
  params.set("sort[]", "downloads desc");
  params.set("output", "json");

  const data = await getJson(`${ARCHIVE_API}/advancedsearch.php?${params.toString()}`);
  const docs = data?.response?.docs || [];
  const metas = docs
    .filter(item =>
      item.identifier &&
      item.title &&
      isPublicDomainLicense(item.licenseurl)
    )
    .map(item => ({
      id: `ac_${item.identifier}`,
      type: "movie",
      name: item.title,
      poster: `${ARCHIVE_API}/services/img/${encodeURIComponent(item.identifier)}`,
      description: [
        item.year ? `السنة: ${item.year}` : "",
        item.language ? `اللغة: ${Array.isArray(item.language) ? item.language.join(", ") : item.language}` : "",
        "المصدر: Internet Archive",
        "تنبيه: علامة الملكية العامة مصدرها بيانات الأرشيف التي يرفعها أصحاب العناصر، وليست تحققاً قانونياً مستقلاً."
      ].filter(Boolean).join("\n"),
      releaseInfo: item.year ? String(item.year) : undefined
    }));

  return saveCache(cacheKey, metas).slice(pageOffset);
}

async function getArchiveItem(identifier) {
  const key = `item:${identifier}`;
  const hit = cached(key);
  if (hit) return hit;
  const data = await getJson(`${ARCHIVE_API}/metadata/${encodeURIComponent(identifier)}`);
  return saveCache(key, data);
}


async function searchTVMaze(searchText = "", skip = 0) {
  const normalizedSearch = escapeSearchText(searchText);
  const offset = Math.max(0, Math.min(100, Number.parseInt(skip, 10) || 0));

  // Stremio requests the first catalog page without a search term.
  // Populate it with TVmaze's public show index instead of returning EmptyContent.
  if (!normalizedSearch) {
    const cacheKey = "tvmaze:popular";
    const shows = cached(cacheKey) || await getJson(
      `${TVMAZE_API}/shows?page=0`
    ).then(data => saveCache(cacheKey, data));
    return toSeriesCatalog(shows, offset);
  }

  const cacheKey = `tvmaze:search:${normalizedSearch}`;
  const hit = cached(cacheKey);
  const results = hit || await getJson(
    `${TVMAZE_API}/search/shows?q=${encodeURIComponent(normalizedSearch)}`
  ).then(data => saveCache(cacheKey, data));
  return results.slice(offset, offset + 10)
    .map(result => toSeriesPreview(result?.show))
    .filter(Boolean);
}

async function getTVMazeSeries(showId) {
  const key = `tvmaze:show:${showId}`;
  const hit = cached(key);
  if (hit) return hit;
  const [show, episodes] = await Promise.all([
    getJson(`${TVMAZE_API}/shows/${showId}`),
    getJson(`${TVMAZE_API}/shows/${showId}/episodes`)
  ]);
  return saveCache(key, toSeriesMeta(show, episodes));
}

builder.defineCatalogHandler(async ({ type, id, extra = {} }) => {
  if (type === "series" && id === "tvmaze_series") {
    try {
      return { metas: await searchTVMaze(extra.search || "", extra.skip || 0) };
    } catch (error) {
      console.error("TVmaze catalog error:", error.message);
      return { metas: [] };
    }
  }
  const platformMatch = /^sa_(.+)_(movies|series)$/.exec(id || "");
  if (platformMatch) {
    try {
      const mediaType = platformMatch[2] === "movies" ? "movie" : "tv";
      const providers = await getSaudiProviders(mediaType);
      if (!providers.some(platform => platform.id === platformMatch[1])) return { metas: [] };
      return { metas: await getPlatformCatalog(mediaType, platformMatch[1], "", extra.skip || 0) };
    } catch (error) {
      console.error("Platform catalog error:", error.message);
      return { metas: [] };
    }
  }
  if (type !== "movie" || !["arabic_movies", "world_movies"].includes(id)) {
    return { metas: [] };
  }

  try {
    return {
      metas: await searchArchive(id, extra.search || "", extra.skip || 0)
    };
  } catch (error) {
    console.error("Catalog error:", error.message);
    return { metas: [] };
  }
});

builder.defineMetaHandler(async ({ id }) => {
  const requestedId = String(id || "");
  if (requestedId.startsWith("tvmaze_")) {
    const showId = requestedId.slice("tvmaze_".length);
    if (!isNumericId(showId)) return { meta: null };
    try {
      const meta = await getTVMazeSeries(showId);
      if (!meta) return { meta: null };
      // TVmaze is metadata-only. Add provider links only after an exact TMDB title match.
      try {
        const availability = await getTmdbMetaForSeriesTitle(meta.name, meta.releaseInfo || "");
        if (availability) {
          meta.links = availability.links;
          meta.description = [meta.description,
            "توفر المشاهدة في السعودية: تحقق من صفحة TMDB/JustWatch والروابط الرسمية أدناه. التوفر قد يتغير.",
            "لا تُقدَّم روابط تشغيل مباشرة للخدمات التجارية؛ افتح المنصة الرسمية للمشاهدة."
          ].filter(Boolean).join("\n\n");
        } else {
          meta.description = [meta.description,
            "لم يتم العثور على تطابق مؤكد في TMDB؛ لم نضف روابط منصات غير متحقق منها.",
            "هذا القسم يعرض بيانات تعريفية فقط ولا يوفر تشغيل الحلقات."
          ].filter(Boolean).join("\n\n");
        }
      } catch (availabilityError) {
        console.error("TVmaze availability lookup error:", availabilityError.message);
        meta.description = [meta.description, "تعذر التحقق حالياً من منصات المشاهدة في السعودية. بيانات هذا المسلسل تعريفية فقط."].filter(Boolean).join("\n\n");
      }
      return { meta };
    } catch (error) {
      console.error("TVmaze metadata error:", error.message);
      return { meta: null };
    }
  }
  const match = /^tmdb_(movie|tv)_(\d+)$/.exec(String(id || ""));
  if (match) {
    try { return { meta: await getTmdbMeta(match[1], match[2]) }; }
    catch (error) { console.error("TMDB metadata error:", error.message); return { meta: null }; }
  }
  if (!String(id || "").startsWith("ac_")) return { meta: null };

  try {
    const identifier = id.slice(3);
    if (!identifier) return { meta: null };

    const item = await getArchiveItem(identifier);
    const metadata = item?.metadata || {};
    if (!isPublicDomainLicense(metadata.licenseurl)) return { meta: null };

    const description = Array.isArray(metadata.description)
      ? metadata.description.join("\n")
      : (metadata.description || "");

    return {
      meta: {
        id,
        type: "movie",
        name: metadata.title || identifier,
        poster: `${ARCHIVE_API}/services/img/${encodeURIComponent(identifier)}`,
        description: [
          description,
          "المصدر: Internet Archive",
          "تنبيه: علامة الترخيص لا تضمن وحدها الوضع القانوني في بلد المشاهدة؛ تحقق من حقوق كل عنصر."
        ].filter(Boolean).join("\n"),
        releaseInfo: metadata.year ? String(metadata.year) : undefined,
        genres: normalizeSubjects(metadata.subject)
      }
    };
  } catch (error) {
    console.error("Metadata error:", error.message);
    return { meta: null };
  }
});

builder.defineStreamHandler(async ({ id }) => {
  const requestedId = String(id || "");

  // Commercial services are exposed only as official external links, never as direct video URLs.
  const tmdbMatch = /^tmdb_(movie|tv)_(\d+)$/.exec(requestedId);
  if (tmdbMatch) {
    try {
      const mediaType = tmdbMatch[1];
      const tmdbId = tmdbMatch[2];
      const meta = await getTmdbMeta(mediaType, tmdbId);
      if (!meta) return { streams: [] };
      const watchUrl = "https://www.themoviedb.org/" + mediaType + "/" + Number(tmdbId) + "/watch?locale=SA";
      return { streams: toExternalStreams([{ name: "تحقق من التوفر في السعودية (TMDB / JustWatch)", url: watchUrl }, ...(meta.links || [])]) };
    } catch (error) {
      console.error("TMDB official links error:", error.message);
      return { streams: [] };
    }
  }

  if (requestedId.startsWith("tvmaze_")) {
    const showId = requestedId.slice("tvmaze_".length);
    if (!isNumericId(showId)) return { streams: [] };
    try {
      const meta = await getTVMazeSeries(showId);
      if (!meta) return { streams: [] };
      let links = meta.links || [];
      try {
        const availability = await getTmdbMetaForSeriesTitle(meta.name, meta.releaseInfo || "");
        if (availability && Array.isArray(availability.links) && availability.links.length) links = availability.links;
      } catch (error) {
        console.error("TVmaze official links lookup error:", error.message);
      }
      return { streams: toExternalStreams(links) };
    } catch (error) {
      console.error("TVmaze official links error:", error.message);
      return { streams: [] };
    }
  }

  if (!requestedId.startsWith("ac_")) return { streams: [] };

  try {
    const identifier = requestedId.slice(3);
    if (!identifier) return { streams: [] };

    const item = await getArchiveItem(identifier);
    if (!isPublicDomainLicense(item?.metadata?.licenseurl)) {
      return { streams: [] };
    }

    const mp4 = choosePublicMp4(item.files);
    if (!mp4) return { streams: [] };

    const streamUrl = `${ARCHIVE_API}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(mp4.name)}`;
    return {
      streams: [{
        name: "Internet Archive",
        title: "مشاهدة ملف MP4 من الأرشيف",
        url: streamUrl,
        behaviorHints: { notWebReady: false }
      }]
    };
  } catch (error) {
    console.error("Stream error:", error.message);
    return { streams: [] };
  }
});

const PORT = Number(process.env.PORT || 7000);
serveHTTP(builder.getInterface(), {
  port: PORT,
  host: "0.0.0.0"
});
