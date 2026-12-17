var rule = {
    title: '夜猫追剧',
    host: 'https://www.owldrama.com',
    homeUrl: '/',

    // ===== 分类（静态）=====
    class_name: '電影&電視劇&動漫&綜藝&紀錄片&短劇',
    class_url: 'movie&tv&anime&variety&documentary&duanju',
    url: '/fyclass?page=fypage',

    // ===== 搜索 =====
    searchUrl: '/search?q=**',
    searchable: 1,
    quickSearch: 1,

    // ===== 列表 =====
    推荐: 'ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',
    一级: 'ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',
    搜索: 'ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',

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
                    var lines = data.lines || [];
                    var fromArr = [];
                    var urlArr = [];
                    for (var i = 0; i < lines.length; i++) {
                        var line = lines[i];
                        var eps = line.episodes || [];
                        if (eps.length === 0) continue;
                        var epList = [];
                        for (var j = 0; j < eps.length; j++) {
                            var nm = eps[j].name ? String(eps[j].name).trim() : ('第' + (j + 1) + '集');
                            var u = eps[j].url || '';
                            if (u) epList.push(nm + '$' + u);
                        }
                        if (epList.length > 0) {
                            fromArr.push(line.sourceName || line.sourceId || ('线路' + (i + 1)));
                            urlArr.push(epList.join('#'));
                        }
                    }
                    vod.vod_play_from = fromArr.join('$$$');
                    vod.vod_play_url = urlArr.join('$$$');
                    vod.vod_remarks = fromArr.length > 0 ? (fromArr.length + '条线路') : '';
                }
            }
        }
        VOD = vod;
    `,

    // m3u8 是直链，parse=0 直接播，不需要嗅探
    sniffer: 0,
};
