// ============================================================
// 大师兄影视 szakb.com — drpy2 type=3  纯 js 模式
// 海洋CMS 10 纯 SSR，所有内容直接嵌 HTML
// 全链路 JS 正则解析，绕开 drpy2 CSS 简化语法的不确定性
// ============================================================

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',
    homeUrl: '/',

    // ===== 分类 =====
    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    url: '/dsxyy/fyclass-fypage.html',

    // ===== Headers =====
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ========================================================
    // ===== 推荐（首页）=====
    // 海洋CMS 首页有和分类页同构的卡片，直接复用一级的解析
    // ========================================================
    推荐: `js:
        var list = [];
        try {
            var raw = request(rule.host + '/');
            list = parseCards(raw);
        } catch (e) {}
        VODS = list;
    `,

    // ========================================================
    // ===== 一级列表 =====
    // 全局函数 parseCards() 统一被 推荐/一级/搜索 调用
    // ========================================================
    一级: `js:
        VODS = parseCards(request(input));
    `,

    // ========================================================
    // ===== 搜索 =====
    // URL: /dsxyysearch/{keyword}-------------.html  (URL编码 + 13横杠过滤)
    // ========================================================
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `js:
        var list = [];
        try {
            var raw = request(rule.host + '/dsxyysearch/' + encodeURIComponent(KEY) + '-------------.html');
            list = parseCards(raw);
        } catch (e) {}
        VODS = list;
    `,

    // ========================================================
    // ===== 二级详情 =====
    // 输入: 相对或绝对 URL，先补 host，再按 vodId 过滤集数
    // ========================================================
    二级: `js:
        var vod = { vod_id: input, vod_name: '', vod_pic: '', vod_remarks: '', vod_content: '', vod_play_from: '', vod_play_url: '' };
        try {
            var reqUrl = input;
            if (reqUrl.indexOf('http') !== 0) reqUrl = rule.host + reqUrl;

            var idMatch = String(input).match(/(\\d{5,})/);
            if (!idMatch) { VOD = vod; return; }
            var vodId = idMatch[1];
            vod.vod_id = vodId;

            var raw = request(reqUrl);
            if (!raw) { VOD = vod; return; }

            // 基础信息
            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/data-original="(https?:\\/\\/[^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\\s\\S]*?)<\\/div>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

            // 集数链接 —— 严格按 vodId 过滤
            var linkPat = new RegExp('href="(\\/dsxyyplay\\/' + vodId + '-(\\d+)-(\\d+)\\.html)"[^>]*>([^<]+)<', 'g');
            var srcMap = {};
            var srcOrder = [];
            var lm;
            while ((lm = linkPat.exec(raw)) !== null) {
                var fullUrl = lm[1];
                var srcId   = lm[2];
                var epNum   = parseInt(lm[3]);
                var epName  = lm[4].trim();
                if (!srcMap[srcId]) {
                    srcMap[srcId] = [];
                    srcOrder.push(srcId);
                }
                srcMap[srcId].push({ num: epNum, name: epName || ('第' + epNum + '集'), url: fullUrl });
            }
            if (srcOrder.length === 0) { VOD = vod; return; }

            // 构造线路
            var fromArr = [];
            var urlArr = [];
            for (var s = 0; s < srcOrder.length; s++) {
                var sid = srcOrder[s];
                var eps = srcMap[sid];
                eps.sort(function(a, b) { return a.num - b.num; });

                // 请求首集播放页拿 from 字段
                var srcName = '播放源' + (s + 1);
                try {
                    var firstUrl = eps[0].url;
                    if (firstUrl.indexOf('http') !== 0) firstUrl = rule.host + firstUrl;
                    var firstRaw = request(firstUrl);
                    if (firstRaw) {
                        var pm = firstRaw.match(/player_aaaa=(\\{.*?\\})<\\//);
                        if (pm) {
                            var obj = JSON.parse(pm[1]);
                            if (obj && obj.from) srcName = obj.from;
                        }
                    }
                } catch (e) {}

                var epStrs = [];
                for (var i = 0; i < eps.length; i++) {
                    epStrs.push(eps[i].name + '$' + eps[i].url);
                }
                fromArr.push(srcName);
                urlArr.push(epStrs.join('#'));
            }

            vod.vod_play_from = fromArr.join('$$$');
            vod.vod_play_url  = urlArr.join('$$$');
            vod.vod_remarks   = fromArr.length + '个播放源';
        } catch (e) {}
        VOD = vod;
    `,

    // ========================================================
    // ===== 播放 lazy =====
    // input = /dsxyyplay/{vodId}-{srcId}-{epNum}.html
    // 从 player_aaaa JSON 里取 url
    // ========================================================
    play_parse: true,
    lazy: `js:
        try {
            var reqUrl = input;
            if (reqUrl.indexOf('http') !== 0) reqUrl = rule.host + reqUrl;
            var raw = request(reqUrl);
            if (raw) {
                var pm = raw.match(/player_aaaa=(\\{.*?\\})<\\//);
                if (pm) {
                    var obj = JSON.parse(pm[1]);
                    if (obj && obj.url) input = obj.url;
                }
            }
        } catch (e) {}
        input = {parse: 0, jx: 0, url: input};
    `,
    sniffer: 0,
};

// ========================================================
// ===== 全局辅助函数：parseCards(html) → [{vod_id, vod_name, vod_pic, vod_remarks}]
// drpy2 的 js: 块之间共享作用域，这里定义后 推荐/一级/搜索 都能调用
// ========================================================
function parseCards(html) {
    var list = [];
    if (!html) return list;
    // 匹配 <li class="col-lg-8 col-md-6 col-sm-4 col-xs-3"> 内部的完整卡片结构
    // 一次性提取 href / title / data-original / pic-text
    var pat = /<a[^>]+class="[^"]*myui-vodlist__thumb[^"]*"[^>]*href="(\/dsxyydetail\/\d+\.html)"[^>]*title="([^"]*)"[^>]*data-original="([^"]+)"[\s\S]*?<span class="pic-text[^"]*">([^<]*)<\/span>/g;
    var m;
    var seen = {};
    while ((m = pat.exec(html)) !== null) {
        var href = m[1];
        if (seen[href]) continue;
        seen[href] = 1;
        var name = m[2].trim();
        var pic  = m[3];
        var rem  = m[4].trim();
        if (!name) continue;
        list.push({
            vod_id:     href,          // drpy2 会自动拼 rule.host
            vod_name:   name,
            vod_pic:    pic,
            vod_remarks: rem
        });
    }
    return list;
}
