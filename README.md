# Nexus

Nexus is a private, single-user Markdown notebook built with Next.js 16, React, TypeScript, Tailwind CSS and Prisma for PostgreSQL.

## Using Nexus

- **Library** shows folders and unfiled notes. Switch to All notes to include filed notes. Browse in a list or grid and search by name across the library.
- **Desktop** supports tabs, a collapsible sidebar and full-width writing. Click to select, double-click to open, or focus a row and press Enter. Use Ctrl/Cmd, Shift or drag selection for multiple items.
- **Phone** opens one view at a time. Tap to open, hold to select, or choose Select items in More options. Back dismisses an open sheet or selection before navigating.
- **Writing** supports a Markdown toolbar, preview, heading outline, Mermaid diagrams, code highlighting, in-note search, wiki links such as `[[Project notes]]` and backlinks. A legacy document whose text exists only in rich-text JSON opens as a read-only text preview. The stored JSON stays intact.
- **Settings** offers System, Light, Dark and Claude themes, desktop startup options, session auto-save, local draft recovery, refresh, ZIP download and logout.

| Action | Keyboard |
| --- | --- |
| Search library names | Alt+S |
| New tab, close tab, reopen last closed tab | Alt+T, Alt+W, Alt+Shift+T |
| Back while browsing | Backspace |
| Save current note | Ctrl/Cmd+S |
| Context actions | Shift+F10 |

Folders have a single level. Deleting a folder moves its remaining notes to Unfiled. Deleting a note is permanent. Local draft recovery can retain unsaved text in this browser after logout. Disable it on shared devices. It does not synchronize edits between devices.

## Local setup

Use Node.js and npm. The checks below were run with Node 26. Install from the lockfile, then create a local configuration if needed.

```sh
npm ci
test -f .env.local || cp .env.example .env.local
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Runtime PostgreSQL connection, typically pooled on Neon |
| `DIRECT_URL` | Direct connection to the same database and branch for Prisma tooling |
| `APP_PASSWORD_HASH` | bcrypt hash of the sign-in passphrase |
| `JWT_SECRET` | Private, randomly generated session signing secret |

Keep secrets outside Git. Escape dollar signs in a bcrypt value when using Next.js environment files. Use the raw hash in the hosting dashboard.

The npm database scripts load `.env.local`. Verify both database URLs before running them. For an **empty disposable development database only**, initialize tables with `npm run db:push`. Existing installations may contain legacy tag tables outside the current Prisma model. Never run automatic schema sync against those databases.

```sh
npm run db:generate
npm run dev
```

Open [Nexus locally](http://localhost:3000). Use a trusted HTTPS endpoint for access from another device.

## Verification

```sh
npx next typegen
npm run lint
npx tsc --noEmit
node --experimental-strip-types --test --test-isolation=none tests/*.test.mjs
npm run build
git diff --check
```

Run `npm run start` to inspect the production build. Exercise login, opening a legacy note, editing Markdown, failed saves, draft recovery, downloads and phone navigation with disposable data. See [system design](./SYSTEM_DESIGN.md) for data boundaries and [testing guide](./TESTING_GUIDE.md) for additional testing infrastructure.

## Release

This repository deploys from `main` through Vercel. Verify the production configuration and confirm the existing database matches the required Note and Notebook columns before pushing. The build runs Prisma client generation and Next.js compilation. It runs no migrations. Keep existing tag tables and original note data. A ZIP export contains note text and does not replace a database backup.

For rollback, redeploy the previous known-good application build. Review schema changes, backups and any data conversion separately. See the [backlog](./TODO.md) and [nested folders proposal](./DRAFT.md).
