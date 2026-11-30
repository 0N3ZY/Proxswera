<h1 align="center">Proxswera</h1>
<div align="center">
  <img src="assets/scramjet.png" height="200" />
</div>

<div align="center">
  <a href="https://www.npmjs.com/package/@stringshot/proxswera"><img src="https://img.shields.io/npm/v/@stringshot/proxswera.svg?maxAge=3600" alt="npm version" /></a>
  <img src="https://img.shields.io/github/issues/0N3ZY/Proxswera?style=flat&color=orange" />
  <img src="https://img.shields.io/github/stars/0N3ZY/Proxswera?style=flat&color=orange" />
</div>

---

Proxswera is an open-source browser and web proxy built upon Scramjet, designed to help users access the open web in environments affected by internet censorship and network restrictions.<br><br>
Proxswera builds on Scramjet's interception, rewriting, and sandboxing techniques, with development maintained through human contributions. Autonomous maintenance tooling is being developed separately and is not required for the proxy runtime.<br><br>

<div align="center">
 <a href="https://github.com/MercuryWorkshop/scramjet/wiki">Documentation</a> | <a href="https://scramjet.mercurywork.shop">Playground</a> | <a href="https://discord.gg/tmApqGqfX2">Discord</a>
</div>

## Supported Sites

Some of the popular websites that Proxswera supports include:

- [Google](https://google.com)
- [Youtube](https://youtube.com)
- [Instagram](https://instagram.com)
- [ChatGPT](https://chatgpt.com)
- [Reddit](https://reddit.com)
- [Twitter](https://twitter.com)
- [Discord](https://discord.com)
- [Spotify](https://spotify.com)
- [GeForce NOW](https://play.geforcenow.com/)
- [now.gg](https://now.gg)

## Development

### Dependencies

- Recent versions of `node.js` and `pnpm`
- `rustup`
- `wasm-bindgen`
- [Binaryen's `wasm-opt`](https://github.com/WebAssembly/binaryen)
- [this `wasm-snip` fork](https://github.com/r58Playz/wasm-snip)

#### Building

- Clone the repository with `git clone --recursive https://github.com/0N3ZY/Proxswera`
- Install the dependencies with `pnpm i`
- Change directories with `cd packages/core`
- Build the rewriter with `pnpm rewriter:build`
- Build Scramjet with `pnpm build`

### Running Proxswera Locally

You can run the Proxswera dev server when running this command at the root

```sh
pnpm dev
```

The demo page for Proxswera should now be running at <http://localhost:4141> and should rebuild upon a file being changed (excluding the rewriter).
