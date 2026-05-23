const items = [];

const allowedDomains = ["linkedin.", "indeed.", "stepstone.", "xing.", "glassdoor."];
const blockedMarkers = [
  "unsubscribe",
  "privacy",
  "preferences",
  "settings",
  "imgping",
  "pixel",
  "tracking",
  "email/open",
  "open?"
];
const jobPathMarkers = [
  "/jobs/view",
  "/comm/jobs/view",
  "/viewjob",
  "/rc/clk",
  "/stellenangebote",
  "/job/",
  "/jobs/",
  "/stellen/",
  "/karriere/",
  "/career/",
  "/careers/"
];

function textOf(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function decodeBase64Url(value) {
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(normalized, "base64").toString("utf8");
  } catch {
    return "";
  }
}

function stripHtml(input) {
  return textOf(input)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(input) {
  let value = textOf(input).replace(/&amp;/g, "&").trim().replace(/[).,;\]]+$/g, "");
  for (let i = 0; i < 3; i++) {
    try {
      const decoded = decodeURIComponent(value);
      if (decoded === value) break;
      value = decoded;
    } catch {
      break;
    }
  }
  return value;
}

function unwrapRedirect(input) {
  const value = normalizeUrl(input);
  try {
    const url = new URL(value);
    for (const key of ["url", "u", "target", "redirect", "redirect_url", "destination", "to", "continue", "adurl", "q"]) {
      const candidate = url.searchParams.get(key);
      if (candidate && /^https?:\/\//i.test(candidate)) return unwrapRedirect(candidate);
    }
    if (url.hostname.includes("indeed.") && url.searchParams.get("jk")) {
      return `${url.protocol}//${url.hostname.replace("subscriptions.", "www.")}/viewjob?jk=${url.searchParams.get("jk")}`;
    }
  } catch {
    return value;
  }
  return value;
}

function scoreUrl(input) {
  const value = unwrapRedirect(input);
  let url;
  try {
    url = new URL(value);
  } catch {
    return -100;
  }

  const lower = value.toLowerCase();
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  let score = 10;

  if (!allowedDomains.some((domain) => host.includes(domain))) score -= 100;
  if (blockedMarkers.some((marker) => lower.includes(marker))) score -= 80;
  if (host.startsWith("subscriptions.") || host.startsWith("email.")) score -= 40;
  if ([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].some((ext) => path.endsWith(ext))) score -= 80;
  if (jobPathMarkers.some((marker) => path.includes(marker))) score += 70;
  if (host.includes("linkedin.") && (path.includes("/jobs/") || lower.includes("currentjobid="))) score += 50;
  if (host.includes("indeed.") && (path.includes("viewjob") || lower.includes("jk="))) score += 50;
  if (host.includes("stepstone.") && (path.includes("job") || path.includes("stellen"))) score += 50;
  if (host.includes("xing.") && path.includes("jobs")) score += 50;
  if (host.includes("glassdoor.") && path.includes("job")) score += 50;
  if (value.length > 900) score -= 10;

  return score;
}

function extractAnchors(html) {
  const anchors = [];
  const regex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = regex.exec(textOf(html))) !== null) {
    anchors.push({
      url: unwrapRedirect(match[1]),
      label: stripHtml(match[2])
    });
  }
  return anchors;
}

function extractPlainLinks(input) {
  const matches = textOf(input).match(/https?:\/\/[^\s"'<>]+/g) || [];
  return matches.map((url) => ({ url: unwrapRedirect(url), label: "" }));
}

function cleanTitle(value) {
  return stripHtml(value)
    .replace(/job alert|jobs?|stellenangebote?|recommended|new|neu|apply now|view job/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[-:| ]+|[-:| ]+$/g, "")
    .slice(0, 180);
}

function titleFrom(link, subject) {
  const label = cleanTitle(link.label);
  if (label.length >= 8 && !/^(apply|bewerben|view|anzeigen|mehr|details)$/i.test(label)) return label;
  return cleanTitle(subject) || "Job alert";
}

function inferCompany(from) {
  const lower = from.toLowerCase();
  if (lower.includes("linkedin")) return "LinkedIn alert";
  if (lower.includes("indeed")) return "Indeed alert";
  if (lower.includes("stepstone")) return "StepStone alert";
  if (lower.includes("xing")) return "XING alert";
  if (lower.includes("glassdoor")) return "Glassdoor alert";
  return "Email job alert";
}

function inferLocation(text) {
  const locations = ["München", "Munich", "Nürnberg", "Nuremberg", "Erlangen", "Augsburg", "Regensburg", "Bavaria", "Bayern"];
  const lower = text.toLowerCase();
  return locations.find((location) => lower.includes(location.toLowerCase())) || "Bavaria";
}

for (const item of $input.all()) {
  const json = item.json;
  const subject = textOf(json.subject || json.Subject || "Job alert");
  const from = textOf(json.from || json.From || "Job alert");
  const htmlBody = textOf(json.html || json.textHtml || json.body?.html || "");
  const encodedBody = textOf(json.payload?.body?.data || "");
  const decodedBody = encodedBody ? decodeBase64Url(encodedBody) : "";
  const html = [htmlBody, decodedBody, textOf(json.body)].join("\n");
  const text = stripHtml(json.text || json.textPlain || json.body?.text || html || JSON.stringify(json));

  const allLinks = [...extractAnchors(html), ...extractPlainLinks(`${html}\n${text}`)]
    .map((link) => ({ ...link, url: unwrapRedirect(link.url), score: scoreUrl(link.url) }))
    .filter((link) => link.score > 0)
    .sort((a, b) => b.score - a.score);

  const deduped = [];
  const seen = new Set();
  for (const link of allLinks) {
    if (seen.has(link.url)) continue;
    seen.add(link.url);
    deduped.push(link);
  }

  const bestLinks = deduped.slice(0, 5);
  const candidateUrls = deduped.slice(0, 12).map((link) => link.url);

  for (let index = 0; index < bestLinks.length; index++) {
    const link = bestLinks[index];
    const title = titleFrom(link, subject);
    items.push({
      json: {
        source: "n8n_email_alert",
        title: bestLinks.length > 1 ? `${title} #${index + 1}` : title,
        company: inferCompany(from),
        location: inferLocation(`${subject}\n${text}`),
        apply_url: link.url,
        candidate_urls: candidateUrls,
        description: `${subject}\n\nFrom: ${from}\n\n${text}`.slice(0, 8000)
      }
    });
  }
}

return items;
