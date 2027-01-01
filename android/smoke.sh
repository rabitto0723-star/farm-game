#!/usr/bin/env bash
# 에뮬레이터에 앱을 깔고 게임이 열리는지, 껐다 켜도 기록이 남는지 본다
set -eu
mkdir -p smoke
APP=com.rabitto.farmgame
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
open() { adb shell am start -W -n $APP/.MainActivity; sleep "$1"; }
# 앱이 연 웹 화면에 붙어 게임 상태를 읽는다 (debug 빌드만 열려 있다)
ask() { adb forward tcp:9222 localabstract:webview_devtools_remote_"$(adb shell pidof $APP | tr -d '\r')" >/dev/null; python3 android/ask.py "$1"; }
open 50
adb exec-out screencap -p > smoke/1.png
ask 'JSON.stringify({url:location.href,size:[innerWidth,innerHeight],load:!!document.getElementById("load"),t:JSON.parse(localStorage["farm-game-v1"]).t,ua:navigator.userAgent})' | tee smoke/log.txt
adb shell input keyevent KEYCODE_HOME; sleep 4
adb shell am force-stop $APP
adb shell svc wifi disable; adb shell svc data disable
open 30
adb exec-out screencap -p > smoke/2.png
ask 'JSON.stringify({again:1,t:JSON.parse(localStorage["farm-game-v1"]).t,online:navigator.onLine})' | tee -a smoke/log.txt
adb logcat -d | grep -E 'FATAL EXCEPTION|chromium.*CONSOLE' | tail -30 | tee -a smoke/log.txt
! grep -q 'FATAL EXCEPTION' smoke/log.txt
