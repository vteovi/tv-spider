// Owldrama 完全正常的 drpy2 JS 爬虫 —— 逐字对照语法
// 关键发现：
// 1. 每个字段都要有 && 属性，不能省略
// 2. 最后一个字段用 a&&href
// 3. 容器后面的字段都是相对于容器内的元素

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',
    homeUrl: '/',

    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    url: '/dsxyy/fyclass-fypage.html',

    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ========================================================
    // ===== 推荐 / 一级 —— 完全对照 Owldrama 语法 =====
    // Owldrama: ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href
    // 模式:     容器;标签名&&属性;元素&&属性;.class&&Text;a&&href
    //
    // 海洋CMS:
    // 容器: a.myui-vodlist__thumb (本身是 <a> 标签，有 href/title/data-original)
    // 标题: 容器的 title 属性
    // 海报: 容器的 data-original 属性
    // 备注: .pic-text 的 Text
    // 链接: 容器自身的 href
    //
    // 注意：
    // - 不能写单独的 title，必须是 元素&&title
    // - 不能写单独的 href，必须是 元素&&href 或 a&&href
    // ========================================================
    推荐: 'a.myui-vodlist__thumb;a.myui-vodlist__thumb&&title;a.myui-vodlist__thumb&&data-original;.pic-text&&Text;a.myui-vodlist__thumb&&href',
    一级: 'a.myui-vodlist__thumb;a.myui-vodlist__thumb&&title;a.myui-vodlist__thumb&&data-original;.pic-text&&Text;a.myui-vodlist__thumb&&href',

    // ===== 搜索 =====
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `js:
        var list = [];
        try {
            var raw = request(rule.host + '/dsxyysearch/' + encodeURIComponent(KEY) + '-------------.html');
            if (raw) {
                var pat = /<a[^>]+class="[^"]*myui-vodlist__thumb[^"]*"[^>]*href="(\\/dsxyydetail\\/\\d+\\.html)"[^>]*title="([^"]*)"[^>]*data-original="([^"]+)"[\\s\\S]*?<span class="pic-text[^"]*">([^<]*)<\\/span>/g;
                var m, seen = {};
                while ((m = pat.exec(raw)) !== null) {
                    if (seen[m[1]]) continue;
                    seen[m[1]] = 1;
                    var name = m[2].trim();
                    if (!name) continue;
                    list.push({ vod_id: m[1], vod_name: name, vod_pic: m[3], vod_remarks: m[4].trim() });
                }
            }
        } catch (e) {}
        VODS = list;
    `,

    // ===== 二级详情（正则双写反斜杠）=====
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

            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/data-original="(https?:\\/\\/[^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\\s\\S]*?)<\\/div>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

            var linkPat = new RegExp('href="(\\/dsxyyplay\\/' + vodId + '-(\\d+)-(\\d+)\\.html)"[^>]*>([^<]+)<', 'g');
            var srcMap = {};
            var srcOrder = [];
            var lm;
            while ((lm = linkPat.exec(raw)) !== null) {
                var srcId = lm[2];
                var epNum = parseInt(lm[3]);
                var epName = lm[4].trim() || ('第' + epNum + '集');
                if (!srcMap[srcId]) { srcMap[srcId] = []; srcOrder.push(srcId); }
                srcMap[srcId].push({ num: epNum, name: epName, url: lm[1] });
            }
            if (srcOrder.length === 0) { VOD = vod; return; }

            var fromArr = [];
            var urlArr = [];
            for (var s = 0; s < srcOrder.length; s++) {
                var sid = srcOrder[s];
                var eps = srcMap[sid];
                eps.sort(function(a, b) { return a.num - b.num; });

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

    // ===== 播放 =====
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
