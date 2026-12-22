import type {
  ActivityLog,
  BusinessUnit,
  Comment,
  CommentWithUser,
  CustomField,
  DashboardStats,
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
} from "./schema";
import { HttpError } from "./http";

const CONFLICTS = {
  nameTaken: "That name is already in use",
  inUse: "Still in use by a deal",
  missingLink: "Linked record not found",
};

export class ConflictError extends HttpError {
  constructor(reason: keyof typeof CONFLICTS) {
    super(409, CONFLICTS[reason]);
  }
}

export interface DealFilters {
  leadOwnerId?: number;
  businessUnitId?: number;
  /** A stage name, or "active" (all but Closed), or "closed". */
  stage?: string;
  dealType?: string;
  search?: string;
}

export type ActivityWithRelations = ActivityLog & { deal: Deal; user: PublicUser };

/**
 * What the route handlers need from a database. Postgres (server/storage.ts) and the
 * browser demo (client/src/demo/storage.ts) both implement it, and must behave the same.
 *
 * Lists are in id order, except deals, comments and activity, which are newest first.
 * An update with no fields returns the record unchanged.
 */
export interface IStorage {
  getUsers(): Promise<PublicUser[]>;

  getBusinessUnits(): Promise<BusinessUnit[]>;
  getBusinessUnit(id: number): Promise<BusinessUnit | undefined>;
  createBusinessUnit(businessUnit: InsertBusinessUnit): Promise<BusinessUnit>;
  updateBusinessUnit(id: number, businessUnit: Partial<InsertBusinessUnit>): Promise<BusinessUnit | undefined>;
  deleteBusinessUnit(id: number): Promise<boolean>;

  getTags(): Promise<Tag[]>;
  getTag(id: number): Promise<Tag | undefined>;
  createTag(tag: InsertTag): Promise<Tag>;
  updateTag(id: number, tag: Partial<InsertTag>): Promise<Tag | undefined>;
  deleteTag(id: number): Promise<boolean>;

  getCustomFields(): Promise<CustomField[]>;
  getCustomField(id: number): Promise<CustomField | undefined>;
  createCustomField(customField: InsertCustomField): Promise<CustomField>;
  updateCustomField(id: number, customField: Partial<InsertCustomField>): Promise<CustomField | undefined>;
  deleteCustomField(id: number): Promise<boolean>;

  getDeals(filters?: DealFilters): Promise<DealWithRelations[]>;
  getDeal(id: number): Promise<DealWithRelations | undefined>;
  createDeal(deal: InsertDeal): Promise<Deal>;
  updateDeal(id: number, deal: Partial<InsertDeal>): Promise<Deal | undefined>;
  deleteDeal(id: number): Promise<boolean>;

  addTagToDeal(dealId: number, tagId: number): Promise<DealTag>;
  removeTagFromDeal(dealId: number, tagId: number): Promise<boolean>;
  getDealTags(dealId: number): Promise<Tag[]>;

  getResources(dealId: number): Promise<Resource[]>;
  createResource(resource: InsertResource): Promise<Resource>;
  deleteResource(id: number): Promise<boolean>;

  getComments(dealId: number): Promise<CommentWithUser[]>;
  createComment(comment: InsertComment): Promise<Comment>;
  deleteComment(id: number): Promise<boolean>;

  logActivity(activityLog: InsertActivityLog): Promise<ActivityLog>;
  getRecentActivity(limit?: number): Promise<ActivityWithRelations[]>;

  getDashboardStats(): Promise<DashboardStats>;
}
