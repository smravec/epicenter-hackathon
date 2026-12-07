# Agent instructions — epicenter-hackathon

Several people and agents work here at once. Each session gets its own worktree.

1. Start from the latest `main`: `git pull origin main`.
2. Create your worktree: `git worktree add ../.worktrees/epicenter-hackathon/<name> -b wt/<name> main`
3. Make all edits there, never in the main checkout. Commit as you go.
4. When it works: in your worktree `git merge main`, fix conflicts, check it still runs.
5. Then from the main checkout: `git merge --ff-only wt/<name>`, `git push origin main`, and `git worktree remove` + `git branch -d wt/<name>`.

Never force-push `main`, never commit secrets, and never discard someone else's changes.
