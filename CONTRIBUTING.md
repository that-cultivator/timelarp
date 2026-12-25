# Team workflow

`main` is the working build. It is protected so nobody — including admins — can push to it directly or merge a broken pull request.

## Before every change

1. Start from the latest `main` and create a branch with a short name:
   ```bash
   git switch main
   git pull
   git switch -c feat/short-description
   ```
   Use `feat/...` for new features, `fix/...` for bug fixes, and `chore/...` for maintenance.

2. Make the change locally. Run the checks before opening the pull request:
   ```bash
   npm run typecheck
   npm run build
   ```

3. Commit and push the branch:
   ```bash
   git add <files>
   git commit -m "Describe the change"
   git push -u origin feat/short-description
   ```

4. Open a pull request into `main`:
   ```bash
   gh pr create --fill --base main
   ```
   Fill in the pull request template, attach screenshots for visual changes, and mention the relevant teammates with `@username` when you need their input.

## Review and merge

- **CODEOWNERS** automatically requests review from the other two team members.
- **CI** runs `verify` on every pull request: typecheck plus production build.
- A pull request can only merge when:
  - `verify` is green,
  - at least one teammate has approved,
  - every review comment has been resolved, and
  - the branch is up to date with `main`.
- Use **Squash and merge** after approval and delete the branch.

## Where the team sees everything

- **Comments:** pull request **Conversation** for general comments and inline **Files changed** comments for specific lines.
- **Review status:** the **Reviewers** section shows who was requested, who approved, and who requested changes.
- **Build status:** the **Checks** section at the bottom of every pull request shows whether `verify` passed or failed. Click **Details** for the full log.
- **Notifications:** requested reviewers and participants get GitHub notifications for new comments, reviews, and failing checks. Everyone should have the repo set to **Watching → All Activity** so nothing is missed.

## For unfinished or large work

- Open a **Draft pull request** early so the team can follow progress and comment before the code is finished.
- Keep pull requests focused. Split large features into smaller pull requests that can be reviewed and merged one at a time.
- Never commit directly to `main`, force-push over shared branches, or merge with a red check.

## If `main` protection has to be changed

Only organization owners can change the protection rules, and that is intentional. Do not disable the rules to rush a change — fix the branch instead.
