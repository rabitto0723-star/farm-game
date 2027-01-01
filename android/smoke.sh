#!/usr/bin/env bash
# 에뮬레이터에 앱을 깔고 게임이 전체 화면으로 열리는지 본다. 주소 확인(assetlinks)은 시험용으로 건너뛴다
set -eu
mkdir -p smoke
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run --disable-digital-asset-link-verification-for-url=https://rabitto0723-star.github.io" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb shell dumpsys package com.android.chrome | grep versionName | head -1 | tee smoke/log.txt
adb shell am start -W -n com.rabitto.farmgame/com.google.androidbrowserhelper.trusted.LauncherActivity
sleep 60
adb exec-out screencap -p > smoke/1.png
adb shell dumpsys activity activities | grep -E 'topResumedActivity|ResumedActivity' | tee -a smoke/log.txt
adb logcat -d | grep -iE 'FATAL|chromium.*CONSOLE|cr_.*(Trusted|Verif|Origin)|TWA' | tail -60 | tee -a smoke/log.txt
adb shell pidof com.android.chrome
