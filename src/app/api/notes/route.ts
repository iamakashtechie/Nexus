import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createNoteSchema } from "@/lib/validations";
import { normalizeFileType, titleForType, resolveNoteFileType } from "@/lib/fileType";

// Prevent Next.js from caching GET responses in production
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q");
    const notebookId = searchParams.get("notebookId");
    const idsParam = searchParams.get("ids");
    const titlesParam = searchParams.get("titles");
    const linkPrefix = searchParams.get("linkPrefix");

    const parsedIds = idsParam
      ? idsParam.split(",").map((s) => s.trim()).filter(Boolean)
      : null;
    const parsedTitles = titlesParam
      ? titlesParam.split(",").map((s) => s.trim()).filter(Boolean)
      : null;

    const notes = await prisma.note.findMany({
      where: {
        ...(parsedIds ? { id: { in: parsedIds } } : {}),
        ...(parsedTitles
          ? {
              OR: parsedTitles.map((t) => ({
                title: { contains: t, mode: "insensitive" },
              })),
            }
          : {}),
        ...(notebookId ? { notebookId } : {}),
        ...(query
          ? { title: { contains: query, mode: "insensitive" } }
          : {}),
        ...(linkPrefix
          ? {
              OR: [
                { title: { contains: linkPrefix, mode: "insensitive" } },
                { markdownContent: { contains: `[[${linkPrefix}` } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        title: true,
        fileType: true,
        pinned: true,
        createdAt: true,
        updatedAt: true,
        notebookId: true,
        notebook: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    });

    return NextResponse.json({ success: true, data: notes });
  } catch (error) {
    console.error("[GET /api/notes]", error);
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Failed to fetch notes",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createNoteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { title, content, fileType, markdownContent, notebookId } = parsed.data;
    const resolvedFileType = fileType ? normalizeFileType(fileType) : resolveNoteFileType({ title });
    const note = await prisma.note.create({
      data: {
        title: titleForType(title, resolvedFileType),
        fileType: resolvedFileType,
        content: JSON.parse(JSON.stringify(content)),
        markdownContent: markdownContent ?? (resolvedFileType === ".md" ? "" : null),
        notebookId,
      },
      include: { notebook: true },
    });

    return NextResponse.json({ success: true, data: note }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/notes]", error);
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Failed to create note",
      },
      { status: 500 }
    );
  }
}
