const { addonBuilder, serveHTTP } = require("stremio-addon-sdk");

const ARCHIVE_API = "https://archive.org";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map();

const manifest = {
  id: "com.arabicinema.addon",
  version: "1.1.0",
  name: "عربي سينما | Arabi Cinema",
  description: "كتالوج أفلام من Internet Archive بعناصر تحمل بيانات ترخيص ملكية عامة؛ تحقق من الحقوق حسب بلدك قبل المشاهدة.",
  resources: ["catalog", "meta", "stream"],
  types: ["movie"],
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
    }
  ],
  idPrefixes: ["ac_"]
};

const builder = new addonBuilder(manifest);

function cached(key) {
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.time > CACHE_TTL_MS) return null;
  return entry.value;
}

function saveCache(key, value) {
  cache.set(key, { time: Date.now(), value });
  return value;
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "ArabiCinema-Stremio-Addon/1.1.0" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`Upstream request failed: ${response.status}`);
  return response.json();
}

async function searchArchive(catalogId, searchText = "") {
  const normalizedSearch = String(searchText || "").trim().slice(0, 100);
  const cacheKey = `catalog:${catalogId}:${normalizedSearch}`;
  const hit = cached(cacheKey);
  if (hit) return hit;

  const filters = [
    "collection:feature_films",
    "mediatype:movies",
    "licenseurl:*publicdomain*"
  ];

  if (catalogId === "arabic_movies") filters.push("language:Arabic");
  if (normalizedSearch) {
    const safeSearch = normalizedSearch.replace(/[\\+&|!(){}\[\]^"~*?:\\/]/g, " ").trim();
    if (safeSearch) filters.push(`title:(${safeSearch})`);
  }

  const params = new URLSearchParams();
  params.set("q", filters.join(" AND "));
  ["identifier", "title", "year", "description", "licenseurl", "language"].forEach(
    field => params.append("fl[]", field)
  );
  params.set("rows", "40");
  params.set("page", "1");
  params.set("sort[]", "downloads desc");
  params.set("output", "json");

  const data = await getJson(`${ARCHIVE_API}/advancedsearch.php?${params.toString()}`);
  const docs = data?.response?.docs || [];
  const metas = docs
    .filter(item => item.identifier && item.title && String(item.licenseurl || "").toLowerCase().includes("publicdomain"))
    .map(item => ({
      id: `ac_${item.identifier}`,
      type: "movie",
      name: item.title,
      poster: `${ARCHIVE_API}/services/img/${encodeURIComponent(item.identifier)}`,
      description: [
        item.year ? `السنة: ${item.year}` : "",
        "المصدر: Internet Archive",
        "ملاحظة: علامة الملكية العامة واردة في بيانات العنصر على الأرشيف ويجب التحقق من صلاحيتها في بلد المشاهدة."
      ].filter(Boolean).join("\n"),
      releaseInfo: item.year ? String(item.year) : undefined
    }));

  return saveCache(cacheKey, metas);
}

async function getArchiveItem(identifier) {
  const key = `item:${identifier}`;
  const hit = cached(key);
  if (hit) return hit;
  const data = await getJson(`${ARCHIVE_API}/metadata/${encodeURIComponent(identifier)}`);
  return saveCache(key, data);
}

builder.defineCatalogHandler(async ({ type, id, extra = {} }) => {
  if (type !== "movie" || !["arabic_movies", "world_movies"].includes(id)) {
    return { metas: [] };
  }

  try {
    return { metas: await searchArchive(id, extra.search || "") };
  } catch (error) {
    console.error("Catalog error:", error.message);
    return { metas: [] };
  }
});

builder.defineMetaHandler(async ({ id }) => {
  if (!String(id || "").startsWith("ac_")) return { meta: null };

  try {
    const identifier = id.slice(3);
    const item = await getArchiveItem(identifier);
    const metadata = item?.metadata || {};
    const license = String(metadata.licenseurl || "").toLowerCase();

    if (!license.includes("publicdomain")) return { meta: null };

    return {
      meta: {
        id,
        type: "movie",
        name: metadata.title || identifier,
        poster: `${ARCHIVE_API}/services/img/${encodeURIComponent(identifier)}`,
        description: [
          metadata.description || "",
          "المصدر: Internet Archive",
          "تنبيه: بيانات الترخيص يقدّمها رافع الملف، ولا تمثل ضماناً مستقلاً لحقوق المشاهدة أو إعادة التوزيع في كل دولة."
        ].filter(Boolean).join("\n"),
        releaseInfo: metadata.year ? String(metadata.year) : undefined,
        genres: Array.isArray(metadata.subject) ? metadata.subject : []
      }
    };
  } catch (error) {
    console.error("Metadata error:", error.message);
    return { meta: null };
  }
});

builder.defineStreamHandler(async ({ id }) => {
  if (!String(id || "").startsWith("ac_")) return { streams: [] };

  try {
    const identifier = id.slice(3);
    const item = await getArchiveItem(identifier);
    const license = String(item?.metadata?.licenseurl || "").toLowerCase();

    if (!license.includes("publicdomain")) return { streams: [] };

    const files = Array.isArray(item.files) ? item.files : [];
    const mp4 = files
      .filter(file =>
        typeof file.name === "string" &&
        file.name.toLowerCase().endsWith(".mp4") &&
        !file.private
      )
      .sort((a, b) => Number(b.size || 0) - Number(a.size || 0))[0];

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
