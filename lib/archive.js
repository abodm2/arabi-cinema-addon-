"use strict";

function isPublicDomainLicense(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.some(entry => {
    if (typeof entry !== "string") return false;
    try {
      const license = new URL(entry);
      if (license.protocol !== "https:" || license.hostname.toLowerCase() !== "creativecommons.org") {
        return false;
      }
      if (license.username || license.password || license.port) return false;
      const path = license.pathname.replace(/\\/+$/, "");
      return path === "/publicdomain/mark/1.0" ||
        path === "/publicdomain/zero/1.0";
    } catch {
      return false;
    }
  });
}

function escapeSearchText(value) {
  return String(value || "")
    .trim()
    .slice(0, 100)
    .replace(/[+\\-&|!(){}\\[\\]^"~*?:\\\\/]/g, " ")
    .replace(/\\s+/g, " ")
    .trim();
}

function choosePublicMp4(files) {
  if (!Array.isArray(files)) return null;
  return files
    .filter(file => {
      if (!file || typeof file.name !== "string" || !file.name.toLowerCase().endsWith(".mp4")) {
        return false;
      }
      const isPrivate = file.private === true ||
        file.private === 1 ||
        String(file.private).toLowerCase() === "true";
      return !isPrivate;
    })
    .sort((a, b) => Number(b.size || 0) - Number(a.size || 0))[0] || null;
}

function normalizeSubjects(subject) {
  if (Array.isArray(subject)) return subject.filter(value => typeof value === "string");
  if (typeof subject === "string") {
    return subject.split(";").map(value => value.trim()).filter(Boolean);
  }
  return [];
}

module.exports = {
  isPublicDomainLicense,
  escapeSearchText,
  choosePublicMp4,
  normalizeSubjects
};
