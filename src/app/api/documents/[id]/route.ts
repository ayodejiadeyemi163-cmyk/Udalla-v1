import { NextResponse } from "next/server";

import { canAccessDocument } from "@/lib/access";
import { recordAudit } from "@/lib/audit";
import { isDownloadable } from "@/lib/documents";
import { noStoreHeaders } from "@/lib/security";
import { getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";
import { signStoredDownload } from "@/lib/storage";

/**
 * Private download. Authorisation is checked here. A file that has not passed
 * the scanner cannot be downloaded. The file is streamed with an attachment
 * header rather than handing the browser a public URL.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to download this document." },
      { status: 401, headers: noStoreHeaders() },
    );
  }

  const store = getStore();
  const document = await store.getDocument(id);
  if (!document) {
    return NextResponse.json({ error: "Not found." }, { status: 404, headers: noStoreHeaders() });
  }

  const order = await store.getOrder(document.orderId);
  if (!canAccessDocument(user, document, order)) {
    return NextResponse.json({ error: "Not found." }, { status: 404, headers: noStoreHeaders() });
  }

  if (!isDownloadable(document)) {
    return NextResponse.json(
      {
        error:
          document.scanStatus === "infected"
            ? "This file was quarantined and cannot be downloaded."
            : "This file is still being checked.",
      },
      { status: 409, headers: noStoreHeaders() },
    );
  }

  const signed = await signStoredDownload(document.storageKey);
  if ("error" in signed) {
    return NextResponse.json(
      { error: signed.error },
      { status: 503, headers: noStoreHeaders() },
    );
  }

  const file = await fetch(signed.url, { cache: "no-store" });
  if (!file.ok || !file.body) {
    return NextResponse.json(
      { error: "The download link could not be created." },
      { status: 503, headers: noStoreHeaders() },
    );
  }

  await recordAudit({
    actorId: user.id,
    action: "document.downloaded",
    target: document.id,
    meta: { orderId: document.orderId },
  });

  const safeName = document.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "document";

  return new Response(file.body, {
    headers: {
      ...noStoreHeaders(),
      "Content-Type": document.mime || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
