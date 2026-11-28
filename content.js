(() => {
  "use strict";

  const DOWNLOAD_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </svg>`;

  const PROCESSED_ATTR = "data-li2img-processed";
  const LOG_PREFIX = "[LinkedIn2Images]";

  function log(...args) {
    console.log(LOG_PREFIX, ...args);
  }

  // ── URL Utilities ──

  function getImageUrl(img) {
    // Collect all candidate URLs and pick the best one
    const candidates = [];

    // 1) data-delayed-url (often highest res on LinkedIn)
    const delayedUrl = img.getAttribute("data-delayed-url");
    if (delayedUrl && delayedUrl.startsWith("http")) {
      candidates.push(delayedUrl);
    }

    // 2) srcset - pick the largest
    const srcset = img.getAttribute("srcset");
    if (srcset) {
      const parsed = srcset
        .split(",")
        .map((s) => s.trim().split(/\s+/))
        .filter(([url]) => url && url.startsWith("http"))
        .sort((a, b) => {
          const aw = parseFloat(a[1]) || 0;
          const bw = parseFloat(b[1]) || 0;
          return bw - aw;
        });
      if (parsed.length > 0) {
        candidates.push(parsed[0][0]);
      }
    }

    // 3) src attribute
    const src = img.getAttribute("src") || img.src;
    if (src && src.startsWith("http")) {
      candidates.push(src);
    }

    // 4) data-src (common lazy-load pattern)
    const dataSrc = img.getAttribute("data-src");
    if (dataSrc && dataSrc.startsWith("http")) {
      candidates.push(dataSrc);
    }

    // Return the first valid candidate (priority order above)
    return candidates.length > 0 ? candidates[0] : null;
  }

  function isProfileOrIcon(img) {
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.width <= 80 && rect.height <= 80) {
      return true;
    }

    // Check ancestor classes for profile/avatar patterns
    let el = img;
    for (let i = 0; i < 6 && el; i++) {
      const cl = (typeof el.className === "string") ? el.className.toLowerCase() : "";
      if (
        cl.includes("profile") ||
        cl.includes("actor-image") ||
        cl.includes("presence") ||
        cl.includes("entityphoto") ||
        cl.includes("avatar") ||
        cl.includes("member-photo") ||
        cl.includes("evi-image") ||
        cl.includes("comment-item__post-meta") ||
        cl.includes("artdeco-entity-image")
      ) {
        return true;
      }
      el = el.parentElement;
    }

    return false;
  }

  // Judged by the URL that would be downloaded (not the raw src), so a lazy
  // image whose src is still a data: placeholder isn't mistaken for UI.
  function isUIElement(img, url) {
    const src = url.toLowerCase();
    // Skip tracking pixels, UI icons
    if (
      src.includes("/tracking/") ||
      src.includes("/beacon/") ||
      src.includes("static-exp") ||
      (src.includes("/li/") && !src.includes("/dms/")) ||
      src.includes("pixel")
    ) {
      return true;
    }

    // Skip images with alt text suggesting UI elements
    const alt = (img.getAttribute("alt") || "").toLowerCase();
    if (alt === "linkedin" || alt === "logo" || alt === "icon") {
      return true;
    }

    return false;
  }

  function extractPostId(img) {
    let el = img;
    for (let i = 0; i < 25 && el; i++) {
      // Check data-urn
      const urn = el.getAttribute("data-urn") || el.getAttribute("data-entity-urn");
      if (urn) {
        const match = urn.match(/activity:(\d+)/);
        if (match) return match[1];
        const ugcMatch = urn.match(/ugcPost:(\d+)/);
        if (ugcMatch) return ugcMatch[1];
      }
      // Check data-id
      const dataId = el.getAttribute("data-id");
      if (dataId) {
        const match = dataId.match(/(\d{10,})/);
        if (match) return match[1];
      }
      el = el.parentElement;
    }
    // Newer pages (e.g. profile "Featured") wrap the image in a link to the post
    const link = findPostLink(img);
    if (link) return link.getAttribute("href").match(POST_URN_RE)[0].split(":").pop();
    // Fallback: hash the URL
    const url = getImageUrl(img) || "";
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      hash = ((hash << 5) - hash + url.charCodeAt(i)) | 0;
    }
    return Math.abs(hash).toString(36);
  }

  // ── Post Text Extraction ──

  const POST_URN_RE = /urn:li:(?:activity|ugcPost|share):\d+/;

  // Tried in order; the first match outside the comments section wins
  const POST_TEXT_SELECTORS = [
    ".update-components-update-v2__commentary",
    ".feed-shared-update-v2__description",
    ".feed-shared-inline-show-more-text",
    ".update-components-text",
    ".feed-shared-text",
    "[data-test-id='main-feed-activity-card__commentary']",
    ".attributed-text-segment-list__content",
  ];

  const AUTHOR_NAME_SELECTORS = [
    ".update-components-actor__title span[aria-hidden='true']",
    ".update-components-actor__name span[aria-hidden='true']",
    ".update-components-actor__title",
    ".update-components-actor__name",
    ".feed-shared-actor__name",
  ];

  const AUTHOR_LINK_SELECTORS = [
    "a.update-components-actor__meta-link",
    "a.update-components-actor__image",
    ".update-components-actor a[href*='/in/']",
    ".update-components-actor a[href*='/company/']",
  ];

  const BLOCK_TAGS = new Set(["P", "DIV", "LI", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6"]);
  const SKIP_TAGS = new Set(["button", "script", "style", "svg", "img", "video"]);

  function findPostLink(img) {
    for (let el = img; el; el = el.parentElement) {
      if (isPostLink(el)) return el;
    }
    return null;
  }

  // { root, urn, fromLink } for the post containing img, or null.
  function findPostRoot(img) {
    // Feed posts carry the post URN in a data attribute
    let el = img;
    for (let i = 0; i < 25 && el; i++) {
      for (const attr of ["data-urn", "data-entity-urn", "data-id"]) {
        const match = (el.getAttribute(attr) || "").match(POST_URN_RE);
        if (match) return { root: el, urn: match[0], fromLink: false };
      }
      el = el.parentElement;
    }
    // Newer pages (e.g. profile "Featured") use hashed class names and no URN
    // attributes, but wrap the image in a link to the post; the card around
    // that link holds the post text.
    const link = findPostLink(img);
    if (link) {
      return {
        root: link.closest("[role='listitem'], li") || link.parentElement,
        urn: link.getAttribute("href").match(POST_URN_RE)[0],
        fromLink: true,
      };
    }
    const root = img.closest(".feed-shared-update-v2, [role='article'], article");
    return root ? { root, urn: "", fromLink: false } : null;
  }

  function isPostLink(el) {
    return el.tagName === "A" && POST_URN_RE.test(el.getAttribute("href") || "");
  }

  // For cards without semantic class names: the element holding the most
  // direct text. Text inside other links (mentions, profiles) or buttons is
  // skipped, but not text inside a link to the post itself, since the post
  // link may wrap the whole card.
  function findLongestTextBlock(root) {
    let best = null;
    let bestLen = 0;
    for (const el of root.querySelectorAll("*")) {
      if (SKIP_TAGS.has(el.localName) || isInComments(el, root)) continue;
      const wrapper = el.closest("a, button");
      if (wrapper && root.contains(wrapper) && !isPostLink(wrapper)) continue;
      let own = 0;
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) own += node.textContent.trim().length;
      }
      if (own > bestLen) {
        best = el;
        bestLen = own;
      }
    }
    return best;
  }

  function isInComments(el, root) {
    const comment = el.closest("[class*='comments-comment']");
    return !!comment && root.contains(comment);
  }

  function cleanHref(anchor) {
    let url;
    try {
      url = new URL(anchor.href);
    } catch {
      return "";
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    // Drop tracking params from LinkedIn profile/company links
    if (/(^|\.)linkedin\.com$/.test(url.hostname) && /^\/(in|company|school)\//.test(url.pathname)) {
      url.search = "";
      url.hash = "";
    }
    return url.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  }

  function preservesNewlines(el) {
    const ws = el ? window.getComputedStyle(el).whiteSpace : "";
    return /^(pre|pre-wrap|pre-line|break-spaces)$/.test(ws);
  }

  function collectText(node) {
    let out = "";
    let keepNewlines = null;
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (keepNewlines === null) keepNewlines = preservesNewlines(node);
        out += keepNewlines ? child.textContent : child.textContent.replace(/\s+/g, " ");
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        out += elementToText(child);
      }
    }
    return out;
  }

  function elementToText(el) {
    if (el.tagName === "BR") return "\n";
    if (SKIP_TAGS.has(el.localName)) return "";
    // Screen-reader-only text (e.g. the "hashtag" label before "#tag")
    if (el.classList.contains("visually-hidden") || el.classList.contains("a11y-text")) return "";

    const inner = collectText(el);
    if (el.tagName === "A") return linkToMarkdown(el, inner);
    if (BLOCK_TAGS.has(el.tagName)) return `\n${inner}\n`;
    return inner;
  }

  function linkToMarkdown(anchor, inner) {
    const text = inner.replace(/\s+/g, " ").trim();
    if (!text) return "";
    const href = cleanHref(anchor);
    // Hashtags stay plain text
    if (!href || text.startsWith("#") || href.includes("/feed/hashtag/")) return text;
    return `[${text.replace(/[[\]]/g, "\\$&")}](${href})`;
  }

  // Single line breaks become Markdown hard breaks so the post keeps its layout
  function formatParagraphs(raw) {
    const lines = raw.replace(/ /g, " ").split("\n").map((l) => l.trim());
    const paragraphs = [];
    let current = [];
    for (const line of lines) {
      if (line) {
        current.push(line);
      } else if (current.length) {
        paragraphs.push(current);
        current = [];
      }
    }
    if (current.length) paragraphs.push(current);
    return paragraphs.map((p) => p.join("  \n")).join("\n\n");
  }

  function findPostTextElement(root) {
    for (const sel of POST_TEXT_SELECTORS) {
      for (const el of root.querySelectorAll(sel)) {
        if (!isInComments(el, root)) return el;
      }
    }
    return null;
  }

  function firstMatch(root, selectors) {
    for (const sel of selectors) {
      const el = root.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function firstText(root, selectors) {
    for (const sel of selectors) {
      const el = root.querySelector(sel);
      const text = el ? el.textContent.replace(/\s+/g, " ").trim() : "";
      if (text) return text;
    }
    return "";
  }

  // Returns { url, author, authorUrl, text } for the post containing img,
  // or null when the image isn't part of a recognizable post.
  function extractPost(img) {
    const found = findPostRoot(img);
    if (!found) return null;

    const { root, urn, fromLink } = found;
    // The longest-text fallback is only for link-found cards: on feed posts
    // without text it would pick up the author's headline instead.
    const textEl = findPostTextElement(root) || (fromLink ? findLongestTextBlock(root) : null);
    const authorLink = firstMatch(root, AUTHOR_LINK_SELECTORS);
    const post = {
      url: urn ? `https://www.linkedin.com/feed/update/${urn}/` : "",
      author: firstText(root, AUTHOR_NAME_SELECTORS),
      authorUrl: authorLink ? cleanHref(authorLink) : "",
      text: textEl ? formatParagraphs(collectText(textEl)) : "",
    };
    return post.text || post.url ? post : null;
  }

  // ── "…see more" Expansion ──
  // LinkedIn only renders the part of a long post before "…더보기 / …more";
  // the rest appears after the control is clicked.

  const SEE_MORE_SELECTORS = [
    ".feed-shared-inline-show-more-text__see-more-less-toggle",
    "button.see-more",
  ];
  const SEE_MORE_LABEL_RE = /^(?:…|\.\.\.)?\s*(?:더\s*보기|(?:see |show )?more)$/i;

  function findSeeMoreControls(root) {
    const found = new Set(root.querySelectorAll(SEE_MORE_SELECTORS.join(",")));
    for (const el of root.querySelectorAll("button, [role='button']")) {
      const label = el.textContent.replace(/\s+/g, " ").trim();
      if (label.length <= 20 && SEE_MORE_LABEL_RE.test(label)) found.add(el);
    }
    return [...found].filter(
      (el) =>
        !isInComments(el, root) &&
        !(el.tagName === "A" && el.hasAttribute("href")) && // never navigate away
        el.getAttribute("aria-expanded") !== "true" &&
        el.getClientRects().length > 0 // visible
    );
  }

  // Resolves true once no "see more" control is left and the post has been
  // quiet for quietMs; false if that doesn't happen within timeoutMs.
  function waitForExpansion(root, timeoutMs = 3000, quietMs = 150) {
    return new Promise((resolve) => {
      let quietTimer = null;
      const finish = (ok) => {
        observer.disconnect();
        clearTimeout(hardTimer);
        clearTimeout(quietTimer);
        resolve(ok);
      };
      const check = () => {
        clearTimeout(quietTimer);
        quietTimer = setTimeout(() => {
          if (findSeeMoreControls(root).length === 0) finish(true);
        }, quietMs);
      };
      const observer = new MutationObserver(check);
      observer.observe(root, { childList: true, subtree: true, characterData: true });
      const hardTimer = setTimeout(() => finish(findSeeMoreControls(root).length === 0), timeoutMs);
      check();
    });
  }

  async function expandPostText(root) {
    const controls = findSeeMoreControls(root);
    if (controls.length === 0) return;
    controls.forEach((el) => el.click());
    const expanded = await waitForExpansion(root);
    if (!expanded) log("Post text may be truncated: '…more' did not expand in time");
  }

  // Like extractPost, but first expands a truncated post so the full text is saved.
  async function extractFullPost(img) {
    const found = findPostRoot(img);
    if (found) await expandPostText(found.root);
    return extractPost(img);
  }

  // url -> post for the given image URLs; each post is expanded only once.
  async function getPostsForUrls(urls) {
    const wanted = new Set(urls);
    const byRoot = new Map(); // post root -> Promise<post>
    const pending = [];
    for (const img of document.querySelectorAll(`img[${PROCESSED_ATTR}]`)) {
      const url = getImageUrl(img);
      if (!wanted.has(url)) continue;
      wanted.delete(url);
      const found = findPostRoot(img);
      const key = found ? found.root : img;
      if (!byRoot.has(key)) byRoot.set(key, extractFullPost(img));
      pending.push(byRoot.get(key).then((post) => [url, post]));
    }
    return Object.fromEntries(await Promise.all(pending));
  }

  // ── Button Creation ──

  function createDownloadButton(img) {
    const btn = document.createElement("button");
    btn.className = "li2img-btn";
    btn.title = "Download image";
    btn.innerHTML = DOWNLOAD_ICON_SVG;

    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (btn.classList.contains("li2img-downloading")) return;
      // Read the URL now: LinkedIn may have swapped the image since the button was added
      const imageUrl = getImageUrl(img);
      if (!imageUrl) return;
      btn.classList.add("li2img-downloading");

      const postId = extractPostId(img);
      const container = img.closest(".li2img-container");
      const siblings = container
        ? container.parentElement.querySelectorAll(".li2img-container")
        : [];
      const index = Array.from(siblings).indexOf(container);

      log("Downloading:", imageUrl, "postId:", postId);
      const post = await extractFullPost(img);

      chrome.runtime.sendMessage(
        {
          action: "downloadImage",
          url: imageUrl,
          postId: postId,
          index: index >= 0 ? index : 0,
          post: post,
        },
        (response) => {
          btn.classList.remove("li2img-downloading");
          if (chrome.runtime.lastError) {
            log("Download error:", chrome.runtime.lastError.message);
            return;
          }
          if (response?.success) {
            btn.classList.add("li2img-done");
            setTimeout(() => btn.classList.remove("li2img-done"), 2000);
          }
        }
      );
    });

    return btn;
  }

  // ── Image Processing ──

  function findPositionedAncestor(img) {
    let el = img.parentElement;
    for (let i = 0; i < 5 && el; i++) {
      const tag = el.tagName;
      if (tag === "DIV" || tag === "A" || tag === "FIGURE" || tag === "PICTURE") {
        return el;
      }
      const style = window.getComputedStyle(el);
      if (style.position !== "static" || style.overflow === "hidden") {
        return el;
      }
      el = el.parentElement;
    }
    return img.parentElement;
  }

  function wrapImageWithOverlay(img, imageUrl) {
    if (img.hasAttribute(PROCESSED_ATTR)) return;
    img.setAttribute(PROCESSED_ATTR, "true");

    const parent = findPositionedAncestor(img);
    if (!parent) return;

    const computed = window.getComputedStyle(parent);
    if (computed.position === "static") {
      parent.style.position = "relative";
    }
    parent.classList.add("li2img-container");

    const btn = createDownloadButton(img);
    parent.appendChild(btn);
    log("Added button for:", imageUrl.substring(0, 100));
  }

  // ── Core Scan ──

  const MIN_WIDTH = 150;
  const MIN_HEIGHT = 100;

  // One shared observer for images that aren't rendered yet (0×0); each is
  // checked again once it scrolls into view. observe() on an image that is
  // already observed is a no-op, so repeated scans don't pile up observers.
  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        visibilityObserver.unobserve(entry.target);
        setTimeout(() => evaluateImage(entry.target, { fromVisibility: true }), 200);
      }
    },
    { threshold: 0.1 }
  );

  // Adds a download button if img qualifies. Returns why it did or didn't.
  function evaluateImage(img, { fromVisibility = false } = {}) {
    if (img.hasAttribute(PROCESSED_ATTR) || !img.isConnected) return "done";
    const url = getImageUrl(img);
    if (!url) return "noUrl";
    if (isUIElement(img, url)) return "ui";
    if (isProfileOrIcon(img)) return "profile";

    const { width, height } = img.getBoundingClientRect();
    if (width >= MIN_WIDTH && height >= MIN_HEIGHT) {
      wrapImageWithOverlay(img, url);
      return "added";
    }
    // Not rendered yet: check again when visible. Not re-armed from the
    // visibility callback itself, or a visible 0×0 image would loop forever.
    if (width === 0 && height === 0 && !fromVisibility) {
      visibilityObserver.observe(img);
      return "hidden";
    }
    return "tooSmall";
  }

  function scanImages(imgs) {
    const counts = {};
    for (const img of imgs) {
      const result = evaluateImage(img);
      counts[result] = (counts[result] || 0) + 1;
    }
    if (counts.added) log(`Scan: ${counts.added} new images found.`, counts);
  }

  function scanForImages() {
    scanImages(document.querySelectorAll("img"));
  }

  // Images from DOM changes are batched and checked at most every 500 ms
  // (a throttle, so a constantly changing page can't postpone it forever).
  const queuedImages = new Set();
  let queueTimer = null;

  function queueImages(imgs) {
    for (const img of imgs) queuedImages.add(img);
    if (queueTimer) return;
    queueTimer = setTimeout(() => {
      queueTimer = null;
      const batch = [...queuedImages];
      queuedImages.clear();
      scanImages(batch);
    }, 500);
  }

  // ── Collect images for popup ──

  function collectImages() {
    const images = [];
    const seen = new Set();
    document.querySelectorAll(`img[${PROCESSED_ATTR}]`).forEach((img) => {
      const url = getImageUrl(img);
      if (url && !seen.has(url)) {
        seen.add(url);
        images.push({
          url: url,
          postId: extractPostId(img),
          thumbnail: img.src || url,
        });
      }
    });
    return images;
  }

  // ── Message Handling ──

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    // Popup asks for post text only at download time, so only the selected
    // posts get their "…more" expanded.
    if (msg.action === "getPosts") {
      getPostsForUrls(msg.urls || [])
        .then((posts) => sendResponse({ posts }))
        .catch((err) => sendResponse({ posts: {}, error: err.message }));
      return true;
    }

    if (msg.action === "getImages") {
      scanForImages();
      setTimeout(() => {
        sendResponse({ images: collectImages() });
      }, 300);
      return true;
    }

    if (msg.action === "rescan") {
      document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach((el) => {
        el.removeAttribute(PROCESSED_ATTR);
      });
      document.querySelectorAll(".li2img-btn").forEach((btn) => btn.remove());
      document.querySelectorAll(".li2img-container").forEach((el) => {
        el.classList.remove("li2img-container");
      });
      scanForImages();
      setTimeout(() => {
        sendResponse({ images: collectImages() });
      }, 500);
      return true;
    }

    if (msg.action === "debugInfo") {
      const allImgs = document.querySelectorAll("img");
      const info = {
        totalImages: allImgs.length,
        processedImages: document.querySelectorAll(`img[${PROCESSED_ATTR}]`).length,
        samples: [],
      };
      allImgs.forEach((img) => {
        if (info.samples.length < 15) {
          const rect = img.getBoundingClientRect();
          const src = img.getAttribute("src") || img.src || "";
          info.samples.push({
            src: src.substring(0, 150),
            displayW: Math.round(rect.width),
            displayH: Math.round(rect.height),
            classes: (typeof img.className === "string" ? img.className : "").substring(0, 100),
            alt: (img.getAttribute("alt") || "").substring(0, 50),
          });
        }
      });
      sendResponse(info);
      return true;
    }
  });

  // ── MutationObserver ──
  // Only images that were added, or whose source changed (lazy loading swaps
  // src / srcset / data-delayed-url), are checked; not every image on the page.

  const IMAGE_SOURCE_ATTRS = ["src", "srcset", "data-delayed-url"];

  const observer = new MutationObserver((mutations) => {
    const imgs = [];
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        if (mutation.target.tagName === "IMG") imgs.push(mutation.target);
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.tagName === "IMG") imgs.push(node);
        else imgs.push(...node.querySelectorAll("img"));
      }
    }
    if (imgs.length) queueImages(imgs);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: IMAGE_SOURCE_ATTRS,
  });

  // ── SPA Navigation ──

  let lastUrl = location.href;
  function checkUrlChange() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      log("URL changed, rescanning...");
      setTimeout(() => scanForImages(), 1500);
    }
  }

  const origPush = history.pushState;
  history.pushState = function (...args) {
    origPush.apply(this, args);
    checkUrlChange();
  };
  const origReplace = history.replaceState;
  history.replaceState = function (...args) {
    origReplace.apply(this, args);
    checkUrlChange();
  };
  window.addEventListener("popstate", checkUrlChange);

  // ── Init ──

  log("Content script loaded on:", location.href);
  scanForImages();
  setTimeout(() => scanForImages(), 2000);
  setTimeout(() => scanForImages(), 5000);
})();
