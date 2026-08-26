# Nexus Architecture Draft: Nested Folders & Desktop Drag-and-Drop

This document outlines the technical specification, architectural design, database schema changes, API route updates, frontend tree structures, and implementation roadmap for:
1. **Multi-Level Nested Folders (Subfolders / Arbitrary Folder Hierarchy)**
2. **Desktop-Only Drag-and-Drop for Notes (and Folders)**

---

## 1. Feature 1: Multi-Level Nested Folders

### 1.1 Current Architecture vs Target Architecture

| Aspect | Current Architecture | Target Architecture |
|---|---|---|
| **Folder Model** | Flat `Notebook` with no parent | Self-referencing `Notebook` with `parentId` |
| **Tree Depth** | 1 level (Folders → Notes) | $N$ levels (Folder → Subfolders → Notes) |
| **Data Fetching** | Flat array of notebooks | Flat array with `parentId` assembled into a tree client-side or nested tree from API |
| **Sidebar Component** | Single-level `FolderTreeNode` | Recursive `FolderTreeNode` accepting `depth` |
| **Creation** | Only top-level folders | Top-level folders + subfolders via context menu or hover action |

---

### 1.2 Database Schema Changes (`prisma/schema.prisma`)

We add a self-referential relationship to the `Notebook` model:

```prisma
model Notebook {
  id        String   @id @default(cuid())
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Self-referential parent-child relationship
  parent    Notebook?  @relation("NotebookHierarchy", fields: [parentId], references: [id], onDelete: Cascade)
  parentId  String?
  children  Notebook[] @relation("NotebookHierarchy")

  notes     Note[]

  @@index([parentId])
}
```

#### Migration Command:
```bash
npx prisma migrate dev --name add_nested_notebook_parent_id
```

---

### 1.3 Backend API Enhancements

#### 1. `GET /api/notebooks`
- Returns all notebooks for the user including `parentId` and note counts.
- Flat representation is optimal for client-side tree building:
```typescript
const notebooks = await prisma.notebook.findMany({
  include: {
    _count: { select: { notes: true, children: true } },
  },
  orderBy: { name: "asc" },
});
```

#### 2. `POST /api/notebooks`
- Accepts optional `parentId: string | null`:
```typescript
const { name, parentId } = parsed.data;

// Validate parentId if provided
if (parentId) {
  const parentExists = await prisma.notebook.findUnique({ where: { id: parentId } });
  if (!parentExists) return NextResponse.json({ error: "Parent folder not found" }, { status: 404 });
}

const notebook = await prisma.notebook.create({
  data: {
    name,
    parentId: parentId ?? null,
  },
  include: { _count: { select: { notes: true, children: true } } },
});
```

#### 3. `PATCH /api/notebooks/[id]` (Rename / Move Folder)
- Accepts `{ name?: string, parentId?: string | null }`.
- **Cycle Prevention Rule**: A folder cannot be moved into itself or into any of its own descendants.
```typescript
async function isDescendant(targetParentId: string, folderId: string): Promise<boolean> {
  let currentId: string | null = targetParentId;
  while (currentId) {
    if (currentId === folderId) return true;
    const parent: { parentId: string | null } | null = await prisma.notebook.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });
    currentId = parent?.parentId ?? null;
  }
  return false;
}
```

#### 4. `DELETE /api/notebooks/[id]`
- Option A (Cascade): Deleting a folder recursively deletes all child folders; notes inside can be unfiled (`notebookId: null`) or deleted based on user prompt.
- Option B (Promote): Child folders are promoted to the deleted folder's `parentId`.

#### 5. `GET /api/notebooks/[id]/download` (Zip Export)
- Traverse child folders recursively to build a hierarchical ZIP file preserving the directory tree structure.

---

### 1.4 Frontend State & Recursive Component Architecture

#### 1. Tree Data Structure
A client-side utility converts the flat `notebooks` list into a nested tree:

```typescript
export type NotebookTreeNode = NotebookWithCount & {
  children: NotebookTreeNode[];
};

export function buildNotebookTree(items: NotebookWithCount[]): NotebookTreeNode[] {
  const map = new Map<string, NotebookTreeNode>();
  const roots: NotebookTreeNode[] = [];

  for (const item of items) {
    map.set(item.id, { ...item, children: [] });
  }

  for (const item of items) {
    const node = map.get(item.id)!;
    if (item.parentId && map.has(item.parentId)) {
      map.get(item.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}
```

#### 2. Recursive `FolderTreeNode` Component
`FolderTreeNode` renders itself for each child in `notebook.children`:

