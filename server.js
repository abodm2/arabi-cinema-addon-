"use strict";

const { addonBuilder, serveHTTP } = require("stremio-addon-sdk");
const { getSaudiProviders, platformCatalogs, getPlatformCatalog, getTmdbMeta, getTmdbMetaForSeriesTitle, animeCatalogs, getAnimeCatalog } = require("./lib/tmdb-providers");
const {
  isPublicDomainLicense,
  escapeSearchText,
  choosePublicMp4,
  normalizeSubjects
} = require("./lib/archive");
const { isNumericId, toSeriesPreview, toSeriesCatalog, toSeriesMeta } = require("./lib/tvmaze");
const { youtubeSearchLink } = require("./lib/links");

const ARCHIVE_API = "https://archive.org";
const TVMAZE_API = "https://api.tvmaze.com";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const PAGE_SIZE = 40;
const cache = new Map();

const manifest = {
  id: "com.arabicinema.addon",
  version: "1.4.7",
  name: "عربي سينما | Arabi Cinema",
  description: "اكتشاف أفلام عربية وكلاسيكية وأنمي ياباني ومنصات المشاهدة الرسمية في السعودية، مع تشغيل محدود للمحتوى ذي الحقوق الموثقة.",
  resources: ["catalog", "meta", "stream"],
  types: ["movie", "series"],
  catalogs: [
    ...platformCatalogs("movie").filter(catalog => !["sa_disney_plus_movies", "sa_stc_tv_movies"].includes(catalog.id)),
    ...platformCatalogs("tv").filter(catalog => !["sa_disney_plus_series", "sa_stc_tv_series"].includes(catalog.id)),
    ...animeCatalogs(),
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
    headers: { "User-Agent": "ArabiCinema-Stremio-Addon/1.4.7" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`Upstream request failed: ${response.status}`);
  return response.json();
}

async function searchArchive(catalogId, searchText = "", skip = 0) {
  const normalizedSearch = escapeSearchText(searchText);
  const safeSkip = Math.max(0, Math.min(1000, Number.parseInt(skip, 10) || 0));
  const cacheKey = `catalog:${catalogId}:${normalizedSearch}`;
  const hit = cached(cacheKey);
  if (hit) return hit.slice(safeSkip, safeSkip + PAGE_SIZE);

  const filters = ["mediatype:movies"];
  if (normalizedSearch) filters.push(`title:"${normalizedSearch}"`);

  const metas = [];
  // Archive search pages can contain many items without an accepted public-domain
  // marker. Read a bounded number of pages, then apply the strict license check.
  for (let page = 1; page <= 5 && metas.length < safeSkip + PAGE_SIZE; page += 1) {
    const params = new URLSearchParams();
    params.set("q", filters.join(" AND "));
    ["identifier", "title", "year", "description", "licenseurl", "language"].forEach(
      field => params.append("fl[]", field)
    );
    params.set("rows", "100");
    params.set("page", String(page));
    params.set("sort[]", "downloads desc");
    params.set("output", "json");

    const data = await getJson(`${ARCHIVE_API}/advancedsearch.php?${params.toString()}`);
    const docs = data?.response?.docs || [];
    for (const item of docs) {
      if (!item.identifier || !item.title || !isPublicDomainLicense(item.licenseurl)) continue;
      if (catalogId === "arabic_movies") {
        const languages = Array.isArray(item.language) ? item.language : [item.language];
        const isArabic = languages.some(value => /^(ara|ar|arabic)$/i.test(String(value || "").trim()));
        if (!isArabic) continue;
      }
      metas.push({
        id: `ac_${item.identifier}`,
        type: "movie",
        name: item.title,
        poster: `${ARCHIVE_API}/services/img/${encodeURIComponent(item.identifier)}`,
        description: [
          item.year ? `السنة: ${item.year}` : "",
          item.language ? `اللغة: ${Array.isArray(item.language) ? item.language.join(", ") : item.language}` : "",
          "المصدر: Internet Archive",
          "تنبيه: علامة الملكية العامة مصدرها بيانات الأرشيف التي يرفعها أصحاب العناصر، وليست تحققاً قانونياً مستقلاً."
        ].filter(Boolean).join("\\n"),
        releaseInfo: item.year ? String(item.year) : undefined
      });
      if (metas.length >= safeSkip + PAGE_SIZE) break;
    }
    if (docs.length < 100) break;
  }
  return saveCache(cacheKey, metas).slice(safeSkip, safeSkip + PAGE_SIZE);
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
  if ((type === "movie" && id === "anime_movies") || (type === "series" && id === "anime_series")) {
    try {
      const mediaType = type === "series" ? "series" : "movie";
      return { metas: await getAnimeCatalog(mediaType, extra.search || "", extra.skip || 0) };
    } catch (error) {
      console.error("Anime catalog error:", error.message);
      return { metas: [] };
    }
  }
  const platformMatch = /^sa_(.+)_(movies|series)$/.exec(id || "");
  if (platformMatch) {
    try {
      const mediaType = platformMatch[2] === "movies" ? "movie" : "tv";
      const providers = await getSaudiProviders(mediaType);
      if (!providers.some(platform => platform.id === platformMatch[1])) return { metas: [] };
      return { metas: await getPlatformCatalog(mediaType, platformMatch[1], extra.search || "", extra.skip || 0) };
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
            "هذا القسم يعرض بيانات تعريفية فقط ولا يوفر تشغيل الحلقات.",
            "رابط YouTube يفتح نتائج البحث فقط؛ تحقق من القناة وحقوق النشر قبل المشاهدة."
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
        genres: normalizeSubjects(metadata.subject),
        links: [
          { name: "صفحة العمل على Internet Archive", category: "other", url: `https://archive.org/details/${encodeURIComponent(identifier)}` },
          youtubeSearchLink(metadata.title || identifier, "movie")
        ].filter(Boolean)
      }
    };
  } catch (error) {
    console.error("Metadata error:", error.message);
    return { meta: null };
  }
});

