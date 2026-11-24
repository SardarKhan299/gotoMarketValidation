import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import Stripe from "stripe";
import { getCloudflareEnv, getDb } from "@/db";
import { validationLeads, validationPages } from "@/db/schema";

/**
 * POST /api/webhooks/stripe
 * Confirms refundable Gate 2 early-access validation deposits ONLY after Stripe
 * verifies payment via `checkout.session.completed`.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("stripe-signature");

    let stripeKey = process.env.STRIPE_SECRET_KEY;
    let webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    try {
      const env = (await getCloudflareEnv()) as unknown as Record<string, unknown>;
      if (typeof env.STRIPE_SECRET_KEY === "string") stripeKey = env.STRIPE_SECRET_KEY;
      if (typeof env.STRIPE_WEBHOOK_SECRET === "string") webhookSecret = env.STRIPE_WEBHOOK_SECRET;
    } catch {
      // Fallback to process.env
    }

    if (!stripeKey || !webhookSecret || !signature) {
      return NextResponse.json(
        { error: "Missing Stripe signature or webhook configuration" },
        { status: 400 }
      );
    }

    const stripe = new Stripe(stripeKey);
    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const pageId = session.metadata?.validationPageId;
      const leadId = session.metadata?.leadId;
      const db = await getDb();

      if (leadId) {
        const [existingLead] = await db
          .select()
          .from(validationLeads)
          .where(eq(validationLeads.id, leadId))
          .limit(1);

        if (existingLead && existingLead.paymentStatus !== "paid_stripe") {
          await db
            .update(validationLeads)
            .set({ paymentStatus: "paid_stripe" })
            .where(eq(validationLeads.id, leadId));

          if (pageId) {
            await db
              .update(validationPages)
              .set({
                depositsCount: sql`${validationPages.depositsCount} + 1`,
              })
              .where(eq(validationPages.id, pageId));
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Stripe webhook verification failed",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 400 }
    );
  }
}
