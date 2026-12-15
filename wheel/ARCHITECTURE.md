# Roulette builder: architecture review and what must remain true

Senior-engineer review of `wheel/src`, run read-only on 2026-12-15 at Triston's request. Nothing in the code was changed by the review.
Read this before any structural change. The "What must remain true" list is the contract every change keeps; the "Suggested order of work" is the plan, and Triston picks which steps run and when.
Standing rule: when a step below ships, mark it done here with the date, and move any invariant it makes testable from "aspirational" to the test that now enforces it.

