-- A database made by commit 016ea46, before the web demo work: its own drizzle-kit push and seed script,
-- dumped with pg_dump --inserts. Two deals were then given a summary and a report title, as its AI
-- buttons wrote them, and one custom field was added.
CREATE TABLE public.activity_logs (
    id integer NOT NULL,
    deal_id integer NOT NULL,
    user_id integer NOT NULL,
    action text NOT NULL,
    details jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.activity_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.activity_logs_id_seq OWNED BY public.activity_logs.id;
CREATE TABLE public.business_units (
    id integer NOT NULL,
    name text NOT NULL,
    color text NOT NULL
);
CREATE SEQUENCE public.business_units_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.business_units_id_seq OWNED BY public.business_units.id;
CREATE TABLE public.comments (
    id integer NOT NULL,
    deal_id integer NOT NULL,
    user_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.comments_id_seq OWNED BY public.comments.id;
CREATE TABLE public.custom_fields (
    id integer NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    required boolean DEFAULT false,
    options jsonb
);
CREATE SEQUENCE public.custom_fields_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.custom_fields_id_seq OWNED BY public.custom_fields.id;
CREATE TABLE public.deal_tags (
    id integer NOT NULL,
    deal_id integer NOT NULL,
    tag_id integer NOT NULL
);
CREATE SEQUENCE public.deal_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.deal_tags_id_seq OWNED BY public.deal_tags.id;
CREATE TABLE public.deals (
    id integer NOT NULL,
    company text NOT NULL,
    website text,
    internal_contact text,
    business_unit_id integer,
    deal_type text NOT NULL,
    investment_size integer,
    use_case text,
    lead_owner_id integer,
    stage text DEFAULT 'Discovery'::text NOT NULL,
    notes text,
    ai_summary text,
    ai_market_report_link text,
    last_updated timestamp without time zone DEFAULT now() NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    custom_field_values jsonb
);
CREATE SEQUENCE public.deals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.deals_id_seq OWNED BY public.deals.id;
CREATE TABLE public.resources (
    id integer NOT NULL,
    deal_id integer NOT NULL,
    name text NOT NULL,
    url text NOT NULL,
    type text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.resources_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.resources_id_seq OWNED BY public.resources.id;
CREATE TABLE public.tags (
    id integer NOT NULL,
    name text NOT NULL
);
CREATE SEQUENCE public.tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.tags_id_seq OWNED BY public.tags.id;
CREATE TABLE public.users (
    id integer NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    role text DEFAULT 'bizdev'::text NOT NULL,
    avatar_url text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;
ALTER TABLE ONLY public.activity_logs ALTER COLUMN id SET DEFAULT nextval('public.activity_logs_id_seq'::regclass);
ALTER TABLE ONLY public.business_units ALTER COLUMN id SET DEFAULT nextval('public.business_units_id_seq'::regclass);
ALTER TABLE ONLY public.comments ALTER COLUMN id SET DEFAULT nextval('public.comments_id_seq'::regclass);
ALTER TABLE ONLY public.custom_fields ALTER COLUMN id SET DEFAULT nextval('public.custom_fields_id_seq'::regclass);
ALTER TABLE ONLY public.deal_tags ALTER COLUMN id SET DEFAULT nextval('public.deal_tags_id_seq'::regclass);
ALTER TABLE ONLY public.deals ALTER COLUMN id SET DEFAULT nextval('public.deals_id_seq'::regclass);
ALTER TABLE ONLY public.resources ALTER COLUMN id SET DEFAULT nextval('public.resources_id_seq'::regclass);
ALTER TABLE ONLY public.tags ALTER COLUMN id SET DEFAULT nextval('public.tags_id_seq'::regclass);
ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);
INSERT INTO public.activity_logs VALUES (1, 1, 1, 'Stage Changed', '{"to": "Negotiation", "from": "Proposal"}', '2026-12-22 13:50:12.129545');
INSERT INTO public.activity_logs VALUES (2, 2, 2, 'Deal Created', '{"company": "TechStart Innovation"}', '2026-12-22 13:50:12.129828');
INSERT INTO public.activity_logs VALUES (3, 5, 2, 'Deal Closed', '{"amount": "$75,000"}', '2026-12-22 13:50:12.129983');
INSERT INTO public.business_units VALUES (1, 'Enterprise Solutions', '#0747A6');
INSERT INTO public.business_units VALUES (2, 'Growth & Startups', '#36B37E');
INSERT INTO public.business_units VALUES (3, 'Strategic Partnerships', '#FFC400');
INSERT INTO public.comments VALUES (1, 1, 1, 'Had a great meeting with their CTO today. They''re excited about the integration possibilities.', '2026-12-22 13:50:12.128883');
INSERT INTO public.comments VALUES (2, 1, 2, 'Legal has reviewed the initial terms and has a few questions about data security.', '2026-12-22 13:50:12.129161');
INSERT INTO public.comments VALUES (3, 3, 3, 'Their executive team is visiting our office next month for a demo.', '2026-12-22 13:50:12.129366');
INSERT INTO public.deal_tags VALUES (1, 1, 2);
INSERT INTO public.deal_tags VALUES (2, 1, 3);
INSERT INTO public.deal_tags VALUES (3, 2, 4);
INSERT INTO public.deal_tags VALUES (4, 3, 1);
INSERT INTO public.deal_tags VALUES (5, 3, 5);
INSERT INTO public.deal_tags VALUES (6, 4, 2);
INSERT INTO public.deal_tags VALUES (7, 5, 4);
INSERT INTO public.deals VALUES (2, 'TechStart Innovation', 'https://techstart.example.com', 'David Wilson', 2, 'Investment', 150000, 'Series A funding for AI-driven analytics platform', 2, 'Initial Contact', 'Promising early-stage startup with novel approach to predictive analytics. First meeting scheduled for next week.', NULL, NULL, '2026-12-22 18:50:12.125', '2026-12-22 13:50:12.126032', '{}');
INSERT INTO public.deals VALUES (3, 'Global Logistics Corp', 'https://globallogistics.example.com', 'Robert Chen', 3, 'Partnership', 500000, 'Joint venture for supply chain optimization', 3, 'Proposal', 'Presented initial proposal last week. They are interested in our technology for optimizing their international shipping routes.', NULL, NULL, '2026-12-22 18:50:12.126', '2026-12-22 13:50:12.12634', '{}');
INSERT INTO public.deals VALUES (4, 'MediTech Solutions', 'https://meditech.example.com', 'Karen Patel', 1, 'Partnership', 350000, 'Integration of medical devices with our platform', 1, 'Due Diligence', 'Technical teams are evaluating integration possibilities. Initial tests are positive.', NULL, NULL, '2026-12-22 18:50:12.126', '2026-12-22 13:50:12.126644', '{}');
INSERT INTO public.deals VALUES (1, 'Acme Health Systems', 'https://acmehealth.example.com', 'Sarah Jones', 1, 'Partnership', 250000, 'Implementing our platform across their hospital network', 1, 'Negotiation', 'Currently finalizing terms of the partnership agreement. They are looking to deploy to 5 hospitals initially with potential expansion to their entire network of 23 facilities.', 'Old summary', 'Generated Market Report: Acme Health Systems', '2026-12-22 18:50:12.125', '2026-12-22 13:50:12.125466', '{}');
INSERT INTO public.deals VALUES (5, 'InnovateCo', 'https://innovate.example.com', 'Lisa Wong', 2, 'Investment', 75000, 'Seed funding for consumer app development', 2, 'Closed Won', 'Agreement signed last month. Initial funding provided. Regular check-ins scheduled.', 'Old summary', 'Generated Market Report: InnovateCo', '2026-12-22 18:50:12.126', '2026-12-22 13:50:12.126912', '{}');
INSERT INTO public.resources VALUES (1, 1, 'Partnership Agreement', 'https://documents.example.com/partnership-123', 'link', '2026-12-22 13:50:12.12823');
INSERT INTO public.resources VALUES (2, 1, 'Technical Requirements', 'https://documents.example.com/tech-specs-123', 'link', '2026-12-22 13:50:12.12848');
INSERT INTO public.resources VALUES (3, 3, 'Joint Venture Proposal', 'https://documents.example.com/proposal-456', 'link', '2026-12-22 13:50:12.128684');
INSERT INTO public.tags VALUES (1, 'High Priority');
INSERT INTO public.tags VALUES (2, 'Healthcare');
INSERT INTO public.tags VALUES (3, 'Enterprise');
INSERT INTO public.tags VALUES (4, 'Startup');
INSERT INTO public.tags VALUES (5, 'International');
INSERT INTO public.users VALUES (1, 'jsmith', 'password123', 'John Smith', 'jsmith@company.com', 'bizdev', 'https://ui-avatars.com/api/?name=John+Smith&background=0747A6&color=fff', '2026-12-22 13:50:12.120014');
INSERT INTO public.users VALUES (2, 'mlee', 'password123', 'Michelle Lee', 'mlee@company.com', 'lead', 'https://ui-avatars.com/api/?name=Michelle+Lee&background=36B37E&color=fff', '2026-12-22 13:50:12.121919');
INSERT INTO public.users VALUES (3, 'agarcia', 'password123', 'Alex Garcia', 'agarcia@company.com', 'executive', 'https://ui-avatars.com/api/?name=Alex+Garcia&background=253858&color=fff', '2026-12-22 13:50:12.122355');
SELECT pg_catalog.setval('public.activity_logs_id_seq', 3, true);
SELECT pg_catalog.setval('public.business_units_id_seq', 3, true);
SELECT pg_catalog.setval('public.comments_id_seq', 3, true);
SELECT pg_catalog.setval('public.custom_fields_id_seq', 1, false);
SELECT pg_catalog.setval('public.deal_tags_id_seq', 7, true);
SELECT pg_catalog.setval('public.deals_id_seq', 5, true);
SELECT pg_catalog.setval('public.resources_id_seq', 3, true);
SELECT pg_catalog.setval('public.tags_id_seq', 5, true);
SELECT pg_catalog.setval('public.users_id_seq', 3, true);
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.business_units
    ADD CONSTRAINT business_units_name_unique UNIQUE (name);
ALTER TABLE ONLY public.business_units
    ADD CONSTRAINT business_units_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.custom_fields
    ADD CONSTRAINT custom_fields_name_unique UNIQUE (name);
ALTER TABLE ONLY public.custom_fields
    ADD CONSTRAINT custom_fields_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.deal_tags
    ADD CONSTRAINT deal_tags_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.deals
    ADD CONSTRAINT deals_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_name_unique UNIQUE (name);
ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_unique UNIQUE (username);
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_deal_id_deals_id_fk FOREIGN KEY (deal_id) REFERENCES public.deals(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_deal_id_deals_id_fk FOREIGN KEY (deal_id) REFERENCES public.deals(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.deal_tags
    ADD CONSTRAINT deal_tags_deal_id_deals_id_fk FOREIGN KEY (deal_id) REFERENCES public.deals(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.deal_tags
    ADD CONSTRAINT deal_tags_tag_id_tags_id_fk FOREIGN KEY (tag_id) REFERENCES public.tags(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.deals
    ADD CONSTRAINT deals_business_unit_id_business_units_id_fk FOREIGN KEY (business_unit_id) REFERENCES public.business_units(id);
ALTER TABLE ONLY public.deals
    ADD CONSTRAINT deals_lead_owner_id_users_id_fk FOREIGN KEY (lead_owner_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_deal_id_deals_id_fk FOREIGN KEY (deal_id) REFERENCES public.deals(id) ON DELETE CASCADE;
INSERT INTO public.custom_fields VALUES (1, 'Strategic Fit', 'enum', true, '["High", "Low"]');
SELECT pg_catalog.setval('public.custom_fields_id_seq', 1, true);
