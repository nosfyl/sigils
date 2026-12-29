# %sigil-maker

Make sigils for any Urbit ship, with parts you can cut clean through and your own background behind them.

![A sigil with its shapes cut through to a picture](docs/window.png)

- **Any ship:** galaxies, stars and planets match the usual sigil. Moons stack their own word on their planet's sigil, and comets get a 4×4 grid.
- **Three parts:** shapes, lines and plate each have a colour and an opacity. At 0 a part is a real hole.
- **Background:** nothing (transparent), a colour, a fade, or your own picture: choose, drop or paste one, then move, zoom, blur or darken it.
- **Canvas:** square, wide or tall, with corners up to a full circle.
- **Export:** PNG up to 4096 px, SVG, or copy.
- **Saved designs** are kept on your ship, picture included. Pictures are scaled to 2400 px at most.

## Development

`./dev.sh <pier-dir> <tmux-session>` copies `desk/` into a mounted `%sigil-maker` desk and commits it. The first time, run `|new-desk %sigil-maker`, `|mount %sigil-maker`, then `|install our %sigil-maker`.

`desk/web/draw.js` turns a design into SVG or a canvas, `app.js` is the page, and `app/sigil-maker.hoon` serves it and stores designs.

## License

MIT. Symbols are from [@urbit/sigil-js](https://github.com/urbit/sigil-js) (MIT). Fonts are SIL OFL.
