# Working on Nexus

Nexus is a private single-user Markdown notebook. Read [README.md](./README.md) for setup, verification commands and deployment constraints, and [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) for the data flow. Inspect the working tree before editing. Preserve uncommitted work.

## Code map

- `src/app/(app)/layout.tsx` mounts the shared workspace provider behind the session guard. The active routes are `/notes` and `/settings`.
- `src/components/workspace/` owns the explorer, tabs, selection, menus, recovery and name search. Keep phone layout and the media query in `useWorkspace.ts` aligned. The earlier Sidebar, FolderTreeNode and EditorHeader files are retained for reference.
- `src/components/notes/NoteEditor.tsx` and `src/components/editor/` implement Markdown editing and preview. Use `src/lib/legacyNote.ts` for read-only text from older JSON documents.
- `src/hooks/useNotes.ts`, `useNotebooks.ts`, `useWorkspace.ts` and `useRecovery.ts` own data, navigation and persistence. Each note shares one draft across tabs. Each tab owns its position and navigation history.
- `src/app/api/` implements authenticated note and notebook routes. The UI calls a notebook a folder. The Prisma schema has one folder level and an optional note-to-folder relation.

## Constraints

- Preserve the five-hour sign-in gate, unsaved navigation guard, retry, revision checks and optional IndexedDB recovery. Keep note bodies out of summary caches, navigation preferences and service worker responses.
- Keep the full library ZIP on GET and selected note IDs on POST. An invalid selection must fail closed.
- The active UI has no tags, templates or rich-text editing. Preserve existing JSON and legacy tables. Never repair schema drift in request handlers or report partially saved changes as successful.
- Run the checks in the README. Use synthetic notes and confirm both database connections target a disposable database before write tests. Do not print or commit credentials, database dumps, private note content or local configuration.
- Keep database changes, pushes and deployment separate. The database commands load `.env.local`. Pushing `main` triggers a Vercel deployment.
