var rule = {
    title: '夜猫追剧',
    host: 'https://www.owldrama.com',
    homeUrl: '/',

    // ===== 分类 =====
    class_name: '電影&電視劇&動漫&綜藝&紀錄片&短劇',
    class_url: 'movie&tv&anime&variety&documentary&duanju',
    url: '/fyclass?page=fypage',

    // ===== 搜索 =====
    searchUrl: '/search?q=**',
    searchable: 1,
    quickSearch: 1,

    // ===== 列表解析 =====
    // 真实 DOM:
    //   <li><a href="/xxx/yyy"><div class="pc-box">
    //     <img class="pc-img" src="..."><span class="pc-tag">标签</span>
    //   </div><p class="pc-name">标题</p></a></li>
    推荐: 'li:has(.pc-box);p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',
    一级: 'li:has(.pc-box);p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',
    搜索: 'li:has(.pc-box);p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href',

    headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
    },

    // ===== 二级详情 =====
    lazy: `
        var html = request(input.url);
        var vod = {
            vod_id: input.url,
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

            // 从 Next.js RSC stream 提取线路 (sourceId / sourceName / count)
            var lines = [];
            var chunkRe = /self\\.__next_f\\.push\\(\\[1,"([\\s\\S]*?)"\\]\\)/g;
            var m;
            while ((m = chunkRe.exec(html)) !== null) {
                var raw = m[1];
                if (raw.indexOf('sourceId') === -1) continue;
                var srcRe = /"sourceId":"([^"]+)"[^{}]*?"sourceName":"([^"]+)"[^{}]*?"count":(\\d+)/g;
                var s;
                while ((s = srcRe.exec(raw)) !== null) {
                    lines.push({ id: s[1], name: s[2], count: parseInt(s[3]) || 0 });
                }
                if (lines.length > 0) break;
            }

            // 去重
            var seen = {};
            var uniq = [];
            for (var i = 0; i < lines.length; i++) {
                if (!seen[lines[i].id]) {
                    seen[lines[i].id] = 1;
                    uniq.push(lines[i]);
                }
            }
            lines = uniq;
            log('线路数: ' + lines.length);

            // 构造播放列表
            var fromArr = [];
            var urlArr = [];
            var baseUrl = input.url.split('?')[0].split('#')[0];
            for (var j = 0; j < lines.length; j++) {
                var line = lines[j];
                var cnt = line.count > 0 ? line.count : 1;
                if (cnt > 300) cnt = 300;
                var eps = [];
                for (var e = 1; e <= cnt; e++) {
                    eps.push('第' + e + '集$' + baseUrl + '?source=' + line.id + '&ep=' + e);
                }
                fromArr.push(line.name);
                urlArr.push(eps.join('#'));
            }
            vod.vod_play_from = fromArr.join('$$$');
            vod.vod_play_url = urlArr.join('$$$');
            vod.vod_remarks = lines.length + '条线路';
        }
        VODS = [vod];
    `,

    // ===== 播放 =====
    sniffer: 1,
    parse_url: '',
};
