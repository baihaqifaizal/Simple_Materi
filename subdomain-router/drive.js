/**
 * Google Drive API v3 public-folder fetcher (no OAuth, uses API Key only).
 * Supports root-level *.md files and an optional `md/` or `materi/` subfolder.
 * Incremental sync: only re-downloads files whose id/modifiedTime changed
 * since the previous sync (manifest stored separately in KV).
 */

import { extractTitle, fileToSlug, markdownToHtml, parseFrontmatter, ringkasanDariDokumen, slugify } from "./markdown.js";
import { resolveGeminiImagesInHtml } from "./gemini.js";

const DRIVE_API = "https://www.googleapis.com/drive/v3/files";
const MD_SUBFOLDERS = ["md", "materi"];

// Naikkan setiap renderer (markdown.js/render.js) berubah bentuk output-nya:
// manifest lama tanpa nomor ini memicu unduh + render ulang PENUH pada sync
// berikutnya, sehingga HTML yang tersimpan di KV ikut terbarui tanpa aksi manual.
const RENDERER_VERSION = 2;

async function listFolderFiles(folderId, apiKey) {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const fields = encodeURIComponent("files(id,name,mimeType,modifiedTime)");
  const url = `${DRIVE_API}?q=${q}&fields=${fields}&pageSize=1000&key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Drive list gagal (${res.status}): ${body}`);
  }
  const json = await res.json();
  return json.files || [];
}

async function downloadFileText(fileId, apiKey) {
  const url = `${DRIVE_API}/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Gagal download file ${fileId} (${res.status})`);
  }
  return res.text();
}

function flattenSettings(settings) {
  return {
    namaGuru: settings.namaGuru || "Guru",
    judulSitus: settings.judulSitus || `Materi ${settings.namaGuru || "Guru"}`,
    deskripsi: settings.deskripsi || "",
    temaWarna: settings.temaWarna || "biru",
    pemberitahuan: settings.pemberitahuan || "",
    fotoProfil: settings.fotoProfil || "",
  };
}

