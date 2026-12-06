<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo-dark.svg">
    <img alt="Widget" src="logo.svg" height="64">
  </picture>
</h1>

<p align="center">A command-line JSON formatter that keeps comments.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/widget"><img src="https://img.shields.io/npm/v/widget" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/acme/widget" alt="License: MIT"></a>
</p>

## Quick start

```bash
npm install -g widget
```

See [the guide](docs/guide.md) and [Limits](#limits).

## Limits

- Files over 2 GB are streamed, not formatted in place.

## License

MIT

Call `fmt[opts](input)` to format a string in code.

<img src="../assets/demo.webp" alt="Demo on the assets branch"> Download [a release](../../releases).
