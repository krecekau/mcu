/**
 * MCU Encyclopedia — Google Apps Script Backend (Gratis, Tanpa Server)
 * Mendukung:
 *   1. Daftar pengguna + verifikasi email OTP 6 digit (MailApp.sendEmail)
 *   2. Login pengguna (hash SHA-256 + salt)
 *   3. Leaderboard global (Quiz, Speedrun, Nonton, Easter Egg, Perfect Run, Streak, XP)
 *   4. Forum Komunitas: Submit Easter Egg / Teori, Upvote, & Komentar
 *
 * Cara Deploy (3 Langkah):
 *   1. Buat 1 Google Sheet baru -> menu Extensions -> Apps Script -> paste seluruh kode ini.
 *   2. Jalankan fungsi setupSheets() sekali (klik Run) untuk membuat tab otomatis.
 *   3. Klik Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone -> salin URL /exec ke menu "Akun & Streak" di web.
 */

const SHEET_NAMES = {
  users: "Users",
  verifications: "Verifications",
  leaderboard: "Leaderboard",
  posts: "Submissions",
  comments: "Comments"
};

function getSpreadsheet() {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty("SHEET_ID");
  if (savedId) {
    try { return SpreadsheetApp.openById(savedId); } catch (e) {}
  }
  ss = SpreadsheetApp.create("MCU Encyclopedia DB");
  props.setProperty("SHEET_ID", ss.getId());
  return ss;
}

function setupSheets() {
  const ss = getSpreadsheet();
  ensureSheet(ss, SHEET_NAMES.users, ["email", "username", "passwordHash", "salt", "verified", "createdAt", "currentStreak", "bestStreak", "watchedCount", "easterEggCount", "totalXp", "perfectRuns", "bestAnswerStreak"]);
  ensureSheet(ss, SHEET_NAMES.verifications, ["email", "code", "expiresAt", "used"]);
  ensureSheet(ss, SHEET_NAMES.leaderboard, ["id", "email", "username", "phase", "difficulty", "score", "total", "pct", "timeSec", "answerStreak", "xpEarned", "createdAt"]);
  ensureSheet(ss, SHEET_NAMES.posts, ["id", "type", "title", "titleSlug", "category", "body", "sourceUrl", "isSpoiler", "authorEmail", "authorName", "upvotes", "upvotedBy", "createdAt"]);
  ensureSheet(ss, SHEET_NAMES.comments, ["id", "postId", "authorEmail", "authorName", "body", "createdAt"]);
}

function ensureSheet(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sha256(str) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8);
  return bytes.map(b => ((b < 0 ? b + 256 : b).toString(16)).padStart(2, "0")).join("");
}

