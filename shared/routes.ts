import { z, ZodError } from "zod";
import { fromZodError } from "zod-validation-error";
import { AiError, type Ai } from "./ai";
import { HttpError, type ApiHandler, type ApiRequest, type ApiResponse, type ApiRouter } from "./http";
import {
  insertBusinessUnitSchema,
  insertCommentSchema,
  insertCustomFieldSchema,
  insertDealSchema,
  insertResourceSchema,
  insertTagSchema,
  type DealWithRelations,
} from "./schema";
import { ConflictError, type IStorage } from "./storage";

const MAX_ID = 2147483647; // The largest Postgres integer

// Unlike int(), this takes any whole number, so an id too big to exist gets the same reply as an unknown one
const wholeNumber = z.number().refine(Number.isInteger, "Expected a whole number");

// Fields that go with a deal or resource but aren't columns on it
const extrasSchema = z.object({
  userId: wholeNumber.nullish(), // Who to name in the activity log
  tagIds: z.array(wholeNumber).nullish(),
});

/** Reads an id from the path. An id no record could have is a 404, like any other unknown id. */
function pathId(req: ApiRequest, param: string, notFound: string): number {
  const raw = req.params[param];
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || id > MAX_ID) throw new HttpError(404, notFound);
  return id;
}

function queryText(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function queryNumber(value: unknown): number | undefined {
  return parseInt(queryText(value) ?? "") || undefined;
}

function sendError(err: unknown, res: ApiResponse) {
  if (err instanceof ZodError) {
    return res.status(400).json({ message: fromZodError(err).message });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);
  return res.status(500).json({ message: "Internal Server Error" });
}

const handle =
  (handler: ApiHandler): ApiHandler =>
  async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      sendError(err, res);
    }
  };

/** Runs an AI call. Every failure becomes an AiError, so nothing but real text is saved. */
async function aiText(call: () => Promise<string>): Promise<string> {
  let text: string;
  try {
    text = await call();
  } catch (err) {
    if (err instanceof AiError) throw err;
    console.error("AI call failed:", err);
    throw new AiError();
  }
  if (!text?.trim()) throw new AiError();
  return text;
}

