# LinkedIn2Images

[English](README.md) | **한국어**

LinkedIn 게시물의 이미지를 내려받고, 게시물 글을 이미지 옆에 Markdown 파일로 함께 저장하는 Chrome / Microsoft Edge 확장 프로그램입니다. 브라우저에서는 **Image & Post Saver for LinkedIn**이라는 이름으로 표시됩니다.

![LinkedIn 게시물 이미지 위의 다운로드 버튼](docs/images/download-button.png)

## 기능

- **원클릭 다운로드**: LinkedIn 게시물 이미지에 마우스를 올리면 오른쪽 위에 다운로드 버튼이 나타납니다.
- **일괄 다운로드**: 툴바의 팝업을 열면 감지된 이미지가 모두 보이고, 원하는 것만 골라 한 번에 내려받을 수 있습니다.
- **게시물 글을 Markdown으로 저장**: 이미지마다 같은 이름의 `.md` 파일이 함께 저장됩니다. 파일에는 게시물 글, 작성자, 원문 링크가 들어갑니다.
- **긴 글도 전체 저장**: "…더보기"로 접힌 글은 펼친 뒤에 저장합니다.
- **실제 형식에 맞는 확장자**: 파일 확장자는 이미지의 실제 형식을 따릅니다 (`jpg`, `png`, `gif`, `webp`, `avif`, `svg`).

## 설치

### Chrome 웹 스토어

