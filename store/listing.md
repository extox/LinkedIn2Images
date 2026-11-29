# Chrome Web Store submission — Image & Post Saver for LinkedIn

Published: <https://chromewebstore.google.com/detail/image-post-saver-for-link/haahgmgpcfmopaoahlodcllaifcacgbe>
(item ID `haahgmgpcfmopaoahlodcllaifcacgbe`)

Everything below is ready to paste into the Chrome Web Store Developer Dashboard
(<https://chrome.google.com/webstore/devconsole>).

## Package

Build the upload with `scripts/package.sh` → `dist/image-post-saver-<version>.zip`.

## Store listing tab

| Field | Value |
|---|---|
| Name | Image & Post Saver for LinkedIn *(from manifest.json)* |
| Summary | Download images from LinkedIn posts and save each post's text as a Markdown file with the same name. *(from manifest.json)* |
| Category | Productivity → Tools |
| Language | English |
| Store icon (128×128) | `icons/icon128.png` |
| Screenshots (1280×800) | `store/screenshot-1-download-button.png`, `store/screenshot-2-saved-markdown.png` |
| Small promo tile (440×280) | `store/promo-small-440x280.png` |
| Homepage URL | https://github.com/extox/LinkedIn2Images |
| Support URL | https://github.com/extox/LinkedIn2Images/issues |

### Description

```
Save images from LinkedIn posts together with the post's text.

• One-click download — hover over an image in a post and click the download button.
• Batch download — open the toolbar popup, pick the images you want, and download them together.
• Post text as Markdown — each image is saved with a .md file of the same name containing the post's text, author, and a link to the post.
• Full text of long posts — posts truncated with "…more" are expanded before the text is saved.
• Correct file extensions — each image is saved with the extension that matches its actual format.

Files are saved to the "LinkedIn2Images" folder inside your Downloads folder.

Privacy: everything runs in your browser. The extension sends no data anywhere — no servers, analytics, tracking, or ads.

Source code: https://github.com/extox/LinkedIn2Images

This extension is not affiliated with, endorsed by, or sponsored by LinkedIn.

—

[한국어]
LinkedIn 게시물의 이미지를 게시물 글과 함께 저장합니다.

• 원클릭 다운로드 — 게시물 이미지에 마우스를 올리고 다운로드 버튼을 누르세요.
• 일괄 다운로드 — 툴바 팝업에서 원하는 이미지를 골라 한 번에 내려받습니다.
• 게시물 글을 Markdown으로 — 이미지마다 같은 이름의 .md 파일에 게시물 글, 작성자, 원문 링크가 저장됩니다.
• 긴 글도 전체 저장 — "…더보기"로 접힌 글은 펼친 뒤 저장합니다.
• 정확한 확장자 — 이미지는 실제 형식에 맞는 확장자로 저장됩니다.

파일은 다운로드 폴더 안의 "LinkedIn2Images" 폴더에 저장됩니다.

개인정보: 모든 처리는 브라우저 안에서만 이뤄지며, 어떤 데이터도 외부로 보내지 않습니다.

이 확장 프로그램은 LinkedIn과 제휴 관계가 없으며, LinkedIn의 승인이나 후원을 받지 않았습니다.
```

## Privacy practices tab

**Single purpose**

```
Save images from LinkedIn posts, together with each post's text as a Markdown file, to the user's Downloads folder.
```

**Permission justification**

| Permission | Justification |
|---|---|
| `downloads` | Saves the image the user chooses, and a Markdown file with that post's text, to the user's Downloads folder. |
| Host permission `https://www.linkedin.com/*` | The content script runs on LinkedIn pages to add a download button to post images and to read the text of the post the user chooses to save. The popup also uses it to check that the current tab is a LinkedIn page. |

**Remote code:** No, I am not using remote code.

**Data usage:** check none of the data types — the extension collects and transmits nothing.
Check all three certifications (no selling or transfer to third parties, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://github.com/extox/LinkedIn2Images/blob/main/PRIVACY.md

## Distribution tab

| Field | Value |
|---|---|
| Payment | Free |
| Visibility | Public |
| Regions | All regions |
