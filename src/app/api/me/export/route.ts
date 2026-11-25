import { NextResponse } from "next/server";

import { noStoreHeaders } from "@/lib/security";
import { getSessionUser } from "@/lib/session";
import { getStore } from "@/lib/store";

/**
 * Data export for the signed in customer. Returns their own records only.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: noStoreHeaders() });
  }

  const store = getStore();
  const [orders, matters] = await Promise.all([
    store.listOrdersByUser(user.id),
    store.listMattersByUser(user.id),
  ]);
  const documents = await Promise.all(
    orders.map(async (order) => ({
      order: order.reference,
      files: (await store.listDocumentsByOrder(order.id)).map((document) => ({
        filename: document.filename,
        mime: document.mime,
        size: document.size,
        createdAt: document.createdAt,
      })),
    })),
  );

  const payload = {
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    },
    orders: orders.map((order) => ({
      reference: order.reference,
      service: order.service,
      country: order.country,
      status: order.status,
      currency: order.currency,
      total: order.total,
      createdAt: order.createdAt,
      business: order.business,
      people: order.people,
    })),
    matters: matters.map((matter) => ({
      reference: matter.reference,
      serviceName: matter.serviceName,
      status: matter.status,
      createdAt: matter.createdAt,
    })),
    documents,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      ...noStoreHeaders(),
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="udalla-data.json"',
    },
  });
}
