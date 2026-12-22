import { HttpError } from "./http";

export interface DealSummaryInput {
  company: string;
  website?: string | null;
  internalContact?: string | null;
  businessUnit?: string | null;
  dealType: string;
  investmentSize?: number | null;
  useCase?: string | null;
  notes?: string | null;
  tags?: string[];
}

export interface MarketResearchInput {
  company: string;
  website?: string | null;
  businessUnit?: string | null;
  dealType: string;
  useCase?: string | null;
  tags?: string[];
  industry?: string | null;
}

/** Both methods throw when they have no usable text. They never return an error as text. */
export interface Ai {
  generateDealSummary(deal: DealSummaryInput): Promise<string>;
  generateMarketResearch(deal: MarketResearchInput): Promise<{ content: string }>;
}

export const AI_FAILED = "The AI service could not complete this request. Please try again later.";

/** The message reaches the user, so never put the provider's own error text in it. */
export class AiError extends HttpError {
  constructor(message = AI_FAILED, status = 502) {
    super(status, message);
  }
}
