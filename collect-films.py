import argparse
import concurrent.futures
import datetime
import hashlib
import html
import itertools
import json
import re
import sys
import time
from pathlib import Path

import requests


topics = {
    '赛事': {
        '环赛': '环法自行车赛 环意自行车赛 环西自行车赛 环法冲刺 环法爬坡 环法计时赛 环法黄衫 环法皇后赛段 环法突围 环法经典 环法战术 环意赛段 环西赛段 环法女子 环法车队 环法解说 环法2026 环法2025 环法2024 环法2023 环法2022 环意2026 环西2026 环法阿尔卑斯 环法比利牛斯 环法收官',
        '单日赛': '巴黎鲁贝自行车赛 米兰圣雷莫 环弗兰德斯 环伦巴第自行车赛 列日巴斯通列日 白路赛自行车 阿姆斯特黄金赛 公路自行车世锦赛 公路车古典赛 公路车冲刺 公路车比赛第一视角 公路自行车团体计时 公路车破风战术 公路车世锦赛',
        '场地与越野': '场地自行车比赛 凯林赛 自行车团体追逐 自行车麦迪逊赛 奥运自行车 山地车世界杯 山地车XC比赛 山地车XCO 自行车越野赛 CX公路越野 砾石车比赛 BMX竞速 铁人三项骑行 UCI场地自行车 自行车竞速赛',
        '国内赛场': '环青海湖自行车赛 环广西自行车赛 环海南岛自行车赛 环崇明岛自行车赛 环太湖自行车赛 环中国自行车赛 环黄山自行车赛 千岛湖自行车赛 环法挑战赛 全国公路自行车锦标赛 中国山地自行车联赛 全运会自行车 环深圳自行车赛 环云南自行车赛 环秦岭自行车赛 美骑100',
    },
    '装备': {
        '整车实测': '公路车测评 山地车测评 砾石车测评 通勤自行车推荐 折叠自行车测评 自行车选购 公路车选购 山地车选购 长途旅行自行车 钢架自行车 钛合金自行车 碳纤维公路车 铝合金公路车 耐力公路车 气动公路车 爬坡公路车 铁三车测评 软尾山地车 硬尾山地车 国产公路车 国产山地车 电助力自行车 公路车横评 自行车开箱 儿童自行车测评',
        '品牌与车系': '捷安特TCR 闪电Tarmac 闪电SL8 闪电SL7 崔克Madone 捷安特Propel 美利达瑞克多 美利达斯特拉 皮纳瑞罗Dogma 梅花V4Rs 梅花V5Rs CerveloS5 崔克Domane 捷安特Defy 捷安特Langma Canyon公路车 闪电Roubaix 闪电Aethos 闪电山地车 崔克山地车 大行折叠车 小布折叠车 Brompton改装 迪卡侬公路车 迪卡侬山地车 喜德盛公路车 喜德盛山地车 捷安特山地车 捷安特公路车 美利达山地车 比安奇公路车 捷安特ATX 美利达挑战者 自行车展 上海自行车展',
        '零件与穿戴': '公路车轮组 公路车外胎 公路车套件 自行车电变 自行车车架 自行车花鼓 自行车前叉 自行车避震器 公路车坐垫 公路车锁鞋 自行车码表 自行车功率计 自行车车灯 骑行头盔测评 骑行眼镜测评 骑行服测评 自行车骑行台 公路车碟刹 自行车变速器对比 自行车真空胎 山地车轮组 公路车一体把 自行车脚踏',
    },
    '骑行': {
        '长途旅行': '骑行川藏线 骑行西藏 骑行拉萨 骑行318 骑行阿里 骑行滇藏线 骑行青藏线 骑行新疆 骑行独库公路 骑行青海湖 骑行海南岛 骑行云南 骑行大理 骑行青海 骑行东北 骑行内蒙古 骑行川西 单车旅行 自行车旅行 骑行中国 骑行纪录片 长途骑行 骑行露营 骑行无人区 骑行环岛',
        '环球骑行': '骑行欧洲 骑行日本 骑行冰岛 骑行瑞士 骑行法国 骑行意大利 骑行美国 骑行南美 骑行东南亚 骑行越南 骑行新西兰 骑行非洲 骑行环球 自行车环球旅行 骑行阿尔卑斯 骑行挪威 骑行澳大利亚 骑行泰国 骑行韩国',
        '城市与周末': '骑行北京 骑行上海 骑行深圳 骑行广州 骑行杭州 骑行成都 骑行重庆 骑行厦门 骑行南京 骑行武汉 骑行长沙 骑行西安 骑行香港 骑行台湾 骑行太湖 骑行千岛湖 骑行洱海 骑行绿道 自行车通勤 沉浸式骑行 公路车第一视角 骑行百公里 周末骑行 骑行海边 城市骑行 骑行短片 夜骑公路车 骑行爬山 骑行vlog 骑行风景',
    },
    '极限': {
        '山地速降': '山地速降 城市速降 山地车速降 速降山地车第一视角 山地车林道 山地车飞坡 山地车跳台 山地车下山 山地车大跳台 山地车极限运动 山地车土坡 山地车特技 山地车越野第一视角 山地车雪山 山地车公园 山地车自由骑 山地车飞跃 山地车穿越 山地车下坡 山地车技巧展示 速降车DH 山地自行车大片',
        '极限大片': '红牛坠山赛 红牛山地车 红牛速降 红牛自行车 红牛BMX RedBullRampage 山地车大神 丹尼麦卡斯基尔 DannyMacAskill FabioWibmer 山地车KilianBron 自行车极限运动 极限自行车 自行车飞跃 自行车跑酷 自行车特技 自行车花式 山地车电影 车轮不息山地车 雪崩速降',
        '小轮车与攀爬': 'BMX街式 BMX公园 BMX平地花式 BMX小轮车 小轮车特技 小轮车后空翻 BMX大神 BMX花式 BMX街头 攀爬自行车 攀爬车街攀 自行车攀爬 自行车平地花式 死飞花式 死飞特技 山地车街攀 自行车翘头 自行车兔跳',
    },
    '教学': {
        '骑行技术': '骑行技巧 骑行姿势 公路车骑行姿势 自行车变速教学 自行车爬坡技巧 自行车过弯 公路车摇车 公路车跟车 公路车刹车技巧 公路车下坡 公路车锁踏 骑行新手教学 公路车新手教学 山地车入门 山地车过弯 山地车技巧教学 自行车怎么骑 自行车平衡教学 自行车座椅高度 公路车fitting 自行车安全骑行 公路车踏频 山地车抬前轮 自行车定车教学',
        '训练': '骑行训练 功率训练骑行 自行车训练计划 公路车训练 骑行台训练 骑行FTP 自行车间歇训练 骑行耐力 骑行补给 骑行拉伸 骑行核心训练 骑行爬坡训练 自行车冲刺训练 骑行均速 骑行长距离技巧',
        '维修保养': '自行车补胎 自行车保养 自行车修理 自行车维修 自行车换胎 自行车调变速 自行车清洗 自行车链条保养 自行车刹车调节 自行车碟刹蹭碟 自行车调圈 自行车装车教程 自行车换链条 自行车换刹车片 自行车换飞轮 自行车中轴维修 自行车花鼓保养 山地车前叉保养 自行车油碟换油 公路车缠把带 自行车后拨调节 自行车真空胎安装 自行车异响 自行车打气 公路车拆装 山地车保养 自行车内胎 自行车车把调整',
    },
    '人物': {
        '人物访谈': '波加查采访 波加查纪录片 波加查故事 温格高纪录片 温格高采访 范德普尔纪录片 卡文迪什故事 范阿尔特纪录片 车坛故事自行车 车手故事公路车 环法传奇车手 环法车手采访 环法车手纪录片 公路自行车人物 骑行故事纪录片 中国自行车冠军专访 邓雅文采访 钟天使采访 中国自行车队纪录片 公路车运动员采访 吕先景采访 自行车运动员采访 公路车手的一天 职业自行车手训练 职业自行车手日常 自行车人物志 山地车手故事 走近自行车运动员 自行车车手生涯 骑行人物访谈 骑行人物纪录片',
        '职业车手': '波加查 温格高 范德普尔 范阿尔特 卡文迪什 萨甘自行车 罗格利奇 埃费内普尔 皮德科克 弗鲁姆自行车 康塔多自行车 尼巴利自行车 潘塔尼自行车 默克斯自行车 坎切拉拉 公路车手纪录片 自行车运动员 自行车人物 自行车传奇车手 环法车手故事 职业车手的一天 自行车车队幕后 车手采访自行车 环法纪录片 公路车手传记 自行车世界冠军',
        '中国车手': '邓雅文小轮车 孙思蓓小轮车 钟天使自行车 鲍珊菊自行车 计成自行车 吕先景自行车 冯俊凯自行车 马海军自行车 中国自行车运动员 中国自行车队 中国公路车手 吕先景 牛益逵自行车 中国山地车手',
        '骑行故事': '徐云骑行 湖远行骑行 行疆况露 骑行人物 骑行故事 骑行人生 骑行博主采访 骑行梦想 老人骑行 骑行少年 骑行励志 自行车匠人 自行车修车师傅 自行车骑友故事',
    },
    '探索': {
        '科学与历史': '自行车原理 自行车历史 自行车发展史 自行车发明 自行车科普 自行车冷知识 自行车平衡原理 自行车为什么不会倒 自行车空气动力学 自行车风阻 自行车传动原理 自行车变速原理 自行车刹车原理 自行车力学 自行车物理 自行车博物馆 老式自行车 古董自行车 自行车百年 自行车品牌历史 自行车纪录片',
        '制造与设计': '自行车制造 自行车工厂 自行车生产过程 碳纤维车架制造 手工自行车 自行车焊接 自行车车架制作 自行车轮胎制造 自行车零件制造 自行车设计 自行车涂装 自行车翻新 老自行车修复 自行车复原 公路车装车过程 山地车装车 自行车组装 自行车拆解',
        '创意实验': '自制自行车 自行车改造 奇葩自行车 创意自行车 自行车实验 自行车黑科技 自行车挑战 自行车创意发明 无链条自行车 无轮毂自行车 方形轮子自行车 自行车自动驾驶 木制自行车 乐高自行车 自行车模型 自行车发电 自行车趣味 自行车动画科普 自行车机械结构',
    },
}


