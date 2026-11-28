# Paritas Tampilan Materi (dwi = boy) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Situs hasil Sync Drive (engine `subdomain-router`) tak bisa dibedakan dari situs Next.js lama (boy) oleh pengunjung: tampilan, tema, fitur.

**Architecture:** Semua perubahan di `Simple_Materi/subdomain-router/` (worker Cloudflare, zero-dependency): `markdown.js` (compiler markdown + pipeline preprocessing), `drive.js` (sync Drive→KV), `render.js` (template HTML/CSS), plus modul baru `gemini.js`. Engine lama (`app/`, `lib/`, `components/`, `guru/`) adalah acuan dan TIDAK diubah.

**Tech Stack:** Cloudflare Worker (ES modules, tanpa dependency), vitest (`router.test.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-28-paritas-tampilan-materi-design.md` (termasuk bagian Amandemen)

## Global Constraints

- Hanya file di `Simple_Materi/subdomain-router/` (plus `subdomain-router/router.test.mjs`) yang boleh diubah/dibuat. `app/`, `lib/`, `components/`, `guru/`, `out/`, `public/` dilarang.
- Zero dependency baru di subdomain-router (worker tanpa bundler npm).
- Semua teks UI bahasa Indonesia; tanpa emoji dekoratif; tanpa em dash di copy baru (em dash yang sudah ada di string engine lama seperti `" — Materi Pelajaran"` disalin apa adanya karena itu paritas).
- TDD ketat: setiap task mulai dengan test merah di `subdomain-router/router.test.mjs`, gaya helper existing (`createMemoryKV`, `createMemoryCache`, `createDriveEnv`).
- Jalankan test dengan: `npx vitest run subdomain-router/router.test.mjs` (dari root `Simple_Materi`).
- Folder `Simple_Materi` adalah repo git. Cek `git status` dulu; commit HANYA file yang task sentuh. Jangan pernah commit perubahan lain milik pemilik.
- Trust model sama dengan engine lama: markdown guru boleh berisi HTML mentah (marked default) — passthrough adalah paritas, bukan celah baru.

## Review Focus

Input kelas yang paling mungkin menggigit pengguna, dan test yang menguncinya:

1. Shorthand `!gambar.png` yang tidak ada di folder gambar → baris harus tetap tampil sebagai teks `!gambar.png` (perilaku engine lama), bukan `<img>` rusak. → Task 5.
2. `temaWarna` kosong/aneh (`"pink"`, `"hijau "` dengan spasi) → fallback `biru`, tanpa crash, atribut tetap valid. → Task 1.
3. Sync dengan link Gemini share mati/HTTP 500 → sync tetap sukses, `src` asli dipertahankan, tidak ada retry/crash. → Task 6.
4. List bersarang bercampur tab-indent Obsidian di konten nyata boy → list luar tidak rusak, span indent tetap di luar `<li>`. → Task 4.
5. `settings.json` tanpa `ringkasan` di frontmatter → meta description materi tetap terisi dari paragraf pertama (fallback engine lama), bukan string kosong. → Task 7.

---

### Task 1: Tema warna per guru

**Files:**
- Modify: `subdomain-router/drive.js:36-44` (`flattenSettings`)
- Modify: `subdomain-router/render.js:437-440` (`layoutHtml`)
- Test: `subdomain-router/router.test.mjs` (describe existing "port tampilan boy")

**Interfaces:**
- Produces: `site.settings.temaWarna` (string) tersimpan di KV; `layoutHtml` membaca `settings.temaWarna`.
- Konstanta palet lokal di render.js: `const PALET_TEMA = ["biru","merah","kuning","hijau","ungu","jingga"]` (nilai persis `lib/theme.ts:1`) + fungsi `temaValid(input)` → anggota palet atau `"biru"`.
- Catatan: `createDriveEnv`, `sync`, `ROOT_FILES`, `SETTINGS` kini dipakai lintas describe — naikkan keempatnya ke scope modul test (refactor kecil di task ini; tidak mengubah perilaku test mana pun).

- [ ] **Step 1: Write the failing test**

```js
it("temaWarna guru ikut ke KV saat sync dan jadi data-tema; tak valid fallback biru", async () => {
  const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
  const { env } = createDriveEnv(kv, createMemoryCache(), {
    list: () => ROOT_FILES,
    file: (id) => (id === "f-set" ? JSON.stringify({ ...SETTINGS, temaWarna: "hijau" }) : "# Opera"),
  });
  await sync(env);
  const site = await kv.get("site:boy", "json");
  expect(site.settings.temaWarna).toBe("hijau");

  const html = renderHomePage({ ...SITE, settings: { ...SITE.settings, temaWarna: "hijau" } });
  expect(html).toContain('data-tema="hijau"');
  const aneh = renderHomePage({ ...SITE, settings: { ...SITE.settings, temaWarna: "pink" } });
  expect(aneh).toContain('data-tema="biru"');
  const kosong = renderHomePage({ ...SITE, settings: { ...SITE.settings, temaWarna: "" } });
  expect(kosong).toContain('data-tema="biru"');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run subdomain-router/router.test.mjs -t "temaWarna"`
Expected: FAIL — `site.settings.temaWarna` undefined dan `data-tema="biru"` hardcoded.

- [ ] **Step 3: Implement**

- `drive.js` `flattenSettings`: tambahkan `temaWarna: settings.temaWarna || "biru",` (satu baris, urutan field mengikuti field existing).
- `render.js`: tambah `PALET_TEMA` + `temaValid` di dekat `namaGuruTampil`; `layoutHtml` ganti `<html lang="id" data-tema="biru">` menjadi `data-tema="${temaValid(settings.temaWarna)}"`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua (test existing `data-tema="biru"` tetap hijau karena SITE fixture tak punya temaWarna).

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/drive.js subdomain-router/render.js subdomain-router/router.test.mjs
git commit -m "feat(router): tema warna guru ikut sync dan dipakai data-tema"
```

---

### Task 2: Slug prefix `1-` dan `1_` setara

**Files:**
- Modify: `subdomain-router/markdown.js:15-18` (`fileToSlug`)
- Test: `subdomain-router/router.test.mjs`

**Interfaces:**
- Produces: `fileToSlug("1-jadwal.md") === "jadwal"` (perilaku `lib/content.ts:75-77`).

- [ ] **Step 1: Write the failing test**

```js
it("fileToSlug membuang prefix angka dengan dash ATAU underscore (paritas engine lama)", () => {
  expect(fileToSlug("1_xii_informatika.md")).toBe("xii_informatika");
  expect(fileToSlug("1-xii_informatika.md")).toBe("xii_informatika");
  expect(fileToSlug("12-sejarah-teknologi.md")).toBe("sejarah-teknologi");
});
```

Import `fileToSlug` dari `./markdown.js` di header test.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run subdomain-router/router.test.mjs -t "fileToSlug"`
Expected: FAIL — `1-xii_informatika.md` menghasilkan `1-xii_informatika`.

- [ ] **Step 3: Implement**

Ganti regex `cleanName.replace(/^\d+_/, "")` → `cleanName.replace(/^\d+[-_]/, "")`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua.

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/markdown.js subdomain-router/router.test.mjs
git commit -m "fix(router): slug buang prefix angka dash/underscore seperti engine lama"
```

---

### Task 3: Markdown parity A — H1 pertama, tab-indent, blockquote multiline, strikethrough, autolink, HTML mentah

**Files:**
- Modify: `subdomain-router/markdown.js` (pipeline `markdownToHtml`, `renderInline`, blockquote handler)
- Test: `subdomain-router/router.test.mjs`

**Interfaces:**
- Produces: pipeline `markdownToHtml(raw)` = `pangkasHeadingPertama → preprocessObsidianTabs → preprocessYoutube → preprocessGambar → compile` (urutan = `lib/content.ts:641-651`); `preprocessObsidianTabs(isi)` port verbatim dari `lib/content.ts:342-383` (span `class="materi-tab-indent lvl-N"`, N = 1..4, tab = 1 level, spasi dibagi 2).

- [ ] **Step 1: Write the failing tests**

```js
it("markdownToHtml: H1 pertama dibuang (judul halaman, bukan toggle dobel)", () => {
  const html = markdownToHtml("# Sejarah Teknologi\n\n## **13. Opera**\nIsi");
  expect(html).not.toContain("sejarah-teknologi");
  expect(html).toContain('<h2 id="13-opera">');
});

it("markdownToHtml: tab-indent Obsidian jadi span materi-tab-indent", () => {
  const html = markdownToHtml("- poin satu\n\tisi menjorok\n- poin dua");
  expect(html).toContain('<span class="materi-tab-indent lvl-1">isi menjorok</span>');
});

it("markdownToHtml: blockquote bertetangga jadi satu blockquote; baris > kosong memecah paragraf", () => {
  const satu = markdownToHtml("> baris satu\n> baris dua");
  expect(satu.match(/<blockquote>/g).length).toBe(1);
  expect(satu).toContain("<p>baris satu\nbaris dua</p>");
  const dua = markdownToHtml("> paragraf satu\n>\n> paragraf dua");
  expect(dua).toContain("<p>paragraf satu</p>");
  expect(dua).toContain("<p>paragraf dua</p>");
});

it("markdownToHtml: strikethrough dan autolink URL telanjang (GFM)", () => {
  const html = markdownToHtml("Hapus ~~ini~~ ya. Buka https://contoh.id/xa sekarang.");
  expect(html).toContain("<del>ini</del>");
  expect(html).toContain('<a href="https://contoh.id/xa" target="_blank" rel="noopener noreferrer">https://contoh.id/xa</a>');
  // URL di dalam sintaks link tidak dobel
  const linked = markdownToHtml("[teks](https://contoh.id/x)");
  expect((linked.match(/<a /g) || []).length).toBe(1);
});

it("markdownToHtml: HTML mentah lolos seperti marked (inline dibungkus p, blok langsung)", () => {
  const inline = markdownToHtml("teks <b>tebal</b> lain");
  expect(inline).toBe("<p>teks <b>tebal</b> lain</p>");
  const span = markdownToHtml('<span class="materi-tab-indent lvl-1">isi</span>');
  expect(span).toBe('<p><span class="materi-tab-indent lvl-1">isi</span></p>');
  const blok = markdownToHtml('<div class="catatan">halo</div>');
  expect(blok).toBe('<div class="catatan">halo</div>');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run subdomain-router/router.test.mjs -t "markdownToHtml"`
Expected: FAIL kelima (H1 dobel muncul; span ter-escape; dua blockquote terpisah; ~~ tetap teks; HTML ter-escape).

- [ ] **Step 3: Implement**

- `pangkasHeadingPertama(isi)`: port `lib/content.ts:101-109` — buang baris non-kosong pertama bila cocok `/^#\s+/`.
- `preprocessObsidianTabs(isi)`: port verbatim `lib/content.ts:342-383` (murni string, tanpa fs).
- Urutan pipeline di `markdownToHtml`: `preprocessGambar(preprocessYoutube(preprocessObsidianTabs(pangkasHeadingPertama(rawContent))))`.
- Blockquote: akumulasi baris `>` berturut-turut; baris `>` kosong memecah paragraf; satu `<blockquote>` per run, `<p>` per paragraf, baris bertetangga digabung `"\n"`.
- `renderInline`: escape terlebih dahulu, lalu:
  - strikethrough: `/~~([^~]+)~~/g` → `<del>$1</del>`;
  - autolink TERAKHIR: `/(^|[>\s(])(https?:\/\/[^\s<>"]+)/g` → `$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>` (URL setelah `"` tidak kena, sehingga href existing aman).
- HTML mentah: ganti `escapeHtml(text)` di `renderInline` dengan `escapeHtmlRawHtml(text)`: escape `&` selalu; pas proteksi — lindungi `/^<\/?[A-Za-z][^<>]*>$/`-shaped tag per keping sebelum escape lalu kembalikan (algoritma: split dengan regex `(<\/?[A-Za-z][^<>]*>)`, keping tag lolos mentah, keping lain di-escapeHtml biasa).
- Baris penuh yang setelah trim diawali `<`: tag blok (daftar `div|p|table|thead|tbody|tr|ul|ol|li|blockquote|pre|h[1-6]|hr|details|summary|figure|figcaption|iframe|video|audio|center`) → keluarkan apa adanya tanpa `<p>`; tag inline lain → `<p>` + isi mentah + `</p>`. Penanganan `div data-youtube`/`figure materi-gambar`/`img` existing (baris 310) tetap lebih dulu.
- `barisList`: konten `<li>` yang diawali tag HTML mentah juga lolos tanpa escape (perluas regex `^<(?:div data-youtube=|figure class="materi-gambar"|img |[a-z])`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua — termasuk test lama (`:::youtube`, `!URL`, `postProcessMateriHtml` idempoten). SATU test lama sengaja diperbarui di task ini: "markdownToHtml: URL non-YouTube tetap paragraf biasa" — dengan autolink GFM, `https://contoh.id/halaman` kini harus menjadi `<p><a href="https://contoh.id/halaman" target="_blank" rel="noopener noreferrer">https://contoh.id/halaman</a></p>` (itulah perilaku marked di engine lama).

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/markdown.js subdomain-router/router.test.mjs
git commit -m "feat(router): markdown parity — H1 pertama, tab-indent, blockquote, del, autolink, HTML mentah"
```

---

### Task 4: Markdown parity B — list bersarang

**Files:**
- Modify: `subdomain-router/markdown.js` (handler ul/ol)
- Test: `subdomain-router/router.test.mjs`

**Interfaces:**
- Konsumsi: pipeline Task 3. Produces: nesting berbasis indentasi (2 spasi = 1 level; tab = 1 level) setara marked GFM.

- [ ] **Step 1: Write the failing tests**

```js
it("markdownToHtml: list bersarang 2 spasi jadi ul di dalam li induk", () => {
  const html = markdownToHtml("- induk\n  - anak\n- induk dua");
  expect(html.replace(/\n/g, "")).toBe(
    "<ul><li>induk<ul><li>anak</li></ul></li><li>induk dua</li></ul>"
  );
});

it("markdownToHtml: campuran ol dalam ul dan penutupan level benar", () => {
  const html = markdownToHtml("- a\n  1. satu\n  2. dua\n- b");
  expect(html.replace(/\n/g, "")).toContain("<li>a<ol><li>satu</li><li>dua</li></ol></li>");
  expect((html.match(/<ul>/g) || []).length).toBe(1);
});

it("markdownToHtml: tab-indent Obsidian di antara item list tidak merusak item", () => {
  const html = markdownToHtml("- a\n\tisi tab\n  - anak\n- b");
  expect(html).toContain('<span class="materi-tab-indent lvl-1">isi tab</span>');
  expect(html).toContain("<li>a</li>");
  expect(html).toContain("<li>anak</li>");
  expect(html).toContain("<li>b</li>");
});
```

(Assertion pertama dinormalisasi tanpa newline; yang dikunci strukturnya: `<ul>` luar satu buah, `<li>induk<ul>` tanpa `</li>` sebelum sublist, `<li>` anak di dalam `<li>` induk. Perilaku paragraf memutus list — span indent membuka list baru — adalah perilaku marked dan dianggap benar.)

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run subdomain-router/router.test.mjs -t "bersarang"`
Expected: FAIL — compiler sekarang mendatar (`<ul>` terpisah atau item dengan indentasi diabaikan).

- [ ] **Step 3: Implement**

Ganti handler ul/ol dengan stack level: tiap baris list hitung `indent` (spasi; tab dihitung 1 level per karakter, spasi = floor(n/2)). Algoritma: stack `{tag, indent}`; item baru: `while (stack.top.indent >= indent) tutup </li></{tag}>`; jika item baru lebih dalam → buka `<{tag}>` di DALAM `<li>` atas tanpa menutup `<li>` dulu; item selevel → tutup `<li>` lalu buka `<li>` baru. `flushList` menutup semua level. `flushTable`/heading/baris non-list menutup semua level list (perilaku marked: paragraf menghentikan list).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua.

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/markdown.js subdomain-router/router.test.mjs
git commit -m "feat(router): list bersarang berbasis indentasi setara marked"
```

---

### Task 5: Shorthand gambar lokal `!nama.ext`

**Files:**
- Modify: `subdomain-router/markdown.js` (`preprocessGambarRingkas` baru + tanda tangan `markdownToHtml`)
- Modify: `subdomain-router/drive.js:178,210` (kirim daftar nama gambar)
- Test: `subdomain-router/router.test.mjs`

**Interfaces:**
- Produces: `markdownToHtml(raw, { gambar = [] } = {})` — `gambar` = array nama file relatif (isi `Object.keys(manifestGambar)`); perilaku identik `lib/content.ts:179-275`:
  - regex `/^([ \t]*(?:[-*+]\s+|\d+\.\s+)?)!([^\n]+?)\.(jpe?g|png|gif|webp|svg|avif)[ \t]*$/gim`;
  - nama berawalan `http(s)://` → biarkan (ditangani `!URL` existing);
  - pencarian case-insensitive: persis → pasangan jpg/jpeg → dasar-nama ekstensi apa pun (urutan persis `cariGambar`, content.ts:223-248);
  - ketemu → `${awalan}<img src="/gambar/${encodeAlamat(ketemu)}" alt="${basename-tanpa-ekstensi}" loading="lazy" />`;
  - tidak ketemu → baris tetap apa adanya (jadi teks), `console.warn` sekali per nama.
- `drive.js`: `markdownToHtml(content, { gambar: Object.keys(manifestGambar) })` di KEDUA titik (materi pelajaran baris 178 dan mandiri baris 210) — `manifestGambar` sudah terisi sebelum loop materi (drive.js:124-149).

- [ ] **Step 1: Write the failing tests**

```js
it("markdownToHtml: !nama.ext lokal jadi /gambar/..., fallback ekstensi, tidak ketemu = teks", () => {
  const gambar = ["abacus.jpg", "chords.webp", "doremi.PNG"];
  const html = markdownToHtml("!abacus.jpg\n\n!chords.webp\n\n!doremi.png\n\n!tidak-ada.png\n\n- !abacus.jpg", { gambar });
  expect(html).toContain('<img src="/gambar/abacus.jpg" alt="abacus"');
  expect(html).toContain('<img src="/gambar/chords.webp" alt="chords"');
  expect(html).toContain('<img src="/gambar/doremi.PNG" alt="doremi"');
  expect(html).toContain("<p>!tidak-ada.png</p>");
  expect(html).toContain("<li><img src=\"/gambar/abacus.jpg\"");
  const urlLuar = markdownToHtml("!https://cdn.contoh.com/a.png", { gambar });
  expect(urlLuar).toContain('src="https://cdn.contoh.com/a.png"');
});
```

(Shorthand hanya cocok untuk baris yang persis `!nama.ext` — dengan awalan list atau tanpa, tanpa teks tambahan, persis regex engine lama; baris dengan teks tambahan dibiarkan jadi teks.)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run subdomain-router/router.test.mjs -t "!nama.ext"`
Expected: FAIL — baris `!abacus.jpg` jadi teks (parser sekarang tak mengenalnya).

- [ ] **Step 3: Implement**

- Port `EXT_GAMBAR`, `POLA_GAMBAR_RINGKAS`, `cariGambar(nama, daftar)` (daftar dari parameter, bukan fs), `preprocessGambarRingkas(isi, gambar)` — `encodeAlamat` sudah ada di markdown.js. Sisipkan ke pipeline: `preprocessGambar(preprocessGambarRingkas(preprocessYoutube(preprocessObsidianTabs(pangkasHeadingPertama(raw))), gambar))`.
- drive.js kedua titik seperti Interfaces.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua.

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/markdown.js subdomain-router/drive.js subdomain-router/router.test.mjs
git commit -m "feat(router): shorthand gambar lokal !nama.ext dari manifest gambar Drive"
```

---

### Task 6: Resolusi gambar Gemini share saat sync

**Files:**
- Create: `subdomain-router/gemini.js`
- Modify: `subdomain-router/drive.js:169-179,201-211` (`html: markdownToHtml(...)` → dibungkus resolve)
- Test: `subdomain-router/router.test.mjs`

**Interfaces:**
- Produces (`gemini.js`, port `lib/gemini-image.ts`, tanpa cache in-memory — sync jarang):
  - `isGeminiShareUrl(url)` (port verbatim gemini-image.ts:11-31);
  - `extractGeminiImageFromHtml(html)` (port verbatim gemini-image.ts:49-68: og:image:secure_url → og:image → twitter:image, tolak URL berisi `gemini_sparkle`, fallback regex `lh3.googleusercontent.com`);
  - `resolveGeminiImagesInHtml(html)`: async; untuk tiap `src` `<img>` yang `isGeminiShareUrl` → `fetch(src, { redirect: "follow", signal: AbortSignal.timeout(8000) })`; `content-type` berawalan `image/` → pakai `res.url`; else parse og:image dari teks; gagal/timeout → pertahankan src asli. Regex pengganti: `/(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi`.
- `drive.js`: kedua titik pembuatan doc menjadi `html: await resolveGeminiImagesInHtml(markdownToHtml(content, { gambar: ... }))` (loop pelajaran dan loop mandiri; keduanya sudah di dalam fungsi async).

- [ ] **Step 1: Write the failing tests**

```js
it("sync: img src tautan share Gemini diganti URL og:image; gagal fetch tetap sync sukses", async () => {
  const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
  const fetchMock = vi.fn(async (url) => {
    const u = String(url);
    if (u.includes("files?q=")) return new Response(JSON.stringify({ files: ROOT_FILES }), { status: 200 });
    if (u.includes("/f-set?")) return new Response(JSON.stringify(SETTINGS), { status: 200 });
    if (u.includes("/f-md1?")) {
      return new Response("!https://gemini.google.com/share/abc123", { status: 200 });
    }
    if (u.includes("gemini.google.com")) {
      return new Response('<meta property="og:image" content="https://lh3.googleusercontent.com/gambar-xyz" />', { status: 200 });
    }
    return new Response("not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const env = { SYNC_TOKEN: "rahasia", GOOGLE_DRIVE_API_KEY: "api-key", MATERI_KV: kv, __mockCache: createMemoryCache() };
  const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }), env);
  expect(res.status).toBe(200);
  const site = await kv.get("site:boy", "json");
  expect(site.materiBySlug["seni-opera"].html).toContain('src="https://lh3.googleusercontent.com/gambar-xyz"');

  // gagal fetch: src asli dipertahankan, sync tetap 200 (modifiedTime f-md1 diubah agar file diunduh ulang)
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const u = String(url);
    if (u.includes("files?q=")) {
      return new Response(JSON.stringify({
        files: ROOT_FILES.map((f) => (f.id === "f-md1" ? { ...f, modifiedTime: "2026-11-28T09:00:00Z" } : f)),
      }), { status: 200 });
    }
    if (u.includes("/f-set?")) return new Response(JSON.stringify(SETTINGS), { status: 200 });
    if (u.includes("/f-md1?")) return new Response("!https://gemini.google.com/share/matixxx", { status: 200 });
    return new Response("boom", { status: 500 });
  }));
  const env2 = { SYNC_TOKEN: "rahasia", GOOGLE_DRIVE_API_KEY: "api-key", MATERI_KV: kv, __mockCache: createMemoryCache() };
  const res2 = await worker.fetch(new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }), env2);
  expect(res2.status).toBe(200);
  const site2 = await kv.get("site:boy", "json");
  expect(site2.materiBySlug["seni-opera"].html).toContain("gemini.google.com/share/matixxx");
});
```

(Manifest fixture `ROOT_FILES`/`SETTINGS` dari describe incremental sync — pindahkan ke scope atas atau duplikasi lokal bila perlu.)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run subdomain-router/router.test.mjs -t "Gemini"`
Expected: FAIL — src masih URL share.

- [ ] **Step 3: Implement**

Port ketiga fungsi sesuai Interfaces (fetch worker native; tanpa http/https node). `drive.js` kedua titik.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua.

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/gemini.js subdomain-router/drive.js subdomain-router/router.test.mjs
git commit -m "feat(router): resolve gambar share Gemini saat sync (port lib/gemini-image)"
```

---

### Task 7: Meta per halaman + fallback ringkasan

**Files:**
- Modify: `subdomain-router/markdown.js` (export `ringkasanDariDokumen`)
- Modify: `subdomain-router/drive.js:174,206` (`ringkasan`)
- Modify: `subdomain-router/render.js` (`layoutHtml` param `description`; title/desc renderPelajaranPage/renderMateriPage)
- Test: `subdomain-router/router.test.mjs`

**Interfaces:**
- Produces: `ringkasanDariDokumen(isi)` port `lib/content.ts:111-119` (paragraf pertama non-heading non-`![`, buang `**`/`__`/`` ` ``, potong 160 → 157 + `"..."`).
- `layoutHtml({ title, description, site, bodyHtml, narrow, homePad })` — `description` wajib dikirim pemanggil; tanpa fallback generik.
- Title/desc per halaman (persis engine lama):
  - home: title `judulSitus`, desc `settings.deskripsi` apa adanya (boleh kosong — layout.tsx:17);
  - pelajaran: title `${pel.judul} — Materi Pelajaran` (sudah benar), desc `Daftar materi untuk ${pel.judul}` (tanpa titik);
  - materi: title `materi.judul` (sudah benar), desc `materi.ringkasan || ""`.

- [ ] **Step 1: Write the failing tests**

```js
it("meta per halaman: desc pelajaran & materi dari data masing-masing; home deskripsi polos", () => {
  const pel = SITE.pelajaran[0];
  const hp = renderHomePage(SITE);
  expect(hp).toMatch(/<meta name="description" content="Portal pelajaran\. Kunjungi https:\/\/contoh\.id ya" \/>/);
  const pl = renderPelajaranPage(SITE, pel);
  expect(pl).toContain('content="Daftar materi untuk Seni XII"');
  expect(pl).toContain("<title>Seni XII — Materi Pelajaran</title>");
  const mat = renderMateriPage(SITE, { ...SITE.materiBySlug["seni-opera"], ringkasan: "Ringkasan opera." });
  expect(mat).toContain('content="Ringkasan opera."');
});

it("sync: ringkasan tanpa frontmatter diisi paragraf pertama (potong 160)", async () => {
  const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
  const { env } = createDriveEnv(kv, createMemoryCache(), {
    list: () => ROOT_FILES,
    file: (id) => (id === "f-set" ? JSON.stringify(SETTINGS) : "# Opera\n\nParagraf pembuka materi ini menjelaskan sesuatu yang cukup panjang untuk diuji."),
  });
  await sync(env);
  const site = await kv.get("site:boy", "json");
  expect(site.materiBySlug["seni-opera"].ringkasan).toBe("Paragraf pembuka materi ini menjelaskan sesuatu yang cukup panjang untuk diuji.");
  expect(ringkasanDariDokumen("a".repeat(200))).toBe("a".repeat(157) + "...");
});
```

Import `ringkasanDariDokumen` dari `./markdown.js`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run subdomain-router/router.test.mjs -t "meta per halaman|ringkasan"`
Expected: FAIL — desc semua halaman = deskripsi situs; `ringkasan` = `""`.

- [ ] **Step 3: Implement**

- markdown.js: export `ringkasanDariDokumen` (port).
- drive.js: kedua titik `ringkasan: data.ringkasan || ringkasanDariDokumen(content),`.
- render.js: `layoutHtml` pakai `<meta name="description" content="${escapeAttr(description || "")}">`; tiap render* mengirim `description` sesuai Interfaces; hapus fallback generik lama.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua.

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/markdown.js subdomain-router/drive.js subdomain-router/render.js subdomain-router/router.test.mjs
git commit -m "feat(router): meta description per halaman + fallback ringkasan seperti engine lama"
```

---

### Task 8: Render mikro-parity + CACHE_VERSION

**Files:**
- Modify: `subdomain-router/render.js` (SITE_CSS, renderHomePage, renderPelajaranPage, renderMateriPage, layoutHtml)
- Modify: `subdomain-router/index.js:86` (`CACHE_VERSION = "v4"`, tambah `export`)
- Test: `subdomain-router/router.test.mjs` (termasuk 3 referensi `__cv=v3` → pakai `CACHE_VERSION`)

**Interfaces:**
- `layoutHtml` param baru `homePad = false` → `<main class="${narrow?"narrow":""}${homePad?" home-pad":""}">`; `renderHomePage` mengirim `homePad: true`.
- Kartu (home & pelajaran): class `anim-fadein` + `style="animation-delay:${delay}s"` bila `delay > 0`, `delay = Math.min(i * 0.04, 0.4)` (persis `components/motion.tsx:27`).
- `article.prose` materi diberi class `anim-fadein`.

- [ ] **Step 1: Write the failing tests**

```js
it("render mikro-parity: counter kotak mono, stagger kartu, tanpa card-foot kosong, justify, empty home", () => {
  const hp = renderHomePage({ ...SITE, pelajaran: SITE.pelajaran });
  expect(hp).toMatch(/class="count-box"[^>]*>1 Pelajaran</);
  expect(hp).toMatch(/class="neu-card pel-card[^"]*anim-fadein/);
  expect(hp).toContain("home-pad");
  expect(hp).toMatch(/<style>[\s\S]*text-align: justify[\s\S]*<\/style>/);
  const kosong = renderHomePage({ ...SITE, pelajaran: [] });
  expect(kosong).toContain("Belum ada pelajaran");
  expect(kosong).toContain("folder Drive");
  // dua materi: kartu kedua ber-delay 0.04s seperti Stagger (motion.tsx:27)
  const pelDua = { ...SITE.pelajaran[0], materi: [
    ...SITE.pelajaran[0].materi,
    { slug: "seni-vokal", judul: "Vokal", tanggal: "2026-11-02" },
  ] };
  const pl = renderPelajaranPage(SITE, pelDua);
  expect(pl).toMatch(/class="neu-card mat-card[^"]*anim-fadein[^"]*"/);
  expect(pl).not.toMatch(/<div class="card-foot"><\/div>/);
  expect(pl).toContain("animation-delay:0.04s");
  const mat = renderMateriPage(SITE, SITE.materiBySlug["seni-opera"]);
  expect(mat).toMatch(/<article class="prose anim-fadein">/);
  expect(SITE_CSS).toContain(".materi-tab-indent {");
  expect(SITE_CSS).toContain(".badge-kelas-x");
});
```

`SITE_CSS` di-import langsung dari `./render.js` (export konstanta itu; tambahkan `export` pada deklarasi `const SITE_CSS`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run subdomain-router/router.test.mjs -t "mikro-parity"`
Expected: FAIL semua assertion baru.

- [ ] **Step 3: Implement**

CSS ditambah ke `SITE_CSS` (nilai persis acuan):
- `.count-box` = `rounded border-2 bg-card px-3 py-1 font-mono text-xs font-black neu-shadow`: `display: inline-block; border-radius: .25rem; border: 2px solid var(--border); background: var(--card); padding: .25rem .75rem; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size: .75rem; font-weight: 800; color: var(--foreground); box-shadow: 3px 3px 0 var(--border);`
- justify: `article.prose p, article.prose li, article.prose blockquote { text-align: justify; text-justify: inter-word; }` + `article.prose :is(h1,h2,h3,h4,h5,h6) { text-align: left; }`
- ul/ol margin `1em` → `1.25em` (basis Tailwind Typography; globals.css hanya override padding).
- `.badge-kelas-x/xi/xii` + `.dark` (persis globals.css:240-251).
- `.materi-tab-indent` + `.lvl-2..4` + `.dark` (persis globals.css:556-580).
- `@media (min-width:640px) { main { padding-top: 2rem; } main.home-pad { padding-top: 2.5rem; } }`
- `.empty p { margin: 0; }` dan `.empty .empty-hint { display: block; margin-top: .25rem; font-size: .875rem; font-weight: 600; color: var(--muted-foreground); }`

Markup:
- renderHomePage counter: `<span class="count-box">${n} Pelajaran</span>` (ganti `.section-meta`).
- Stagger: kedua grid kartu (`renderHomePage`, `renderPelajaranPage`) tambah `anim-fadein` + `style="animation-delay:${delay}s"` bila delay > 0.
- renderMateriPage: `<article class="prose anim-fadein">`.
- renderPelajaranPage: hapus `<div class="card-foot"></div>` pada mat-card.
- renderHomePage: bila `pelajaran` kosong → `<div class="empty"><p>Belum ada pelajaran</p><span class="empty-hint">Atur daftar pelajaran di settings.json pada folder Drive guru.</span></div>` menggantikan grid kosong.
- index.js: `export const CACHE_VERSION = "v4";`
- router.test.mjs: ganti 3 literal `?__cv=v3` → `?__cv=${CACHE_VERSION}` + import.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS semua (termasuk test cache lama yang kini memakai v4).

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/render.js subdomain-router/index.js subdomain-router/router.test.mjs
git commit -m "feat(router): mikro-parity render (counter, stagger, justify, empty, padding) + cache v4"
```

---

## Checklist verifikasi akhir (setelah semua task)

1. `npx vitest run` (seluruh suite Simple_Materi) — PASS.
2. Simulasi end-to-end lokal: sync fixture konten boy (settings.json + beberapa .md asli dari `guru/boy/md/` yang memakai `!gambar`, tab-indent, `:::youtube`) lewat `createDriveEnv`, render home/pelajaran/materi, bandingkan struktur markup dengan `out/index.html` bila ada build segar; kalau tidak, bandingkan dengan daftar 10 poin laporan perbandingan.
3. Lapor ke pemilik: deploy worker (`wrangler deploy` dari `subdomain-router/`) dan sync ulang dwi dari panel adalah aksi pemilik; setelah itu buka boy dan dwi berdampingan (home, pelajaran, materi, dark/light, ganti tema, halaman 404).