```tsx
<FolderTreeNode
  notebook={node}
  depth={depth}
  isExpanded={expandedFolders.has(node.id)}
  onToggle={() => toggleFolder(node.id)}
  ...
>
  {/* Render Subfolders */}
  {node.children.map((childNode) => (
    <FolderTreeNode
      key={childNode.id}
      notebook={childNode}
      depth={depth + 1}
      ...
    />
  ))}

  {/* Render Notes in this folder */}
  {folderNotes.map((note) => (
    <NoteTreeItem key={note.id} note={note} depth={depth + 1} ... />
  ))}
</FolderTreeNode>
```

#### 3. Subfolder Creation Flow
- Context menu on any folder: **"New Subfolder"** (`onCreateSubfolder(parentFolderId)`).
- Automatically expands the parent folder and displays an inline input at `depth + 1`.

---

## 2. Feature 2: Desktop-Only Drag-and-Drop

### 2.1 Design Objectives
- **Desktop Only**: Enabled exclusively on devices with precise pointer input (`@media (pointer: fine)` or desktop checks) so mobile touch-scrolling, swiping, and sheet gestures are never hijacked.
- **Natural IDE Experience**: Drag a note over any folder in the tree to move it.
- **Hover Auto-Expansion**: Hovering over a collapsed folder while dragging for >600ms automatically expands it.
- **Visual Feedback**: Clear drop-target highlight (accent border glow) and custom drag ghost preview.

---

### 2.2 Drag-and-Drop Implementation Plan

#### 1. Native HTML5 Drag and Drop (Zero New Dependencies)
We can use standard HTML5 drag events (`draggable`, `onDragStart`, `onDragOver`, `onDragLeave`, `onDrop`):

#### 2. Dragging Notes (`NoteTreeItem.tsx`)
```tsx
<div
  draggable={isDesktop}
  onDragStart={(e) => {
    e.dataTransfer.setData("application/nexus-note-id", note.id);
    e.dataTransfer.effectAllowed = "move";
  }}
  ...
>
```

#### 3. Drop Target Folders (`FolderTreeNode.tsx`)
```tsx
const [isDragOver, setIsDragOver] = useState(false);
const dragTimerRef = useRef<NodeJS.Timeout | null>(null);

const handleDragOver = (e: React.DragEvent) => {
  if (!e.dataTransfer.types.includes("application/nexus-note-id")) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  if (!isDragOver) setIsDragOver(true);

  // Auto-expand folder after hovering for 600ms
  if (!isExpanded && !dragTimerRef.current) {
    dragTimerRef.current = setTimeout(() => {
      onToggle();
    }, 600);
  }
};

const handleDragLeave = () => {
  setIsDragOver(false);
  if (dragTimerRef.current) {
    clearTimeout(dragTimerRef.current);
    dragTimerRef.current = null;
  }
};

const handleDrop = (e: React.DragEvent) => {
  e.preventDefault();
  setIsDragOver(false);
  if (dragTimerRef.current) clearTimeout(dragTimerRef.current);

  const noteId = e.dataTransfer.getData("application/nexus-note-id");
  if (noteId) {
    void onMoveNoteToFolder(noteId, notebook.id);
  }
};
```

#### 4. Drop Target Styling
When `isDragOver` is active on a folder:
```tsx
className={`... ${isDragOver ? "ring-2 ring-accent bg-accent/15 scale-[1.01]" : ""}`}
```

---

## 3. Phased Implementation Roadmap

```mermaid
graph TD
    A[Phase 1: Prisma Schema & DB Migration] --> B[Phase 2: API Routes for Nested Notebooks]
    B --> C[Phase 3: Frontend Tree Builder & Recursive FolderTreeNode]
    C --> D[Phase 4: Subfolder Creation & Context Menu Actions]
    D --> E[Phase 5: Desktop Drag and Drop Integration]
    E --> F[Phase 6: Search & Breadcrumb Polish]
```

### Checklist:
- [ ] Run Prisma migration for `parentId` on `Notebook`
- [ ] Update `/api/notebooks` routes (CRUD + cycle validation)
- [ ] Add `buildNotebookTree` helper in frontend
- [ ] Update `FolderTreeNode` to support recursive rendering
- [ ] Add "New Subfolder" context menu action
- [ ] Implement HTML5 `draggable` on notes for desktop
- [ ] Add dragover highlight & hover auto-expansion on folder nodes
- [ ] Verify mobile touch behavior is completely unaffected

---
*Draft created for Nexus project planning and future execution.*
