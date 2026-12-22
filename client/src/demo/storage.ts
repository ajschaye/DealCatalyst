import { createSelectSchema } from "drizzle-zod";
import { z } from "zod";
import { sampleData, type SampleData } from "@shared/sample-data";
import * as schema from "@shared/schema";
import type {
  ActivityLog,
  BusinessUnit,
  Comment,
  CustomField,
  Deal,
  DealTag,
  DealWithRelations,
  InsertActivityLog,
  InsertBusinessUnit,
  InsertComment,
  InsertCustomField,
  InsertDeal,
  InsertResource,
  InsertTag,
  PublicUser,
  Resource,
  Tag,
} from "@shared/schema";
import { ConflictError, type DealFilters, type IStorage } from "@shared/storage";

// Other apps share this browser storage, so touch no other key
export const STORAGE_KEY = "dealcatalyst-demo:v1";
/** Raise this when the shape or the sample data changes. Visitors then start again from the sample. */
const VERSION = 1;

type Table = keyof SampleData;
type DemoData = SampleData & { version: number; nextIds: Record<Table, number> };

const date = z.coerce.date(); // JSON holds dates as text
const id = z.number().int();
const dataSchema = z.object({
  version: z.literal(VERSION),
  nextIds: z.object({
    users: id,
    businessUnits: id,
    tags: id,
    customFields: id,
    deals: id,
    dealTags: id,
    resources: id,
    comments: id,
    activityLogs: id,
  }),
  users: z.array(createSelectSchema(schema.users, { createdAt: date }).omit({ password: true })),
  businessUnits: z.array(createSelectSchema(schema.businessUnits)),
  tags: z.array(createSelectSchema(schema.tags)),
  customFields: z.array(createSelectSchema(schema.customFields)),
  deals: z.array(createSelectSchema(schema.deals, { createdAt: date, lastUpdated: date })),
  dealTags: z.array(createSelectSchema(schema.dealTags)),
  resources: z.array(createSelectSchema(schema.resources, { createdAt: date })),
  comments: z.array(createSelectSchema(schema.comments, { createdAt: date })),
  activityLogs: z.array(createSelectSchema(schema.activityLogs, { createdAt: date })),
});

function newData(): DemoData {
  const data = sampleData();
  const nextIds = Object.fromEntries(
    Object.entries<{ id: number }[]>({ ...data }).map(([table, rows]) => [
      table,
      Math.max(0, ...rows.map((row) => row.id)) + 1,
    ]),
  ) as Record<Table, number>;
  return { version: VERSION, nextIds, ...data };
}

function parse(json: string | null): DemoData | undefined {
  if (json === null) return undefined;
  try {
    return dataSchema.parse(JSON.parse(json)) as DemoData;
  } catch {
    return undefined; // Corrupt, or from another version
  }
}

const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;
const newestFirst =
  <T extends { id: number }>(when: (row: T) => Date) =>
  (a: T, b: T) =>
    when(b).getTime() - when(a).getTime() || b.id - a.id;

/**
 * The demo's database, kept in the visitor's browser. It behaves like DatabaseStorage in
 * server/storage.ts, including the constraints and cascading deletes that Postgres enforces.
 */
export class DemoStorage implements IStorage {
  /** Used in place of the browser's storage once that fails. */
  private memory: string | undefined;

  constructor(private readonly store: Storage | undefined) {}

  /** Returns the visitor to the sample data. */
  reset() {
    try {
      this.store?.removeItem(STORAGE_KEY);
    } catch {
      this.useMemory(newData());
    }
    if (this.memory !== undefined) this.useMemory(newData());
  }

  private useMemory(data: DemoData) {
    this.memory = JSON.stringify(data);
  }

  private load(): DemoData {
    let json = this.memory ?? null;
    if (json === null && this.store) {
      try {
        json = this.store.getItem(STORAGE_KEY);
      } catch {
        const data = newData();
        this.useMemory(data);
        return data;
      }
    }
    const saved = parse(json);
    if (saved) return saved;
    const data = newData();
    this.save(data);
    return data;
  }

