# عربي سينما | Arabi Cinema

Stremio add-on for discovering selected films from Internet Archive.

## Current implemented catalogs

- **أفلام عربية من الأرشيف** — searches Internet Archive records marked with Arabic language metadata.
- **أفلام عالمية كلاسيكية** — searches the broader Internet Archive movie collection.
- Search and catalog pagination are supported.
- Metadata and posters are loaded from Internet Archive.
- A direct MP4 stream is returned only when the item's metadata contains one of the two explicitly supported Creative Commons public-domain markers and a non-private MP4 file is available.

## Rights and availability

A public-domain marker in Internet Archive metadata is supplied with the item record. It is a screening signal, not independent legal verification and not a guarantee of public-domain status in Saudi Arabia or any other country. Review item-level rights and applicable local law before relying on a stream. The add-on does not bypass paywalls, DRM, subscriptions, or access restrictions.

Do not add commercial films, television episodes, or anime streams without permission from the relevant rights holder or a verified open licence.

## Series and anime roadmap

Series and anime are **not yet active catalogs**. A movie archive record is not automatically a properly structured Stremio series, and a title's presence on an archive does not prove streaming rights. These catalogs will be enabled only after identifying reliable feeds that permit this integration, confirming their regional availability and rights, and implementing episode metadata correctly. No placeholder titles or invented stream URLs will be displayed.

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

## Saudi Arabia streaming platform catalogs (v1.3.0)

When the `TMDB_API_KEY` environment variable is configured, the add-on discovers subscription catalogs for providers returned by TMDB's Saudi Arabia (`SA`) watch-provider feed. It matches the supported official services by provider name and shows only titles whose subscription availability is listed for Saudi Arabia.

Supported provider brands include Netflix, Prime Video, Disney+, Apple TV+, Shahid, OSN+, STARZPLAY, stc tv, and TOD. A service appears only if TMDB currently returns a matching provider for Saudi Arabia. HBO Max is not listed as a direct Saudi subscription service in this configuration.

Catalogs cover movies and series. Metadata includes TMDB artwork and an outbound link to the provider's official website. Commercial provider catalogs are discovery-only: the add-on does not provide playback URLs, bypass DRM, or access subscriptions. Availability data is supplied by TMDB and can change; verify the title in the provider app before subscribing or watching.

### Required Render environment variable

Set `TMDB_API_KEY` to your TMDB API key in the Render service's Environment settings, then redeploy. Do not commit the key to GitHub. Without this key, commercial provider catalogs return no results; the Internet Archive catalogs continue to work.

TMDB attribution: This product uses the TMDB API but is not endorsed or certified by TMDB. Provider availability and metadata are subject to TMDB data.
