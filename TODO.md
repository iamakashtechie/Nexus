# Nexus TODOs & Backlog

## Backend

- [ ] **Full-Text Search with PostgreSQL `tsvector`**: Implement PostgreSQL native full-text search with `tsvector` and `tsquery` indexes to support fuzzy search, ranking, and highlighting across titles and note bodies.
- [ ] **Nested Folders Support**: Implement arbitrary depth folder hierarchies for notebooks (see [`DRAFT.md`](./DRAFT.md) for data model migration and schema specifications).
- [ ] **Note Versioning & History**: Store immutable note revision snapshots on significant edits or manual checkpoints, allowing rollback and side-by-side diff comparison.
- [ ] **Image & File Attachments Storage**: Add file upload API and object storage integration (e.g., S3-compatible or Cloudflare R2) for persistent embedded images, PDFs, and assets.
- [x] Fail on schema mismatches without automatic repair or partial saves. Preserve legacy rich-text data and tag tables.

## Frontend

- [ ] Support dragging notes between folders in the explorer.
- [ ] **Global Keyboard Shortcuts**:
  - [x] Ctrl/Cmd+S saves the active note.
  - `Ctrl+N` / `Cmd+N`: Create new note.
  - `Ctrl+P` / `Cmd+P` or `Ctrl+K`: Quick command palette to open or switch notes.
- [ ] **Offline-First with IndexedDB Sync**: Cache notes locally in IndexedDB using a service worker or Dexie.js so notes can be created, read, and edited offline, then synchronized when connectivity resumes.
- [ ] **Real-Time Collaboration via WebSockets**: Add multi-cursor collaborative editing or live sync over WebSockets (e.g., using Yjs and TipTap Collaboration).

## Security

- [x] **Secure Admin Password**: Instead of storing the admin password in plaintext, store a bcrypt-hashed version (`APP_PASSWORD_HASH`) and verify using `bcryptjs`.
- [x] **Implement Rate Limiting**: Protect authentication endpoints against brute-force attacks using in-memory IP rate limiting (`src/lib/rateLimiter.ts`).
- [ ] **Biometric / Fingerprint Login (WebAuthn)**: Implement WebAuthn (e.g., using `@simplewebauthn/server` and `@simplewebauthn/browser`) to enable passwordless biometric authentication (Touch ID, Face ID, Windows Hello). Requires adding an `Authenticator` table to Prisma schema.

## DevOps

- [ ] Design a reviewed migration workflow with a baseline and tested rollback before any production schema changes.
- [ ] **Scheduled Automated Backups**: Set up automated daily exports of the entire database or ZIP backups stored in external object storage.

## Developer Experience (DX)

- [ ] **Re-link Test Infrastructure**: Wire automated unit tests (Vitest) and end-to-end tests (Playwright) back into `package.json` scripts and test commands. Refer to [`TESTING_GUIDE.md`](./TESTING_GUIDE.md) for configuration templates and step-by-step setup.
- [ ] Add a repeatable fixture with Markdown, legacy documents, unfiled notes and folders.
