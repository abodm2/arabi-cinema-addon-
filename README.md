# عربي سينما | Arabi Cinema

Stremio add-on for discovering selected films, official Saudi streaming catalogs, and series metadata from documented sources.

## Current catalogs

- **أفلام عربية من الأرشيف** — searches Internet Archive records marked with Arabic language metadata.
- **أفلام عالمية كلاسيكية** — searches the broader Internet Archive movie collection.
- **منصات المشاهدة في السعودية** — movie and series discovery catalogs for providers returned by TMDB in Saudi Arabia.
- **أفلام ومسلسلات أنمي يابانية** — TMDB discovery catalogs filtered to Japanese-language animation; metadata and official availability links only, with no unverified streams.
- **مسلسلات عالمية - بيانات TVmaze** — searchable show and season/episode metadata supplied by TVmaze.
- Movie search, metadata, posters, and catalog pagination are supported.
- Series search, show details, episode lists, episode summaries, and source attribution are supported. For TVmaze series, an exact title/year match is checked against TMDB before adding a Saudi availability page and official provider links.

## Playback and rights

A direct MP4 movie stream is returned only when the Internet Archive item's metadata contains one of the two explicitly supported Creative Commons public-domain markers and a non-private MP4 file is available.

An Internet Archive public-domain marker is supplied with the item record. It is a screening signal, not independent legal verification and not a guarantee of public-domain status in Saudi Arabia or any other country. Review item-level rights and applicable local law before relying on a stream. The add-on does not bypass paywalls, DRM, subscriptions, or access restrictions.

Commercial provider catalogs are discovery-only. They show metadata, artwork, and official provider links; they never return commercial playback URLs or bypass DRM, subscriptions, paywalls, or access controls.

The TVmaze catalog is **metadata only**. It provides show and episode information and links to the TVmaze information page. When an exact title match is found in TMDB, the add-on also adds a TMDB/JustWatch availability page and official Saudi provider links. It does not provide episode streams or claim that a show is available when availability has not been verified. TVmaze API data is licensed under CC BY-SA. The add-on attributes TVmaze on show details and links back to the source. Reuse of TVmaze data must continue to respect the applicable ShareAlike terms.

Anime catalogs use TMDB metadata to discover Japanese-language animation (animation genre, original language Japanese). They are discovery-only: detail pages link to TMDB/JustWatch and official Saudi providers only when TMDB reports a subscription listing. Anime playback is not enabled because no lawful, independently verified direct playback source is integrated. No placeholder titles or invented stream URLs are displayed.

## Development

- Node.js 20 or newer
- Install: `npm install`
- Tests: `npm test`
- Syntax check: `node --check server.js`
- Start: `npm start`

## Render

Configure the existing Render Web Service to deploy the repository's intended production branch, with:

- Build command: `npm install`
- Start command: `npm start`

The Stremio manifest endpoint is:

`https://arabi-cinema-addon.onrender.com/manifest.json`

The GitHub Actions workflow validates syntax and tests; it does not itself deploy to Render. Render deployment status must be confirmed from the existing Render service.

## Project identity

- Stremio add-on ID: `com.arabicinema.addon`
- Display name: `عربي سينما | Arabi Cinema`
- Existing GitHub repository and Render service are retained.

## Saudi Arabia streaming platform catalogs (v1.3.2)

When either `TMDB_BEARER_TOKEN` (recommended) or `TMDB_API_KEY` is configured, the add-on discovers movie and series subscription catalogs for providers returned by TMDB's Saudi Arabia (`SA`) watch-provider feed. Provider IDs are resolved dynamically from TMDB; only titles marked as subscription/flat-rate availability in Saudi Arabia are shown.

Supported provider brands include Netflix, Prime Video, Disney+, Apple TV+, Shahid, OSN+, STARZPLAY, stc tv, and TOD. A catalog returns results only when TMDB lists that provider in Saudi Arabia. HBO Max is not assumed to be a direct Saudi subscription provider.

Commercial provider catalogs are discovery-only. They show metadata and artwork with official provider links; they never return commercial playback URLs or bypass DRM, subscriptions, paywalls, or access controls. Availability can change and should be confirmed in the provider's app.

### Required Render environment variable

In Render → your Web Service → Environment, add one of:

- `TMDB_BEARER_TOKEN` — recommended; use the TMDB API Read Access Token.
- `TMDB_API_KEY` — legacy v3 API key.

Keep the value private; never commit it to GitHub. Without either variable, commercial provider catalogs return no results while Internet Archive catalogs continue working.

### Data attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Provider availability data is powered by JustWatch; include attribution to JustWatch when displaying availability. See the [TMDB API terms and attribution requirements](https://developer.themoviedb.org/docs/faq) and [TMDB authentication guide](https://developer.themoviedb.org/docs/authentication-application).


## External discovery links and anime discovery (v1.4.0)

- TMDB detail pages now include the title's TMDB/JustWatch availability page, followed by official Saudi provider homepages only when TMDB reports a subscription listing for that title in Saudi Arabia.
- Movie and series details include a YouTube search link to help locate uploads from official channels. This is a search shortcut, **not** a verified source or a direct playback stream; users should check the channel and rights before watching.
- Internet Archive movie details include the source item's own page. Direct MP4 playback remains limited to records carrying the supported public-domain markers and a non-private MP4 file. The marker is not independent legal verification.
- No unofficial stream URLs, paywall bypasses, DRM workarounds, or fabricated links are added.


- New Japanese anime movie and series catalogs are backed by TMDB search/discovery. Anime is not treated as a direct-play source; commercial viewing remains on official provider services.
