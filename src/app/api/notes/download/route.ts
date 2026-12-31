import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { buildNoteDownloadBody, buildNoteDownloadName, sanitizeFileSegment } from "@/lib/backup";
import { createZip } from "@/lib/zip";

export const dynamic = "force-dynamic";

export function GET() {
  return archive();
}

// A selection must never fall back to a full-library export.
export async function POST(req: NextRequest) {
  const selection = z
    .array(z.string().min(1).max(128))
    .min(1)
    .max(10000)
    .safeParse(await req.json().catch(() => null));
  if (!selection.success) return NextResponse.json({ error: "Invalid note selection" }, { status: 400 });
  return archive([...new Set(selection.data)]);
}

async function archive(ids?: string[]) {
  try {
    const notes = await prisma.note.findMany({
      where: ids ? { id: { in: ids } } : undefined,
      include: {
        notebook: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    if (ids && notes.length !== ids.length)
      return NextResponse.json({ error: "Selection changed" }, { status: 409 });
    const usedNames = new Set<string>();
    const zipEntries = notes.map((note) => {
      const noteRecord = note as Record<string, unknown>;
      const fileType = typeof noteRecord.fileType === "string" ? noteRecord.fileType : null;
      const markdownContent =
        typeof noteRecord.markdownContent === "string" ? noteRecord.markdownContent : null;
      const baseName = buildNoteDownloadName({
        title: note.title,
        fileType,
        content: note.content,
        markdownContent,
      });

      const directoryPath = note.notebook ? `${sanitizeFileSegment(note.notebook.name, "Folder")}/` : "";
      const fullPathBase = `${directoryPath}${baseName}`;

      const ext = baseName.match(/(\.[^.]+)$/u)?.[1] ?? "";
      const stem = ext ? baseName.slice(0, -ext.length) : baseName;
      let entryName = fullPathBase;
      for (let suffix = 2; usedNames.has(entryName); suffix++)
        entryName = `${directoryPath}${stem}-${suffix}${ext}`;
      usedNames.add(entryName);

      return {
        name: entryName,
        content: new TextEncoder().encode(
          buildNoteDownloadBody({
            title: note.title,
            fileType,
            content: note.content,
            markdownContent,
          }),
        ),
      };
    });

    const zip = createZip(zipEntries);
    const zipBody = new Uint8Array(zip.length);
    zipBody.set(zip);

    const dateStr = new Date().toISOString().split("T")[0];
    const zipName = ids ? "nexus-selection.zip" : `nexus-backup-${dateStr}.zip`;

    return new NextResponse(new Blob([zipBody], { type: "application/zip" }), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ success: false, error: "Failed to download backup" }, { status: 500 });
  }
}
