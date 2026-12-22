import OpenAI from "openai";
import { AiError, type Ai, type DealSummaryInput, type MarketResearchInput } from "@shared/ai";

const DEFAULT_MODEL = "gpt-6-luna";

function summaryPrompt(dealData: DealSummaryInput) {
  return `
    Please generate a 3-5 sentence executive summary of this potential business deal:
    
    Company: ${dealData.company}
    ${dealData.website ? `Website: ${dealData.website}` : ''}
    ${dealData.businessUnit ? `Business Unit: ${dealData.businessUnit}` : ''}
    ${dealData.dealType ? `Deal Type: ${dealData.dealType}` : ''}
    ${dealData.investmentSize ? `Investment Size: $${dealData.investmentSize.toLocaleString()}` : ''}
    ${dealData.useCase ? `Use Case: ${dealData.useCase}` : ''}
    ${dealData.tags?.length ? `Tags: ${dealData.tags.join(', ')}` : ''}
    ${dealData.notes ? `Notes: ${dealData.notes}` : ''}
    
    The summary should be concise, highlight strategic value, and be suitable for executive leadership review.
  `;
}

function marketResearchPrompt(dealData: MarketResearchInput) {
  return `
    Generate a comprehensive market research report for ${dealData.company}.
    
    Company Details:
    - Name: ${dealData.company}
    ${dealData.website ? `- Website: ${dealData.website}` : ''}
    ${dealData.businessUnit ? `- Our Business Unit: ${dealData.businessUnit}` : ''}
    ${dealData.dealType ? `- Deal Type: ${dealData.dealType}` : ''}
    ${dealData.useCase ? `- Use Case: ${dealData.useCase}` : ''}
    ${dealData.tags?.length ? `- Tags: ${dealData.tags.join(', ')}` : ''}
    ${dealData.industry ? `- Industry: ${dealData.industry}` : ''}
    
    Please structure your report with the following sections:
    1. Executive Summary
    2. Company Overview
    3. Market Analysis
    4. Competitive Landscape
    5. Strategic Fit Assessment
    6. Risk Analysis
    7. Recommendation
    
    For each section, provide detailed information that would be useful for our business development team to evaluate this opportunity.
  `;
}

export class OpenAiService implements Ai {
  private client?: OpenAI;

  // Built on first use, so the server runs without a key
  private getClient(): OpenAI {
    if (!process.env.OPENAI_API_KEY) {
      throw new AiError("Set OPENAI_API_KEY in .env to use AI features", 503);
    }
    // The SDK's defaults are 10 minutes and 2 retries. The user is waiting, so fail sooner.
    this.client ??= new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 60_000,
      maxRetries: 0,
    });
    return this.client;
  }

  private async generate(purpose: string, input: string): Promise<string> {
    const client = this.getClient();
    const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;

    let response: OpenAI.Responses.Response;
    try {
      response = await client.responses.create({
        model,
        input,
        // Left out, OpenAI keeps the deal's details for at least 30 days, and nothing here reads them back
        store: false,
        // Hidden reasoning counts toward this limit, so a small one could leave no room for text
        max_output_tokens: 16_000,
        reasoning: { effort: "low" },
      });
    } catch (err) {
      // Provider errors can quote part of the key, so log only the facts needed to act on them
      const { status, code, name } = err as { status?: number; code?: string; name?: string };
      console.error(`OpenAI ${purpose} failed: model=${model} status=${status} code=${code} error=${name}`);
      throw new AiError();
    }

    const { usage } = response;
    console.log(
      `OpenAI ${purpose}: model=${response.model} input=${usage?.input_tokens}` +
        ` cached=${usage?.input_tokens_details?.cached_tokens} output=${usage?.output_tokens}` +
        ` reasoning=${usage?.output_tokens_details?.reasoning_tokens}`,
    );

    const text = response.output_text?.trim();
    if (response.status !== "completed" || !text) {
      console.error(
        `OpenAI ${purpose} gave no usable text: status=${response.status}` +
          ` reason=${response.incomplete_details?.reason ?? response.error?.code}`,
      );
      throw new AiError();
    }
    return text;
  }

  generateDealSummary(deal: DealSummaryInput) {
    return this.generate("summary", summaryPrompt(deal));
  }

  async generateMarketResearch(deal: MarketResearchInput) {
    return { content: await this.generate("market research", marketResearchPrompt(deal)) };
  }
}
