const DOWNLOAD_DIR = "LinkedIn2Images";

// Response MIME type -> saved file extension
const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/pjpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};
const DEFAULT_EXT = "jpg";

// Filenames are chosen in onDeterminingFilename, once the response is known.
// download() queues an entry per URL:
//   { baseName }                  -> extension from the response MIME type
//   { filename, conflictAction }  -> exact name (used for the .md file)
const pendingNames = new Map(); // normalized url -> entry[]

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "downloadImage") {
    downloadImage(message.url, message.postId, message.index, message.post)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // keep message channel open for async response
  }

  if (message.action === "downloadBatch") {
    downloadBatch(message.images)
      .then((results) => sendResponse({ success: true, results }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

// Fires for every download in the browser; only rename the ones we started.
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  const entry =
    item.byExtensionId === chrome.runtime.id ? takePending(item.url, item.id) : undefined;
  if (!entry) {
    suggest();
    return;
  }
  suggest({
    filename: entry.filename ?? `${entry.baseName}.${extensionFromMime(item.mime)}`,
    conflictAction: entry.conflictAction ?? "uniquify",
  });
});

function normalizeUrl(url) {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
}

function addPending(url, entry) {
  const key = normalizeUrl(url);
  const queue = pendingNames.get(key) || [];
  queue.push(entry);
  pendingNames.set(key, queue);
}

function removePending(key, entry) {
  const queue = pendingNames.get(key);
  if (!queue) return;
  const i = queue.indexOf(entry);
  if (i >= 0) queue.splice(i, 1);
  if (queue.length === 0) pendingNames.delete(key);
}

// Prefer the entry already tied to this download id; otherwise the oldest
// one whose download() callback hasn't returned yet.
function takePending(url, downloadId) {
  const key = normalizeUrl(url);
  const queue = pendingNames.get(key) || [];
  const entry =
    queue.find((e) => e.downloadId === downloadId) ||
    queue.find((e) => e.downloadId === undefined);
  if (entry) removePending(key, entry);
  return entry;
}

// Drop entries of downloads that ended without reaching onDeterminingFilename
// (e.g. interrupted), so a later download of the same URL can't pick them up.
chrome.downloads.onChanged.addListener((delta) => {
  const state = delta.state?.current;
  if (state !== "interrupted" && state !== "complete") return;
  for (const [key, queue] of pendingNames) {
    const entry = queue.find((e) => e.downloadId === delta.id);
    if (entry) removePending(key, entry);
  }
});

function extensionFromMime(mime) {
  const type = (mime || "").split(";")[0].trim().toLowerCase();
  return MIME_TO_EXT[type] || DEFAULT_EXT;
}

function buildBaseName(postId, index) {
  const indexStr = index !== undefined && index !== null ? `-${index}` : "";
  return `${DOWNLOAD_DIR}/linkedin-${postId}${indexStr}`;
}

function startDownload(url, entry) {
  return new Promise((resolve, reject) => {
    addPending(url, entry);
    chrome.downloads.download({ url, conflictAction: "uniquify" }, (downloadId) => {
      if (chrome.runtime.lastError) {
        removePending(normalizeUrl(url), entry); // download never started
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        entry.downloadId = downloadId;
        resolve(downloadId);
      }
    });
  });
}

// Resolves with the download's final absolute path (after "uniquify" may
// have added " (1)"), or null if it was cancelled/interrupted or timed out.
function waitForFilename(downloadId, timeoutMs = 60000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (filename) => {
      if (settled) return;
      settled = true;
      chrome.downloads.onChanged.removeListener(onChanged);
      clearTimeout(timer);
      resolve(filename || null);
    };
    const onChanged = (delta) => {
      if (delta.id !== downloadId) return;
      if (delta.filename?.current) finish(delta.filename.current);
      else if (delta.state?.current === "interrupted") finish(null);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    chrome.downloads.onChanged.addListener(onChanged);
    // The name may already be set before the listener was attached
    chrome.downloads.search({ id: downloadId }, (items) => {
      if (chrome.runtime.lastError) return;
      const item = items && items[0];
      if (item?.filename) finish(item.filename);
      else if (!item || item.state === "interrupted") finish(null);
    });
  });
}

function markdownPath(fileName) {
  return fileName.replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29");
}

function buildMarkdown(post, imageFileName) {
  const lines = ["---"];
  if (post.author) lines.push(`author: ${JSON.stringify(post.author)}`);
  if (post.authorUrl) lines.push(`author_url: ${JSON.stringify(post.authorUrl)}`);
  if (post.url) lines.push(`url: ${JSON.stringify(post.url)}`);
  lines.push(`saved_at: ${JSON.stringify(new Date().toISOString())}`);
  lines.push("---", "");
  if (post.text) lines.push(post.text, "");
  lines.push(`![](${markdownPath(imageFileName)})`, "");
  return lines.join("\n");
}

// Saves the post as <image name>.md next to the image, so both share one name.
async function savePostMarkdown(imageDownloadId, post) {
  const imagePath = await waitForFilename(imageDownloadId);
  if (!imagePath) return false; // image never got a name; skip its .md

  const imageFileName = imagePath.split(/[\\/]/).pop();
  const mdName = `${DOWNLOAD_DIR}/${imageFileName.replace(/\.[^.]*$/, "")}.md`;
  const md = buildMarkdown(post, imageFileName);
  // The image name is already unique, so a same-named .md can only be an
  // older copy of this post's text: overwrite it to keep the names paired.
  await startDownload(`data:text/markdown;charset=utf-8,${encodeURIComponent(md)}`, {
    filename: mdName,
    conflictAction: "overwrite",
  });
  return true;
}

async function downloadImage(url, postId, index, post) {
  const downloadId = await startDownload(url, { baseName: buildBaseName(postId, index) });
  if (post && (post.text || post.url)) {
    try {
      await savePostMarkdown(downloadId, post);
    } catch (err) {
      console.warn("[LinkedIn2Images] Failed to save post text:", err.message);
    }
  }
  return downloadId;
}

async function downloadBatch(images) {
  const results = [];
  for (let i = 0; i < images.length; i++) {
    const { url, postId, index, post } = images[i];
    try {
      const downloadId = await downloadImage(url, postId, index ?? i, post);
      results.push({ url, success: true, downloadId });
    } catch (err) {
      results.push({ url, success: false, error: err.message });
    }
    // Small delay between downloads to avoid overwhelming
    if (i < images.length - 1) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  return results;
}
