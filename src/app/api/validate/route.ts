import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import Stripe from "stripe";
import { z } from "zod";
import { getCloudflareEnv, getDb } from "@/db";
import { scans, top5Candidates, validationLeads, validationPages } from "@/db/schema";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import { buildPitchKitForCandidate } from "@/lib/engine/pitchKitGenerator";
import {
  resolveWorkspaceSession,
  sanitizePublicError,
  verifyScanAccess,
} from "@/lib/security/session";

const CreateValidationSchema = z.object({
  candidateId: z.string().min(1),
});

const UpdateMetricsSchema = z.object({
  slug: z.string().min(1),
  action: z.enum([
    "record_visit",
    "record_signup",
    "record_deposit",
    "record_concierge",
    "record_interview_confirmed",
    "record_interview_rejected",
  ]),
  email: z.string().email().optional(),
  depositCents: z.number().int().min(500).max(5000).optional(),
  exposureScore: z.number().int().min(0).max(100).optional(),
});

function isUsableStripeKey(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.startsWith("sk_") &&
    trimmed.length > 20 &&
    !trimmed.includes("your_stripe") &&
    !trimmed.includes("placeholder") &&
    !trimmed.includes("demo")
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = CreateValidationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid candidateId", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [existingPage] = await db
      .select()
      .from(validationPages)
      .where(eq(validationPages.candidateId, parsed.data.candidateId))
      .limit(1);

    if (existingPage) {
      return NextResponse.json({ validationPage: existingPage });
    }

    const [candidate] = await db
      .select()
      .from(top5Candidates)
      .where(eq(top5Candidates.id, parsed.data.candidateId))
      .limit(1);

    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    const [scan] = await db
      .select()
      .from(scans)
      .where(eq(scans.id, candidate.scanId))
      .limit(1);

    if (scan) {
      const session = await resolveWorkspaceSession(request);
      const access = await verifyScanAccess({
        db,
        scan,
        session,
        requireWrite: true,
      });
      if (!access.allowed) {
        return NextResponse.json(
          { error: access.reason || "Forbidden: cannot generate validation page for this scan" },
          { status: 403 }
        );
      }
    }

    const countryCode = scan?.countryCode ?? "US";
    const countryName = scan?.countryName ?? "United States";

    const kit = buildPitchKitForCandidate(candidate, countryCode, countryName);
    const pageId = `val_${crypto.randomUUID().slice(0, 10)}`;

    // Real zero-initialized counters (no synthetic baseline inflation)
    const newPage = {
      id: pageId,
      candidateId: candidate.id,
      slug: kit.slug,
      locale: kit.locale,
      outreachDm: kit.outreachDm,
      interviewScriptJson: JSON.stringify(kit.interviewScript),
      landingCopyJson: JSON.stringify(kit.landingCopy),
      calculatorQuestionsJson: JSON.stringify(kit.calculatorQuestions),
      depositCents: kit.depositCents,
      visitorsCount: 0,
      signupsCount: 0,
      depositsCount: 0,
      interviewsTotal: 0,
      interviewsConfirmed: 0,
    };

    await db.insert(validationPages).values(newPage);

    return NextResponse.json({ validationPage: newPage });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to generate validation page & pitch kit"),
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = UpdateMetricsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid validation action", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { slug, action, depositCents, email, exposureScore } = parsed.data;
    const db = await getDb();

    const [page] = await db
      .select()
      .from(validationPages)
      .where(eq(validationPages.slug, slug))
      .limit(1);

    if (!page) {
      return NextResponse.json({ error: "Validation page not found" }, { status: 404 });
    }

    const [candidate] = await db
      .select()
      .from(top5Candidates)
      .where(eq(top5Candidates.id, page.candidateId))
      .limit(1);
    const [scan] = candidate
      ? await db.select().from(scans).where(eq(scans.id, candidate.scanId)).limit(1)
      : [null];
    const market = getMarketCostBenchmark(scan?.countryCode ?? "US");

    let stripeCheckoutUrl: string | null = null;
    let checkoutMode: "stripe_live" | "simulated_local" | null = null;

    if (action === "record_visit") {
      await db
        .update(validationPages)
        .set({ visitorsCount: sql`${validationPages.visitorsCount} + 1` })
        .where(eq(validationPages.slug, slug));
    } else if (action === "record_signup") {
      await db
        .update(validationPages)
        .set({ signupsCount: sql`${validationPages.signupsCount} + 1` })
        .where(eq(validationPages.slug, slug));

      await db.insert(validationLeads).values({
        id: `lead_${crypto.randomUUID().slice(0, 12)}`,
        validationPageId: page.id,
        slug,
        email: email ?? "unknown@lead.local",
        exposureScore: exposureScore ?? 0,
        depositCents: 0,
        stripeSessionId: null,
        paymentStatus: "waitlist",
        createdAt: new Date().toISOString(),
      });
    } else if (action === "record_deposit") {
      const amount = depositCents ?? page.depositCents;
      const leadId = `lead_${crypto.randomUUID().slice(0, 12)}`;

      let stripeKey = process.env.STRIPE_SECRET_KEY;
      try {
        const env = (await getCloudflareEnv()) as unknown as Record<string, unknown>;
        if (typeof env.STRIPE_SECRET_KEY === "string") stripeKey = env.STRIPE_SECRET_KEY;
      } catch {
        // Fallback to process.env
      }

      if (isUsableStripeKey(stripeKey)) {
        try {
          const stripe = new Stripe(stripeKey);
          const origin = new URL(request.url).origin;
          const currencyCode =
            market.currency.toLowerCase() === "jpy" ? "usd" : market.currency.toLowerCase();
          const session = await stripe.checkout.sessions.create({
            mode: "payment",
            customer_email: email,
            metadata: {
              validationPageSlug: slug,
              validationPageId: page.id,
              leadId,
            },
            line_items: [
              {
                price_data: {
                  currency: currencyCode,
                  unit_amount: amount,
                  product_data: {
                    name: `Refundable Early-Access Validation Deposit (${slug})`,
                  },
                },
                quantity: 1,
              },
            ],
            success_url: `${origin}/v/${slug}?deposit=success`,
            cancel_url: `${origin}/v/${slug}?deposit=cancelled`,
          });
          stripeCheckoutUrl = session.url;
          checkoutMode = "stripe_live";

          // Persist pending lead — webhook will confirm deposit completion
          await db.insert(validationLeads).values({
            id: leadId,
            validationPageId: page.id,
            slug,
            email: email ?? "unknown@lead.local",
            exposureScore: exposureScore ?? 0,
            depositCents: amount,
            stripeSessionId: session.id,
            paymentStatus: "pending_stripe",
            createdAt: new Date().toISOString(),
          });
        } catch {
          // Fall back to simulated deposit mode below if Stripe call fails offline
        }
      }

      if (!stripeCheckoutUrl) {
        checkoutMode = "simulated_local";
        await db
          .update(validationPages)
          .set({
            depositsCount: sql`${validationPages.depositsCount} + 1`,
            depositCents: amount,
          })
          .where(eq(validationPages.slug, slug));

        await db.insert(validationLeads).values({
          id: leadId,
          validationPageId: page.id,
          slug,
          email: email ?? "unknown@lead.local",
          exposureScore: exposureScore ?? 0,
          depositCents: amount,
          stripeSessionId: null,
          paymentStatus: "simulated_deposit",
          createdAt: new Date().toISOString(),
        });
      }
    } else if (action === "record_concierge") {
      const amount = depositCents ?? 2500;
      await db
        .update(validationPages)
        .set({
          signupsCount: sql`${validationPages.signupsCount} + 1`,
          depositsCount: sql`${validationPages.depositsCount} + 1`,
        })
        .where(eq(validationPages.slug, slug));

      await db.insert(validationLeads).values({
        id: `lead_${crypto.randomUUID().slice(0, 12)}`,
        validationPageId: page.id,
        slug,
        email: email ?? "concierge@lead.local",
        exposureScore: exposureScore ?? 0,
        depositCents: amount,
        stripeSessionId: null,
        paymentStatus: "concierge_pilot",
        createdAt: new Date().toISOString(),
      });
    } else if (action === "record_interview_confirmed") {
      await db
        .update(validationPages)
        .set({
          interviewsTotal: sql`${validationPages.interviewsTotal} + 1`,
          interviewsConfirmed: sql`${validationPages.interviewsConfirmed} + 1`,
        })
        .where(eq(validationPages.slug, slug));
    } else if (action === "record_interview_rejected") {
      await db
        .update(validationPages)
        .set({
          interviewsTotal: sql`${validationPages.interviewsTotal} + 1`,
        })
        .where(eq(validationPages.slug, slug));
    }

    const [updated] = await db
      .select()
      .from(validationPages)
      .where(eq(validationPages.slug, slug))
      .limit(1);

    return NextResponse.json({
      validationPage: updated,
      stripeCheckoutUrl,
      checkoutMode,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to update validation tracker"),
      },
      { status: 500 }
    );
  }
}
