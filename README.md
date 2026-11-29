# LinkedIn2Images

**English** | [한국어](README.ko.md)

A Chrome / Microsoft Edge extension that downloads images from LinkedIn posts and saves each post's text as a Markdown file next to the image. In the browser it's named **Image & Post Saver for LinkedIn**.

![Download button on a LinkedIn post image](docs/images/download-button.png)

## Features

- **One-click download** — hover over an image in a LinkedIn post and click the download button in its top-right corner.
- **Batch download** — open the toolbar popup to see every detected image, pick the ones you want, and download them together.
- **Post text as Markdown** — each image is saved with a `.md` file of the same name containing the post's text, author, and link.
- **Full text of long posts** — posts truncated with "…more" are expanded before the text is saved.
- **Correct file types** — the file extension follows the image's actual type (`jpg`, `png`, `gif`, `webp`, `avif`, `svg`).

## Installation

### Chrome Web Store

Install **Image & Post Saver for LinkedIn** from the [Chrome Web Store](https://chromewebstore.google.com/detail/image-post-saver-for-link/haahgmgpcfmopaoahlodcllaifcacgbe), then reload any LinkedIn tabs that were already open.

Microsoft Edge can install it from the same page: open the link in Edge, click **Allow extensions from other stores** in the banner at the top, and then add the extension.

### From source

To run the latest code from this repository, load it as an unpacked extension.

1. Get the code:
   ```sh
   git clone https://github.com/extox/LinkedIn2Images.git
   ```
   or download the ZIP from GitHub and unzip it.
2. Open the extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the `LinkedIn2Images` folder.
5. Reload any LinkedIn tabs that were already open.

## Usage

### Download a single image

Hover over an image in a post and click the round download button. A spinner shows while the post text is being read, and a check mark appears when the download has started.

### Download several images

1. Scroll through the feed so the images you want are loaded.
2. Click the extension's icon (Image & Post Saver) in the toolbar. All detected images are selected by default.
3. Click an image to toggle it, use **All** to select or deselect everything, or click the rescan button to look for new images.
4. Click **Download Selected**.

Profile photos, icons, and images smaller than 150×100 px are skipped.

## Output

Files are saved to `LinkedIn2Images/` inside your Downloads folder:

```
Downloads/LinkedIn2Images/
├── linkedin-7300000000000000001-0.jpg
├── linkedin-7300000000000000001-0.md
├── linkedin-7300000000000000001-1.png
└── linkedin-7300000000000000001-1.md
```

- `7300000000000000001` is the LinkedIn post ID (a short hash is used when no ID can be found).
- The number after it tells images from the same post apart.
- If a file with the same name already exists, ` (1)` is added to the image's name, and its `.md` file gets the same name.
- An image that isn't part of a post (e.g. a banner) is saved without a `.md` file.

The post on LinkedIn (left) and the saved `.md` file and image (right):

![A LinkedIn post next to its saved Markdown file and image](docs/images/saved-markdown.png)

Example `.md` file:

```markdown
---
author: "SJ Kim"
author_url: "https://www.linkedin.com/in/jincrom/"
url: "https://www.linkedin.com/feed/update/urn:li:activity:7300000000000000001/"
saved_at: "2026-11-28T08:27:29.980Z"
---

First line of the post.
Second line with a [mention](https://www.linkedin.com/in/jincrom/)

New paragraph #AI #ML

![](linkedin-7300000000000000001-0.jpg)
```

Line breaks are kept, mentions and links become Markdown links, and hashtags stay as plain text. The embedded image link at the bottom shows the image in Markdown viewers such as Obsidian or VS Code.

## Permissions

| Permission | Why |
|---|---|
| `downloads` | Save images and Markdown files |
| `https://www.linkedin.com/*` | Run on LinkedIn pages: add download buttons and read the text of the post you save |

Everything runs locally in your browser. The extension doesn't send any data anywhere; the only network requests it makes are the image downloads themselves. See the [privacy policy](PRIVACY.md).

## Limitations

- Image and text detection depends on LinkedIn's page structure, so a LinkedIn redesign can break it.
- Images are saved at the resolution LinkedIn serves to the page, not necessarily the original upload.
- Videos and document (PDF carousel) posts aren't supported.
- Saving the text expands the post's "…more" in your feed. If the post doesn't expand within 3 seconds, the visible part of the text is saved.
- Another extension that renames downloads (e.g. a download manager) can conflict with this extension's file naming.

## Development

There's no build step — edit the files and click the reload button on the extension's card in `chrome://extensions` / `edge://extensions`, then reload the LinkedIn tab.

To build the Chrome Web Store package, run `scripts/package.sh`; it writes `dist/image-post-saver-<version>.zip`. The store listing text and images are in `store/`.

| File | Role |
|---|---|
| `manifest.json` | Extension manifest (Manifest V3) |
| `content.js` / `content.css` | Runs on LinkedIn: finds images, adds download buttons, extracts post text |
| `background.js` | Service worker: downloads, picks file extensions, writes the `.md` files |
| `popup.html` / `popup.js` / `popup.css` | Toolbar popup for batch downloads |

Logs are written to the LinkedIn tab's console with the `[LinkedIn2Images]` prefix. Download errors show up in the service worker console (the "service worker" link on the extension's card).

## Disclaimer

This project is not affiliated with, endorsed by, or sponsored by LinkedIn. Images and text you download belong to their authors — respect their copyright and [LinkedIn's User Agreement](https://www.linkedin.com/legal/user-agreement).

## License

[MIT](LICENSE)
