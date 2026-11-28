document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("image-grid");
  const footer = document.getElementById("footer");
  const notLinkedin = document.getElementById("not-linkedin");
  const noImages = document.getElementById("no-images");
  const reloadNeeded = document.getElementById("reload-needed");
  const reloadBtn = document.getElementById("reload-btn");
  const selectedCount = document.getElementById("selected-count");
  const downloadBtn = document.getElementById("download-btn");
  const rescanBtn = document.getElementById("rescan-btn");
  const selectAllBtn = document.getElementById("select-all-btn");

  let images = [];
  let selectedUrls = new Set();

  function isLinkedInTab(url) {
    return url && url.includes("linkedin.com");
  }

  function renderImages() {
    grid.innerHTML = "";
    reloadNeeded.style.display = "none";

    if (images.length === 0) {
      noImages.style.display = "";
      footer.style.display = "none";
      return;
    }

    noImages.style.display = "none";
    footer.style.display = "";

    images.forEach((img, idx) => {
      const item = document.createElement("div");
      item.className = "image-item" + (selectedUrls.has(img.url) ? " selected" : "");

      const thumb = document.createElement("img");
      thumb.src = img.thumbnail || img.url;
      thumb.alt = `Image ${idx + 1}`;
      thumb.loading = "lazy";

      const checkbox = document.createElement("div");
      checkbox.className = "checkbox";

      item.appendChild(thumb);
      item.appendChild(checkbox);

      item.addEventListener("click", () => {
        if (selectedUrls.has(img.url)) {
          selectedUrls.delete(img.url);
          item.classList.remove("selected");
        } else {
          selectedUrls.add(img.url);
          item.classList.add("selected");
        }
        updateCount();
      });

      grid.appendChild(item);
    });

    updateCount();
  }

  function updateCount() {
    const count = selectedUrls.size;
    selectedCount.textContent = `${count} selected`;
    downloadBtn.disabled = count === 0;
  }

  // No content script answering means the tab was opened before the
  // extension was installed or reloaded: it only needs a page reload.
  function showLoadFailure(noContentScript) {
    grid.innerHTML = "";
    footer.style.display = "none";
    if (noContentScript) {
      noImages.style.display = "none";
      reloadNeeded.style.display = "";
    } else {
      reloadNeeded.style.display = "none";
      noImages.style.display = "";
    }
  }

  function loadImages(tabId) {
    grid.innerHTML = '<div class="loading">Scanning...</div>';
    chrome.tabs.sendMessage(tabId, { action: "getImages" }, (response) => {
      if (chrome.runtime.lastError || !response) {
        showLoadFailure(!!chrome.runtime.lastError);
        return;
      }
      images = deduplicateImages(response.images || []);
      // Select all by default
      selectedUrls = new Set(images.map((img) => img.url));
      renderImages();
    });
  }

  function deduplicateImages(imgs) {
    const seen = new Set();
    return imgs.filter((img) => {
      if (seen.has(img.url)) return false;
      seen.add(img.url);
      return true;
    });
  }

  // Get current tab and start
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab || !isLinkedInTab(tab.url)) {
      notLinkedin.style.display = "";
      footer.style.display = "none";
      return;
    }

    loadImages(tab.id);

    reloadBtn.addEventListener("click", () => {
      chrome.tabs.reload(tab.id);
      window.close();
    });

    // Rescan button
    rescanBtn.addEventListener("click", () => {
      grid.innerHTML = '<div class="loading">Rescanning...</div>';
      chrome.tabs.sendMessage(tab.id, { action: "rescan" }, (response) => {
        if (chrome.runtime.lastError || !response) {
          showLoadFailure(!!chrome.runtime.lastError);
          return;
        }
        images = deduplicateImages(response.images || []);
        selectedUrls = new Set(images.map((img) => img.url));
        renderImages();
      });
    });

    // Select all toggle
    selectAllBtn.addEventListener("click", () => {
      if (selectedUrls.size === images.length) {
        // Deselect all
        selectedUrls.clear();
      } else {
        // Select all
        selectedUrls = new Set(images.map((img) => img.url));
      }
      renderImages();
    });

    // Download selected
    downloadBtn.addEventListener("click", () => {
      const toDownload = images
        .filter((img) => selectedUrls.has(img.url))
        .map((img, idx) => ({
          url: img.url,
          postId: img.postId,
          index: idx,
        }));

      if (toDownload.length === 0) return;

      downloadBtn.classList.add("downloading");
      downloadBtn.textContent = "Downloading...";

      // Post text is read (and "…more" expanded) only for the selected images
      const urls = toDownload.map((img) => img.url);
      chrome.tabs.sendMessage(tab.id, { action: "getPosts", urls }, (postResponse) => {
        const posts = (!chrome.runtime.lastError && postResponse?.posts) || {};
        toDownload.forEach((img) => (img.post = posts[img.url] || null));
        startBatch(toDownload);
      });
    });

    function startBatch(toDownload) {
      chrome.runtime.sendMessage(
        {
          action: "downloadBatch",
          images: toDownload,
        },
        (response) => {
          downloadBtn.classList.remove("downloading");
          if (response?.success) {
            const succeeded = response.results.filter((r) => r.success).length;
            downloadBtn.textContent = `Done! (${succeeded}/${toDownload.length})`;
            setTimeout(() => {
              downloadBtn.textContent = "Download Selected";
            }, 2000);
          } else {
            downloadBtn.textContent = "Error - Retry";
            setTimeout(() => {
              downloadBtn.textContent = "Download Selected";
            }, 2000);
          }
        }
      );
    }
  });
});
