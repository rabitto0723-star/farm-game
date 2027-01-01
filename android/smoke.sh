#!/usr/bin/env bash
# 에뮬레이터에 앱을 깔고 게임이 열리는지, 껐다 켜도 기록이 남는지 본다
set -eu
mkdir -p smoke
APP=com.rabitto.farmgame
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
open() { adb shell am start -W -n $APP/.MainActivity; sleep "$1"; }
# 앱이 연 웹 화면에 붙어 게임 상태를 읽는다 (debug 빌드만 열려 있다)
ask() { adb forward tcp:9222 localabstract:webview_devtools_remote_"$(adb shell pidof $APP | tr -d '\r')" >/dev/null; python3 android/ask.py "$1"; }
adb shell settings put secure immersive_mode_confirmations confirmed
open 50
adb exec-out screencap -p > smoke/1.png
ask 'JSON.stringify({url:location.href,size:[innerWidth,innerHeight],load:!!document.getElementById("load"),font:[...document.fonts].filter(f=>f.status=="loaded").map(f=>f.family+f.weight),t:JSON.parse(localStorage["farm-game-v1"]).t,ua:navigator.userAgent})' | tee smoke/log.txt
adb shell input keyevent KEYCODE_HOME; sleep 4
adb shell am force-stop $APP
adb shell cmd connectivity airplane-mode enable; sleep 5
[ "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1 ] # 인터넷 권한이 없는 앱의 navigator.onLine은 늘 true라 기기 설정으로 본다
open 30
# 갓 켠 에뮬레이터는 구글 서비스가 스스로 다시 켜지면서 웹 화면을 쓰는 앱을 함께 끈다. 까닭이 그것일 때만 한 번 더 연다
if ! adb shell pidof $APP >/dev/null && adb logcat -d | grep -q "Killing .*$APP.*dying proc com.google.android.gms"; then
  echo '구글 서비스가 다시 켜지며 앱이 함께 꺼져 한 번 더 엽니다' | tee -a smoke/log.txt
  open 50
fi
adb exec-out screencap -p > smoke/2.png
ask 'JSON.stringify({again:1,t:JSON.parse(localStorage["farm-game-v1"]).t})' | tee -a smoke/log.txt
adb logcat -d | grep -E 'FATAL EXCEPTION|Fatal signal|F DEBUG|chromium.*(CONSOLE|FATAL)|rabitto.*(died|kill|crash|finish)|(died|[Kk]ill|crash|finish).*rabitto|lowmemorykiller|Render process' | tail -70 | tee -a smoke/log.txt
# 결과물을 내려받지 않아도 볼 수 있게 작은 화면을 기록에 남긴다
for n in 1 2; do python3 -c "from PIL import Image; i=Image.open('smoke/$n.png').convert('RGB'); i.thumbnail((400,700)); i.save('smoke/$n.jpg',quality=60)"; echo "IMG$n $(base64 -w0 smoke/$n.jpg)"; done
! grep -qE 'FATAL EXCEPTION|Fatal signal' smoke/log.txt
# 시간이 앞으로 흐르고, 껐다 켜도 이어지고, 비행기 모드에서도 열려야 한다
python3 - <<'PY'
import json
a, b = [json.loads(l) for l in open('smoke/log.txt') if l.startswith('{')][:2]
assert not a['load'] and len(a['font']) >= 2 and a['t'] > 0 and b['t'] > a['t'], (a, b)
PY