[Chrome 웹 스토어](https://chromewebstore.google.com/detail/image-post-saver-for-link/haahgmgpcfmopaoahlodcllaifcacgbe)에서 **Image & Post Saver for LinkedIn**을 설치한 뒤, 이미 열려 있던 LinkedIn 탭을 새로고침합니다.

Microsoft Edge에서도 같은 페이지에서 설치할 수 있습니다. Edge로 링크를 열고, 위쪽 배너에서 **다른 스토어의 확장 허용**을 누른 뒤 확장 프로그램을 추가합니다.

### 소스 코드로 설치

이 저장소의 최신 코드를 쓰려면 압축해제된 확장 프로그램으로 불러옵니다.

1. 코드를 받습니다:
   ```sh
   git clone https://github.com/extox/LinkedIn2Images.git
   ```
   또는 GitHub에서 ZIP으로 내려받아 압축을 풉니다.
2. 확장 프로그램 페이지를 엽니다:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. **개발자 모드**를 켭니다.
4. **압축해제된 확장 프로그램 로드**(Load unpacked)를 누르고 `LinkedIn2Images` 폴더를 선택합니다.
5. 이미 열려 있던 LinkedIn 탭을 새로고침합니다.

## 사용법

### 이미지 하나 받기

게시물 이미지에 마우스를 올리고 동그란 다운로드 버튼을 누릅니다. 게시물 글을 읽는 동안 로딩 표시가 나오고, 다운로드가 시작되면 체크 표시가 나타납니다.

### 여러 장 한 번에 받기

1. 원하는 이미지가 로드되도록 피드를 스크롤합니다.
2. 툴바의 확장 프로그램 아이콘(Image & Post Saver)을 누릅니다. 감지된 이미지가 모두 선택된 상태로 열립니다.
3. 이미지를 눌러 선택을 바꾸거나, **All**로 전체 선택·해제하거나, 새로고침 버튼으로 새 이미지를 다시 찾습니다.
4. **Download Selected**를 누릅니다.

프로필 사진, 아이콘, 150×100 px보다 작은 이미지는 제외됩니다.

## 저장 결과

다운로드 폴더 안의 `LinkedIn2Images/`에 저장됩니다:

```
Downloads/LinkedIn2Images/
├── linkedin-7300000000000000001-0.jpg
├── linkedin-7300000000000000001-0.md
├── linkedin-7300000000000000001-1.png
└── linkedin-7300000000000000001-1.md
```

- `7300000000000000001`은 LinkedIn 게시물 ID입니다. ID를 찾지 못하면 짧은 해시를 씁니다.
- 그 뒤의 번호로 같은 게시물의 이미지를 구분합니다.
- 같은 이름의 파일이 이미 있으면 이미지 이름에 ` (1)`이 붙고, `.md` 파일도 같은 이름으로 저장됩니다.
- 게시물에 속하지 않은 이미지(배너 등)는 `.md` 없이 이미지만 저장됩니다.

LinkedIn 게시물(왼쪽)과 저장된 `.md` 파일·이미지(오른쪽):

![LinkedIn 게시물과 저장된 Markdown 파일, 이미지](docs/images/saved-markdown.png)

`.md` 파일 예시:

```markdown
---
author: "SJ Kim"
author_url: "https://www.linkedin.com/in/jincrom/"
url: "https://www.linkedin.com/feed/update/urn:li:activity:7300000000000000001/"
saved_at: "2026-11-28T08:27:29.980Z"
---

게시물 첫 줄입니다.
둘째 줄에는 [멘션](https://www.linkedin.com/in/jincrom/)이 있습니다

새 문단 #AI #ML

![](linkedin-7300000000000000001-0.jpg)
```

줄바꿈은 그대로 유지되고, 멘션과 링크는 Markdown 링크가 되며, 해시태그는 일반 글자로 남습니다. 맨 아래의 이미지 링크 덕분에 Obsidian이나 VS Code 같은 Markdown 뷰어에서 글과 이미지를 함께 볼 수 있습니다.

## 권한

| 권한 | 용도 |
|---|---|
| `downloads` | 이미지와 Markdown 파일 저장 |
| `https://www.linkedin.com/*` | LinkedIn 페이지에서 다운로드 버튼을 추가하고, 저장하는 게시물의 글을 읽음 |

모든 처리는 브라우저 안에서만 이뤄집니다. 확장 프로그램은 어떤 데이터도 외부로 보내지 않으며, 네트워크 요청은 이미지 다운로드뿐입니다. 자세한 내용은 [개인정보 처리방침](PRIVACY.md)을 참고하세요.

## 한계

- 이미지와 글 감지는 LinkedIn 페이지 구조에 의존하므로, LinkedIn 화면이 개편되면 동작하지 않을 수 있습니다.
- 이미지는 원본 업로드 해상도가 아니라 LinkedIn이 페이지에 제공하는 해상도로 저장됩니다.
- 동영상과 문서(PDF 캐러셀) 게시물은 지원하지 않습니다.
- 글을 저장할 때 피드에서 해당 게시물의 "…더보기"가 펼쳐집니다. 3초 안에 펼쳐지지 않으면 보이는 부분까지만 저장됩니다.
- 다운로드 파일명을 바꾸는 다른 확장 프로그램(다운로드 관리자 등)이 있으면 파일명 지정이 충돌할 수 있습니다.

## 개발

빌드 과정이 없습니다. 파일을 수정한 뒤 `chrome://extensions` 또는 `edge://extensions`에서 이 확장 프로그램 카드의 새로고침 버튼을 누르고, LinkedIn 탭을 새로고침하면 됩니다.

Chrome 웹 스토어에 올릴 파일은 `scripts/package.sh`를 실행하면 `dist/image-post-saver-<버전>.zip`으로 만들어집니다. 스토어 등록 정보와 이미지는 `store/` 폴더에 있습니다.

| 파일 | 역할 |
|---|---|
| `manifest.json` | 확장 프로그램 매니페스트 (Manifest V3) |
| `content.js` / `content.css` | LinkedIn 페이지에서 실행: 이미지 감지, 다운로드 버튼 추가, 게시물 글 추출 |
| `background.js` | 서비스 워커: 다운로드, 확장자 결정, `.md` 파일 저장 |
| `popup.html` / `popup.js` / `popup.css` | 일괄 다운로드용 툴바 팝업 |

로그는 LinkedIn 탭의 콘솔에 `[LinkedIn2Images]` 접두어로 남습니다. 다운로드 오류는 서비스 워커 콘솔(확장 프로그램 카드의 "서비스 워커" 링크)에서 볼 수 있습니다.

## 면책 조항

이 프로젝트는 LinkedIn과 제휴 관계가 없으며, LinkedIn의 승인이나 후원을 받지 않았습니다. 내려받은 이미지와 글의 권리는 원작자에게 있으니 저작권과 [LinkedIn 사용자 약관](https://www.linkedin.com/legal/user-agreement)을 지켜 주세요.

## 라이선스

[MIT](LICENSE)
