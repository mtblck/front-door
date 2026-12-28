/** What site-kit needs to know about this site. Its pages are listed in src/pages.json. */
export default {
  slug: 'front-door',
  title: 'Front Door',
  repo: 'mtblck/front-door',
  description:
    'A Claude Code plugin for everything a visitor sees before they clone a repo: it writes, reviews and grades the README from what 49 widely used projects do, makes its hero image and feature loops, and checks the About text, topics, releases and community files against it.',
  stars: { min: 10 },
  fonts: [
    { pkg: '@fontsource-variable/nunito', css: 'wght.css' },
    { pkg: '@fontsource/jetbrains-mono', css: '500.css' },
  ],
}
