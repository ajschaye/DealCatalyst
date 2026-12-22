import type { Ai, DealSummaryInput, MarketResearchInput } from "@shared/ai";
import { SAMPLE_DEALS } from "@shared/sample-data";
import { SAMPLE_AI_TEXT } from "./sample-ai-text";

/** The sample text for these facts. A deal whose facts have changed has none, because it would be wrong. */
function savedText(deal: MarketResearchInput) {
  const sample = SAMPLE_DEALS.find(
    ({ company, dealType, useCase }) =>
      company === deal.company && dealType === deal.dealType && useCase === deal.useCase,
  );
  return sample && { ...SAMPLE_AI_TEXT[sample.id], notes: sample.notes };
}

function summaryTemplate(deal: DealSummaryInput) {
  const size = deal.investmentSize ? ` worth $${deal.investmentSize.toLocaleString("en-US")}` : "";
  const useCase = deal.useCase ? ` The use case is: ${deal.useCase}.` : "";
  return (
    `Sample template for ${deal.company}. This is a ${deal.dealType.toLowerCase()} deal${size}.${useCase}` +
    " In the full version, the AI reads the deal's details and notes, then writes a short summary for" +
    " executives here."
  );
}

function reportTemplate(deal: MarketResearchInput) {
  const facts = [
    `- **Company:** ${deal.company}`,
    `- **Deal type:** ${deal.dealType}`,
    deal.businessUnit && `- **Business unit:** ${deal.businessUnit}`,
    deal.useCase && `- **Use case:** ${deal.useCase}`,
    deal.tags?.length && `- **Tags:** ${deal.tags.join(", ")}`,
  ].filter(Boolean);

  return `Sample template for ${deal.company}. In the full version, the AI writes this report.

## 1. Executive Summary

A short view of the opportunity with ${deal.company} and what to do next.

${facts.join("\n")}

## 2. Company Overview

What ${deal.company} does, who it serves and how it makes money.

## 3. Market Analysis

The size and direction of the market, and what is driving demand.

## 4. Competitive Landscape

The main alternatives to ${deal.company} and how it compares with them.

## 5. Strategic Fit Assessment

How the deal supports the business unit's goals.

## 6. Risk Analysis

What could go wrong, how likely it is, and how to reduce it.

## 7. Recommendation

Whether to go ahead, and on what terms.`;
}

/** The demo's AI: saved text for the sample deals, and a labelled template for any other deal. */
export const demoAi: Ai = {
  async generateDealSummary(deal) {
    const saved = savedText(deal);
    return saved && saved.notes === deal.notes ? saved.summary : summaryTemplate(deal);
  },
  async generateMarketResearch(deal) {
    return { content: savedText(deal)?.report ?? reportTemplate(deal) };
  },
};
