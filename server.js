const { addonBuilder, serveHTTP } = require("stremio-addon-sdk");

const ARCHIVE_API = "https://archive.org";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const cache = new Map();

const manifest = {
  id: "com.arabicinema.addon",
  version: "1.1.1",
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
    headers: { "User-Agent": "ArabiCinema-Stremio-Addon/1.1.1" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`Upstream request failed: ${response.status}`);
  return response.json();
}

function isPublicDomainLicense(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.some(entry => {
    if (typeof entry !== "string") return false;
    try {
      const license = new URL(entry);
      if (license.hostname.toLowerCase() !== "creativecommons.org") return false;
      const path = license.pathname.replace(/\/+$/, "");
      return path === "/publicdomain/mark/1.0" ||
        path === "/publicdomain/zero/1.0";
    } catch {
      return false;
    }
  });
}

function escapeSearchText(value) {
  return String(value || "")
    .trim()
    .slice(0, 100)
    .replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function searchArchive(catalogId, searchText = "") {
  const normalizedSearch = escapeSearchText(searchText);
  const cacheKey = `catalog:${catalogId}:${normalizedSearch}`;
  const hit = cached(cacheKey);
  if (hit) return hit;

  const filters = [
    "collection:feature_films",
    "mediatype:movies",
    "licenseurl:http*creativecommons.org/publicdomain/mark/1.0* OR licenseurl:http*creativecommons.org/publicdomain/zero/1.0*"
  ];

  if (catalogId === "arabic_movies") {
    // Internet Archive commonly stores Arabic using the MARC-21 code "ara".
    filters.push("language:(ara OR Arabic OR ar)");
  }
  if (normalizedSearch) filters.push(`title:"${normalizedSearch}"`);

  const params = new URLSearchParams();
  params.set("q", filters.map((filter, index) =>
    index === 2 ? `(${filter})` : filter
  ).join(" AND "));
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
        "المصدر: Internet Archive",
        "ملاحظة: بيانات الترخيص مقدمة ضمن بيانات العنصر على الأرشيف، ويجب التحقق من صلاحيتها في بلد المشاهدة."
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
    if (!identifier) return { meta: null };

    const item = await getArchiveItem(identifier);
    const metadata = item?.metadata || {};

    if (!isPublicDomainLicense(metadata.licenseurl)) return { meta: null };

    return {
      meta: {
        id,
        type: "movie",
        name: metadata.title || identifier,
        poster: `${ARCHIVE_API}/services/img/${encodeURIComponent(identifier)}`,
        description: [
          metadata.description || "",
          "المصدر: Internet Archive",
          "تنبيه: بيانات الترخيص يقدمها رافع الملف، ولا تمثل ضماناً مستقلاً لحقوق المشاهدة أو إعادة التوزيع في كل دولة."
        ].filter(Boolean).join("\n"),
        releaseInfo: metadata.year ? String(metadata.year) : undefined,
        genres: Array.isArray(metadata.subject)
          ? metadata.subject
          : typeof metadata.subject === "string"
            ? metadata.subject.split(";").map(value => value.trim()).filter(Boolean)
            : []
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
    if (!identifier) return { streams: [] };

    const item = await getArchiveItem(identifier);
    if (!isPublicDomainLicense(item?.metadata?.licenseurl)) {
      return { streams: [] };
    }

    const files = Array.isArray(item.files) ? item.files : [];
    const mp4 = files
      .filter(file => {
        if (typeof file.name !== "string" || !file.name.toLowerCase().endsWith(".mp4")) {
          return false;
        }
        const isPrivate = file.private === true ||
          file.private === 1 ||
          String(file.private).toLowerCase() === "true";
        return !isPrivate;
      })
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
