import { NextRequest, NextResponse } from "next/server";
import { legacyPreview } from "@/lib/legacyNote";
import { prisma } from "@/lib/db";
import { updateNoteSchema } from "@/lib/validations";
import { normalizeFileType, titleForType, replaceTitleExtension } from "@/lib/fileType";

// Prevent Next.js from caching GET responses in production
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const note = await prisma.note.findUnique({
      where: { id },
      include: {
        notebook: true,
      },
    });

    if (!note) {
      return NextResponse.json({ success: false, error: "Note not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: note });
  } catch (error) {
    console.error("[GET /api/notes/:id]", error);
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Failed to fetch note",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateNoteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.flatten() }, { status: 400 });
    }

    const { title, content, fileType, markdownContent, notebookId, pinned } = parsed.data;
    const editsBody = markdownContent !== undefined || content !== undefined || fileType !== undefined;
    const existing = await prisma.note.findUnique({
      where: { id },
      select: { title: true, fileType: true, content: editsBody, markdownContent: editsBody },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Note not found" }, { status: 404 });
    }

    if (editsBody && legacyPreview(existing) !== null) {
      return NextResponse.json(
        { success: false, error: "This legacy note is read-only. Save changes in a new note." },
        { status: 409 },
      );
    }
    const resolvedFileType = normalizeFileType(fileType ?? existing.fileType);
    const normalizedTitle =
      title !== undefined
        ? titleForType(title, resolvedFileType)
        : fileType !== undefined
          ? replaceTitleExtension(existing.title, resolvedFileType)
          : undefined;
    const normalizedContent = content !== undefined ? JSON.parse(JSON.stringify(content)) : undefined;

    const commonData = {
      ...(normalizedTitle !== undefined ? { title: normalizedTitle } : {}),
      ...(normalizedContent !== undefined ? { content: normalizedContent } : {}),
      ...(notebookId !== undefined
        ? notebookId
          ? { notebook: { connect: { id: notebookId } } }
          : { notebook: { disconnect: true } }
        : {}),
      ...(pinned !== undefined ? { pinned } : {}),
    };

    // Fail the request on schema mismatches. Never acknowledge a partial save.
    const note = await prisma.note.update({
      where: { id },
      data: {
        ...commonData,
        ...(fileType !== undefined ? { fileType: resolvedFileType } : {}),
        ...(markdownContent !== undefined ? { markdownContent } : {}),
      },
      include: { notebook: true },
    });
    return NextResponse.json({ success: true, data: note });
  } catch (error) {
    console.error("[PATCH /api/notes/:id]", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update note",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    await prisma.note.delete({ where: { id } });
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("[DELETE /api/notes/:id]", error);
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Failed to delete note",
      },
      { status: 500 },
    );
  }
}
