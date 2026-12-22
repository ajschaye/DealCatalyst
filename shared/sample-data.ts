import type {
  ActivityLog,
  BusinessUnit,
  Comment,
  CustomField,
  Deal,
  DealTag,
  PublicUser,
  Resource,
  Tag,
} from "./schema";

// Sample records for the seed script and the web demo. This file ships in the public demo,
// so passwords and picture addresses stay in server/seed.ts.

export interface SampleData {
  users: PublicUser[];
  businessUnits: BusinessUnit[];
  tags: Tag[];
  customFields: CustomField[];
  deals: Deal[];
  dealTags: DealTag[];
  resources: Resource[];
  comments: Comment[];
  activityLogs: ActivityLog[];
}

export const SAMPLE_USERS = [
  { id: 1, username: "jsmith", fullName: "John Smith", email: "jsmith@company.com", role: "bizdev" },
  { id: 2, username: "mlee", fullName: "Michelle Lee", email: "mlee@company.com", role: "lead" },
  { id: 3, username: "agarcia", fullName: "Alex Garcia", email: "agarcia@company.com", role: "executive" },
];

export const SAMPLE_DEALS = [
  {
    id: 1,
    company: "Acme Health Systems",
    website: "https://acmehealth.example.com",
    internalContact: "Sarah Jones",
    businessUnitId: 1,
    dealType: "Partnership",
    investmentSize: 250000,
    useCase: "Implementing our platform across their hospital network",
    leadOwnerId: 1,
    stage: "Negotiation",
    notes: "Currently finalizing terms of the partnership agreement. They are looking to deploy to 5 hospitals initially with potential expansion to their entire network of 23 facilities.",
  },
  {
    id: 2,
    company: "TechStart Innovation",
    website: "https://techstart.example.com",
    internalContact: "David Wilson",
    businessUnitId: 2,
    dealType: "Investment",
    investmentSize: 150000,
    useCase: "Series A funding for AI-driven analytics platform",
    leadOwnerId: 2,
    stage: "Discovery",
    notes: "Promising early-stage startup with novel approach to predictive analytics. First meeting scheduled for next week.",
  },
  {
    id: 3,
    company: "Global Logistics Corp",
    website: "https://globallogistics.example.com",
    internalContact: "Robert Chen",
    businessUnitId: 3,
    dealType: "Partnership",
    investmentSize: 500000,
    useCase: "Joint venture for supply chain optimization",
    leadOwnerId: 3,
    stage: "Negotiation",
    notes: "Presented initial proposal last week. They are interested in our technology for optimizing their international shipping routes.",
  },
  {
    id: 4,
    company: "MediTech Solutions",
    website: "https://meditech.example.com",
    internalContact: "Karen Patel",
    businessUnitId: 1,
    dealType: "Partnership",
    investmentSize: 350000,
    useCase: "Integration of medical devices with our platform",
    leadOwnerId: 1,
    stage: "Due Diligence",
    notes: "Technical teams are evaluating integration possibilities. Initial tests are positive.",
  },
  {
    id: 5,
    company: "InnovateCo",
    website: "https://innovate.example.com",
    internalContact: "Lisa Wong",
    businessUnitId: 2,
    dealType: "Investment",
    investmentSize: 75000,
    useCase: "Seed funding for consumer app development",
    leadOwnerId: 2,
    stage: "Closed",
    notes: "Agreement signed last month. Initial funding provided. Regular check-ins scheduled.",
  },
];

/** Every date is `now`, because fixed dates would leave "Closed This Month" empty. */
export function sampleData(now = new Date()): SampleData {
  return {
    users: SAMPLE_USERS.map((user) => ({ ...user, avatarUrl: null, createdAt: now })),
    businessUnits: [
      { id: 1, name: "Enterprise Solutions", color: "#0747A6" },
      { id: 2, name: "Growth & Startups", color: "#36B37E" },
      { id: 3, name: "Strategic Partnerships", color: "#FFC400" },
    ],
    tags: [
      { id: 1, name: "High Priority" },
      { id: 2, name: "Healthcare" },
      { id: 3, name: "Enterprise" },
      { id: 4, name: "Startup" },
      { id: 5, name: "International" },
    ],
    customFields: [],
    deals: SAMPLE_DEALS.map((deal) => ({
      ...deal,
      aiSummary: null,
      aiMarketReportLink: null,
      aiMarketReport: null,
      customFieldValues: {},
      lastUpdated: now,
      createdAt: now,
    })),
    dealTags: [
      { id: 1, dealId: 1, tagId: 2 },
      { id: 2, dealId: 1, tagId: 3 },
      { id: 3, dealId: 2, tagId: 4 },
      { id: 4, dealId: 3, tagId: 1 },
      { id: 5, dealId: 3, tagId: 5 },
      { id: 6, dealId: 4, tagId: 2 },
      { id: 7, dealId: 5, tagId: 4 },
    ],
    resources: [
      { id: 1, dealId: 1, name: "Partnership Agreement", url: "https://example.com/?doc=partnership-123", type: "link", createdAt: now },
      { id: 2, dealId: 1, name: "Technical Requirements", url: "https://example.com/?doc=tech-specs-123", type: "link", createdAt: now },
      { id: 3, dealId: 3, name: "Joint Venture Proposal", url: "https://example.com/?doc=proposal-456", type: "link", createdAt: now },
    ],
    comments: [
      { id: 1, dealId: 1, userId: 1, content: "Had a great meeting with their CTO today. They're excited about the integration possibilities.", createdAt: now },
      { id: 2, dealId: 1, userId: 2, content: "Legal has reviewed the initial terms and has a few questions about data security.", createdAt: now },
      { id: 3, dealId: 3, userId: 3, content: "Their executive team is visiting our office next month for a demo.", createdAt: now },
    ],
    activityLogs: [
      { id: 1, dealId: 1, userId: 1, action: "Stage Changed", details: { from: "Due Diligence", to: "Negotiation" }, createdAt: now },
      { id: 2, dealId: 2, userId: 2, action: "Deal Created", details: { company: "TechStart Innovation" }, createdAt: now },
      { id: 3, dealId: 5, userId: 2, action: "Deal Closed", details: { amount: "$75,000" }, createdAt: now },
    ],
  };
}
