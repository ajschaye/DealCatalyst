// Saved AI responses for the five sample deals, by deal id. The companies are made up.
export const SAMPLE_AI_TEXT: Record<number, { summary: string; report: string }> = {
  1: {
    summary:
      "Acme Health Systems is a $250,000 partnership to put our platform into its hospital network. The first phase covers 5 hospitals, and the agreement could grow to all 23 facilities. Terms are close to final, with data security the main point still open with legal. If the first phase goes well, this becomes a reference customer in healthcare. We recommend closing on the 5-hospital scope and agreeing the conditions for expansion now.",
    report: `## 1. Executive Summary

Acme Health Systems wants to run our platform across its hospital network, starting with 5 of its 23 facilities. The $250,000 partnership is in negotiation. The opportunity is attractive because the first phase is small enough to manage, and the path to a larger contract is clear.

## 2. Company Overview

Acme Health Systems runs a network of 23 hospitals and care facilities. Its technology decisions are made centrally, but each hospital runs its own day-to-day operations. A rollout therefore needs both a central sponsor and local support.

## 3. Market Analysis

- Hospital groups are replacing separate systems with shared platforms.
- Buyers expect a working pilot before they sign a network-wide contract.
- Data security and patient privacy reviews often set the pace of a deal.

## 4. Competitive Landscape

Acme's alternatives are large health record vendors, specialist healthcare tools and its own IT team. The large vendors have existing relationships but move slowly. Our advantage is a faster first deployment and one platform for every site.

## 5. Strategic Fit Assessment

The deal suits Enterprise Solutions. It brings a multi-site customer, a healthcare reference and a repeatable rollout plan. The Chief Technology Officer is already interested in the integration options.

## 6. Risk Analysis

| Risk | Level | How to reduce it |
| --- | --- | --- |
| Data security questions delay signing | High | Answer legal's questions in one joint session |
| Hospitals adopt at different speeds | Medium | Name a local lead at each site |
| Expansion is assumed, not agreed | Medium | Write the expansion terms into this contract |

## 7. Recommendation

**Go ahead with the 5-hospital phase.** Settle the security questions first, agree how success will be measured, and set a date to decide on the other 18 facilities.`,
  },
  2: {
    summary:
      "TechStart Innovation is an early-stage company building an AI-driven analytics platform, and we are considering $150,000 of its Series A round. Its approach to predictive analytics is new, but it has not yet been tested with us. The first meeting is next week, so this deal is still in discovery. The main questions are product maturity, customer traction and what rights the investment brings. We recommend taking the meeting and asking for a technical review before discussing terms.",
    report: `## 1. Executive Summary

TechStart Innovation is raising a Series A round for its predictive analytics platform. A $150,000 investment would give Growth & Startups an early position in a promising product. The deal is at the discovery stage, and most of the facts still need checking.

## 2. Company Overview

TechStart is a young software company. Its product uses AI to find patterns in business data and predict what happens next. David Wilson is our contact, and the first meeting is next week.

## 3. Market Analysis

- Companies want forecasts inside the tools they already use, not in another dashboard.
- General AI models have made basic analytics easier to build, so a new company needs something that is hard to copy.
- Buyers now ask how a prediction was made before they trust it.

## 4. Competitive Landscape

TechStart competes with established analytics suites, cloud providers' own tools and other startups. Its new modelling approach could set it apart. We need proof that customers notice the difference.

## 5. Strategic Fit Assessment

The investment matches the unit's focus on early-stage technology. It could also give our own products better forecasting, if the agreement includes a commercial partnership.

## 6. Risk Analysis

- **Product risk:** the technology may not work as well on customers' real data.
- **Funding risk:** the company will need more money after this round.
- **People risk:** a small team depends heavily on its founders.

## 7. Recommendation

**Continue, but don't commit yet.** Use the first meeting to see the product working. Then ask for customer references, a technical review and the full terms of the round.`,
  },
  3: {
    summary:
      "Global Logistics Corp is a proposed $500,000 joint venture to improve supply chain planning, and the largest open deal in the pipeline. The company wants to use our technology on its international shipping routes. It received our first proposal last week, and its executive team visits next month for a demo. Ownership, data sharing and who pays for what still need to be agreed. We recommend building the demo around one real shipping route and using the visit to settle the venture's structure.",
    report: `## 1. Executive Summary

Global Logistics Corp and Strategic Partnerships are discussing a $500,000 joint venture to optimize international shipping routes. The first proposal has been presented, and the company's executives visit next month. This is a high-value deal with a more complex structure than a normal sale.

## 2. Company Overview

Global Logistics Corp moves goods across several regions and manages a wide network of carriers and ports. Small improvements in route planning affect a large volume of shipments. Robert Chen is our main contact.

## 3. Market Analysis

- Shippers want earlier warnings of delays and quick alternatives.
- Fuel costs and emissions reporting make efficient routes more valuable.
- Planning data is spread across carriers, ports and customs systems, so integration takes real effort.

## 4. Competitive Landscape

The alternatives are transport management suites, freight marketplaces and consultants. Most sell a finished tool. A joint venture offers something different: a product shaped by a working logistics network.

## 5. Strategic Fit Assessment

We bring the technology, and Global Logistics Corp brings routes, data and industry knowledge. The result could be sold to other logistics companies, which makes the venture more useful than a single contract.

## 6. Risk Analysis

1. **Unclear ownership.** Agree who owns the product and the data before any work starts.
2. **Slow decisions.** Two companies need to approve each step, so name one lead on each side.
3. **Changing trade rules.** Design for routes that can change at short notice.

## 7. Recommendation

**Move forward to the executive visit.** Show the technology on one real route, and bring a one-page outline of ownership, funding and exit terms.`,
  },
  4: {
    summary:
      "MediTech Solutions is a $350,000 partnership to connect its medical devices with our platform. The deal is in due diligence, and early technical tests are positive. It would extend what we offer healthcare customers without building hardware ourselves. The open questions are regulatory duties, long-term device support and who is responsible when data is wrong. We recommend finishing the integration tests and a regulatory review before agreeing the final terms.",
    report: `## 1. Executive Summary

MediTech Solutions makes medical devices that could send data straight to our platform. The $350,000 partnership is in due diligence, with technical teams testing the integration. Early results are positive, so the remaining work is mostly about compliance and support.

## 2. Company Overview

MediTech designs connected devices for hospitals and clinics. Its customers need device data in the systems their staff already use. Karen Patel leads the conversation on their side.

## 3. Market Analysis

- Hospitals prefer devices that connect without custom work.
- Remote monitoring is increasing the amount of device data that care teams receive.
- Regulators pay close attention to software that affects care decisions.

## 4. Competitive Landscape

Large device makers offer closed systems that work best with their own products. Independent integration vendors connect many devices but add another supplier. A direct link between MediTech and our platform is simpler for the customer.

## 5. Strategic Fit Assessment

The partnership strengthens our healthcare offer and suits Enterprise Solutions' existing customers. It also creates an integration that we could reuse with other device makers.

## 6. Risk Analysis

- **Regulatory:** confirm which company is responsible for each approval.
- **Data quality:** a faulty reading could reach a clinician, so define checks and alerts.
- **Support:** devices stay in use for years, and the integration must be maintained for as long.

## 7. Recommendation

**Complete due diligence, then proceed.** Finish testing with two device types, get a regulatory opinion, and add a support agreement with clear response times.`,
  },
  5: {
    summary:
      "InnovateCo is a closed $75,000 seed investment in a company developing a consumer app. The agreement was signed last month, and the initial funding has been paid. The work now is to follow progress, not to negotiate. Regular check-ins should track the launch date, early user retention and how long the money will last. We recommend agreeing three or four milestones now, so a later funding decision rests on evidence.",
    report: `## 1. Executive Summary

InnovateCo received $75,000 of seed funding to develop a consumer app. The deal is closed and the first payment has been made. This report looks at what to watch after the investment.

## 2. Company Overview

InnovateCo is a small team at the start of its product's life. It has an idea, early designs and the money to build a first version. Lisa Wong is our contact for the regular check-ins.

## 3. Market Analysis

- Consumer apps are cheap to launch but expensive to grow.
- People try many apps and keep few, so retention matters more than downloads.
- App store rules and advertising costs can change a business plan quickly.

## 4. Competitive Landscape

New consumer apps compete for attention with every other app on the phone, not only with similar products. InnovateCo needs a clear first audience and a reason for people to come back each week.

## 5. Strategic Fit Assessment

The investment is small and gives Growth & Startups a view of consumer behaviour that our other deals don't. The learning may be worth as much as the financial return.

## 6. Risk Analysis

| Risk | Early sign | Response |
| --- | --- | --- |
| Launch slips | Missed design or test dates | Reduce the first version |
| Users don't stay | Few people return after a week | Interview users before adding features |
| Money runs out | Less than six months of funding left | Start the next funding discussion early |

## 7. Recommendation

**Keep the investment and track milestones.** Agree dates for a test version, a public launch and a first retention target. Decide on further funding when the results are in.`,
  },
};
