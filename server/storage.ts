import { 
  users, deals, businessUnits, tags, customFields, 
  dealTags, resources, comments, activityLogs,
  type User, type InsertUser, type Deal, type InsertDeal, 
  type BusinessUnit, type InsertBusinessUnit, type Tag, type InsertTag,
  type CustomField, type InsertCustomField, type Resource, type InsertResource,
  type Comment, type InsertComment, type ActivityLog, type InsertActivityLog,
  type DealTag, type DealWithRelations, type PublicUser, type CommentWithUser, type DashboardStats
} from "@shared/schema";
import { ConflictError, type ActivityWithRelations, type DealFilters, type IStorage } from "@shared/storage";
import type { Database } from "./db";
import { eq, ne, and, or, ilike, desc, sql, asc, gte, count, getTableColumns, type SQL } from "drizzle-orm";

type Conflict = ConstructorParameters<typeof ConflictError>[0];

/** Turns Postgres constraint errors into ones the user can act on. */
async function write<T>(query: Promise<T>, ifLinked: Conflict = "missingLink"): Promise<T> {
  try {
    return await query;
  } catch (err) {
    // Drizzle wraps the driver's error, which holds the Postgres code
    const code = (err as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") throw new ConflictError("nameTaken");
    if (code === "23503") throw new ConflictError(ifLinked);
    throw err;
  }
}

// The only user columns that may leave the database. Never select the whole users table for a response.
const { password: _password, ...publicUser } = getTableColumns(users);

const isEmpty = (update: object) => Object.keys(update).length === 0;

export class DatabaseStorage implements IStorage {
  constructor(private readonly db: Database) {}

  // User operations. The next three return the password, so no route may use them.
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await this.db.insert(users).values(insertUser).returning();
    return user;
  }

  async getUsers(): Promise<PublicUser[]> {
    return this.db.select(publicUser).from(users).orderBy(asc(users.id));
  }

  // Business Unit operations
  async getBusinessUnits(): Promise<BusinessUnit[]> {
    return this.db.select().from(businessUnits).orderBy(asc(businessUnits.id));
  }

  async getBusinessUnit(id: number): Promise<BusinessUnit | undefined> {
    const [businessUnit] = await this.db.select().from(businessUnits).where(eq(businessUnits.id, id));
    return businessUnit;
  }

  async createBusinessUnit(insertBusinessUnit: InsertBusinessUnit): Promise<BusinessUnit> {
    const [businessUnit] = await write(this.db.insert(businessUnits).values(insertBusinessUnit).returning());
    return businessUnit;
  }

  async updateBusinessUnit(id: number, businessUnit: Partial<InsertBusinessUnit>): Promise<BusinessUnit | undefined> {
    if (isEmpty(businessUnit)) return this.getBusinessUnit(id);
    const [updatedBusinessUnit] = await write(
      this.db.update(businessUnits).set(businessUnit).where(eq(businessUnits.id, id)).returning(),
    );
    return updatedBusinessUnit;
  }

  async deleteBusinessUnit(id: number): Promise<boolean> {
    const result = await write(
      this.db.delete(businessUnits).where(eq(businessUnits.id, id)).returning({ id: businessUnits.id }),
      "inUse",
    );
    return result.length > 0;
  }

  // Tag operations
  async getTags(): Promise<Tag[]> {
    return this.db.select().from(tags).orderBy(asc(tags.id));
  }

  async getTag(id: number): Promise<Tag | undefined> {
    const [tag] = await this.db.select().from(tags).where(eq(tags.id, id));
    return tag;
  }

  async createTag(insertTag: InsertTag): Promise<Tag> {
    const [tag] = await write(this.db.insert(tags).values(insertTag).returning());
    return tag;
  }

  async updateTag(id: number, tag: Partial<InsertTag>): Promise<Tag | undefined> {
    if (isEmpty(tag)) return this.getTag(id);
    const [updatedTag] = await write(
      this.db.update(tags).set(tag).where(eq(tags.id, id)).returning(),
    );
    return updatedTag;
  }

  async deleteTag(id: number): Promise<boolean> {
    const result = await this.db.delete(tags).where(eq(tags.id, id)).returning({ id: tags.id });
    return result.length > 0;
  }

  // Custom Field operations
  async getCustomFields(): Promise<CustomField[]> {
    return this.db.select().from(customFields).orderBy(asc(customFields.id));
  }

  async getCustomField(id: number): Promise<CustomField | undefined> {
    const [customField] = await this.db.select().from(customFields).where(eq(customFields.id, id));
    return customField;
  }

  async createCustomField(insertCustomField: InsertCustomField): Promise<CustomField> {
    const [customField] = await write(this.db.insert(customFields).values(insertCustomField).returning());
    return customField;
  }

  async updateCustomField(id: number, customField: Partial<InsertCustomField>): Promise<CustomField | undefined> {
    if (isEmpty(customField)) return this.getCustomField(id);
    const [updatedCustomField] = await write(
      this.db.update(customFields).set(customField).where(eq(customFields.id, id)).returning(),
    );
    return updatedCustomField;
  }

  async deleteCustomField(id: number): Promise<boolean> {
    const result = await this.db.delete(customFields).where(eq(customFields.id, id)).returning({ id: customFields.id });
    return result.length > 0;
  }

  // Deal operations
  async getDeals(filters?: DealFilters): Promise<DealWithRelations[]> {
    const query = this.db
      .select({
        deal: deals,
        businessUnit: businessUnits,
        leadOwner: publicUser,
      })
      .from(deals)
      .leftJoin(businessUnits, eq(deals.businessUnitId, businessUnits.id))
      .leftJoin(users, eq(deals.leadOwnerId, users.id));

    // Build the conditions array for the where clause
    const conditions: (SQL | undefined)[] = [];
    
    if (filters) {
      if (filters.leadOwnerId) {
        conditions.push(eq(deals.leadOwnerId, filters.leadOwnerId));
      }
      if (filters.businessUnitId) {
        conditions.push(eq(deals.businessUnitId, filters.businessUnitId));
      }
      if (filters.stage) {
        if (filters.stage === 'active') {
          // Active deals are all deals except Closed
          conditions.push(ne(deals.stage, 'Closed'));
        } else if (filters.stage === 'closed') {
          // Closed deals have the Closed stage
          conditions.push(eq(deals.stage, 'Closed'));
        } else {
          // Specific stage filter
          conditions.push(eq(deals.stage, filters.stage));
        }
      }
      if (filters.dealType) {
        conditions.push(eq(deals.dealType, filters.dealType));
      }
      if (filters.search) {
        // Find these characters themselves, not what they mean in a LIKE pattern
        const searchTerm = `%${filters.search.replace(/[\\%_]/g, "\\$&")}%`;
        conditions.push(
          or(
            ilike(deals.company, searchTerm),
            ilike(deals.stage, searchTerm),
            ilike(deals.dealType, searchTerm),
            ilike(deals.notes, searchTerm),
            ilike(deals.useCase, searchTerm),
            ilike(deals.internalContact, searchTerm)
          )
        );
      }
    }
    
    const dealsWithRelations = await query.where(and(...conditions)).orderBy(desc(deals.lastUpdated), desc(deals.id));

    // Get tags for each deal
    const enhancedDeals = await Promise.all(
      dealsWithRelations.map(async (deal) => {
        const dealTagList = await this.getDealTags(deal.deal.id);
        const resources = await this.getResources(deal.deal.id);
        
        return {
          ...deal.deal,
          businessUnit: deal.businessUnit || undefined,
          leadOwner: deal.leadOwner || undefined,
          tags: dealTagList,
          resources,
        };
      })
    );

    return enhancedDeals;
  }

  async getDeal(id: number): Promise<DealWithRelations | undefined> {
    const [dealWithRelations] = await this.db
      .select({
        deal: deals,
        businessUnit: businessUnits,
        leadOwner: publicUser,
      })
      .from(deals)
      .where(eq(deals.id, id))
      .leftJoin(businessUnits, eq(deals.businessUnitId, businessUnits.id))
      .leftJoin(users, eq(deals.leadOwnerId, users.id));

    if (!dealWithRelations) return undefined;

    const dealTags = await this.getDealTags(id);
    const resources = await this.getResources(id);
    const comments = await this.getComments(id);

    return {
      ...dealWithRelations.deal,
      businessUnit: dealWithRelations.businessUnit || undefined,
      leadOwner: dealWithRelations.leadOwner || undefined,
      tags: dealTags,
      resources,
      comments,
    };
  }

  async createDeal(insertDeal: InsertDeal): Promise<Deal> {
    const [deal] = await write(
      this.db.insert(deals).values({ ...insertDeal, lastUpdated: new Date() }).returning(),
    );
    return deal;
  }

  async updateDeal(id: number, deal: Partial<InsertDeal>): Promise<Deal | undefined> {
    const [updatedDeal] = await write(
      this.db.update(deals).set({ ...deal, lastUpdated: new Date() }).where(eq(deals.id, id)).returning(),
    );
    return updatedDeal;
  }

  async deleteDeal(id: number): Promise<boolean> {
    const result = await this.db.delete(deals).where(eq(deals.id, id)).returning({ id: deals.id });
    return result.length > 0;
  }

  // DealTag operations
  async addTagToDeal(dealId: number, tagId: number): Promise<DealTag> {
    const [dealTag] = await write(this.db.insert(dealTags).values({ dealId, tagId }).returning());
    return dealTag;
  }

  async removeTagFromDeal(dealId: number, tagId: number): Promise<boolean> {
    const result = await this.db
      .delete(dealTags)
      .where(and(eq(dealTags.dealId, dealId), eq(dealTags.tagId, tagId)))
      .returning({ id: dealTags.id });
    return result.length > 0;
  }

  async getDealTags(dealId: number): Promise<Tag[]> {
    const results = await this.db
      .select({ tag: tags })
      .from(dealTags)
      .where(eq(dealTags.dealId, dealId))
      .innerJoin(tags, eq(dealTags.tagId, tags.id))
      .orderBy(asc(dealTags.id));
    
    return results.map(r => r.tag);
  }

  // Resource operations
  async getResources(dealId: number): Promise<Resource[]> {
    return this.db
      .select()
      .from(resources)
      .where(eq(resources.dealId, dealId))
      .orderBy(asc(resources.id));
  }

  async createResource(insertResource: InsertResource): Promise<Resource> {
    const [resource] = await write(this.db.insert(resources).values(insertResource).returning());
    return resource;
  }

  async deleteResource(id: number): Promise<boolean> {
    const result = await this.db
      .delete(resources)
      .where(eq(resources.id, id))
      .returning({ id: resources.id });
    return result.length > 0;
  }

  // Comment operations
  async getComments(dealId: number): Promise<CommentWithUser[]> {
    const results = await this.db
      .select({ comment: comments, user: publicUser })
      .from(comments)
      .where(eq(comments.dealId, dealId))
      .innerJoin(users, eq(comments.userId, users.id))
      .orderBy(desc(comments.createdAt), desc(comments.id));
    
    return results.map(r => ({ ...r.comment, user: r.user }));
  }

  async createComment(insertComment: InsertComment): Promise<Comment> {
    const [comment] = await write(this.db.insert(comments).values(insertComment).returning());
    return comment;
  }

  async deleteComment(id: number): Promise<boolean> {
    const result = await this.db
      .delete(comments)
      .where(eq(comments.id, id))
      .returning({ id: comments.id });
    return result.length > 0;
  }

  // Activity Log operations
  async logActivity(insertActivityLog: InsertActivityLog): Promise<ActivityLog> {
    const [activityLog] = await write(this.db.insert(activityLogs).values(insertActivityLog).returning());
    return activityLog;
  }

  async getRecentActivity(limit: number = 10): Promise<ActivityWithRelations[]> {
    const results = await this.db
      .select({ activity: activityLogs, deal: deals, user: publicUser })
      .from(activityLogs)
      .innerJoin(deals, eq(activityLogs.dealId, deals.id))
      .innerJoin(users, eq(activityLogs.userId, users.id))
      .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
      .limit(limit);
    
    return results.map(r => ({ ...r.activity, deal: r.deal, user: r.user }));
  }

  // Dashboard stats
  async getDashboardStats(): Promise<DashboardStats> {
    // Get total deals count
    const [totalDealsResult] = await this.db
      .select({ count: count() })
      .from(deals);
    
    // Get active negotiations count
    const [activeNegotiationsResult] = await this.db
      .select({ count: count() })
      .from(deals)
      .where(eq(deals.stage, 'Negotiation'));
    
    // Get total investment
    const [totalInvestmentResult] = await this.db
      .select({ sum: sql<number>`sum(${deals.investmentSize})`.mapWith(Number) })
      .from(deals)
      .where(sql`${deals.investmentSize} is not null`);
    
    // Get deals closed this month
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [closedThisMonthResult] = await this.db
      .select({ count: count() })
      .from(deals)
      .where(
        and(
          eq(deals.stage, 'Closed'),
          gte(deals.lastUpdated, firstDayOfMonth)
        )
      );
    
    return {
      totalDeals: totalDealsResult?.count || 0,
      activeNegotiations: activeNegotiationsResult?.count || 0,
      totalInvestment: totalInvestmentResult?.sum || 0,
      closedThisMonth: closedThisMonthResult?.count || 0,
    };
  }
}
