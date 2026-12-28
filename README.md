# sakhajeh.github.io

Personal website of Salman Khajeh, published at <https://sakhajeh.github.io>.

It is plain HTML, CSS and JavaScript with no build step.

| File | What it holds |
|---|---|
| `index.html` | All the text on the site |
| `assets/style.css` | Colours, type and layout |
| `assets/scenes.js` | The two 3D scenes: nanoparticle and AI search |
| `assets/contact.js` | The Telegram and WhatsApp buttons |
| `assets/three.js` | The parts of [three.js](https://threejs.org) the scenes use, minified (MIT licence) |
| `assets/salman-khajeh.jpg` | Portrait |
| `assets/topic-*` | Pictures for the research topics |

To change the text, edit `index.html` and commit to `main`. GitHub Pages republishes the site, usually within a few minutes.

To preview it on your computer, run `python3 -m http.server` in this folder and open <http://localhost:8000>.

The typeface is [Mona Sans](https://github.com/github/mona-sans), used under the SIL Open Font License (`assets/mona-sans-LICENSE.txt`).
