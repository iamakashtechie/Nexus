# Nexus system design

Nexus serves one private library. Next.js App Router pages and route handlers share a PostgreSQL database through Prisma. The browser keeps navigation preferences and optional temporary recovery copies. PostgreSQL holds the saved library.

## Request and session flow

1. `src/proxy.ts` checks protected requests using the session cookie or a bearer token. Unauthenticated API requests receive 401 and pages redirect to the login form.
2. `POST /api/auth` validates the passphrase with bcrypt and issues a five-hour JWT. The server sets an HTTP-only cookie. The browser also stores the token for API calls and the sign-in time for session checks. Token expiry takes precedence over cookie lifetime.
3. Failed login attempts are limited in memory per server instance. This counter is not shared across instances.
4. `SessionGuard` checks expiry and handles unauthorized responses. With unsaved changes it locks the mounted workspace during reauthentication. Logout clears local authentication state and the server cookie.

## Workspace and editor

The protected layout wraps both routes in `WorkspaceProvider`. Switching between `/notes` and `/settings` in the same session keeps the draft queue alive. Refreshing starts a new session of the client application. Desktop startup defaults to Library with optional tab restoration. A phone uses one view and no visible tab strip.

`src/lib/workspace.ts` holds the navigation model. A tab owns its back and forward history, active view, filter, caret and scroll position. Restored navigation stores destinations only. Tabs for the same note use the same `NoteDraft`. The explorer supports a flat list of folders, Unfiled, All notes, Recent and Pinned. A selection is transient and scoped to the displayed view.

`NoteEditor` uses a Markdown textarea and sanitized preview with diagrams, wiki links and an outline. Text in older rich-text JSON is displayed as literal read-only text when no nonblank Markdown exists. Opening a note never migrates it. The server rejects edits to a legacy body or format. Original JSON stays available in the database. Empty placeholder documents remain editable.

## Loading and saving

- List responses omit note bodies. The browser caches summary fields separately from on-demand note details. Search works on names. A delayed detail response can populate its own cache without changing navigation.
- Edits update the shared draft immediately. Auto-save waits 900 ms after the last edit. A response confirms only its sent revision. Newer edits remain pending. When the final view would close, navigation checks outstanding writes. Failed saves retain the pending edits for retry.
- The revision counter is local to one browser session. Concurrent edits from another device can conflict. Avoid simultaneous edits of the same note.
- IndexedDB recovery entries are per browser origin and page instance. Successful saves clear matching backup revisions. A user can recover a separate copy, discard a draft or disable and erase backups. Older records expire on recovery scans after seven days. Local backups can outlive logout.
- The production service worker skips API requests. Never store responses containing note bodies in page caches or metadata indexes.

## Data and API boundaries

| Model | Stored fields |
| --- | --- |
| Notebook | ID, name, creation and update times |
| Note | ID, title, file type, JSON content, optional Markdown, pin status, optional notebook ID, creation and update times |

A note with no notebook is Unfiled. Folder deletion unfiles retained notes and removes the folder in a transaction. Mobile bulk mutations run per item and retain failed items for retry.

| Endpoint | Operation |
| --- | --- |
| `/api/auth`, `/api/auth/logout` | POST sign in or sign out |
| `/api/notebooks` | GET folder counts, POST create |
| `/api/notebooks/:id` | PATCH name, DELETE folder |
| `/api/notes` | GET summaries with optional filters, POST create |
| `/api/notes/:id` | GET detail, PATCH validated fields, DELETE note |
| `/api/notes/:id/backlinks` | GET matching IDs and titles |
| `/api/notes/:id/download` | GET note text |
| `/api/notebooks/:id/download` | GET folder ZIP |
| `/api/notes/download` | GET full ZIP, POST a nonempty array of up to 10,000 selected note IDs |

Selected folders expand to their known note IDs on the client. The server deduplicates IDs and rejects missing records. Export uses the same saved Markdown or legacy text as the reader. ZIP entries use sanitized paths and disambiguate duplicate filenames. Empty folders, formatting in legacy JSON, unsaved drafts and browser preferences are outside the text export.

## Deployment and compatibility

The build generates Prisma Client and compiles Next.js. It performs no database writes. Existing installations may retain unused Tag and NoteTag tables. No task in this release requires dropping them. The note handlers fail on missing required columns. Any migration or conversion needs a separate backup, review and restore rehearsal. Verify with the commands in [README.md](./README.md), then exercise desktop, phone, login, recovery and exports on a disposable database.