export async function fetchDriveFolderData(folderId, apiKey, fallbackSettings = null, prev = null) {
  const prevManifest = prev?.manifest || null;
  const prevSite = prev?.site || null;

  const rootFiles = await listFolderFiles(folderId, apiKey);

  // Subfolder `materi/` (penamaan baru) atau `md/` (penamaan lama)
  const mdSubfolder = rootFiles.find(
    (f) => f.mimeType === "application/vnd.google-apps.folder" && MD_SUBFOLDERS.includes(f.name.toLowerCase())
  );
  const subFiles = mdSubfolder ? await listFolderFiles(mdSubfolder.id, apiKey) : [];
  const allFiles = [...rootFiles, ...subFiles];

  // --- settings.json: unduh ulang hanya jika berubah ---
  const settingsFile = allFiles.find((f) => f.name.toLowerCase() === "settings.json") || null;
  const prevSettings = prevManifest?.settings || null;
  let settingsParsed = null;
  let settingsChanged = false;

  if (settingsFile) {
    if (
      prevSettings &&
      prevSettings.id === settingsFile.id &&
      prevSettings.modifiedTime === settingsFile.modifiedTime &&
      prevSettings.parsed
    ) {
      settingsParsed = prevSettings.parsed;
    } else {
      const raw = await downloadFileText(settingsFile.id, apiKey);
      try {
        settingsParsed = JSON.parse(raw);
      } catch (e) {
        throw new Error(
          `settings.json di folder Drive bukan JSON valid: ${e instanceof Error ? e.message : String(e)}`
        );
      }
      settingsChanged = true;
    }
  } else {
    settingsParsed = fallbackSettings
      ? JSON.parse(JSON.stringify(fallbackSettings))
      : { namaGuru: "Guru", deskripsi: "", pelajaran: [] };
  }

  // --- daftar file .md: unduh ulang hanya yang berubah/baru ---
  const prevFiles = prevManifest?.files || {};
  const manifestFiles = {};
  const toDownload = [];
  // Manifest dari renderer lama → semua file dianggap berubah (render ulang penuh)
  const penuhUlang = prevManifest ? prevManifest.rendererVersion !== RENDERER_VERSION : false;
  for (const f of allFiles) {
    if (f.mimeType === "application/vnd.google-apps.folder") continue;
    const name = f.name.toLowerCase();
    if (name === "settings.json" || !name.endsWith(".md")) continue;
    manifestFiles[f.name] = { id: f.id, modifiedTime: f.modifiedTime };
    const p = prevFiles[f.name];
    if (penuhUlang || !p || p.id !== f.id || p.modifiedTime !== f.modifiedTime) toDownload.push(f);
  }

  const downloaded = await Promise.all(
    toDownload.map(async (file) => ({
      fileName: file.name,
      modifiedTime: file.modifiedTime,
      raw: await downloadFileText(file.id, apiKey),
    }))
  );
  const rawByFile = new Map(downloaded.map((d) => [d.fileName, d]));

  // --- materi: mulai dari snapshot sebelumnya ---
  const materiBySlug = prevSite ? JSON.parse(JSON.stringify(prevSite.materiBySlug || {})) : {};

  // File yang hilang dari Drive dibersihkan dari snapshot
  let deletedCount = 0;
  for (const name of Object.keys(prevFiles)) {
    if (!(name in manifestFiles)) {
      delete materiBySlug[fileToSlug(name)];
      deletedCount += 1;
    }
  }

  // --- folder gambar/: daftar file untuk proxy /gambar/ ---
  const prevGambar = prevManifest?.gambar || {};
  let manifestGambar = prevGambar;
  let gambarChanged = false;
  const gambarFolder = rootFiles.find(
    (f) => f.mimeType === "application/vnd.google-apps.folder" && f.name.toLowerCase() === "gambar"
  );

  if (gambarFolder) {
    try {
      const gambarFiles = await listFolderFiles(gambarFolder.id, apiKey);
      const fresh = {};
      for (const f of gambarFiles) {
        if (f.mimeType === "application/vnd.google-apps.folder") continue;
        fresh[f.name] = { id: f.id, modifiedTime: f.modifiedTime };
      }
      gambarChanged = JSON.stringify(prevGambar) !== JSON.stringify(fresh);
      manifestGambar = fresh;
    } catch {
      // List gambar gagal (mis. kuota): pertahankan manifest lama, sync tetap jalan
    }
  } else if (Object.keys(prevGambar).length > 0) {
    // Folder gambar dihapus dari Drive
    manifestGambar = {};
    gambarChanged = true;
  }

  const changed = settingsChanged || downloaded.length > 0 || deletedCount > 0 || gambarChanged;
  const syncedAt = changed ? new Date().toISOString() : prevSite?.syncedAt || new Date().toISOString();

  const referenced = new Set();
  const pelajaran = [];
  for (const p of settingsParsed.pelajaran || []) {
    if (p.visible === "hidden") continue;
    const pelSlug = p.slug || slugify(p.judul);
    const items = [];

    for (const m of p.materi || []) {
      const slug = fileToSlug(m.file);
      referenced.add(m.file);
      const fresh = rawByFile.get(m.file);

      if (fresh) {
        const { data, content } = parseFrontmatter(fresh.raw);
        const judulMd = data.judul || extractTitle(content, slug);
        materiBySlug[slug] = {
          slug,
          judul: m.judulMateri || judulMd,
          judulMd,
          tanggal: data.tanggal || "",
          ringkasan: data.ringkasan || ringkasanDariDokumen(content),
          pelajaranJudul: p.judul,
          pelajaranSlug: pelSlug,
          modifiedTime: fresh.modifiedTime,
          html: await resolveGeminiImagesInHtml(
            markdownToHtml(content, { gambar: Object.keys(manifestGambar) })
          ),
        };
      }

      const doc = materiBySlug[slug];
      if (!doc) continue;

      // Label pelajaran bisa berubah lewat settings.json tanpa mengubah isi .md
      doc.judul = m.judulMateri || doc.judulMd || doc.judul;
      doc.pelajaranJudul = p.judul;
      doc.pelajaranSlug = pelSlug;
      items.push({ slug, judul: doc.judul, tanggal: doc.tanggal });
    }

    pelajaran.push({ judul: p.judul, slug: pelSlug, kelas: p.kelas || "", materi: items });
  }

  // .md yang tidak dipakai pelajaran visible: render mandiri (tetap bisa diakses langsung)
  for (const d of downloaded) {
    if (referenced.has(d.fileName)) continue;
    const slug = fileToSlug(d.fileName);
    const { data, content } = parseFrontmatter(d.raw);
    const judulMd = data.judul || extractTitle(content, slug);
    materiBySlug[slug] = {
      slug,
      judul: judulMd,
      judulMd,
      tanggal: data.tanggal || "",
      ringkasan: data.ringkasan || ringkasanDariDokumen(content),
      pelajaranJudul: "",
      pelajaranSlug: "",
      modifiedTime: d.modifiedTime,
      html: await resolveGeminiImagesInHtml(
        markdownToHtml(content, { gambar: Object.keys(manifestGambar) })
      ),
    };
  }

  const site = changed
    ? {
        syncedAt,
        folderId,
        fileCount: Object.keys(manifestFiles).length,
        settings: flattenSettings(settingsParsed),
        pelajaran,
        materiBySlug,
      }
    : prevSite;

  const manifest = {
    rendererVersion: RENDERER_VERSION,
    settings: settingsFile
      ? { id: settingsFile.id, modifiedTime: settingsFile.modifiedTime, parsed: settingsParsed }
      : null,
    files: manifestFiles,
    gambar: manifestGambar,
  };

  return {
    changed,
    downloaded: downloaded.length + (settingsChanged && settingsFile ? 1 : 0),
    deletedCount,
    fileCount: Object.keys(manifestFiles).length,
    gambarCount: Object.keys(manifestGambar).length,
    site,
    manifest,
  };
}
