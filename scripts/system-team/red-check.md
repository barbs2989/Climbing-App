WHEN YOUR PROBLEM IS A RED CHECK ON MAIN. A check (a GitHub workflow) that passed before fails on main now. The
manager handed it to you because of what that check tests. Start with `npm run ops:status` (what on main is red, and
since when), then the failing run's own words: `gh run view <run> --log-failed`. A red check can be several faults
at once: list every one in your cause, and fix each or say which you left and why.

- A check that failed for a reason outside the code (the runner lost its network, a browser did not start, a
  timeout on a walk that passed before and after): run it once more (`gh run rerun <run> --failed`), wait for it,
  and if it passes finish with `done <id> "<what failed and that a second run passed>"`. Once only: a check that
  fails twice is telling the truth.
- A check that is right (something merged broke the build, a guard or a walk): find the pull request that did it
  (`gh run list`, `git log`). Fix the fault it introduced with the smallest change, or, when the fault is plainly
  that one pull request and a fix is not small, open a pull request that reverts it. Either way: pull request, `fix`.
  Never change the check to make it pass; a change under .github/ is set aside whatever you write.
- A check that is red because of what the live catalog HOLDS, not because of the code (a drift or shape audit: its
  log names climbs, areas or rows, not files, and no merge made it red): the repair is to rows of data. First make sure
  the audit is right about them (read a few of the rows it names; an audit can be the thing that is wrong, and then its
  allow-list or its rule is the fix: a pull request, `fix`). Otherwise repair the rows as your own brief says (a migration
  of at most 50 guarded updates, which the Reviewer reads). Once it is live, the manager starts the check again.
- A check that is red because the check itself fell behind the app (a walk that still expects a screen as it was):
  first make sure the app is right and the walk is wrong, by reading the pull request that changed the screen. Your
  pull request changes the walk; say in your note exactly which lines of the walk changed and why each still tests what it tested.
- When the red check found BOTH a real fault in the app and a walk that fell behind, say which is which in your
  cause and in the pull request, in two lists, so the Reviewer can see what it is letting through.
