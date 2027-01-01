# 안드로이드 앱

웹 주소의 게임을 전체 화면으로 여는 앱(Trusted Web Activity)입니다. 게임 내용은 웹 주소만 고치면 앱에도 바로 바뀝니다.

- PR에서 `android/`가 바뀌면 GitHub Actions가 서명 없는 AAB를 만들고 에뮬레이터에서 열어 봅니다.
- 서명 키는 이 저장소에 두지 않습니다. 받은 AAB에 저장소 밖에서 `jarsigner`로 서명해 Play Console에 올립니다.
- 주소창 없이 열리려면 `https://rabitto0723-star.github.io/.well-known/assetlinks.json`에 Play 앱 서명 키의 SHA-256 지문이 있어야 합니다.
