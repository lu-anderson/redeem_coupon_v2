<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Cupons do Amor — redeem

Web app that redeems a shared coupon at `/redeem/<couponId>`. Vite + React, Firebase Hosting from `dist`.

Backlog: [lu-anderson/codespaces-blank specs/015-web-redeem-page-stuck-loading](https://github.com/lu-anderson/codespaces-blank/blob/main/specs/015-web-redeem-page-stuck-loading).

A bundle built without the Firebase web config inlines `projectId` as `undefined`. Firestore then opens Listen channels to `projects/undefined`, `getDoc` never settles, and the redeem page spins forever. `vite build` now refuses to emit that bundle, and the page times out into an error with a retry button.

## Run locally

**Prerequisites:** Node.js and Yarn.

1. Install dependencies: `yarn install`
2. Create a gitignored env file for the mode you are using (`.env.development` for `yarn dev`). Do not commit it.
3. Start the app: `yarn dev`

## Environment variables

Required (the build fails if any of these are missing or blank):

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

Optional (read when set):

- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`

`.env.example` lists these names with placeholders. Copy it to the gitignored file for the Vite mode you are building: `.env.development`, `.env.staging`, `.env.production`, or `.env.local`.

| Command | Vite mode | Env file |
| --- | --- | --- |
| `yarn dev` | development | `.env.development`, `.env.local` |
| `yarn build` | production (Vite default) | `.env.production` |
| `yarn build:dev` | development | `.env.development` |
| `yarn build:staging` | staging | `.env.staging` |
| `yarn build:prod` | production | `.env.production` |

`yarn build` and `yarn build:prod` both use production mode.

## Deploy

A Hosting deploy must use the matching mode. For the production site:

```bash
firebase use production && yarn build:prod && firebase deploy --only hosting
```

Production Hosting is the `affetto-5c970` project. Someone with owner access has to create `.env.production` from that project's web app config and run the command above. Do not deploy a build that was produced without those variables.

## Tests

```bash
yarn test
```

## Meta ads landing page (`/baixar`)

`/baixar` is the store download landing page. It can be used for Meta ads and for any other campaign that sends people to this route. It shows the Affetto branding, a short pt-BR pitch and two store buttons that are always visible.

The page reads `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term` from the incoming query string. Values are trimmed, empty values are ignored, and unrelated params such as `fbclid` or `ttclid` are dropped. When none of those UTM params is present, the store links use the neutral defaults `utm_source=affetto_web`, `utm_medium=landing`, and `utm_campaign=baixar`. When at least one UTM param is present, only the params that arrived are forwarded.

- App Store: campaign links keep `pt` and `mt=8`. The `ct` token is the resolved `utm_campaign`, otherwise `utm_source`, otherwise `baixar`. Characters outside `[A-Za-z0-9._-]` become `_`, and the token is capped at 40 characters. With no query string the link is `https://apps.apple.com/app/apple-store/id6756904115?pt=128372888&ct=baixar&mt=8`.
- Google Play: the install `referrer` is built from the resolved UTM params in the order `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`. Each key and value is encoded with `encodeURIComponent`, then the whole referrer is encoded again as a query param. With no query string the link is `https://play.google.com/store/apps/details?id=com.luanderson_eng_software.affetto&referrer=utm_source%3Daffetto_web%26utm_medium%3Dlanding%26utm_campaign%3Dbaixar`.

The page detects the device and highlights the matching store button (App Store on iPhone/iPad, Google Play on Android, both on desktop). It never redirects automatically. When a button is clicked, the page sends the tracking events and then navigates to the store in the same tab after 300 ms, so the pixel request goes out first. Clicks that open a new tab (Ctrl, Cmd, Shift or middle click) use the normal link behavior.

### Meta Pixel

The pixel ID comes from the optional `VITE_META_PIXEL_ID` env var. When it is missing or not numeric, no Meta script is loaded.

To enable it, add this line to the gitignored `.env.production` (and rebuild):

```bash
VITE_META_PIXEL_ID=<pixel id>
```

What the page sends:

- **PageView**: sent once when `/baixar` loads. The JS pixel is loaded only by this page, so the other routes (`/`, `/redeem/:id`, legal pages) do not load Meta scripts.
- **Store click**: sends the standard `Lead` event with `{ platform: 'ios' | 'android', content_name: 'store_click' }` the custom `StoreClick` event with `{ platform }`, and the standard `CompleteRegistration` event with `{ content_name: platform }`.
- **GA4**: the same click also sends the existing `store_cta_click` event with `placement: 'ads_landing'`. When the resolved attribution includes `utm_source` or `utm_campaign`, those values are sent as extra params on that event.
- **noscript fallback**: a Vite plugin replaces the `<!-- meta-pixel-noscript -->` marker in `index.html` with the Meta noscript image at build time. Firebase Hosting serves the same `index.html` for every route, so this fallback (a 1x1 image, loaded only when JavaScript is off) is present on all routes.

`/redeem/:id` sends one GA4 `coupon_opened` event per coupon id after a successful load: `viewer: 'recipient'`, the category name, `is_premium`, and `status`. `expired` means the expiration date is already past (this also covers a coupon that is inactive or out of uses). `used_up` means it is inactive or has no uses left; the page has no separate inactive status. `active` means it can be redeemed. An invalid link, a missing coupon, or a load error or timeout does not send the event. Names, notes, ids, and the redeem link are not included.

Firebase Hosting already rewrites `**` to `/index.html` (`firebase.json`), so `/baixar` works as an SPA route without config changes.
