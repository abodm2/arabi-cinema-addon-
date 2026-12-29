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
