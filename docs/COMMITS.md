# Commit rules

- Use the repository identity: `Ayodeji Adeyemi Oluwafemi <ayodejiadeyemi163-cmyk@users.noreply.github.com>`.
- No commit message carries a tool trailer, a co-author line or a generated-by line.
- Write a short subject in the imperative mood, then a body that says why.
- Never push to `main`. Work on `fixes`, then `launch-prep`.
- Never force-push and never rewrite a commit that is already on the remote.

Check the last commits with:

```bash
git log -3 --format='%h %an <%ae>%s'
git log --format=%B -20 | grep -iE 'codebuff|generated with|co-authored' || echo "no trailers"
```
