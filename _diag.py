import urllib.request, sys, re, ssl
sys.stdout.reconfigure(encoding='utf-8')
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE
ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept-Language': 'zh-TW,zh;q=0.9'})
    resp = urllib.request.urlopen(req, timeout=20, context=ctx)
    return resp.read().decode('utf-8', errors='ignore')

h = fetch('https://www.owldrama.com/variety')
print('页面长度:', len(h))

# 找出 pc-box 第一次出现的位置，向前后各取 600 字符看完整结构
idx = h.find('pc-box')
print('\n=== pc-box 前后 800 字符 ===')
print(h[max(0, idx-800):idx+400])

# 找所有 /variety/xxx 链接前后的结构
print('\n\n=== 第一个 /variety/ 链接的完整上下文 ===')
m = re.search(r'<a [^>]*href="/variety/[^"]+"[^>]*>', h)
if m:
    start = m.start()
    print(h[max(0,start-200):start+1200])
else:
    print('没找到 <a href="/variety/...')

# 找所有 a 标签的 class
print('\n\n=== 所有 a 标签的 class 属性 ===')
a_classes = re.findall(r'<a [^>]*class="([^"]*)"', h)
from collections import Counter
for c, n in Counter(a_classes).most_common(10):
    print(f'  {n}x  {c[:100]}')

# 找导航分类（用于 class_parse）
print('\n\n=== 导航栏分类链接 ===')
nav = re.findall(r'<a[^>]+href="(/(?:movie|tv|anime|variety|documentary|duanju|rank|schedule|live))"[^>]*>(.*?)</a>', h, re.DOTALL)
for href, txt in nav[:12]:
    clean = re.sub(r'<[^>]+>', '', txt).strip()
    print(f'  {href} -> {clean}')
