# NOVARA Intelligent — Customer Discovery Protocol

- **Status:** PROPOSED research instrument; not an approved target-market decision or release gate.
- **Date:** 2026-12-15
- **Related proposal:** [PROD-0001 — Proposed First Vertical Slice](../product/0001-intelligent-first-vertical-slice.md)
- **Decision authority:** Bhigfhavee retains final approval of product direction and scope.
- **Purpose:** Test whether a specific user group has a frequent, consequential and underserved job involving research-backed deliverables before NOVARA commits to implementation or paid infrastructure.

## 1. Research question

Does a clearly identifiable group repeatedly need to turn information from multiple sources into a reliable deliverable, and do current tools leave a material problem that NOVARA could solve better?

This is not a survey of whether people like AI, nor a test of whether a proposed feature sounds attractive. The unit of investigation is a recent, real workflow and its outcome.

## 2. Candidate cohorts — discovery only

Recruit across several candidate groups without presuming any is the target market:

- Students or academic researchers who prepare evidence-based assignments, literature reviews or research summaries.
- Independent professionals or consultants who prepare client-facing briefs, proposals or decision documents.
- Business operators or analysts who prepare internal research, market assessments or operational recommendations.
- Creators or specialist writers who prepare fact-checked, source-backed content.

These cohorts are starting points for comparison, not an exhaustive segmentation and not approved customer categories. Avoid mixing materially different jobs into one segment merely to increase interview totals.

## 3. Sampling plan

Proposed first discovery round:

- Conduct 12–15 problem interviews across at least three candidate cohorts.
- Aim for 4–5 interviews per cohort where recruitment permits.
- Prioritise people who personally completed the relevant workflow recently (preferably within the last 30 days).
- Include both frequent and occasional users; record frequency rather than screening out inconvenient cases.
- Do not count friends' opinions, hypothetical responses or people who have not performed the job as evidence of demand.
- Continue targeted interviews if a promising pattern appears but the evidence is inconsistent or the job varies substantially within the cohort.

This is qualitative discovery, not a statistically representative market survey. The sample size is a practical first pass, not proof of product-market fit.

## 4. Interview protocol

### Opening

Explain that the discussion is about how the participant currently works. Do not pitch NOVARA or describe the proposed solution before understanding the workflow.

### Core questions

1. Tell me about the most recent time you had to produce a research-backed [deliverable relevant to the participant].
2. What triggered the work, and what decision or outcome depended on it?
3. Walk me through what you actually did, from the initial question to the finished deliverable.
4. Which tools, websites, people and documents did you use? In what order?
5. Where did you spend the most time? What caused delays or rework?
6. How did you decide whether a source was trustworthy and whether a claim was adequately supported?
7. Tell me about a time a source was missing, contradictory, outdated or misleading. What happened?
8. How did you move findings into the final document or handoff? What information was lost?
9. How often have you done this in the last month or quarter?
10. What is the consequence when the process is slow or wrong: time, money, reputation, compliance, decision quality or something else?
11. What have you already tried to improve the process? Why did you keep, reject or stop using those tools?
12. Does your current workflow involve confidential, personal, client, institutional or regulated information? What restrictions govern its use?
13. Have you paid for tools, research services or assistance for this task? If so, what did you pay for and what budget or approval process applied?
14. If you could change one part of the current workflow, what would it be and why?

### Evidence probes

Ask for concrete examples where appropriate:

- A redacted copy or outline of a recent deliverable.
- A walkthrough of the actual tool sequence.
- An example of a citation or source-verification problem.
- Approximate time spent, number of sources and revision cycles.
- Existing subscriptions, procurement constraints or manual workarounds.

Do not request confidential records or personal data. Participants must be free to decline sharing artifacts. Obtain permission before recording interviews or retaining notes that could identify them.

### Avoid leading questions

Do not ask:
- "Would you use an AI research assistant?"
- "Would citations make this easier?"
- "Would you pay for NOVARA?"
- "Do you think this is a good idea?"

If a concept test is conducted after the behavioural interview, label it separately from evidence of existing behaviour. Stated intent is weaker evidence than repeated use, a costly workaround, budget allocation or a concrete commitment to a pilot.

## 5. Interview record template

Create one record per participant. Use a participant code, not a full name, in the research log.

| Field | Record |
|---|---|
| Participant code | |
| Candidate cohort / role | |
| Relevant job / deliverable | |
| Date of most recent example | |
| Frequency in last 30 / 90 days | |
| Trigger and desired outcome | |
| Current tools and workflow | |
| Main friction / failure point | |
| Time, cost or risk consequence | |
| Existing workaround | |
| Current spend / budget evidence | |
| Source verification method | |
| Data sensitivity / policy constraints | |
| Verbatim evidence (anonymised) | |
| Disconfirming evidence | |
| Researcher confidence and caveats | |
| Follow-up / artifact permission | |

Separate direct observations and participant statements from researcher interpretation. Preserve contradictory evidence rather than smoothing it into a positive summary.

## 6. Cross-interview synthesis

For each candidate cohort, compare:

- Job consistency: are participants solving substantially the same job?
- Recurrence: how often does the job occur?
- Consequence: what measurable cost or risk follows from the current problem?
- Workaround strength: are existing tools adequate, or are people combining tools and manual steps?
- Evidence burden: do users need claim-level source traceability, or is a simple list of links enough?
- Workflow breakage: where exactly does the handoff from research to deliverable fail?
- Adoption friction: what data, security, procurement, accessibility or integration constraints block a new tool?
- Commercial signal: is there current spend, an identifiable budget owner, or another credible payment path?
- Competitive gap: which existing product was tried, for which job, and what specific failure remains?

