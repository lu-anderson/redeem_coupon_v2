# AGENTS.md

Entry point for agents working on this repository: the Affetto web app
(Vite + React, Firebase Hosting).

## Language

Code, comments, docs, commits, and PRs are in English. Only UI text is in pt-BR.

## Approvals

Never merge, deploy, create a release tag or GitHub release, write to
Firestore, or change a console without Luanderson's explicit OK.

## Deploys

- Test and development deploys go to the `affetto-dev` project.
- Never deploy to preview channels on the production project `affetto-5c970`.
- Production is the live channel of `affetto-5c970`.
- Deploy Hosting only: `firebase deploy --only hosting --project <alias target>`.
- Aliases in `.firebaserc`: `development` = `affetto-dev`,
  `staging` = `affetto-staging`, `production` = `affetto-5c970`.
- Firebase CLI on the Mac must use the Affetto account, never the XVIA
  account. Check with `firebase login:list` before deploying.

## Protected files

Do not modify `pages/DeleteAccountPage.tsx` or `pages/PrivacyPage.tsx`.
Keep `public/googlecf90f478defc69ff.html`.

## Release records

After every production deploy, follow the web release-record rule:

- Annotated tag `web/YYYY-MM-DD.N` on the deployed commit (`N` increments
  per same-day production deploy).
- A GitHub release on that tag in this repository.
- A web entry in `docs/releases/version-log.md` of the app repo
  [lu-anderson/codespaces-blank](https://github.com/lu-anderson/codespaces-blank).

See that repo's [AGENTS.md](https://github.com/lu-anderson/codespaces-blank/blob/main/AGENTS.md).
Development deploys are not recorded.

## Scripts

Package manager is Yarn. There is no lint script.

- `yarn test` (Vitest)
- `yarn build:dev` and `yarn build:prod`
- `yarn tsc --noEmit` for type checking
