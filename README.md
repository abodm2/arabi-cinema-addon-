# عربي سينما | Arabi Cinema

Stremio add-on (Node.js) for discovering selected Internet Archive films.

## Current phase

- Arabic-language film catalog (where the Archive metadata identifies the language as Arabic).
- International classic-film catalog.
- Catalog entries are limited to Internet Archive records whose `licenseurl` metadata contains `publicdomain`.
- Direct MP4 streams are offered only when the item metadata also contains a public-domain marker and an MP4 file.

## Important rights notice

Internet Archive explains that rights information varies by item and that it cannot guarantee the accuracy of uploader-provided rights statements. A public-domain marker in an Archive record is therefore a screening signal, not an independent legal opinion or a guarantee that a title is public domain in Saudi Arabia or any other viewer's country. Review the rights for each item and the applicable local law before making it available. Do not add commercial films, TV episodes, or anime unless the relevant rights holder has authorized the stream.

Reference: https://archivesupport.zendesk.com/hc/en-us/articles/360017808151-Movies-and-Videos-A-Basic-Guide

## Deploy

Render can deploy this repository using:

- Build command: `npm install`
- Start command: `npm start`

The add-on manifest is available at:

`https://YOUR-RENDER-SERVICE.onrender.com/manifest.json`

No API key is required in this phase.

## Planned next phase

Add series and anime only after identifying official rights-holder feeds or services that permit integration and are available in the viewer's region. Internet Archive's general movie collection is not treated as a license for arbitrary uploads.