  private save(data: DemoData) {
    if (this.memory === undefined && this.store) {
      try {
        this.store.setItem(STORAGE_KEY, JSON.stringify(data));
        return;
      } catch {
        // Full or blocked. Stay in memory from now on, because the stored copy is out of date.
      }
    }
    this.useMemory(data);
  }

  /**
   * Reads, changes and saves the data. `change` can't wait for anything, so another request or
   * tab can't save in between and be overwritten. If it throws, nothing is saved.
   */
  private update<T>(change: (data: DemoData) => T): T {
    const data = this.load();
    const result = change(data);
    this.save(data);
    return result;
  }

  private insert<K extends Table>(data: DemoData, table: K, row: Omit<SampleData[K][number], "id">) {
    const newRow = { ...row, id: data.nextIds[table]++ } as SampleData[K][number];
    (data[table] as SampleData[K][number][]).push(newRow);
    return newRow;
  }

  private delete(table: Table, id: number, alsoDelete?: (data: DemoData) => void): boolean {
    return this.update((data) => {
      const index = data[table].findIndex((row) => row.id === id);
      if (index === -1) return false;
      data[table].splice(index, 1);
      alsoDelete?.(data);
      return true;
    });
  }

  private assertNameIsFree(rows: { id: number; name: string }[], name: string | undefined, ownId?: number) {
    if (rows.some((row) => row.name === name && row.id !== ownId)) throw new ConflictError("nameTaken");
  }

  private assertExists(rows: { id: number }[], id: number | null | undefined) {
    if (id != null && !rows.some((row) => row.id === id)) throw new ConflictError("missingLink");
  }

  private updateNamed<K extends "businessUnits" | "tags" | "customFields">(
    table: K,
    id: number,
    changes: Partial<SampleData[K][number]>,
  ): SampleData[K][number] | undefined {
    return this.update((data) => {
      const rows: SampleData[K][number][] = data[table];
      const row = rows.find((row) => row.id === id);
      if (!row) return undefined;
      this.assertNameIsFree(rows, changes.name, id);
      return Object.assign(row, changes);
    });
  }

  // User operations
  async getUsers(): Promise<PublicUser[]> {
    return this.load().users.sort(byId);
  }

  // Business Unit operations
  async getBusinessUnits(): Promise<BusinessUnit[]> {
    return this.load().businessUnits.sort(byId);
  }

  async getBusinessUnit(id: number): Promise<BusinessUnit | undefined> {
    return this.load().businessUnits.find((unit) => unit.id === id);
  }

  async createBusinessUnit(businessUnit: InsertBusinessUnit): Promise<BusinessUnit> {
    return this.update((data) => {
      this.assertNameIsFree(data.businessUnits, businessUnit.name);
      return this.insert(data, "businessUnits", businessUnit);
    });
  }

  async updateBusinessUnit(id: number, businessUnit: Partial<InsertBusinessUnit>): Promise<BusinessUnit | undefined> {
    return this.updateNamed("businessUnits", id, businessUnit);
  }

  async deleteBusinessUnit(id: number): Promise<boolean> {
    return this.delete("businessUnits", id, (data) => {
      if (data.deals.some((deal) => deal.businessUnitId === id)) throw new ConflictError("inUse");
    });
  }

  // Tag operations
  async getTags(): Promise<Tag[]> {
    return this.load().tags.sort(byId);
  }

  async getTag(id: number): Promise<Tag | undefined> {
    return this.load().tags.find((tag) => tag.id === id);
  }

  async createTag(tag: InsertTag): Promise<Tag> {
    return this.update((data) => {
      this.assertNameIsFree(data.tags, tag.name);
      return this.insert(data, "tags", tag);
    });
  }

  async updateTag(id: number, tag: Partial<InsertTag>): Promise<Tag | undefined> {
    return this.updateNamed("tags", id, tag);
  }

