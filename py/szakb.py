# -*- coding: utf-8 -*-
"""
大师兄影视 szakb.com — CatVod Python 爬虫
继承 base.spider.Spider，所有接口由 CatVod 引擎调用
"""
import json
import re
from urllib.parse import quote
from base.spider import Spider as BaseSpider


class Spider(BaseSpider):
    def init(self, extend=""):
        self.host = "https://www.szakb.com"
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept-Language": "zh-CN,zh;q=0.9",
        }
        # 分类 ID 映射
        self.type_ids = {"1": "电影", "2": "电视剧", "3": "综艺", "4": "动漫", "37": "短剧"}

    # ============ 分类导航 ============
    def homeContent(self, filter):
        return {"class": [
            {"type_id": "1", "type_name": "电影"},
            {"type_id": "2", "type_name": "电视剧"},
            {"type_id": "3", "type_name": "综艺"},
            {"type_id": "4", "type_name": "动漫"},
            {"type_id": "37", "type_name": "短剧"},
        ]}

    # ============ 首页推荐 ============
    def homeVideoContent(self):
        raw = self._get(self.host + "/")
        items = self._parse_cards(raw)
        return {"list": items}

    # ============ 分类列表 ============
    def categoryContent(self, tid, pg, filter, extend):
        raw = self._get(f"{self.host}/dsxyy/{tid}-{pg}.html")
        items = self._parse_cards(raw)
        return self.page(items, int(pg), 20)

    # ============ 搜索 ============
    def searchContent(self, key, quick, pg="1"):
        raw = self._get(f"{self.host}/dsxyysearch/{quote(key)}-------------.html")
        items = self._parse_cards(raw)
        return self.page(items, int(pg), 20)

    # ============ 详情 ============
    def detailContent(self, ids):
        vod_id = ids[0]
        raw = self._get(f"{self.host}/dsxyydetail/{vod_id}.html")
        if not raw:
            return {"list": []}

        vod = {
            "vod_id": vod_id,
            "vod_name": "",
            "vod_pic": "",
            "vod_remarks": "",
            "vod_content": "",
            "vod_play_from": "",
            "vod_play_url": "",
        }

        # h1 title
        m = re.search(r'<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)</h1>', raw)
        if m:
            vod["vod_name"] = re.sub(r'<[^>]+>', '', m.group(1)).strip()

        # 封面
        m = re.search(r'data-original="(https?://[^"]+)"', raw)
        if m:
            vod["vod_pic"] = m.group(1)

        # 简介
        m = re.search(r'class="[^"]*content[^"]*"[^>]*>([\s\S]*?)</div>', raw)
        if m:
            vod["vod_content"] = re.sub(r'<[^>]+>', '', m.group(1)).strip()

        # 集数链接 —— 严格按 vodId 过滤
        link_pat = re.compile(r'href="(/dsxyyplay/' + vod_id + r'-(\d+)-(\d+)\.html)"[^>]*>([^<]+)<')
        src_map = {}
        src_order = []
        for m in link_pat.finditer(raw):
            src_id = m.group(2)
            ep_num = int(m.group(3))
            ep_name = m.group(4).strip() or f"第{ep_num}集"
            if src_id not in src_map:
                src_map[src_id] = []
                src_order.append(src_id)
            src_map[src_id].append({"num": ep_num, "name": ep_name, "url": m.group(1)})

        if not src_order:
            return {"list": [vod]}

        # 构造线路
        from_arr = []
        url_arr = []
        for s_idx, src_id in enumerate(src_order):
            eps = sorted(src_map[src_id], key=lambda x: x["num"])

            # 请求首集播放页拿 from 字段
            src_name = f"播放源{s_idx + 1}"
            try:
                first_raw = self._get(self.host + eps[0]["url"])
                if first_raw:
                    pm = re.search(r'player_aaaa=(\{.*?\})<', first_raw)
                    if pm:
                        obj = json.loads(pm.group(1))
                        if obj.get("from"):
                            src_name = obj["from"]
            except Exception:
                pass

            ep_strs = [f"{ep['name']}${ep['url']}" for ep in eps]
            from_arr.append(src_name)
            url_arr.append("#".join(ep_strs))

        vod["vod_play_from"] = "$$$".join(from_arr)
        vod["vod_play_url"] = "$$$".join(url_arr)
        vod["vod_remarks"] = f"{len(from_arr)}个播放源"

        return {"list": [vod]}

    # ============ 播放 ============
    def playerContent(self, flag, id, vipFlags):
        raw = self._get(self.host + id)
        if raw:
            pm = re.search(r'player_aaaa=(\{.*?\})<', raw)
            if pm:
                obj = json.loads(pm.group(1))
                if obj.get("url"):
                    return {"parse": 0, "jx": 0, "url": obj["url"]}
        return {"parse": 0, "msg": "无法获取播放地址"}

    # ============================================================
    # 辅助函数
    # ============================================================
    def _get(self, url):
        """HTTP GET — CatVod Python 用 net.get(url, headers)"""
        try:
            return self.net.get(url, self.headers) or ""
        except Exception:
            # fallback: net.req
            try:
                resp = self.net.req(url, self.headers)
                return resp.get("body", "") or ""
            except Exception:
                return ""

    def _parse_cards(self, raw):
        """
        从列表页 HTML 提取卡片
        返回: [{"vod_id": "/dsxyydetail/xxx.html", "vod_name": "...", "vod_pic": "...", "vod_remarks": "..."}, ...]
        """
        if not raw:
            return []
        # 一次性提取 href/title/data-original + 兄弟节点的 pic-text
        pat = re.compile(
            r'<a[^>]+class="[^"]*myui-vodlist__thumb[^"]*"[^>]*'
            r'href="(/dsxyydetail/\d+\.html)"[^>]*'
            r'title="([^"]*)"[^>]*'
            r'data-original="([^"]+)"'
            r'[\s\S]*?<span class="pic-text[^"]*">([^<]*)</span>'
        )
        seen = set()
        items = []
        for m in pat.finditer(raw):
            href = m.group(1)
            if href in seen:
                continue
            seen.add(href)
            name = m.group(2).strip()
            if not name:
                continue
            items.append({
                "vod_id": href,
                "vod_name": name,
                "vod_pic": m.group(3),
                "vod_remarks": m.group(4).strip(),
            })
        return items
