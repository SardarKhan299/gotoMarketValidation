# Market Inspector Panel

**Status:** Parked. The component exists but is **not rendered anywhere**. It was removed from the New Scan wizard (right-hand column) to keep the wizard focused.

## Location

- Component: [`src/components/workspace/MarketInspectorPanel.tsx`](../src/components/workspace/MarketInspectorPanel.tsx)
- Export: `MarketInspectorPanel`
- Props: `{ countryCode: string }` (ISO code such as `"US"`; unknown codes fall back to US)

## What it shows

For one country (header: "Market Inspector · Tier-N", country name, currency, language, link to the market brief):

- **Costs & CPI** – third-party planning estimate with freshness date, Google Search CPC range, monthly launch budget, iOS / Android CPI, cost of 1,000 paid vs blended installs, and the 14-day Gate 2 smoke-test budget.
- **Sources** – data sources available for that market.
- **Scoring methodology** – how the 0–100 opportunity score is computed.

Data comes from `MARKET_CAPABILITY_BY_CODE` (`src/lib/capabilities/markets.ts`) and the marketing economics table. It needs no API calls.

## How to re-enable

Lazy-load it so the country/economics data stays out of the initial bundle:

```tsx
const MarketInspectorPanel = dynamic(
  () => import("@/components/workspace/MarketInspectorPanel").then((m) => m.MarketInspectorPanel),
  { loading: () => <LoadingState label="Loading market inspector..." rows={3} /> }
);

<MarketInspectorPanel countryCode={inspectorCountry} />
```

`WorkspaceDashboard` still tracks `inspectorCountry`, which is the country last clicked in Step 2 (Markets & platforms). Pass it in to restore the previous behaviour.