builder.defineStreamHandler(async ({ id }) => {
  const requestedId = String(id || "");

  // Commercial services are never proxied or exposed as direct video files.
  // Stremio externalUrl opens the provider's official webpage instead.
  const tmdbMatch = /^tmdb_(movie|tv)_(\\d+)$/.exec(requestedId);
  if (tmdbMatch) {
    try {
      const meta = await getTmdbMeta(tmdbMatch[1], tmdbMatch[2]);
      const links = (meta?.links || []).filter(link =>
        link?.url && (link.category === "official" || /TMDB \/ JustWatch/i.test(link.name || ""))
      );
      return {
        streams: links.map(link => ({
          name: link.category === "official" ? "منصة رسمية" : "خيارات المشاهدة",
          description: link.name,
          externalUrl: link.url
        }))
      };
    } catch (error) {
      console.error("Official watch links error:", error.message);
      return { streams: [] };
    }
  }

  if (requestedId.startsWith("tvmaze_")) {
    const showId = requestedId.slice("tvmaze_".length);
    if (!isNumericId(showId)) return { streams: [] };
    try {
      const meta = await getTVMazeSeries(showId);
      const availability = meta
        ? await getTmdbMetaForSeriesTitle(meta.name, meta.releaseInfo || "")
        : null;
      const links = (availability?.links || []).filter(link =>
        link?.url && (link.category === "official" || /TMDB \/ JustWatch/i.test(link.name || ""))
      );
      return {
        streams: links.map(link => ({
          name: link.category === "official" ? "منصة رسمية" : "خيارات المشاهدة",
          description: link.name,
          externalUrl: link.url
        }))
      };
    } catch (error) {
      console.error("TVmaze official watch links error:", error.message);
      return { streams: [] };
    }
  }

  if (!requestedId.startsWith("ac_")) return { streams: [] };

  try {
    const identifier = id.slice(3);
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
