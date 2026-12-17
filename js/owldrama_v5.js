var rule = {
    title: '夜猫追剧',
    host: 'https://www.owldrama.com',
    homeUrl: '/',

    // ===== 分类（静态）=====
    class_name: '電影&電視劇&動漫&綜藝&紀錄片&短劇',
    class_url: 'movie&tv&anime&variety&documentary&duanju',
    url: '/fyclass?page=fypage',

    // ===== 搜索：站内搜索接口 /api/suggest =====
    searchUrl: 'https://www.owldrama.com/api/suggest?q=**',
    searchable: 1,
    quickSearch: 1,
    搜索: `js:
        var list = [];
        try {
            var raw = request('https://www.owldrama.com/api/suggest?q=' + encodeURIComponent(KEY));
            var arr = raw ? JSON.parse(raw) : [];
            for (var i = 0; i < arr.length; i++) {
                var it = arr[i];
                if (!it || !it.href) continue;
                var nm = it.name || '';
                if (it.year) nm = nm + ' (' + it.year + ')';
                var rem = [];
                if (it.kindLabel) rem.push(it.kindLabel);
                if (it.label) rem.push(it.label);
                list.push({
                    vod_id: 'https://www.owldrama.com' + it.href,
                    vod_name: nm,
                    vod_pic: it.poster || '',
                    vod_remarks: rem.join(' ')
                });
            }
        } catch (e) {}
        VODS = list;
    `,

    // ===== 列表 =====
    推荐: 'ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',
    一级: 'ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',

    // Sec-Fetch-* 是获取 /api/lines 播放数据的必要条件（缺了会被 403）
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'same-origin',
    },

    // ===== 二级详情：js: 模式，最后赋值 VOD =====
    // input = 详情页 URL 字符串
    // 流程：详情页 HTML -> 提取内部 ID -> 调 /api/lines/{id} -> 解析出 m3u8 直链
    二级: `js:
        var html = request(input);
        var vod = {
            vod_id: input,
            vod_name: '',
            vod_pic: '',
            vod_remarks: '',
            vod_content: '',
            vod_play_from: '',
            vod_play_url: ''
        };
        if (html && html.length > 1000) {
            var t = html.match(/<h1[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (t) vod.vod_name = t[1].replace(/<[^>]+>/g, '').trim();
            var c = html.match(/<meta property="og:image" content="([^"]+)"/);
            if (c) vod.vod_pic = c[1];
            var d = html.match(/<meta property="og:description" content="([^"]*)"/);
            if (d) vod.vod_content = d[1];

            // 提取内部 ID
            var idMatch = html.match(/\\/api\\/(?:lines|episodes)\\/(\\d+)/);
            if (idMatch) {
                var wid = idMatch[1];
                var apiHtml = request('https://www.owldrama.com/api/lines/' + wid);
                if (apiHtml && apiHtml.length > 20) {
                    var data = JSON.parse(apiHtml);
                    var allLines = data.lines || [];
                    var defS = data.defaultSeason;

                    // 多季作品只保留当前季的线路，避免同名线路重复
                    var seasonLines = [];
                    for (var i = 0; i < allLines.length; i++) {
                        var l = allLines[i];
                        if (defS != null && l.season != null && l.season != defS) continue;
                        seasonLines.push(l);
                    }

                    var fromArr = [];
                    var urlArr = [];
                    function build(list) {
                        var used = {};
                        for (var i = 0; i < list.length; i++) {
                            var line = list[i];
                            var eps = line.episodes || [];
                            var epList = [];
                            for (var j = 0; j < eps.length; j++) {
                                var u = eps[j].url || '';
                                // 跳过 /api/play 相对地址（需要 play_session，直连会被 403）
                                if (u.indexOf('http') !== 0) continue;
                                var nm = eps[j].name ? String(eps[j].name).trim() : ('第' + (j + 1) + '集');
                                epList.push(nm + '$' + u);
                            }
                            if (epList.length === 0) continue;
                            var ln = line.sourceName || line.sourceId || ('线路' + (i + 1));
                            if (used[ln]) continue;
                            used[ln] = 1;
                            fromArr.push(ln);
                            urlArr.push(epList.join('#'));
                        }
                    }

                    build(seasonLines);
                    if (fromArr.length === 0) build(allLines);

                    vod.vod_play_from = fromArr.join('$$$');
                    vod.vod_play_url = urlArr.join('$$$');
                    vod.vod_remarks = fromArr.length > 0 ? (fromArr.length + '条线路') : '';
                }
            }
        }
        VOD = vod;
    `,

    // m3u8 已是直链：用 lazy 把 parse 置为 0，直接播放不做嗅探
    play_parse: true,
    lazy: `js:
        input = {parse: 0, jx: 0, url: input};
    `,
    sniffer: 0,
};