def get(url, **params):
    response = requests.get(url, params=params, timeout=12, headers={
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'})
    response.raise_for_status()
    return response.content.decode('utf8', 'replace')


def clean(value):
    return html.unescape(re.sub('<[^>]*>', '', value)).strip()


def next_results(text, page):
    payload = text.partition('window.__pinia=')[2].partition('</script>')[0]
    head, separator, args = payload.rpartition('}(')
    names = re.match(r'\(function\(([\w$,]+)\)', head)
    if not names or not separator:
        raise ValueError('missing page data')
    values = json.loads('['+args.rstrip(';\n ')[:-2].replace(',void 0,', ',null,')+']')
    aliases = dict(zip(names[1].split(','), values, strict=True))
    response = head.partition('searchTypeResponse:{searchTypeResponse:{')[2]
    token = r'"(?:\\.|[^"\\])*"|[\w$.-]+'

    def field(record, name):
        match = re.search(r'(?:^|,)'+name+':('+token+')', record)
        if not match:
            return None
        value = match[1]
        return aliases[value] if value in aliases else json.loads(value)

    if field(response, 'page') != page:
        raise ValueError('unexpected result page')
    video_types = tuple(name+',' for name, value in aliases.items() if value == 'video')+('"video",',)
    for record in response.partition('result:[')[2].split('{type:')[1:]:
        if not record.startswith(video_types):
            continue
        code, title, author, duration, cover, count, date = [field(record, name) for name in
                                                          ('bvid', 'title', 'author', 'duration', 'pic', 'play', 'pubdate')]
        if not all([code, title, author, duration, cover, date]) or not re.fullmatch(r'BV\w{10}', code):
            continue
        if not isinstance(count, int) or not re.fullmatch(r'\d+(?::\d+){1,2}', duration):
            continue
        seconds = sum(int(num)*60**power for power, num in enumerate(reversed(duration.split(':'))))
        yield [code, clean(title), clean(author), seconds, 'https:'+cover if cover.startswith('//') else cover,
               count, datetime.datetime.fromtimestamp(date).date().isoformat()]


def bili(query):
    if '#' in query:
        keyword, number = query.rsplit('#', 1)
        page = int(number)
        text = get('https://search.bilibili.com/all', keyword=keyword, page=page)
        yield from next_results(text, page)
        return
    page = get('https://search.bilibili.com/all', keyword=query)
    for card in page.split('class="bili-video-card__image"')[1:]:
        image = re.search(r'<img src="(//i\d\.hdslb\.com/bfs/[^"@]+)@', card)
        code = re.search(r'/video/(BV\w{10})/', card)
        title = re.search(r'<h3 [^>]*title="([^"]+)"', card)
        duration = re.search(r'stats__duration"[^>]*>([\d:]+)<', card)
        views = re.search(r'>([\d.]+)(万|亿)?</span>', card)
        author = re.search(r'info--author"[^>]*>([^<]+)<', card)
        date = re.search(r'info--date"[^>]*>([^<]+)<', card)
        if not all([image, code, title, duration, views, author]):
            continue
        seconds = sum(int(num)*60**power for power, num in enumerate(reversed(duration[1].split(':'))))
        count = round(float(views[1])*{None: 1, '万': 10000, '亿': 100000000}[views[2]])
        yield [code[1], clean(title[1]), clean(author[1]), seconds, 'https:'+image[1], count, clean(date[1]).strip(' ·') if date else '']


def cctv(query):
    for page in range(1, 4):
        data = json.loads(get('https://search.cctv.com/ifsearch.php', type='video', page=page, qtext=query))
        for row in data['list']:
            url = row['urllink'].replace('http:', 'https:')
            if re.fullmatch(r'https://tv.cctv.com/\d{4}/\d\d/\d\d/VIDE\w+\.shtml', url):
                yield [url.split('/')[-1].split('.')[0], clean(row['title']), '央视网', row['durations'],
                       row['imglink'].replace('http:', 'https:'), None, row['uploadtime'][:10], url]
        if page >= data['totalpage']:
            break
        time.sleep(.4)


def xpc(query):
    text = get('https://www.xinpianchang.com/search', kw=query)
    match = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', text)
    if not match:
        raise ValueError('missing search data')
    data = json.loads(match[1])
    for row in data['props']['pageProps']['searchData']['list']:
        if row.get('id') and row.get('duration') and row.get('author') and row.get('count') and row.get('cover'):
            yield ['xpc-'+str(row['id']), clean(row['title']), row['author']['userinfo']['username'],
                   row['duration'], row['cover'], row['count']['count_view'], str(row['publish_time']),
                   row['web_url'].split('?')[0]]


def jobs():
    groups = [[(kind, section, word) for section, words in sections.items() for word in words.split()]
              for kind, sections in topics.items()]
    for batch in itertools.zip_longest(*groups):
        yield from filter(None, batch)


def collect(folder, source, queries):
    errors = 0
    for index, (kind, section, query) in enumerate(queries):
        path = folder/(source.__name__+'-'+hashlib.sha1(query.encode()).hexdigest()[:16]+'.json')
        if path.exists():
            continue
        try:
            rows = list(source(query))
            if not rows:
                raise ValueError('empty')
            path.write_text(json.dumps([kind, section, query, rows], ensure_ascii=False), encoding='utf8')
            errors = 0
            if index % 25 == 0:
                print(source.__name__, index, query, len(rows), flush=True)
        except Exception as error:
            print(source.__name__, query, str(error)[:90], flush=True)
            errors += 1
            if errors >= 6 or getattr(getattr(error, 'response', None), 'status_code', 0) in (403, 412, 429):
                break
        time.sleep(.45)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('output', type=Path)
    parser.add_argument('--people', action='store_true')
    parser.add_argument('--deep', action='store_true')
    parser.add_argument('--last-page', type=int, default=5)
    parser.add_argument('--all-keywords', action='store_true')
    options = parser.parse_args()
    output = options.output
    output.mkdir(parents=True, exist_ok=True)
    searches = list(jobs())
    if options.people:
        searches = [row for row in searches if row[1] == '人物访谈']
    if options.deep:
        if options.last_page < 2:
            parser.error('--last-page 至少为 2')
        keywords = [(kind, section, word) for kind, section, word in searches
                    if options.all_keywords or word in topics[kind][section].split()[:(5 if kind == '人物' else 2)]]
        searches = [(kind, section, word+'#'+str(page)) for page in range(2, options.last_page+1)
                    for kind, section, word in keywords]
        collect(output, bili, searches)
        sys.exit()
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        tasks = [pool.submit(collect, output, bili, searches),
                 pool.submit(collect, output, cctv, [row for row in searches if row[0] in ('人物', '赛事')]),
                 pool.submit(collect, output, xpc, [row for row in searches if row[0] in ('骑行', '极限', '探索')][::4])]
        for task in tasks:
            task.result()
