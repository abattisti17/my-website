# Gift list page (/gifts)

A private, password-protected gift list that Rosso shares with family
(Christmas, birthday, whenever). Live at `/gifts` on the main site.

It deliberately does **not** follow `DESIGN.md`. It has its own "wizard
letter" look: a sealed envelope you unlock with a passcode, which opens into a
parchment scroll.

## How it works

- It's a standalone static page, not part of the React app:
  `public/gifts/index.html`. Create React App copies everything in `public/`
  into the build as-is, so it deploys with the rest of the site (push to
  `main` and the CI/CD pipeline uploads it). No routes or React code involved.
  `public/fern/` works the same way.
- **The repo is public**, so the list is never stored in plain text. It lives
  inside the page as an encrypted blob between the
  `GIFTS-PAYLOAD-START` / `GIFTS-PAYLOAD-END` comments.
- Encryption: AES-256-GCM with a key derived from the password using
  PBKDF2-SHA256 (600,000 iterations, random salt). The browser decrypts it with
  the Web Crypto API when someone types the password. A wrong password fails
  the decrypt and shows an error.
- Once unlocked, the password is kept in `sessionStorage` so a reload doesn't
  ask again (until the tab closes).
- The page has `noindex, nofollow` so search engines skip it.
- `public/gifts/.htaccess` tells browsers not to cache the HTML, so family
  always sees the latest list after an update.
- Nothing loads from other sites except the gift photos (see below).

## Files

- `public/gifts/index.html`: everything (markup, styles, script, encrypted list)
- `public/gifts/vendor/`: GSAP 3.15 (`gsap`, `ScrollTrigger`, `DrawSVGPlugin`),
  copied from the `gsap` npm package. GSAP and all its plugins are free to use.
- `public/gifts/fonts/`: IM Fell English (+ SC and italic), Homemade Apple,
  Cinzel Decorative, from Fontsource (all SIL Open Font License)
- `scripts/gifts.js`: the encrypt/decrypt tool

## What happens on the page

1. **Lock screen:** an SVG envelope tied with string and a wax seal "A". Wrong
   passcode: the envelope shakes and the seal flashes red. The eye button
   shows/hides what's typed.
2. **Right passcode:** a GSAP timeline in `breakSeal()` cracks the seal into
   two halves, the string pieces retract (DrawSVG), the flap flips open and is
   moved behind the letter, the letter rises, sparkles burst (a small canvas
   particle effect), then the scroll unrolls (`showPage()`).
3. **The scroll:** title, intro, a "feelings on gifts" link that opens a
   `<dialog>`, the updated date, then the numbered gifts. Each gift is a
   button: click/tap expands details (photo, cost, where, links). On a
   computer with a mouse, hovering also shows a floating photo card.
4. **La Befana:** an original SVG drawing (in the `#befana` button) that peeks
   in from the left, right or bottom edge every 30 to 60 seconds. Clicking her
   shows a random line from `LINES` and she flies off. Run `__befana()` in the
   browser console to summon her right away.

People with "reduce motion" turned on get all the content with no animations.
If the GSAP files fail to load, the page still works without animation.

## The password

Rosso has it. It is **not** written anywhere in this repo, and must never be,
since the repo is public. Ask him for it.

## Editing the list

Needs Node 18+ (uses built-in Web Crypto). Run from the repo root:

```bash
# 1. Unlock the current list into a plain JSON file
GIFTS_PASSWORD='the-password' node scripts/gifts.js decrypt /tmp/gifts.json

# 2. Edit /tmp/gifts.json (see format below)

# 3. Lock it back into the page
GIFTS_PASSWORD='the-password' node scripts/gifts.js encrypt /tmp/gifts.json

# 4. Delete the plain copy, then commit and push public/gifts/index.html
rm /tmp/gifts.json
```

Rules:
- Keep the plain JSON outside the repo (e.g. `/tmp`). `gifts.json` in the repo
  root is gitignored as a safety net, but never commit a plain copy anywhere.
- Never hand-edit the payload block in `index.html`.
- After encrypting, check that no gift names appear in the page:
  `grep -i "some gift name" public/gifts/index.html` should find nothing.
- Update the `updated` date when the list changes.

To **change the password**: decrypt with the old one, encrypt with the new one.

## JSON format

```json
{
  "pageTitle": "Browser tab title once unlocked",
  "eyebrow": "he's so hard to buy for!",
  "title": "So you wanna get Alessandro a gift?",
  "intro": "Maybe it's Christmas...",
  "feelingsLink": "Really not sure what to get? Read my feelings on gifts",
  "feelingsTitle": "My feelings on gifts",
  "feelings": ["First point", "Second point"],
  "updated": "November 27, 2026",
  "items": [
    {
      "name": "Muji wall CD player",
      "note": "Shown under the name",
      "price": "About $160 to $250",
      "where": "eBay",
      "link": "https://...",
      "linkLabel": "Find it here",
      "links": [ { "label": "EFF", "url": "https://..." } ],
      "image": "https://.../photo.jpg"
    }
  ]
}
```

- Only `name` is required. Everything else is optional.
- `link` + `linkLabel` is the main link. `links` adds more (used for the
  donation item). Links must start with `http(s)://` and open in a new tab.
- Wrap a word in `*asterisks*` to italicize it (album and book titles, the
  "presents" pun). That's the only formatting. All text goes in with
  `textContent`, so HTML in the fields shows up as plain text.
- **Photos are hotlinked**, not stored in the repo: `image` is the store's own
  image URL. If a store removes it, the image quietly disappears and the rest of
  the gift still shows. The URLs live inside the encrypted list so they don't
  reveal gifts. Open Library covers use `?default=false` so a missing cover
  fails cleanly instead of showing a blank square. To host a photo yourself
  instead, put it in `public/gifts/img/` and use `/gifts/img/name.jpg`.

## Changing the look

Edit the `<style>` and markup in `public/gifts/index.html` directly. Colors are
CSS variables at the top of the style block (`--parch`, `--ink`, `--wax`,
`--gold`, ...). The lock screen text ("A sealed letter", "Only family may break
this seal") is plain HTML, not encrypted, so keep it free of anything private.

Changing the markup or styles doesn't require re-encrypting. Changing the
encryption code in the page does: keep it in sync with `scripts/gifts.js`.

## Testing locally

```bash
cd public && python3 -m http.server 8765
# open http://localhost:8765/gifts/
```

Web Crypto needs `localhost` or HTTPS, so opening the file directly from disk
may not work.