  async deleteTag(id: number): Promise<boolean> {
    return this.delete("tags", id, (data) => {
      data.dealTags = data.dealTags.filter((dealTag) => dealTag.tagId !== id);
    });
  }

  // Custom Field operations
  async getCustomFields(): Promise<CustomField[]> {
    return this.load().customFields.sort(byId);
  }

  async getCustomField(id: number): Promise<CustomField | undefined> {
    return this.load().customFields.find((field) => field.id === id);
  }

  async createCustomField(customField: InsertCustomField): Promise<CustomField> {
    return this.update((data) => {
      this.assertNameIsFree(data.customFields, customField.name);
      return this.insert(data, "customFields", {
        required: false,
        ...customField,
        options: customField.options ?? null,
      });
    });
  }

  async updateCustomField(id: number, customField: Partial<InsertCustomField>): Promise<CustomField | undefined> {
    return this.updateNamed("customFields", id, customField);
  }

  async deleteCustomField(id: number): Promise<boolean> {
    return this.delete("customFields", id);
  }

  // Deal operations
  private withRelations(data: DemoData, deal: Deal): DealWithRelations {
    return {
      ...deal,
      businessUnit: data.businessUnits.find((unit) => unit.id === deal.businessUnitId),
      leadOwner: data.users.find((user) => user.id === deal.leadOwnerId),
      tags: this.tagsOf(data, deal.id),
      resources: data.resources.filter((resource) => resource.dealId === deal.id).sort(byId),
    };
  }

  private tagsOf(data: DemoData, dealId: number): Tag[] {
    return data.dealTags
      .filter((dealTag) => dealTag.dealId === dealId)
      .sort(byId)
      .flatMap((dealTag) => data.tags.filter((tag) => tag.id === dealTag.tagId));
  }

  private commentsOf(data: DemoData, dealId: number) {
    return data.comments
      .filter((comment) => comment.dealId === dealId)
      .sort(newestFirst((comment) => comment.createdAt))
      .map((comment) => ({ ...comment, user: data.users.find((user) => user.id === comment.userId)! }));
  }

  async getDeals(filters: DealFilters = {}): Promise<DealWithRelations[]> {
    const data = this.load();
    const { leadOwnerId, businessUnitId, stage, dealType } = filters;
    const search = filters.search?.toLowerCase();

    const matches = (deal: Deal) => {
      if (leadOwnerId && deal.leadOwnerId !== leadOwnerId) return false;
      if (businessUnitId && deal.businessUnitId !== businessUnitId) return false;
      if (stage === "active" && deal.stage === "Closed") return false;
      if (stage === "closed" && deal.stage !== "Closed") return false;
      if (stage && stage !== "active" && stage !== "closed" && deal.stage !== stage) return false;
      if (dealType && deal.dealType !== dealType) return false;
      if (!search) return true;
      return [deal.company, deal.stage, deal.dealType, deal.notes, deal.useCase, deal.internalContact].some(
        (text) => text?.toLowerCase().includes(search),
      );
    };

    return data.deals
      .filter(matches)
      .sort(newestFirst((deal) => deal.lastUpdated))
      .map((deal) => this.withRelations(data, deal));
  }

  async getDeal(id: number): Promise<DealWithRelations | undefined> {
    const data = this.load();
    const deal = data.deals.find((deal) => deal.id === id);
    return deal && { ...this.withRelations(data, deal), comments: this.commentsOf(data, id) };
  }

  private assertDealLinksExist(data: DemoData, deal: Partial<InsertDeal>) {
    this.assertExists(data.businessUnits, deal.businessUnitId);
    this.assertExists(data.users, deal.leadOwnerId);
  }

  async createDeal(deal: InsertDeal): Promise<Deal> {
    return this.update((data) => {
      this.assertDealLinksExist(data, deal);
      const now = new Date();
      return this.insert(data, "deals", {
        website: null,
        internalContact: null,
        businessUnitId: null,
        investmentSize: null,
        useCase: null,
        leadOwnerId: null,
        stage: "Discovery",
        notes: null,
        aiSummary: null,
        aiMarketReportLink: null,
        aiMarketReport: null,
        ...deal,
        customFieldValues: deal.customFieldValues ?? null,
        lastUpdated: now,
        createdAt: now,
      });
    });
  }

