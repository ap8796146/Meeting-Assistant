---
name: check-unused-code
description: Use before declaring a Meeting Assistant change done — checks every new export, function, prop, component, endpoint or constant actually has a real caller, and flags anything speculative or unused.
---

Method for catching unused/speculative code before it ships, in this diff only — not a repo-wide sweep.

1. List every new top-level export/function/component/prop/constant/type/endpoint the diff introduces
   (`git diff` + untracked files from `git status --short`).
2. For each, `Grep` its identifier outside its own definition file (`backend/app`, `frontend/src`).
   Zero real callers → either it's dead (remove it) or it's wired somewhere not yet grepped correctly
   (find the caller and confirm) — never leave it unresolved.
3. Watch for the common misses here:
   - a new backend response field never added to the TS type / never read by a component;
   - a new `api.ts` function no hook/component calls;
   - a new endpoint in `main.py` with no `api.ts` function (fine only if the request says API-only);
   - a new `llm_stats.record` kind with no label in `frontend/src/constants/model.ts`;
   - a new constant/label map entry no component reads;
   - a new page component not added to `NAV_ITEMS` + `App.tsx`;
   - a new config setting in `config.py` nothing reads.
4. Do not flag something as dead just because it's new and only called once — one real caller is a real
   caller. The bar is *zero* callers, or a caller that never executes the new path.
5. Commented-out code left in the diff is dead code too.

Report each finding as: identifier, `path:line` of the definition, and either "wired at `path:line`" or
"no caller found — remove or wire in."
