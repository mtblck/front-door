# Front Door's site

The three pages at [mattblack.space/skills/front-door/](https://mattblack.space/skills/front-door/). The version it shows comes from `../.claude-plugin/plugin.json`; the words about the skills are in `src/data.js`, so change them there when a skill changes.

What it shares with the other skill sites (build, theme, menus, browser checks) is [site-kit](https://github.com/mtblck/site-kit), pinned to a commit in `package.json`.

```
npm install
npm run dev
npm run build     # lint, build and check, into dist/skills/front-door/
npm run verify    # the shared browser checks; CHROME_PATH uses an installed Chrome
npm run fonts     # after changing a font package
```

A merge to `main` deploys it as its own Vercel project, with `site/` as the root directory. The portfolio at mattblack.space sends `/skills/front-door/` to that project, and the project's own address redirects there. On a preview deployment, open `/skills/front-door/`: its bare address goes to the live site.