  async updateDeal(id: number, changes: Partial<InsertDeal>): Promise<Deal | undefined> {
    return this.update((data) => {
      const deal = data.deals.find((deal) => deal.id === id);
      if (!deal) return undefined;
      this.assertDealLinksExist(data, changes);
      return Object.assign(deal, changes, { lastUpdated: new Date() });
    });
  }

  async deleteDeal(id: number): Promise<boolean> {
    return this.delete("deals", id, (data) => {
      const isKept = (row: { dealId: number }) => row.dealId !== id;
      data.dealTags = data.dealTags.filter(isKept);
      data.resources = data.resources.filter(isKept);
      data.comments = data.comments.filter(isKept);
      data.activityLogs = data.activityLogs.filter(isKept);
    });
  }

  // DealTag operations
  async addTagToDeal(dealId: number, tagId: number): Promise<DealTag> {
    return this.update((data) => {
      this.assertExists(data.deals, dealId);
      this.assertExists(data.tags, tagId);
      return this.insert(data, "dealTags", { dealId, tagId });
    });
  }

  async removeTagFromDeal(dealId: number, tagId: number): Promise<boolean> {
    return this.update((data) => {
      const before = data.dealTags.length;
      data.dealTags = data.dealTags.filter((row) => row.dealId !== dealId || row.tagId !== tagId);
      return data.dealTags.length < before;
    });
  }

  async getDealTags(dealId: number): Promise<Tag[]> {
    return this.tagsOf(this.load(), dealId);
  }

  // Resource operations
  async getResources(dealId: number): Promise<Resource[]> {
    return this.load().resources.filter((resource) => resource.dealId === dealId).sort(byId);
  }

  async createResource(resource: InsertResource): Promise<Resource> {
    return this.update((data) => {
      this.assertExists(data.deals, resource.dealId);
      return this.insert(data, "resources", { ...resource, createdAt: new Date() });
    });
  }

  async deleteResource(id: number): Promise<boolean> {
    return this.delete("resources", id);
  }

  // Comment operations
  async getComments(dealId: number) {
    return this.commentsOf(this.load(), dealId);
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    return this.update((data) => {
      this.assertExists(data.deals, comment.dealId);
      this.assertExists(data.users, comment.userId);
      return this.insert(data, "comments", { ...comment, createdAt: new Date() });
    });
  }

  async deleteComment(id: number): Promise<boolean> {
    return this.delete("comments", id);
  }

  // Activity Log operations
  async logActivity(activityLog: InsertActivityLog): Promise<ActivityLog> {
    return this.update((data) => {
      this.assertExists(data.deals, activityLog.dealId);
      this.assertExists(data.users, activityLog.userId);
      return this.insert(data, "activityLogs", {
        ...activityLog,
        details: activityLog.details ?? null,
        createdAt: new Date(),
      });
    });
  }

  async getRecentActivity(limit = 10) {
    const data = this.load();
    return data.activityLogs
      .sort(newestFirst((activity) => activity.createdAt))
      .slice(0, limit)
      .map((activity) => ({
        ...activity,
        deal: data.deals.find((deal) => deal.id === activity.dealId)!,
        user: data.users.find((user) => user.id === activity.userId)!,
      }));
  }

  // Dashboard stats
  async getDashboardStats() {
    const { deals } = this.load();
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      totalDeals: deals.length,
      activeNegotiations: deals.filter((deal) => deal.stage === "Negotiation").length,
      totalInvestment: deals.reduce((sum, deal) => sum + (deal.investmentSize ?? 0), 0),
      closedThisMonth: deals.filter((deal) => deal.stage === "Closed" && deal.lastUpdated >= firstDayOfMonth)
        .length,
    };
  }
}
