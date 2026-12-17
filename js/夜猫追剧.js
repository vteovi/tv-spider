// 夜猫追剧 (Owldrama) - drpy2 JS 爬虫 v2
// 目标站: https://www.owldrama.com
//
// 页面结构:
//   分类: /movie /tv /anime /variety /documentary /duanju
//   分页: /variety?page=2
//   列表卡片: a[href^="/xxx/"] > div.pc-box > img(封面+alt标题) + span.pc-tag
//   详情: h1 标题, og:image 封面, lines 数据藏在 self.__next_f.push RSC chunk 里
//   内部 ID: 从详情页正则 /api/lines/(\d+) 提取
//   播放 API: /api/lines/{id} 和 /api/episodes/{id} (需要 Cloudflare cookie)

var rule = {
    title: '夜猫追剧',
    host: 'https://www.owldrama.com',
    // debug: 1,  // 调试模式开了可以看日志

    // ===== 分类配置 =====
    class_name: '電影&電視劇&動漫&綜藝&紀錄片&短劇',
    class_url: '/movie&/tv&/anime&/variety&/documentary&/duanju',

    // ===== URL 模板 =====
    // fyclass 被 class_url 的值替换, fypage 被页码替换
    url: 'fyclass?page=fypage',

    // ===== 搜索 =====
    searchUrl: '/search?q=**',
    searchable: 1,
    quickSearch: 1,

    // ===== 列表卡片解析 =====
    // 格式: 外层选择器;标题;图片;描述;详情链接
    // 这里 a[href^="/"] 会匹配所有 a 标签, 不够精准
    // 但 pc-box 是唯一的卡片容器, 所以从 pc-box 往上找最近的 a
    推荐: '.pc-box;img&&alt;img&&src;.pc-tag&&Text;a&&href',
    一级: '.pc-box;img&&alt;img&&src;.pc-tag&&Text;a&&href',
    搜索: '.pc-box;img&&alt;img&&src;.pc-tag&&Text;a&&href',

    // ===== 搜索结果需要额外处理 URL =====
    // 搜索结果里的链接可能是相对路径, 需要补全 host
    搜索_处理: function(a, b, c) {
        // b 是当前页面 URL, c 是提取到的 vod 列表
        // 这里可以做 URL 补全
    },

    // ===== 二级详情 (lazy 模式) =====
    二级: '',

    headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },

    // ===== 详情页 lazy JS =====
    // 输入:
    //   input.url = 详情页完整 URL
    // 输出:
    //   VODS = [{vod_id, vod_name, vod_pic, vod_type_name, vod_remarks, vod_play_url, ...}]
    lazy: `
        var detailHtml = request(input.url);
        if (!detailHtml || detailHtml.length < 1000) {
            log('❌ 详情页加载失败');
            VODS = [];
            return;
        }
        log('✅ 详情页加载成功, 长度=' + detailHtml.length);

        // --- 1. 基础信息 ---
        var title = jsp.pdfh(detailHtml, 'h1&&Text') || jsp.pdfh(detailHtml, 'title&&Text');
        var cover = jsp.pdfh(detailHtml, 'meta[property="og:image"]&&content');
        var remarks = jsp.pdfh(detailHtml, '.remarks&&Text') || '';
        var content = jsp.pdfh(detailHtml, 'meta[property="og:description"]&&content') || '';
        
        log('📺 标题: ' + title);
        log('🖼️ 封面: ' + (cover ? cover.substring(0, 80) : '无'));

        // --- 2. 提取内部 ID ---
        var internalId = '';
        var idMatch = detailHtml.match(/\\/api\\/(?:lines|episodes)\\/(\\d{3,})/);
        if (idMatch) {
            internalId = idMatch[1];
            log('🔑 内部 ID: ' + internalId);
        } else {
            log('⚠️ 没找到内部 ID');
        }

        // --- 3. 从 RSC stream 提取 lines ---
        var lines = [];
        var chunks = detailHtml.match(/self\\.__next_f\\.push\\(\\[1,"(.*?)"\\]\\)/g) || [];
        
        for (var i = 0; i < chunks.length; i++) {
            var chunkMatch = chunks[i].match(/\\[1,"([\\s\\S]*?)"\\]/);
            if (!chunkMatch) continue;
            
            try {
                var raw = chunkMatch[1]
                    .replace(/\\\\u([0-9a-fA-F]{4})/g, function(_, hex) {
                        return String.fromCharCode(parseInt(hex, 16));
                    });
                
                // 找 lines 数组
                var linesMatch = raw.match(/"lines"\\s*:\\s*\\[(.*?)\\]\\s*}/);
                if (!linesMatch) {
                    // 备用: 直接找每个 sourceId 对象
                    var sourceMatches = raw.match(/"sourceId":"([^"]+)"[^}]*?"sourceName":"([^"]+)"/g);
                    if (sourceMatches) {
                        for (var si = 0; si < sourceMatches.length; si++) {
                            var sidMatch = sourceMatches[si].match(/"sourceId":"([^"]+)"/);
                            var snmMatch = sourceMatches[si].match(/"sourceName":"([^"]+)"/);
                            if (sidMatch) {
                                lines.push({
                                    sourceId: sidMatch[1],
                                    sourceName: snmMatch ? snmMatch[1] : sidMatch[1],
                                    count: 0,
                                    names: null
                                });
                            }
                        }
                    }
                    continue;
                }
                
                // 尝试解析完整 JSON
                try {
                    var linesJson = '[' + linesMatch[1] + ']';
                    lines = JSON.parse(linesJson);
                    break;
                } catch(e) {
                    log('⚠️ lines JSON 解析失败: ' + e.message);
                }
            } catch(e) {
                // ignore encoding errors
            }
        }
        
        log('📡 找到 ' + lines.length + ' 条播放线路');
        for (var li = 0; li < lines.length; li++) {
            log('   ' + (li+1) + '. ' + lines[li].sourceName + ' (' + lines[li].sourceId + ') count=' + lines[li].count);
        }

        // --- 4. 组装播放线路 ---
        // 先构造剧集, 每个线路的每一集链接 = 详情页 + ?source=xxx&ep=N
        var playUrlArr = [];
        
        // 先试试用 API (需要 cookie, 如果失败则用 sniffer 兜底)
        var detailUrlObj = new URL(input.url);
        var baseDetailUrl = detailUrlObj.origin + detailUrlObj.pathname;
        
        for (var li = 0; li < lines.length; li++) {
            var line = lines[li];
            var lineName = line.sourceName || ('线路' + (li+1));
            var sourceId = line.sourceId;
            var episodeCount = line.count || 10;
            var names = line.names || [];
            
            var episodes = [];
            for (var ep = 1; ep <= episodeCount; ep++) {
                var epName = '';
                if (names.length >= ep && names[ep-1]) {
                    epName = String(names[ep-1]).trim();
                }
                if (!epName) {
                    epName = '第' + ep + '集';
                }
                
                // 播放页 URL: 详情页 + 查询参数
                var playPageUrl = baseDetailUrl + '?source=' + sourceId + '&ep=' + ep;
                episodes.push(epName + '$$' + playPageUrl);
            }
            
            playUrlArr.push(lineName + '$' + episodes.join('#'));
        }
        
        log('🎬 播放线路组装完成, 共 ' + playUrlArr.length + ' 条线路');

        // --- 5. 组装返回 VOD 对象 ---
        VODS = [{
            vod_id: input.url,
            vod_name: title || '未知',
            vod_pic: cover || '',
            vod_remarks: remarks || (lines.length > 0 ? lines.length + '条线路' : ''),
            vod_type_name: '综合',
            vod_play_url: playUrlArr.join('||'),
            vod_content: content || '',
            vod_director: '',
            vod_actor: '',
            vod_year: '',
            vod_area: '台湾',
        }];
        log('✅ 详情页处理完成');
    `,

    // ===== 播放解析 =====
    // 让 Tvbox 自动嗅探播放页里的 m3u8/mp4/iframe
    sniffer: 1,
    parse_url: 'https://jx.xmflv.com/?url=',
};
