export const PORTFOLIO_PRICES_UPDATED_EVENT = "hodl:portfolio-prices-updated";

export function announcePortfolioPricesUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PORTFOLIO_PRICES_UPDATED_EVENT));
}
