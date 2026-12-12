# BlendIQ: Sound like yourself again

**Claude Community × Tavily Build Day · Track 2: Main Street**

## The problem

Every coffee shop on the block says it is "passionate about great coffee." Every bakery is "made with love." Small business owners write their websites from the same templates, the same AI prompts and the same competitor sites. The result: customers can't tell them apart, and the things that actually make a shop special (the owner's name, the year they opened, the street they're on) get buried under lines anyone could have written.

Owners can't see this. They don't read their competitors' sites side by side, and nobody tells them "this sentence is word for word what the place two blocks away says."

## What BlendIQ does

A local business owner enters their website, business type and neighborhood. In under a minute BlendIQ:

1. **Finds** the 5 nearest direct competitors and reads their websites (Tavily).
2. **Shows** every line on the owner's site that says the same thing as a competitor, quote next to quote, each linked to the real page.
3. **Scores** how generic the site sounds: a 0-100 sameness score.
4. **Rewrites** each shared line using only facts from the owner's own site, in the owner's own voice (Claude).

Then it turns that into a weekly plan: priorities to fix, a content calendar, and copy-ready rewrites.

## Example (sample run, fictional businesses)

> **40 / 100**: 4 of your 10 sentences match a competitor.
>
> **You:** "We are passionate about serving the best coffee in Austin."
> **Bluebonnet Bean Co.:** "We're passionate about bringing Austin the best cup of coffee."
>
> **Rewrite:** "Rosa has been pulling shots on Manor Road since 2014, and she still tastes every batch before it hits the bar."
> *Fact used: owner Rosa has run the Manor Road shop since 2014. Source: the owner's own site.*

## Why you can trust it

Most AI marketing tools make things up. BlendIQ is built so it can't.

- **Every quote is real.** A match only appears if both quotes are found, word for word, in the actual page text. Code checks this, not the AI.
- **Every rewrite cites a fact** from the owner's own site, with the source link.
- **The score is math, not a vibe.** It's the percentage of the owner's sentences with a verified match.
- **The owner's rules are enforced.** "Never say *artisanal*." "Always mention *since 2014*." Pass/fail badges on each rewrite.

## Who it's for

Independent Main Street businesses (cafés, bakeries, salons, boutiques, gyms) that can't afford a marketing agency but compete on what makes them local and personal.

## Why Claude × Tavily

- **Tavily** does what an owner never has time for: search the neighborhood, separate real competitors from Yelp pages and "best of" lists, and read every site in one batch.
- **Claude** does what takes a copywriter hours: compare hundreds of sentences for shared meaning, then write new lines that sound like the owner.
- **Plain code** sits between them and decides what's true.

## What's next

- **Compliance center:** the permits and licenses a business needs, each cited from City of Austin and Texas state sources.
- **Community partnerships:** nearby events and collaborations.
- **Scheduled re-checks:** alerts when a competitor starts sounding like you.

## Team

| Role | Owns |
|---|---|
| P1 · Tavily | Find and read competitors |
| P2 · Analyzer | Compare, verify, score, rewrite |
| P3 · Frontend | Onboarding and dashboard |
| P4 · Integrator | API, contract, demo |