function genCode6() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function readRows(sh) {
  const vals = sh.getDataRange().getValues();
  if (vals.length <= 1) return [];
  const hdr = vals[0];
  return vals.slice(1).map((r, i) => {
    const obj = { _row: i + 2 };
    hdr.forEach((k, idx) => obj[k] = r[idx]);
    return obj;
  });
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "ping";
    const ss = getSpreadsheet();
    if (action === "ping") return jsonOut({ ok: true, service: "MCU Encyclopedia API" });
    if (action === "get_leaderboard") return jsonOut(handleGetLeaderboard(ss));
    if (action === "get_posts") return jsonOut(handleGetPosts(ss));
    return jsonOut({ ok: false, error: "Unknown GET action" });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = body.action || "";
    const ss = getSpreadsheet();
    switch (action) {
      case "register": return jsonOut(handleRegister(ss, body));
      case "verify_email": return jsonOut(handleVerifyEmail(ss, body));
      case "login": return jsonOut(handleLogin(ss, body));
      case "forgot_password": return jsonOut(handleForgotPassword(ss, body));
      case "reset_password": return jsonOut(handleResetPassword(ss, body));
      case "sync_profile": return jsonOut(handleSyncProfile(ss, body));
      case "save_score": return jsonOut(handleSaveScore(ss, body));
      case "submit_post": return jsonOut(handleSubmitPost(ss, body));
      case "toggle_upvote": return jsonOut(handleToggleUpvote(ss, body));
      case "add_comment": return jsonOut(handleAddComment(ss, body));
      default: return jsonOut({ ok: false, error: "Unknown POST action" });
    }
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function handleRegister(ss, b) {
  const email = String(b.email || "").trim().toLowerCase();
  const username = String(b.username || "").trim();
  const password = String(b.password || "");
  if (!email || !email.includes("@")) return { ok: false, error: "Email tidak valid" };
  if (username.length < 2) return { ok: false, error: "Nama pengguna minimal 2 karakter" };
  if (password.length < 6) return { ok: false, error: "Password minimal 6 karakter" };

  const shU = ensureSheet(ss, SHEET_NAMES.users, ["email", "username", "passwordHash", "salt", "verified", "createdAt", "currentStreak", "bestStreak", "watchedCount", "easterEggCount", "totalXp", "perfectRuns", "bestAnswerStreak"]);
  const users = readRows(shU);
  if (users.some(u => String(u.email).toLowerCase() === email)) {
    return { ok: false, error: "Email sudah terdaftar" };
  }
  if (users.some(u => String(u.username).trim().toLowerCase() === username.toLowerCase())) {
    return { ok: false, error: "Username sudah dipakai, pilih username lain" };
  }

  const salt = Utilities.getUuid();
  const hash = sha256(salt + ":" + password);
  const now = new Date().toISOString();
  shU.appendRow([email, username, hash, salt, false, now, 1, 1, 0, 0, 0, 0, 0]);

  const code = genCode6();
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const shV = ensureSheet(ss, SHEET_NAMES.verifications, ["email", "code", "expiresAt", "used"]);
  shV.appendRow([email, code, expires, false]);

  MailApp.sendEmail({
    to: email,
    subject: "Kode Verifikasi Email — Ensiklopedia MCU",
    htmlBody: `<p>Halo <b>${username}</b>,</p><p>Kode verifikasi akun Ensiklopedia MCU kamu adalah:</p><h2 style="letter-spacing:4px">${code}</h2><p>Kode ini berlaku selama 15 menit.</p>`
  });

  return { ok: true, message: "Kode verifikasi 6 digit telah dikirim ke email kamu." };
}

function handleVerifyEmail(ss, b) {
  const email = String(b.email || "").trim().toLowerCase();
  const code = String(b.code || "").trim();
  const shV = ensureSheet(ss, SHEET_NAMES.verifications, ["email", "code", "expiresAt", "used"]);
  const rows = readRows(shV).filter(r => String(r.email).toLowerCase() === email && String(r.code) === code && !r.used);
  if (!rows.length) return { ok: false, error: "Kode verifikasi tidak valid atau sudah digunakan" };

  const latest = rows[rows.length - 1];
  if (new Date(latest.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: "Kode verifikasi sudah kedaluwarsa" };
  }
  shV.getRange(latest._row, 4).setValue(true);

  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const users = readRows(shU);
  const u = users.find(x => String(x.email).toLowerCase() === email);
  if (!u) return { ok: false, error: "Akun tidak ditemukan" };
  shU.getRange(u._row, 5).setValue(true);

  return {
    ok: true,
    user: {
      email: u.email, username: u.username, verified: true,
      currentStreak: Number(u.currentStreak || 1),
      bestStreak: Number(u.bestStreak || 1),
      totalXp: Number(u.totalXp || 0)
    }
  };
}

function handleLogin(ss, b) {
  const identifier = String(b.username || b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const u = readRows(shU).find(x => String(x.username).trim().toLowerCase() === identifier || String(x.email).trim().toLowerCase() === identifier);
  if (!u) return { ok: false, error: "Username belum terdaftar" };
  if (sha256(u.salt + ":" + password) !== u.passwordHash) return { ok: false, error: "Password salah" };
  if (!u.verified) return { ok: false, needsVerification: true, email: u.email, error: "Email belum diverifikasi. Masukkan kode OTP 6 digit." };
  return {
    ok: true,
    user: {
      email: u.email, username: u.username, verified: true,
      currentStreak: Number(u.currentStreak || 1),
      bestStreak: Number(u.bestStreak || 1),
      totalXp: Number(u.totalXp || 0)
    }
  };
}


function handleForgotPassword(ss, b) {
  const email = String(b.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { ok: false, error: "Email tidak valid" };
  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const u = readRows(shU).find(x => String(x.email).trim().toLowerCase() === email);
  if (!u) return { ok: false, error: "Email tidak terdaftar" };

  const code = genCode6();
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const shV = ensureSheet(ss, SHEET_NAMES.verifications, ["email", "code", "expiresAt", "used"]);
  shV.appendRow([email, code, expires, false]);

  MailApp.sendEmail({
    to: email,
    subject: "Kode Reset Password — Ensiklopedia MCU",
    htmlBody: `<p>Halo <b>${u.username}</b>,</p><p>Kami menerima permintaan reset password untuk akun Ensiklopedia MCU kamu. Kode OTP reset password:</p><h2 style="letter-spacing:4px">${code}</h2><p>Kode ini berlaku selama 15 menit. Abaikan email ini jika kamu tidak memintanya.</p>`
  });
  return { ok: true, message: "Kode reset password 6 digit telah dikirim ke email kamu." };
}

function handleResetPassword(ss, b) {
  const email = String(b.email || "").trim().toLowerCase();
  const code = String(b.code || "").trim();
  const newPassword = String(b.newPassword || "");
  if (!email || !email.includes("@")) return { ok: false, error: "Email tidak valid" };
  if (newPassword.length < 6) return { ok: false, error: "Password baru minimal 6 karakter" };

  const shV = ensureSheet(ss, SHEET_NAMES.verifications, ["email", "code", "expiresAt", "used"]);
  const rows = readRows(shV).filter(r => String(r.email).trim().toLowerCase() === email && String(r.code) === code && !r.used);
  if (!rows.length) return { ok: false, error: "Kode OTP tidak valid atau sudah digunakan" };

  const latest = rows[rows.length - 1];
  if (new Date(latest.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: "Kode OTP sudah kedaluwarsa" };
  }
  shV.getRange(latest._row, 4).setValue(true);

  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const u = readRows(shU).find(x => String(x.email).trim().toLowerCase() === email);
  if (!u) return { ok: false, error: "Akun tidak ditemukan" };

  const salt = Utilities.getUuid();
  const hash = sha256(salt + ":" + newPassword);
  shU.getRange(u._row, 3).setValue(hash);
  shU.getRange(u._row, 4).setValue(salt);

  return { ok: true, message: "Password berhasil diperbarui! Silakan login dengan password baru." };
}

function handleSyncProfile(ss, b) {
  const email = String(b.email || "").trim().toLowerCase();
  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const u = readRows(shU).find(x => String(x.email).toLowerCase() === email);
  if (!u) return { ok: false, error: "User tidak ditemukan" };
  shU.getRange(u._row, 7).setValue(Number(b.currentStreak || 1));
  shU.getRange(u._row, 8).setValue(Math.max(Number(u.bestStreak || 1), Number(b.bestStreak || 1)));
  shU.getRange(u._row, 9).setValue(Number(b.watchedCount || 0));
  shU.getRange(u._row, 10).setValue(Number(b.easterEggCount || 0));
  shU.getRange(u._row, 11).setValue(Math.max(Number(u.totalXp || 0), Number(b.totalXp || 0)));
  shU.getRange(u._row, 12).setValue(Math.max(Number(u.perfectRuns || 0), Number(b.perfectRuns || 0)));
  shU.getRange(u._row, 13).setValue(Math.max(Number(u.bestAnswerStreak || 0), Number(b.bestAnswerStreak || 0)));
  return { ok: true };
}

function handleSaveScore(ss, b) {
  const sh = ensureSheet(ss, SHEET_NAMES.leaderboard, ["id", "email", "username", "phase", "difficulty", "score", "total", "pct", "timeSec", "answerStreak", "xpEarned", "createdAt"]);
  const id = Utilities.getUuid();
  sh.appendRow([
    id, String(b.email || ""), String(b.username || "Anonim"),
    String(b.phase || "all"), String(b.difficulty || "Sedang"),
    Number(b.score || 0), Number(b.total || 0), Number(b.pct || 0),
    Number(b.timeSec || 0), Number(b.answerStreak || 0), Number(b.xpEarned || 0),
    new Date().toISOString()
  ]);
  return { ok: true, id };
}

function handleGetLeaderboard(ss) {
  const shL = ensureSheet(ss, SHEET_NAMES.leaderboard, []);
  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const scores = readRows(shL).map(({ _row, email, ...rest }) => rest);
  const users = readRows(shU).filter(u => u.verified).map(u => ({
    username: u.username,
    currentStreak: Number(u.currentStreak || 0),
    bestStreak: Number(u.bestStreak || 0),
    watchedCount: Number(u.watchedCount || 0),
    easterEggCount: Number(u.easterEggCount || 0),
    totalXp: Number(u.totalXp || 0),
    perfectRuns: Number(u.perfectRuns || 0),
    bestAnswerStreak: Number(u.bestAnswerStreak || 0)
  }));
  return { ok: true, scores, users };
}

function handleSubmitPost(ss, b) {
  const sh = ensureSheet(ss, SHEET_NAMES.posts, ["id", "type", "title", "titleSlug", "category", "body", "sourceUrl", "isSpoiler", "authorEmail", "authorName", "upvotes", "upvotedBy", "createdAt"]);
  const id = Utilities.getUuid();
  sh.appendRow([
    id, String(b.type || "Teori"), String(b.title || ""), String(b.titleSlug || ""),
    String(b.category || "Umum"), String(b.body || ""), String(b.sourceUrl || ""),
    Boolean(b.isSpoiler), String(b.authorEmail || ""), String(b.authorName || "Anonim"),
    1, String(b.authorEmail || ""), new Date().toISOString()
  ]);
  return { ok: true, id };
}

function handleGetPosts(ss) {
  const shP = ensureSheet(ss, SHEET_NAMES.posts, []);
  const shC = ensureSheet(ss, SHEET_NAMES.comments, []);
  const comments = readRows(shC).map(({ _row, authorEmail, ...rest }) => rest);
  const posts = readRows(shP).map(({ _row, authorEmail, upvotedBy, ...rest }) => ({
    ...rest,
    comments: comments.filter(c => c.postId === rest.id)
  })).reverse();
  return { ok: true, posts };
}

function handleToggleUpvote(ss, b) {
  const email = String(b.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { ok: false, error: "Harus masuk akun untuk upvote" };
  const shU = ensureSheet(ss, SHEET_NAMES.users, []);
  const userRow = readRows(shU).find(u => String(u.email || "").trim().toLowerCase() === email);
  if (!userRow || !userRow.verified) return { ok: false, error: "Akun harus terverifikasi untuk upvote" };

  const sh = ensureSheet(ss, SHEET_NAMES.posts, []);
  const row = readRows(sh).find(p => p.id === b.postId);
  if (!row) return { ok: false, error: "Post tidak ditemukan" };
  const voters = String(row.upvotedBy || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const idx = voters.indexOf(email);
  let upvoted = false;
  if (idx >= 0) {
    voters.splice(idx, 1);
    upvoted = false;
  } else {
    voters.push(email);
    upvoted = true;
  }
  sh.getRange(row._row, 11).setValue(voters.length);
  sh.getRange(row._row, 12).setValue(voters.join(","));
  return { ok: true, upvotes: voters.length, upvoted };
}

function handleAddComment(ss, b) {
  const sh = ensureSheet(ss, SHEET_NAMES.comments, ["id", "postId", "authorEmail", "authorName", "body", "createdAt"]);
  const id = Utilities.getUuid();
  sh.appendRow([id, String(b.postId || ""), String(b.authorEmail || ""), String(b.authorName || "Anonim"), String(b.body || ""), new Date().toISOString()]);
  return { ok: true, id };
}
