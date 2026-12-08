#!/usr/bin/env python3
"""为 nginx 添加 /toolapi/ 反代（幂等）"""
import sys

path = sys.argv[1]
mode = sys.argv[2]
s = open(path, encoding='utf-8').read()
if 'location /toolapi/' in s:
    print('already-exists')
    raise SystemExit(0)

block = '''    # ---------- 工具数据服务 API（PostgreSQL）----------
    location /toolapi/ {
        proxy_pass http://%s;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

''' % ('127.0.0.1:9101' if mode == 'local' else 'your-server:9101')

if mode == 'local':
    needle = '    server_name _;'
    idx = s.find(needle)
    if idx < 0:
        raise SystemExit('server_name not found')
    insert = idx + len(needle) + 1
    s = s[:insert] + '\n' + block + s[insert:]
else:
    needle = '    server_name aihot.xn--888-vw3e05fxyzc07e.cn;'
    idx = s.find(needle)
    if idx < 0:
        raise SystemExit('aihot server not found')
    loc = s.find('    location / {', idx)
    if loc < 0:
        raise SystemExit('location / not found')
    s = s[:loc] + block + s[loc:]

open(path, 'w', encoding='utf-8').write(s)
print('inserted')
