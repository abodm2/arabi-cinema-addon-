# عربي سينما | Arabi Cinema

Stremio add-on for discovering selected films and series metadata from openly documented sources.

## Current catalogs

- **أفلام عربية من الأرشيف** — searches Internet Archive records marked with Arabic language metadata.
- **أفلام عالمية كلاسيكية** — searches the broader Internet Archive movie collection.
- **مسلسلات عالمية - بيانات TVmaze** — search for TV shows and browse season/episode metadata supplied by TVmaze.
- Movie search, metadata, posters, and catalog pagination are supported.
- Series search, show details, episode lists, episode summaries, and source attribution are supported.

## Playback and rights

A direct MP4 movie stream is returned only when the Internet Archive item's metadata contains one of the two explicitly supported Creative Commons public-domain markers and a non-private MP4 file is available.

An Internet Archive public-domain marker is supplied with the item record. It is a screening signal, not independent legal verification and not a guarantee of public-domain status in Saudi Arabia or any other country. Review item-level rights and applicable local law before relying on a stream. The add-on does not bypass paywalls, DRM, subscriptions, or access restrictions.

The TVmaze catalog is **metadata only**. It provides show and episode information and links to the TVmaze information page; it does not provide episode streams or claim that a show is available to watch. TVmaze API data is licensed under CC BY-SA. The add-on attributes TVmaze on show details and links back to the source. Reuse of TVmaze data must continue to respect the applicable ShareAlike terms.

Anime playback is not enabled. Anime metadata or streams will be added only after confirming a source's API terms, reuse rights, regional availability, and a lawful playback route. No placeholder titles or invented stream URLs are displayed.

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
