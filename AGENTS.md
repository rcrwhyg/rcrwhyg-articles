# Repository Rules

## Iron Rules

1. Never run `git add`, `git commit`, or `git push` without the user's explicit approval in the current turn.
2. Every article remains a draft until the user personally reviews it and explicitly approves finalization.
3. After editing an article, leave the changes unstaged and report exactly what changed.
4. Do not treat a successful build, test, or content review as approval to commit.
5. If the user later asks for a commit or push, limit the operation to the files and scope the user explicitly approved.

## AI Collaboration

Before researching, drafting, or editing any article, read and follow
`content/meta/ai-collaboration.md` and
`content/meta/human-writing-style.md`.

Also read and follow
`content/meta/article-production-workflow.md` for the complete production,
verification, and publishing process.

The AI collaboration rules are mandatory references:

- The author owns final facts, citations, code, and publication decisions.
- Never fabricate sources, claims, commands, examples, or test results.
- Prefer primary sources and record version and access date.
- Never send secrets, private data, or confidential material to public AI systems.
- Disclose substantive AI assistance according to the article and publication policy.
- Keep article changes unstaged until the user explicitly approves them.

The human writing rules are also mandatory:

- Write like a specific engineer explaining a real problem, not a generic content template.
- Remove throat-clearing, empty transitions, forced triads, and unsupported superlatives.
- Preserve the author's judgment, preferences, limitations, and natural rhythm.
- Never invent personal experience or emotion to make an article sound more human.

## Article Examples

- Runnable examples must be maintained under `examples/`.
- Articles must include enough code and actual output for the explanation to stand on its own.
- Negative examples belong under `examples/errors/` and must actually fail to compile.
- Maintain `examples/manifest.json` as the source for the website's code companion page.
- Article links should point to the site-hosted examples page, not a private repository.
- Prefer readable prose and focused snippets over dumping every source file into the article.

