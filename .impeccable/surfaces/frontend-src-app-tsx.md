---
version: 1
slug: "frontend-src-app-tsx"
primary_target: "frontend/src/App.tsx"
related_targets: ["frontend/src/index.css"]
---

# BlendIQ workspace (all app pages)

Scope: the whole React workspace (onboarding, Overview, every feature page). Mode: Operate.
Audience: independent Austin shop owners on a laptop after close. Task: leave each visit with one concrete next action backed by linked sources.
Constraints: keep the current layout, pages and routing. Never name Claude or Tavily in the UI. Not corporate SaaS, not trendy startup, not cute, not cold and generic.

## Direction contract

THESIS: Sameness made visible. The owner and each competitor is a named paint chip; how much they share shows as chips standing close. Refuses the gray card dashboard with one blue accent.
OWN-WORLD: Matte swatch-card stock (#fbfaf7) under slate ink (#22323a). The owner's chip is deep teal (#2f6f6a): it paints the sidebar and every primary action. Competitors take muted paint chips (terracotta, ochre, slate blue, plum, sage), one colour each, held on every page. Chip colour lives only inside chips and swatches; text stays ink. Schibsted Grotesk, rank by weight and case, tabular numerals.
STORY: The owner sees how close their words sit to each neighbour, which lines to fix first, and acts on a rewrite.
FIRST VIEWPORT: Teal rail left. Topbar with shop name. Finding headline left at 2.25rem/800 with lead and a teal primary button; right, the chip strip: owner chip then one chip per competitor with its shared-line count. Below, the task list (each task carries its competitor's swatch) beside the run facts.
FORM: Paint Chip Cards, position 3 on the re-rolled grounded list, seed:5dcc92acbc273f13. User steer: typography must feel designed into the world, not added on top.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
