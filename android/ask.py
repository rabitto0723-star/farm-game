# 웹 화면의 개발자 연결로 식 하나를 계산해 찍는다
import json, sys, urllib.request
import websocket
page = [p for p in json.load(urllib.request.urlopen('http://localhost:9222/json')) if p['type'] == 'page'][0]
ws = websocket.create_connection(page['webSocketDebuggerUrl'], suppress_origin=True, timeout=60)
ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': sys.argv[1]}}))
while True:
    m = json.loads(ws.recv())
    if m.get('id') == 1:
        print(m['result']['result'].get('value', m)); break
