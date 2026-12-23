# Learning notes 03 — Hashing in the browser, and adding a table safely

## Lesson E — Verifying evidence with the Web Crypto API

**1–2. What and why.** The Forensics Lab checks that an evidence file is unchanged by hashing it
**in your own browser** and comparing the result with the hash recorded at acquisition. Doing it
locally means you are not just trusting the server's word — exactly the habit an investigator needs.

**3–4. Technology.** `crypto.subtle.digest`, built into every modern browser (it only works on
HTTPS or `localhost`, called a *secure context*).

**5. Code** (`frontend/src/app/(app)/forensics/page.tsx`):

```ts
async function sha256Hex(data: ArrayBuffer | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;  // (a)
  const digest = await crypto.subtle.digest("SHA-256", bytes);                      // (b)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0")).join("");                          // (c)
}
```

**6. Important lines.**
* (a) Hashes work on **bytes**, not text. We download the file as an `ArrayBuffer` so nothing is
  re-encoded on the way (a changed line ending would change the hash — that is why `.gitattributes`
  protects the evidence folder).
* (b) The browser computes the 32-byte SHA-256 digest.
* (c) Each byte becomes two hex characters → the familiar 64-character hash.

**7–8. Try it.** Forensics Lab → Hashing tab → type `abc`. Expected:
`ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` (the official SHA-256 test vector —
our browser test checks exactly this).

**9. Common errors.**
* `crypto.subtle is undefined` → the page is not in a secure context (plain `http://` on a non-localhost address).
* Hashes that "almost never" match → you hashed text after decoding/re-encoding it instead of the raw bytes.

**10. Exercise.** In the Hashing tab, press *Remember this hash*, then change one letter. How many of the 64
characters changed? Why is that useful for detecting tampering?

## Lesson F — Adding a feature to the database without breaking anything

Incident Response needed **evidence attachments**, which the schema did not have. Instead of editing an old
migration, we added `database/migrations/0004_incident_evidence.sql`:

* **Additive only** — one new table; no existing table, column or row changes. Safe to apply to a live database.
* **RLS from the first line** — you may only attach evidence you can see, to an incident you own.
* **Tested both ways** — the API test proves the feature works, and a direct-SQL test proves another learner
  is refused with *"violates row-level security policy"*.

Command: `cd backend && python -m app.cli migrate` (applies only migrations not yet recorded) → `apply 0004_incident_evidence.sql`.

**Recap.** Verify integrity locally with raw bytes; grow the schema with new, additive, RLS-protected migrations.
