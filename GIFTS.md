# Gift list page (/gifts)

A private, password-protected gift list that Rosso shares with family each
Christmas. Live at `/gifts` on the main site.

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
- Other files: `public/gifts/bricolage-grotesque.woff2` (the site font, copied
  so the page needs nothing from the React build) and `scripts/gifts.js` (the
  edit tool).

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
  "season": "Christmas 2026",
  "title": "Rosso's gift list",
  "intro": "A few ideas if you're stuck...",
  "updated": "November 27, 2026",
  "items": [
    { "name": "Airbnb gift card", "note": "Any amount." },
    { "name": "PatchMaker kit", "note": "Optional note.", "link": "https://..." }
  ]
}
```

- `name` is required. `note` and `link` are optional.
- Links must start with `http://` or `https://` (others are shown as plain
  text). They open in a new tab.
- All text is inserted with `textContent`, so no HTML in the fields.

## Changing the look

Edit the `<style>` and markup in `public/gifts/index.html` directly. It follows
the site rules in `DESIGN.md` (one ink color, grey page, Bricolage Grotesque,
2px pixel icons, no rounded corners or em dashes). The show/hide password eye
is a 14 x 12 pixel grid drawn in JavaScript (`EYE` in the page script).

Changing the markup or styles doesn't require re-encrypting. Changing the
encryption code in the page does: keep it in sync with `scripts/gifts.js`.

## Testing locally

```bash
cd public && python3 -m http.server 8765
# open http://localhost:8765/gifts/
```

Web Crypto needs `localhost` or HTTPS, so opening the file directly from disk
may not work.