Do not infer demand from the number of feature requests. A recurring, consequential problem with a weak workaround is stronger evidence than broad enthusiasm for an attractive interface.

## 7. Directional evidence rubric

Use this rubric to compare cohorts. Scores are a synthesis aid, not an automated decision.

| Dimension | 0 — Weak / absent | 1 — Mixed | 2 — Strong |
|---|---|---|---|
| Recurrence | Rare or hypothetical | Occasional / uneven | Repeated recent examples |
| Consequence | Little observable impact | Some inconvenience or rework | Material time, cost, risk or outcome impact |
| Workaround gap | Current tools solve it adequately | Workarounds are cumbersome for some | Persistent failure despite active workarounds |
| Evidence need | Sources are incidental | Sources matter in some cases | Traceability is essential to the deliverable |
| Workflow coherence | Jobs differ substantially | Partial common workflow | Consistent end-to-end job across participants |
| Commercial signal | No spend or budget evidence | Adjacent spend / unclear buyer | Existing spend or credible budget owner and buying path |

For every score, cite the interview record or observed artifact that supports it. A score without evidence should be marked unknown, not guessed.

### Directional interpretation

- **Promising:** a coherent cohort shows repeated recent behaviour, material consequences, an unsatisfactory workaround and a specific unmet need that incumbents do not adequately address.
- **Inconclusive:** the pain is real but infrequent, the cohort is heterogeneous, or the competitive gap is unclear. Narrow the segment or job and run another discovery round.
- **Reject or reframe:** existing tools adequately solve the job, the problem is low-consequence, users do not repeat it, or security/procurement constraints make the proposed workflow impractical.

Do not use a total score alone to select a market. One severe privacy, legal, access or procurement barrier can outweigh otherwise positive evidence.

## 8. Prototype test — only after a problem pattern emerges

Use a manually operated or clickable prototype before building backend infrastructure. Test one narrow workflow:

1. Enter a real but non-confidential research question.
2. Review a small set of candidate sources.
3. Identify which sources support which claims.
4. Produce a structured brief.
5. Inspect uncertainty, conflicting evidence and unsupported claims.
6. Save and revisit the result.

Observe whether participants can complete the job, where they hesitate, what they verify, what they reject and whether the output fits their actual downstream workflow. Do not simulate capabilities in a way that misleads participants about automation, source verification or data handling.

A prototype result is usability evidence, not proof of retention, willingness to pay or production feasibility.

## 9. Decision gate and required outputs

Before recommending implementation, produce:

- A selected primary cohort and narrowly defined job-to-be-done, or an explicit conclusion that no cohort is sufficiently supported.
- An anonymised evidence summary with representative positive and negative cases.
- A current-workflow map and quantified pain estimates where participants can substantiate them.
- A competitor/workaround comparison tied to the exact job and observed failure, not a generic feature checklist.
- A privacy, security, procurement and data-handling constraint summary.
- Prototype findings and unresolved usability questions.
- A revised scope recommendation, including what should be excluded.
- A clear recommendation: proceed to architecture validation, run another discovery round, reframe the hypothesis or stop.

Bhigfhavee must approve the target segment, product direction and implementation scope before product backend work or paid provider commitments are authorised.

## 10. Red-team review

| Severity | Risk | Mitigation |
|---|---|---|
| HIGH | Convenience samples and friendly participants create false demand signals. | Recruit outside the immediate project circle; record recruitment source and disconfirming evidence. |
| HIGH | Participants praise a concept but do not have a recurring or costly problem. | Anchor interviews in recent behaviour, artifacts, workarounds and consequences. |
| HIGH | A broad cohort masks several incompatible jobs and buyers. | Analyse each cohort separately; narrow the segment before designing the MVP. |
| HIGH | Competitor claims are based on feature pages rather than actual workflow testing. | Test relevant incumbent workflows directly where possible and record plan/region limitations. |
| HIGH | Research artifacts expose confidential or personal information. | Minimise collection, anonymise records, obtain consent and avoid storing sensitive source materials. |
| MEDIUM | Small qualitative samples are mistaken for market-size evidence. | State limitations; follow with broader quantitative research only after the job is clear. |
| MEDIUM | Prototype facilitation causes participants to overstate usability. | Use neutral tasks, observe unprompted behaviour and record researcher assistance. |
| MEDIUM | A payment question produces unreliable hypothetical willingness-to-pay. | Prioritise current spend, buyer identity, procurement process and concrete pilot commitments. |
| LOW | The interview guide becomes too long and encourages shallow answers. | Prioritise the recent-workflow narrative; use probes selectively. |

**Strongest argument against the current hypothesis:** the research-to-deliverable workflow may already be adequately served by combinations of general AI assistants, specialist research tools and office software. If interviews cannot isolate a frequent and consequential failure, NOVARA should not build a new product merely because the workflow can be assembled technically.

## 11. Status

This protocol is a proposed research instrument. No interviews, customer validation, prototype tests, target-segment selection or willingness-to-pay validation are claimed by this document. Record findings in separate dated research records and revise the product proposal only when evidence justifies it.
