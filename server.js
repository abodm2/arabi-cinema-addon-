
const { addonBuilder, serveHTTP } = require("stremio-addon-sdk");

const manifest = {
  id: "com.arabicinema.addon",
  version: "1.0.0",
  name: "عربي سينما | Arabi Cinema",
  description: "أفلام ومسلسلات وأنمي بالعربية والإنجليزية",
  resources: ["catalog", "meta", "stream"],
  types: ["movie", "series"],
  catalogs: [
    {
      type: "movie",
      id: "arabic_movies",
      name: "أفلام عربي سينما"
    },
    {
      type: "series",
      id: "arabic_series",
      name: "مسلسلات عربي سينما"
    },
    {
      type: "series",
      id: "arabic_anime",
      name: "أنمي عربي سينما"
    }
  ],
  idPrefixes: ["ac_"]
};

const builder = new addonBuilder(manifest);

const movies = [
  {
    id: "ac_movie_1",
    type: "movie",
    name: "فيلم تجريبي",
    poster: "https://placehold.co/300x450?text=Movie",
    description: "فيلم تجريبي لعربي سينما"
  }
];

const series = [
  {
    id: "ac_series_1",
    type: "series",
    name: "مسلسل تجريبي",
    poster: "https://placehold.co/300x450?text=Series"
  }
];

const anime = [
  {
    id: "ac_anime_1",
    type: "series",
    name: "أنمي تجريبي",
    poster: "https://placehold.co/300x450?text=Anime"
  }
];

builder.defineCatalogHandler(({ type, id }) => {
  if (id === "arabic_movies") {
    return Promise.resolve({ metas: movies });
  }

  if (id === "arabic_series") {
    return Promise.resolve({ metas: series });
  }

  if (id === "arabic_anime") {
    return Promise.resolve({ metas: anime });
  }

  return Promise.resolve({ metas: [] });
});

builder.defineMetaHandler(({ id }) => {
  const all = [...movies, ...series, ...anime];
  return Promise.resolve({
    meta: all.find(item => item.id === id) || null
  });
});

builder.defineStreamHandler(() => {
  return Promise.resolve({ streams: [] });
});

const PORT = process.env.PORT || 7000;

serveHTTP(builder.getInterface(), {
  port: PORT,
  host: "0.0.0.0"
});