export function registerRoutes(app: ApiRouter, { storage, ai }: { storage: IStorage; ai: Ai }) {
  /** Checks linked records before anything is written, so a bad id can't leave half a save. */
  async function assertLinksExist({ userId, tagIds }: z.infer<typeof extrasSchema>) {
    if (userId) {
      const users = await storage.getUsers();
      if (!users.some((user) => user.id === userId)) throw new ConflictError("missingLink");
    }
    if (tagIds?.length) {
      const known = new Set((await storage.getTags()).map((tag) => tag.id));
      if (!tagIds.every((id) => known.has(id))) throw new ConflictError("missingLink");
    }
  }

  function summarize(deal: DealWithRelations) {
    return aiText(() =>
      ai.generateDealSummary({
        company: deal.company,
        website: deal.website,
        internalContact: deal.internalContact,
        businessUnit: deal.businessUnit?.name,
        dealType: deal.dealType,
        investmentSize: deal.investmentSize,
        useCase: deal.useCase,
        notes: deal.notes,
        tags: deal.tags?.map((tag) => tag.name) ?? [],
      }),
    );
  }

  /** Refreshes the summary after a save. The save has already worked, so a failure is only logged. */
  async function refreshSummary(dealId: number): Promise<string | undefined> {
    const deal = await storage.getDeal(dealId);
    if (!deal) return undefined;
    try {
      const aiSummary = await summarize(deal);
      await storage.updateDeal(dealId, { aiSummary });
      return aiSummary;
    } catch (err) {
      console.error(`Summary not refreshed for deal ${dealId}: ${(err as Error).message}`);
      return undefined;
    }
  }

  // === Users Routes ===
  app.get("/api/users", handle(async (_req, res) => {
    res.json(await storage.getUsers());
  }));

  // === Business Units Routes ===
  app.get("/api/business-units", handle(async (_req, res) => {
    res.json(await storage.getBusinessUnits());
  }));

  app.post("/api/business-units", handle(async (req, res) => {
    const data = insertBusinessUnitSchema.parse(req.body);
    res.status(201).json(await storage.createBusinessUnit(data));
  }));

  app.put("/api/business-units/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Business unit not found");
    const data = insertBusinessUnitSchema.partial().parse(req.body);
    const businessUnit = await storage.updateBusinessUnit(id, data);
    if (!businessUnit) throw new HttpError(404, "Business unit not found");
    res.json(businessUnit);
  }));

  app.delete("/api/business-units/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Business unit not found");
    if (!(await storage.deleteBusinessUnit(id))) throw new HttpError(404, "Business unit not found");
    res.status(204).end();
  }));

  // === Tags Routes ===
  app.get("/api/tags", handle(async (_req, res) => {
    res.json(await storage.getTags());
  }));

  app.post("/api/tags", handle(async (req, res) => {
    const data = insertTagSchema.parse(req.body);
    res.status(201).json(await storage.createTag(data));
  }));

  app.put("/api/tags/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Tag not found");
    const data = insertTagSchema.partial().parse(req.body);
    const tag = await storage.updateTag(id, data);
    if (!tag) throw new HttpError(404, "Tag not found");
    res.json(tag);
  }));

  app.delete("/api/tags/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Tag not found");
    if (!(await storage.deleteTag(id))) throw new HttpError(404, "Tag not found");
    res.status(204).end();
  }));

  // === Custom Fields Routes ===
  app.get("/api/custom-fields", handle(async (_req, res) => {
    res.json(await storage.getCustomFields());
  }));

  app.post("/api/custom-fields", handle(async (req, res) => {
    const data = insertCustomFieldSchema.parse(req.body);
    res.status(201).json(await storage.createCustomField(data));
  }));

  app.put("/api/custom-fields/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Custom field not found");
    const data = insertCustomFieldSchema.partial().parse(req.body);
    const customField = await storage.updateCustomField(id, data);
    if (!customField) throw new HttpError(404, "Custom field not found");
    res.json(customField);
  }));

  app.delete("/api/custom-fields/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Custom field not found");
    if (!(await storage.deleteCustomField(id))) throw new HttpError(404, "Custom field not found");
    res.status(204).end();
  }));

  // === Deals Routes ===
  app.get("/api/deals", handle(async (req, res) => {
    const leadOwnerId = queryNumber(req.query.leadOwnerId);
    const businessUnitId = queryNumber(req.query.businessUnitId);
    if ([leadOwnerId, businessUnitId].some((id) => id && Math.abs(id) > MAX_ID)) {
      return res.json([]); // No record can have this id
    }
    res.json(
      await storage.getDeals({
        leadOwnerId,
        businessUnitId,
        stage: queryText(req.query.stage),
        dealType: queryText(req.query.dealType),
        search: queryText(req.query.search),
      }),
    );
  }));

  app.get("/api/deals/:id", handle(async (req, res) => {
    const deal = await storage.getDeal(pathId(req, "id", "Deal not found"));
    if (!deal) throw new HttpError(404, "Deal not found");
    res.json(deal);
  }));

  app.post("/api/deals", handle(async (req, res) => {
    const data = insertDealSchema.parse(req.body);
    const extras = extrasSchema.parse(req.body);
    await assertLinksExist(extras);

    const deal = await storage.createDeal(data);
    for (const tagId of extras.tagIds ?? []) {
      await storage.addTagToDeal(deal.id, tagId);
    }
    if (extras.userId) {
      await storage.logActivity({
        dealId: deal.id,
        userId: extras.userId,
        action: "Created deal",
        details: { deal: data },
      });
    }

    const aiSummary = data.notes ? await refreshSummary(deal.id) : undefined;
    res.status(201).json(aiSummary ? { ...deal, aiSummary } : deal);
  }));

  app.put("/api/deals/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Deal not found");
    const data = insertDealSchema.partial().parse(req.body);
    const extras = extrasSchema.parse(req.body);
    if (!(await storage.getDeal(id))) throw new HttpError(404, "Deal not found");
    await assertLinksExist(extras);

    const deal = await storage.updateDeal(id, data);
    if (!deal) throw new HttpError(404, "Deal not found");

    // Make the deal's tags match the list, if one is given
    if (extras.tagIds) {
      const currentTagIds = (await storage.getDealTags(id)).map((tag) => tag.id);
      for (const tagId of currentTagIds) {
        if (!extras.tagIds.includes(tagId)) await storage.removeTagFromDeal(id, tagId);
      }
      for (const tagId of extras.tagIds) {
        if (!currentTagIds.includes(tagId)) await storage.addTagToDeal(id, tagId);
      }
    }
    if (extras.userId) {
      await storage.logActivity({
        dealId: id,
        userId: extras.userId,
        action: "Updated deal",
        details: { changes: data },
      });
    }

    const summaryIsStale =
      data.notes || data.company || data.dealType || data.useCase || data.businessUnitId;
    const aiSummary = summaryIsStale ? await refreshSummary(id) : undefined;
    res.json(aiSummary ? { ...deal, aiSummary } : deal);
  }));

  // Deleting a deal also deletes its activity log, so there is nothing to log here
  app.delete("/api/deals/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Deal not found");
    if (!(await storage.deleteDeal(id))) throw new HttpError(404, "Deal not found");
    res.status(204).end();
  }));

  // === Deal Tags Routes ===
  app.post("/api/deals/:dealId/tags/:tagId", handle(async (req, res) => {
    const dealId = pathId(req, "dealId", "Deal not found");
    const tagId = pathId(req, "tagId", "Tag not found");
    res.status(201).json(await storage.addTagToDeal(dealId, tagId));
  }));

  app.delete("/api/deals/:dealId/tags/:tagId", handle(async (req, res) => {
    const dealId = pathId(req, "dealId", "Deal tag not found");
    const tagId = pathId(req, "tagId", "Deal tag not found");
    if (!(await storage.removeTagFromDeal(dealId, tagId))) throw new HttpError(404, "Deal tag not found");
    res.status(204).end();
  }));

  // === Resources Routes ===
  app.get("/api/deals/:dealId/resources", handle(async (req, res) => {
    res.json(await storage.getResources(pathId(req, "dealId", "Deal not found")));
  }));

  app.post("/api/deals/:dealId/resources", handle(async (req, res) => {
    const dealId = pathId(req, "dealId", "Deal not found");
    const data = insertResourceSchema.parse({ ...req.body, dealId });
    const { userId } = extrasSchema.parse(req.body);
    await assertLinksExist({ userId });

    const resource = await storage.createResource(data);
    if (userId) {
      await storage.logActivity({
        dealId,
        userId,
        action: "Added resource",
        details: { resource: data },
      });
    }
    res.status(201).json(resource);
  }));

  app.delete("/api/resources/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Resource not found");
    if (!(await storage.deleteResource(id))) throw new HttpError(404, "Resource not found");
    res.status(204).end();
  }));

  // === Comments Routes ===
  app.get("/api/deals/:dealId/comments", handle(async (req, res) => {
    res.json(await storage.getComments(pathId(req, "dealId", "Deal not found")));
  }));

  app.post("/api/deals/:dealId/comments", handle(async (req, res) => {
    const dealId = pathId(req, "dealId", "Deal not found");
    const data = insertCommentSchema.parse({ ...req.body, dealId });

    const comment = await storage.createComment(data);
    await storage.logActivity({
      dealId,
      userId: data.userId,
      action: "Added comment",
      details: { commentId: comment.id },
    });
    await storage.updateDeal(dealId, {}); // Moves lastUpdated
    res.status(201).json(comment);
  }));

  app.delete("/api/comments/:id", handle(async (req, res) => {
    const id = pathId(req, "id", "Comment not found");
    if (!(await storage.deleteComment(id))) throw new HttpError(404, "Comment not found");
    res.status(204).end();
  }));

  // === AI Generation Routes ===
  app.post("/api/deals/:id/generate-summary", handle(async (req, res) => {
    const id = pathId(req, "id", "Deal not found");
    const { userId } = extrasSchema.parse(req.body);
    const deal = await storage.getDeal(id);
    if (!deal) throw new HttpError(404, "Deal not found");
    await assertLinksExist({ userId });

    const aiSummary = await summarize(deal);
    if (!(await storage.updateDeal(id, { aiSummary }))) throw new HttpError(404, "Deal not found");
    if (userId) {
      await storage.logActivity({ dealId: id, userId, action: "Generated AI summary", details: {} });
    }
    res.json({ aiSummary });
  }));

  app.post("/api/deals/:id/generate-market-research", handle(async (req, res) => {
    const id = pathId(req, "id", "Deal not found");
    const { userId } = extrasSchema.parse(req.body);
    const deal = await storage.getDeal(id);
    if (!deal) throw new HttpError(404, "Deal not found");
    await assertLinksExist({ userId });

    const content = await aiText(async () => {
      const report = await ai.generateMarketResearch({
        company: deal.company,
        website: deal.website,
        businessUnit: deal.businessUnit?.name,
        dealType: deal.dealType,
        useCase: deal.useCase,
        tags: deal.tags?.map((tag) => tag.name) ?? [],
        industry: req.body.industry,
      });
      return report.content;
    });

    const saved = await storage.updateDeal(id, {
      aiMarketReport: content,
      aiMarketReportLink: `Generated Market Report: ${deal.company}`,
    });
    if (!saved) throw new HttpError(404, "Deal not found");
    if (userId) {
      await storage.logActivity({ dealId: id, userId, action: "Generated market research", details: {} });
    }
    res.json({ report: { content } });
  }));

  // === Dashboard Stats Route ===
  app.get("/api/dashboard/stats", handle(async (_req, res) => {
    res.json(await storage.getDashboardStats());
  }));

  // === Recent Activity Route ===
  app.get("/api/activity", handle(async (req, res) => {
    const limit = parseInt(queryText(req.query.limit) ?? "10");
    res.json(await storage.getRecentActivity(limit >= 0 ? Math.min(limit, MAX_ID) : 10));
  }));
}
