# QPDS visual design

[Opening spread in Chinese](images/picker-zh.webp) · [Opening spread in English](images/picker-en.webp) · [Chinese report](images/equity-zh.webp) · [English report](images/equity-en.webp)

## The cards are the interface

Every visible rank is a button. The opening spread deals two private cards, then three cards for the flop, one for the turn and one for the river. QPDS infers the street, rejects duplicate cards and enables analysis only at a complete street. Selecting two spades and pressing **Analyze hand** is enough for the first result.

The four suit marks change both the deck and the landscape. The thin line under the current suit, printed pips and accessible names all identify the selection. Picked cards dim and stay in place so the remaining ranks keep their positions. A press during the opening deal retains the pressed card. Each button’s clickable area includes the visible corner and the exposed strip of paper.

- **Desktop and landscape phones** use one arc of thirteen cards. A hover lifts a card and moves its neighbors aside.
- **Portrait phones and small tablets** use two arcs of seven and six. The second row continues the print. Taps work directly with no hover step.
- **The report** keeps the actual cards beside the numbers, or above them on a phone. Click any of them to replace it. Cancel before making a change to restore the original result, selected runout and betting limits.
- **Hands** brings up saved situations, five practice hands and local file import. The opponent count opens ranges and sampling options. **Compare actions** starts with the pot and call amounts.

## References and artwork

[NiRNOR](https://nirnor.jp/) informed the asymmetrical navigation and the open space around the subject. Browsing [MUUUUU](https://muuuuu.org/zh/) led to [SUKI](https://suki-project.com/), [OTTO Objects](https://ottoobjects.com/) and [Suetsugu](https://suetsugu.ch/). Their use of negative space, type and object scale informed the balance between cards and text. The [Codrops hub](https://tympanus.net/codrops/hub/all/) and its design case studies informed the decision to tie motion to direct manipulation. All four illustrations, the SVG wordmark and the interface code were created for QPDS.

The four WebP prints in `frontend/assets/table/` combine layers of procedurally drawn ridgelines, tree silhouettes, atmospheric wash and paper grain. A single image supplies every rank of the active suit. Each face reveals a different portion of that panorama. The tabletop uses a darkened, cropped render of Poly Haven’s [Black Walnut Veneer 01](https://polyhaven.com/a/black_walnut_veneer_01) texture, available under [CC0](https://polyhaven.com/license).

Each print has a 288 × 64 WebP preview. The Pages stylesheet embeds the previews behind the full images, using the same crop for both layers. Even on a slow connection the landscape is visible as soon as a suit is selected.

Instrument Serif sets the ranks and English display type. A Noto Serif SC subset supplies Chinese headings, Crimson Pro sets report values and Manrope handles Latin interface text. Fonts are served locally. Their SIL Open Font License notices live in [frontend/assets/fonts](../frontend/assets/fonts) and ship with the static build and Python distribution.

## Keyboard and motion

Use Tab to reach the suit switch and the deck. Left and Right move within each control. On a single arc, Up and Down switch suits. On two arcs they move between rows. Home and End jump to the first and last available ranks. Space or Enter deals the focused card. Backspace or Delete undoes a pick, and Escape cancels a pending replacement. Native dialogs restore focus on close.

The system setting for reduced motion disables the opening deal. Settings also includes a motion switch. The cards remain selectable with motion off.

## Reproducing the previews

Build the frontend, install Playwright with Chromium and run the browser checks from the project root.

```bash
npm --prefix frontend run build
python -m scripts.browser_analysis_test --built --screenshots /tmp/qpds-previews
```

The test visits the Pages subpath, checks the four prints and all 52 rank targets, and captures desktop, tablet and phone layouts at 320, 390, 568, 768, 844, 1024 and 1440 pixels wide. The two report images use the same built-in A♠ K♠ example.
