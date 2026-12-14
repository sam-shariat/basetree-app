# BaseTree Pro — visual multi-page websites

Research date: 14 December 2026. Decision document, not an implementation commitment. USD, before taxes. “Visual editor” here means a responsive page canvas with sections/components and optional edge-served publication.

## Recommendation

Use **Puck** for a BaseTree-native Pro builder if the priority is consumer-friendly sites with our React payment, agent, profile and on-chain components. Use **GrapesJS Studio SDK** if free-form HTML/CSS design is the defining product and a commercial editor license is acceptable. Run a small side-by-side prototype before committing. “More modern” matters less than whether we want constrained application components or a broad web-design canvas.

Puck’s MIT core is a React component that works with Next.js and accepts our own components/data. Its optional Cloud products are separate; several are early access. We would build our own website/project backend rather than assume the open-source editor supplies one. [Puck overview](https://puckeditor.com/docs/editor/overview).

## Shortlist

| Option | License / editor fee | Fit and missing work | Judgment for BaseTree |
|---|---|---|---|
| Puck core | MIT; no core license fee | React component editing, structured JSON, our own fields and renderer. We supply pages, routing, assets, revisions, publishing and billing. | Best default for reusable BaseTree features and typed agent operations. |
| GrapesJS Studio SDK | Public-domain usage requires an SDK license; free and commercial plans | Ready editor shell; multi-page projects and configurable storage/export. HTML/CSS output needs a separate bridge for live React/wallet widgets. | Strongest alternative for a Webflow-like canvas and faster editor-shell work. |
| GrapesJS core | Open-source BSD-3-Clause core; independently check plugins | Broad HTML/CSS framework with pages, styles, layers and assets. More UI assembly/polish than Studio. | Viable if avoiding SDK fees matters enough to fund more engineering. |
| Craft.js | MIT; no core license fee | React drag/drop and component primitives; we construct almost the entire editor interface. | More control, more work than needed for our first Pro release. |
| Webstudio | AGPL-3.0 repository; hosted service separate | Full visual website platform, API resources, export/self-hosting and agent/MCP direction. Integrating a platform is broader than embedding a component. | Evaluate as a separate hosting/platform strategy; review AGPL obligations for the intended distribution and changes. |

Sources: [Puck repository](https://github.com/puckeditor/puck), [Studio licensing](https://app.grapesjs.com/docs-sdk/overview/licenses), [Studio project storage/export](https://app.grapesjs.com/docs-sdk/configuration/projects), [GrapesJS repository](https://github.com/GrapesJS/grapesjs), [GrapesJS package metadata/license](https://raw.githubusercontent.com/GrapesJS/grapesjs/dev/packages/core/package.json), [GrapesJS pages](https://grapesjs.com/docs/modules/Pages.html), [Craft.js overview](https://craft.js.org/docs/overview), [Craft.js MIT license](https://github.com/prevwong/craft.js/blob/master/LICENSE), [Webstudio product](https://webstudio.is/), [Webstudio license](https://github.com/webstudio-is/webstudio/blob/main/LICENSE).

These are architectural judgments, not benchmarks. No packages installed or integration prototypes run for this research. Pin versions and check maintenance/React compatibility, accessibility and touch behavior during the prototype; stars alone do not establish suitability.

## GrapesJS Studio cost

Current monthly list prices:

| Plan | Base fee | Included editor sessions/month | Session overage | Branding |
|---|---:|---:|---:|---|
| Free | $0 | 1,000 | $50 / extra 1,000 | Studio branding |
| Startup | $200 | 20,000 | $20 / extra 1,000 | Custom branding |
| Business | $2,000 | 50,000 | $10 / extra 1,000 | Custom branding |

Startup includes two licensed domains; Business also advertises wildcard domains. These are editor-license allowances: confirm in writing how staging, previews, embedded editors and customer domains are counted. Do not model each published website as a paid editor domain without vendor confirmation. Storage/other overages are separate. [Official pricing](https://grapesjs.com/sdk/pricing).

Example: 500 paying creators × 10 editor sessions = 5,000 sessions/month. Startup’s $200 fee averages **$0.40/creator/month** before infrastructure. At 2,000 creators × 10 sessions, 20,000 sessions remain within Startup’s published allowance. For 30,000 sessions, Startup would be approximately $400/month from base fee plus ten $20 overage units, subject to feature/domain eligibility and the vendor’s session definition. These are illustrative workloads, not traffic forecasts. Public visitor page views are a different cost dimension.

## Proposed MVP

One website per profile, up to 10 pages, 3 polished templates, about 12–16 curated components: sections, grids, text, media, navigation, footer, links, FAQ, contact form, payment/donation, agent and profile card. Include responsive spacing/type presets, reusable header/footer, drafts/autosave, preview, publication/rollback, page titles/descriptions, sitemap and basic analytics. Agent changes are validated proposals with human review and undo.

Start on BaseTree-managed URLs. Add arbitrary custom domains after domain ownership, routing, certificates, abuse handling and support are designed. Exclude arbitrary JavaScript/packages, a general database/CMS, ecommerce checkout/catalog, memberships, collaboration and a plugin marketplace from MVP. Each materially expands scope; a full Webflow competitor is not a six-week project.

## Architecture and publication

- Versioned `WebsiteDocument` containing pages, stable component IDs, shared sections, tokens, asset references and SEO. Editor adapters consume this schema; retain the editor’s project JSON where required. HTML exports alone cannot reconstruct Studio projects losslessly.
- Owner-verified server draft storage with optimistic revision checks, bounded uploads, durable versions and atomic published pointers. Reuse scoped owner authorization; no secrets or private drafts in public agent endpoints.
- Store larger manifests/assets off-chain; optionally publish an IPFS manifest pointer through an explicitly confirmed resolver transaction. Do not silently put full site JSON into profile text records or change existing block semantics.
- Render public pages from the immutable published version. Cache by version/tenant/path; invalidate the pointer on publish. CDN/static/ISR delivery can serve most content near users; wallet reads and agent calls stay separate. Edge-hosted delivery does not require the editor or every provider SDK to run in an edge runtime.
- Reuse vetted React payment and agent components. All payments still use explicit wallet confirmation, checked token decimals and Base Builder attribution. Agent website operations use page/component IDs and revision-bound proposals, never arbitrary generated executable code.
- With HTML/CSS editors, isolate previews and published custom content on a separate origin with CSP/sandboxing. Any interactive widget bridge needs a narrowly typed message protocol and explicit wallet actions. Do not execute user HTML/scripts in the wallet-connected Studio origin.
- Contact forms require spam limits, safe delivery/storage and owner configuration. A form block is not a complete forms backend. Keep private submissions outside published manifests and agent knowledge.

## Engineering estimate

Our estimate for one experienced full-time React/Next engineer at 40 hours/week, reusing current authentication/payments, limited to the MVP above. Includes implementation, tests, mobile/accessibility work and integration hardening. No real-time collaboration or arbitrary code. SDK prototype is a gate, not evidence that production is already supported.

| Milestone | Work estimate |
|---|---:|
| Side-by-side Puck / Studio prototype, serialization and wallet-widget test | 3–5 days |
| Document model, authorization, project/page CRUD and revisions | 1–1.5 weeks |
| Editor integration, curated blocks, themes, responsive consumer UX | 2–3 weeks |
| Publication renderer, routing, SEO, assets, forms and rollback | 1.5–2 weeks |
| Agent operations, plan limits and billing integration | 1–1.5 weeks |
| Security, integration/browser QA, migration and release buffer | 1–2 weeks |

Allow **8–12 engineer-weeks (320–480 hours)** for a reliable initial launch. These overlapping ranges are a planning envelope, not summed fixed bids. A visual demo can take days; the website service is most of the work. GrapesJS Studio may save roughly 1–2 weeks of generic editor UI but spend some of that on custom interactive widgets and isolation. Craft.js or building the full editor shell from GrapesJS core may add roughly 2–4 weeks. Confirm with the prototype. Custom domains/CMS/team collaboration can add another 4–8+ weeks, depending on scope.

| Effective engineering rate | 320 hours | 480 hours |
|---|---:|---:|
| $50/hour | $16,000 | $24,000 |
| $100/hour | $32,000 | $48,000 |
| $150/hour | $48,000 | $72,000 |

These are human-equivalent budget estimates, not an agent invoice or an estimate of required AI token spend. AI assistance can shorten implementation, but provider contracts, product decisions, security and acceptance still need verification.

## Running-cost scenarios

Planning allowances, **not provider quotes**. Actual bills depend on traffic, asset bandwidth, image transformations, form/email volume, AI model choice and editor usage. Existing shared infrastructure may absorb some costs.

| Illustrative stage | Hosting, DB, assets, email, observability allowance/month | Puck core editor license | Studio Startup editor license |
|---|---:|---:|---:|
| Pilot: 100 sites, 50k total page views | $50–150 | $0 | $200 |
| Early product: 500 sites, 500k total page views | $150–500 | $0 | $200 if sessions/domain needs fit |

AI is additional: `paid turns × measured average provider cost`, plus bounded search/tool charges. For example, an assumed $0.01–$0.10/turn over 10,000 turns adds $100–$1,000/month; this assumption must be replaced with actual model/tool metering. Domain registration, transaction gas, support time, payment fees and taxes are additional. Reserve roughly 2–4 engineering days/month initially for maintenance/support rather than treating open source as zero operating cost.

A $15–25/month Pro tier is worth testing with limited sites/pages/assets/AI, with advanced domains/CMS as a higher tier. This is a pricing hypothesis, not a margin guarantee. At 100 customers × $19, gross revenue is $1,900/month; a $200 SDK fee consumes about 10.5% before infrastructure, AI, support and acquisition. At 500 customers it consumes about 2.1%. Validate demand and willingness to pay before committing to a broad editor.

## Decision gate

Prototype the same Home/About/Contact site in Puck and Studio, including a real BaseTree donation widget, agent proposal, mobile edit, saved-project round trip and publish/rollback. Score user task completion, renderer fidelity, accessibility, browser weight and ownership of data. Choose Puck unless the Studio canvas proves materially more valuable to target users. Research is complete; implementation is a separate task.
