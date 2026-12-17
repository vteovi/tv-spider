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

# 1. 首页结构
print('=== 首页卡片结构 ===')
h = fetch('https://www.owldrama.com/')
print('首页长度:', len(h))
# 首页有几个 pc-box
print('pc-box 数量:', h.count('pc-box'))
print('pc-name 数量:', h.count('pc-name'))
print('li 标签数量:', h.count('<li>'))
print('a.group 数量:', len(re.findall(r'<a[^>]*class="group', h)))

# 首页第一个卡片结构
idx = h.find('pc-name')
if idx > 0:
    print('\n首页 pc-name 前后 500 字符:')
    print(h[max(0,idx-500):idx+200])

# 2. 分类页确认 li 结构
print('\n\n=== 分类页 li 结构 ===')
h2 = fetch('https://www.owldrama.com/movie')
print('movie 页 pc-box 数量:', h2.count('pc-box'))
# 找 ul 的 class
uls = re.findall(r'<ul class="([^"]*grid[^"]*)"', h2)
print('grid ul class:', uls[:3])

# 3. 确认 li:has 能否用正则模拟匹配
print('\n=== 验证卡片正则匹配 ===')
card_pattern = re.compile(r'<li>\s*<a[^>]*href="([^"]+)"[^>]*>\s*<div class="pc-box">(.*?)</div>\s*<p class="pc-name">([^<]*)</p>', re.DOTALL)
cards = card_pattern.findall(h2)
print(f'正则匹配到 {len(cards)} 张卡片')
for href, inner, name in cards[:3]:
    img = re.search(r'src="([^"]+)"', inner)
    tag = re.search(r'pc-tag">([^<]*)<', inner)
    print(f'  链接={href}')
    print(f'    标题={name}')
    print(f'    封面={img.group(1)[:60] if img else "?"}')
    print(f'    标签={tag.group(1) if tag else "?"}')
