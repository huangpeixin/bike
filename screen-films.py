import concurrent.futures
import csv
import datetime
import html
import json
import math
import re
import sys
import subprocess
import threading
import time
from collections import Counter
from pathlib import Path

import requests

root = Path(sys.argv[1])
project = Path(__file__).resolve().parent
initial = json.loads(subprocess.check_output(['node', '-e', """
const fs=require('fs')
const vm=require('vm')
const source=['film-selection.js','films.js'].map(name=>fs.readFileSync(name,'utf8')).join('\\n')
console.log(JSON.stringify(vm.runInNewContext(source+'\\n;films')))
"""], cwd=project).decode('utf8'))
existing = {item['id'] for item in initial}
targets = dict(赛事=285, 装备=290, 骑行=185, 极限=190, 教学=190, 人物=95, 探索=145)
reject = re.compile(r'摩托|电动自行车|电动车|摩旅|踏板车|机车|电摩|小踏板|电瓶车|电驴|摩友|电单车|摩博|轿车|汽车|碰撞|事故|肇事|撞死|身亡|重伤|惊险一幕|闯红灯|交通安全日|受伤|失联|遇难|惨死|摔车合集|整治|违法|偷车|偷盗|被盗|骗局|抓获|火灾|骑手送餐|外卖|自行车库|自行车棚|自行车道被|电三轮|自行火炮|核弹|枪械|游戏|模拟器|GTA|ROBLOX|我的世界|侠盗|跑酷游戏|手游|玩具开箱|动感单车|瘦腿|暴瘦|减肥操|变速转场|街拍美女|擦边|黑丝|丝袜|胸器|性感|约炮|福利姬|走光|露出|骚扰|女友视角|小姐姐身材|内裤|自慰|两性|色情|成人视频|操逼|性爱|骚货|傻逼|傻B|沙雕|搞笑段子|搞笑日常|抽奖|优惠券|带货|双11|双十一|618推荐|清仓|下单|直播回放|代购|招聘|招生|招募|老板跑路|曝光黑幕|官方旗舰店|代言人|明星同款|广告片|宣传片|营销|全网最低|必买榜|现货|包邮|种草清单|转载自|搬运自|全集|完结版|合集更新|第\d+集.*完整版|广场舞|电视剧|加速器|新款上市|女装|vlog.*开车', re.I)
evidence = {
    '赛事': r'环法|环意|环西|环青海湖|环广西|环太湖|环海南|环崇明|环深圳|环中国|环黄山|巴黎.?鲁贝|米兰.?圣雷莫|环弗兰德斯|环佛兰德|环伦巴第|白路赛|列日.?巴斯|阿姆斯特尔|自行车.{0,10}(?:赛|锦标|世锦|亚运|奥运|冠军|联赛|全运)|公路车.{0,8}(?:赛|冲刺|战术|突围)|山地车.{0,8}(?:赛|世界杯)|自行车赛|竞速小轮车|凯林赛|场地自行车|UCI|公路越野|自行车个人计时|车手.{0,6}冲刺|千岛湖.{0,5}赛|BMX竞速|铁人三项.{0,8}骑',
    '极限': r'山地速降|城市速降|山地车.{0,16}(?:极限|飞|速降|林道|跳|下山|下坡|街攀|自由骑|越野|公园|雪山|特技|冒险)|速降.{0,8}(?:山地|车手|自行车|第一|赛道)|速降车|坠山|BMX|小轮车|攀爬车|攀爬自行车|自行车.{0,8}(?:花式|极限|攀爬|特技|飞跃|跑酷|后空翻|翘头|兔跳)|(?:极限|特技|花式|攀爬)自行车|土坡车|街攀|死飞.{0,5}(?:花式|特技)|车轮不息|红牛.{0,6}(?:速降|单车|山地)|Danny.?MacAskill|Fabio.?Wibmer|Kilian.?Bron|Red.?Bull.?Rampage|MTB',
    '教学': r'骑行.{0,14}(?:姿势|技巧|干货|练习|训练|入门|新手|踩踏|踏频|补给|均速|爬坡|安全|教程|耐力|功率|拉伸|新手|教学)|(?:新手|长途|新手入门).{0,6}骑行|学骑自行车|(?:自行车|公路车|山地车|骑车|单车|公路自行车).{0,18}(?:怎么|如何|调|教学|教程|入门|清洗|保养|维护|拆|维修|修理|技巧|安装|修复|练习|换胎|补胎|过弯|姿势|训练|踩踏|踏频|爬坡|摇车|下坡|骑法|刹车|新手|安全|锁踏|跟车|打气|异响|Fitting)|自行车维修|修自行车|骑行台训练|变速器调|后拨调|调整后拨|车链条清洗|公路车换|骑行FTP|骑行功率',
    '装备': r'公路车|公路自行车|山地车|山地自行车|通勤车|砾石车|Gravel|折叠车|折叠自行车|捷安特|美利达|喜德盛|迪卡侬.{0,6}车|自行车.{0,10}(?:推荐|测评|评测|选购|开箱|对比|配置|轮组|外胎|花鼓|头盔|穿戴|车架|车灯|前叉|避震|变速|脚踏|功率计|码表|坐垫|套件|改装|品牌|展览)|自行车展|骑行(?:头盔|服|眼镜|装备|码表|台|锁鞋|手套)|自行车选|碳纤维车架|Brompton|Tarmac|Madone|闪电SL[78]|崔克|皮纳瑞罗|瑞克多|斯特拉.{0,3}\d|TCR.{0,5}(?:ADV|公路|SL)|公路轮组|禧玛诺|Triban|ROCKRIDER|单车测评',
    '人物': r'波加查|温格高|温格哥|范德普尔|范阿尔特|卡文迪什|萨甘|罗格利奇|埃费内普尔|皮德科克|弗鲁姆|康塔多|尼巴利|潘塔尼|默克斯|坎切拉拉|邓雅文|孙思蓓|钟天使|鲍珊菊|吕先景|牛益逵|中国自行车队|车手.{0,9}(?:人物|纪录|一天|采访|传奇|故事|生涯)|(?:骑行|自行车|环法|单车).{0,8}(?:人物|传奇|故事|匠人|人生|梦想|采访|纪录片|励志|车队幕后)|(?:少年|老人|爷爷|大爷|奶奶).{0,4}骑行|(?:计成|冯俊凯).{0,6}(?:车|环法)',
    '骑行': r'骑行|骑车|单车旅行|骑单车|骑自行车|骑着自行车|自行车旅行|骑公路车|骑山地车|骑游|骑遍|骑闯|骑去|单车环|骑进|骑到|骑川藏|骑西藏|骑了.{0,5}公里|长途骑|公路车第一视角|单车通勤|自行车通勤|夜骑|环骑|骑友|自行车环球|骑着车|单车之旅|骑着.{0,3}车去|自行车露营|骑上自行车',
    '探索': r'自行车.{0,14}(?:科学|原理|历史|百年|发展|设计|发明|实验|平衡|为什么|奥秘|揭秘|知识|制造|生产|创意|奇葩|加工|工厂|模型|改造|发电|翻新|修复|结构|自制|博物馆|复原|涂装|组装|拆解|物理|诞生|进化|科普|黑科技)|(?:发明|自制|制作|手工|组装|翻新|修复|改造|为什么|科学|奇葩|木制|乐高|无轮毂|无链条|方形|古董|老式|百年|老|复古|创意|神奇|有趣|自动驾驶).{0,10}自行车|(?:山地车|公路车).{0,10}(?:装车|制造|原理|设计|工厂|组装|空气动力|风阻)|车架.{0,6}(?:生产|焊接|制作|涂装|制造)|自行车是怎么|骑行风阻|自行车如何|单车历史',
}
patterns = {kind: re.compile(pattern, re.I) for kind, pattern in evidence.items()}
story = re.compile('故事|采访|专访|纪录|人物|生涯|传奇|回顾|成长|经历|崛起|职业|人生|一天|背后|幕后|历程|之路|年少|童年|少年|天才|从.{1,12}到|退役|传记|逆袭|档案|认识|访谈|训练|自述|谈|揭秘|冠军之|偶像|是怎样|为什么|如何|有多强|小时候|回忆|日常|巅峰|传说|盘点|岁|梦想|故事|专辑|一生|出道|接力|队友|首位')
noise = re.compile('打卡上班|满级人类|吓死|笑死|偷笑|全程高能|泪目|震惊|这也太|看完惊呆|盘点.*瞬间|车祸|摔倒|挑战失败|撞人|闯灯|摔惨|摔伤|送医|身亡|刑拘|死亡|走失|车祸|抓拍|车主怒|恶搞|情侣|约会|搞笑|偷拍|擦边|大长腿|女神|女骑士|美女|女大学生|美女骑|翻车现场|沙雕|相亲|炸街|挑战交警|交警|被抓|危险驾驶|高速公路|闯入|卖车|避雷|测评翻车|二手交易|带货|评论区|直播切片|女骑友|你敢信|剐蹭|性价比之王|穷鬼|无敌了|电影解说|单车歌词|三轮车|均价|数据线|抖音热榜|粉丝福利|赛车游戏|吃播|骑行收益|不骑车|弃坑|狗血|警察|被罚|扣分|代驾|摩旅|开车|改装电动|速度与激情|美食|减肥餐|搞钱|开箱抽奖|你们要的|小踏板|女网红|挑战赛道极限')
state = threading.local()
unsuitable = re.compile(r'自残|死相|死神|作死|玩命|自杀|自虐|失误集锦|摔车|翻车|翻沟|摔断|死里逃生|坠崖|险些|恐怖|重摔|惊魂|送命|飙车|鬼探头|骑行服广告|老婆|媳妇|闺女|老父亲|老公|男友|女友|心选妹|艳遇|冻成孙子|厕所|流浪汉|蹭饭|做饭|吃改善|吃火锅|晚餐|赚了|收入|攒路费|相亲|骂人|宣布退役|广告|新品发布会|震撼上市|推荐榜|商家|销量榜|性价比之王|懒人包|捡漏|闲鱼|避坑指南.*元|不买后悔|院落|发烧友必看|UHR|机动|绝命|暴力执法|黄牛|侵犯|袭击|反诈|演唱会|预告片|骑车赚钱|美女|网红|虐狗|穿搭|文案|公关|发疯|车震|赛博朋克|速降滑板|滑雪|跑酷游戏|摩托艇|越野跑|滑板速降|军事|改装发动机|动漫剪辑|[赌嫖]|反应视频|影视剪辑|吃鸡|新手上路竟|拉力车|电影预告|山地车游戏|骑行的后果|偷自行车|沉浸式吃|如何赚钱|电助力改装|生存挑战|无证|安全事故|救援|大货车|抓获|打架|纠纷|矛盾|逆行|逆向|冲突|死飞刹车|未成年|偷窃|铁道|歧视|人渣|小仙女|老登|韭菜|割韭菜|大冤种|坑爹|智商税|纯享广告|游戏实况|自行车大战|卧槽|牛逼|傻[子比]|逼死|死得|最危险|骑车摔|摔得|小丑|尸体|带娃日常|抓拍|彩票|抑郁|冲下悬崖|血腥|死了|爆头|调戏|举报|被盗|闯高速|肇事逃逸|被撞|撞上|冲撞|场面失控|摩友|摩托车', re.I)


spotlight = {
    '速降的第一视角': 'BV1Va4y1i7pV BV1eojWzJEyo BV1nJ411B7Tc BV1bT4y1W7v8 BV1Ws411t74D BV14b411u7Jt',
    '沿海岸骑向远方': 'BV1Gh56zsErz BV12f1wYgEg1 BV1LW4y167Af',
    '第一次看环法': 'BV1h44y1q7u5 BV1nG411i71n BV1Pw411G7x3 BV1i1421b7ES BV1MB85zUESk BV1kM4m127fP',
    '自行车的奇妙发明': 'BV1154y1H7P3 BV1spJp6sECq BV1Ft411m7kL BV1wTYK6BESu BV1pr4215731 BV1Fo15YcEXX',
    '从车架到整车': 'BV16c411J7gd BV1k5411R7tf BV1es411h7Ac BV1gk4y1m7hZ BV1E7421R72g BV1t2dNYGEAz',
    '单日赛的胜负手': 'BV1u6APzpEhx BV19LSRBeEKT BV1Fb4y1T76L BV1jo4y1L7bw BV1Cs4y1c7ge BV1s9QoBPEJu',
    '一座城，一条骑行线': 'BV1TN4y1y7XZ BV1MM4m1S7x8 BV16H4y1K7hb BV1Ls4y1D7Xj BV1KApg6hEa1 BV15S4y1d77o',
    '跟着车手看世界': 'BV1T741167rf BV1Uw411v7cJ BV1zPQiYqEis BV1CAs5eeEko BV16W411P7kW BV1oT411g7pa',
    '认识职业车手': 'BV1hhbSzjEAu BV1tN4y1r7KP BV1r5QrB1Ej7 BV1xC4y1P7FW BV1ixegevEGQ BV1wW411Z7R1',
    '骑车人的故事': 'BV1mx411y7Fj BV1pbNw6fEfp BV1wVfuBkEDQ',
    '选车之前': 'BV1bY9hBzEqa BV1rz4y1P7Qe BV1qt421t7yT BV1C6T1zMEZL BV1Zo82zREvV BV11H4y1S7Sv',
    '在家修车': 'BV1LP41137nq BV1EL84ekE9C BV13u4y1v7a7 BV1Dz421X7tT BV1VW4y1z7M9 BV1me4y1y7Sp',
    '骑得稳，再骑得快': 'BV1XftA6qEQa BV1Du411J7Dr BV1jw4m1X7pW BV1Aa411o7aL BV1kY411t7WX BV1mU4y1r7hJ',
    '自行车的过去和现在': 'BV1S3411X77Y BV1Pb411v7hw BV1BA4y1X7FZ BV1gn4y1o7dt BV16j3gzrEgn BV1Ls411575d',
    '竞技场上的瞬间': 'BV1Wu411F7vS BV19c411z7qP BV1CGoRYkEbq BV1iE411Z7Te BV1aaCJzNEuu BV1PvDrYZELk',
}
picks = {code: label for label, codes in spotlight.items() for code in codes.split()}
irrelevant = re.compile(r'异环|CS比赛|暴走山地自行车|火箭筒|阿富汗|撞到|撞了|撞死|撞飞|车撞|死亡|死去|暴力|野火|轮滑|桌面|遥控|RC攀爬|模型车|车模|RC车|PS[2345]|模拟器|解锁秘籍|任务攻略|赛车手游|我的世界|MIKAN|Maya|轨道自行车|跳楼|裸骑|寻人|飞车党|危险动作|残疾|翻墙|交规|交通法规|枪|恐袭|当场|丧命|刑事|地铁逃生|女主播|逃亡|地平线|马里奥|荒野大镖客|虚拟主播|打卡签到|出事|擦撞|逃离塔科夫|地下城|能量饮料|卡丁车|下水道|飞行棋|野生动物园|电助力改|车载视频|救人|爆胎瞬间|争吵|赛车模型|轨道车|自行车工厂！|汽车人|赛车手模拟|踩雷|关于环游|全人物|冠军皮肤|玩梗|火影|轨道交通|大运会开幕|无限金币|财报|财经报道|联合执法|自行车彩票|赌博|绑架|盗窃|武器|美女|一口气看完.*电影|误入|游客乱入|滑板车|游戏机|三国杀|游戏王|黑神话|机甲|卡牌|挑衅|拉力赛|荒野行动|闺蜜居然|有色眼镜|大佬救救|随便发|火车跑|惊天大瓜|脱衣|环法轮胎|环法地图|环法师|法环|格斗|歌词|加速挂|生化危机', re.I)


def classify(kind, title):
    if kind == '赛事':
        if re.search('场地自行车|场地车|凯林|麦迪逊|团体追逐|小轮车|山地|越野|砾石|铁人三项|BMX', title, re.I):
            return '场地与越野'
        if re.search('环法|环意|环西|黄衫|粉衫', title):
            return '环赛'
        if re.search('鲁贝|弗兰德|佛兰德|伦巴第|圣雷莫|列日|白路|古典赛|单日赛|世锦赛', title):
            return '单日赛与世锦赛'
        if re.search('全国|中国|环太湖|环青海|环广西|环海南|千岛湖|崇明|环深圳|全运会|环黄山|环云南|环秦岭|环上海|美骑100', title):
            return '国内赛场'
        return '公路竞赛'
    if kind == '人物':
        if re.search('邓雅文|孙思蓓|钟天使|鲍珊菊|吕先景|计成|冯俊凯|中国自行车队|牛益逵|中国车手', title):
            return '中国车手'
        return '职业车手' if re.search('环法|车手|车坛|波加查|温格|范德|范阿|萨甘|弗鲁姆|罗格利奇|尼巴利|卡文|皮德|埃费|康塔多|潘塔尼|默克斯', title) else '骑行故事'
    if kind == '装备':
        if re.search('选购|推荐|怎么选|导购|购车|预算', title):
            return '选车与选购'
        if re.search('眼镜|头盔|骑行服|骑行鞋|锁鞋|手套|码表|车灯|骑行台|功率计|骑行装备', title):
            return '穿戴与电子设备'
        if re.search('轮组|车架|轮胎|外胎|套件|前叉|花鼓|碟刹|刹车|脚踏|坐垫|传动|电变|变速|车把|避震', title):
            return '零部件'
        return '整车与装车'
    if kind == '极限':
        if re.search('BMX|小轮|攀爬|街攀|花式|特技|兔跳|死飞|翘头|后空翻', title, re.I):
            return '小轮车与特技'
        if re.search('红牛|坠山|Rampage|Red.?Bull', title, re.I):
            return '红牛赛事'
        if re.search('速降|林道|下坡|山地车公园|DH|下山', title, re.I):
            return '速降与林道'
        return '极限大片'
    if kind == '教学':
        if re.search('维修|修理|拆装|安装|调节|保养|清洗|变速器|修复|加油|补胎|换胎|换链|内胎|调圈|异响|打气|花鼓|刹车片|后拨|缠把|换油|换飞轮|调试|换外胎|洗车|蹭碟|拆卸|清洁', title):
            return '维修保养'
        if re.search('功率|训练|FTP|踏频|耐力|拉伸|补给|均速', title, re.I):
            return '训练与补给'
        if not re.search('怎么|调整|如何|姿势|教程|教学|基础|入门|技巧|步骤|方法|指南|练习|知识|干货|新手必|座高|教你|教会|学会|注意|Fitting|操作|示范|详解|科普|要领|建议|攻略|改正|手把手|讲解', title, re.I):
            return ''
        return '骑行技术'
    if kind == '探索':
        if re.search('翻新|修复|复原|复古|古董|老式|历史|百年|发展史|博物馆|年代|发明史|老自行车', title):
            return '历史与修复'
        if re.search('工厂|制造|生产|装车|工艺|组装|焊接|涂装|加工|车架制作', title):
            return '制造工艺'
        if re.search('创意|奇葩|自制|改造|自动驾驶|乐高|无轮毂|无链条|模型|木制|实验|发明|方形|黑科技', title):
            return '创意实验'
        return '科学原理'
    if re.search('骑行欧洲|日本|冰岛|瑞士|法国|意大利|美国|南美|东南亚|越南|新西兰|非洲|环球|阿尔卑斯|挪威|澳大利亚|泰国|韩国|岛波|国外|跨国|环游世界|中亚|南极|土耳其|俄罗斯|亚马逊|西班牙|荷兰|德国|英国|巴基斯坦|哈萨克|尼泊尔|巴黎|美洲|北海道|格鲁吉亚|老挝|印度|澳洲', title):
        return '环球骑行'
    if re.search('西藏|进藏|拉萨|川藏|318|阿里|川西|新疆|独库|青藏|滇藏|新藏|无人区|藏区|珠峰|高原', title):
        return '西部远行'
    if re.search('通勤|城市|周末|绿道|夜骑|日常|公园|街头|下班|上班|市区|晨骑|骑行短片|第一视角|骑行大片', title):
        return '城市与周末'
    return '在路上'


def candidates():
    choices = {}
    for path in sorted((root/'pages').glob('*.json')):
        kind, section, query, rows = json.loads(path.read_text(encoding='utf8'))
        for rank, row in enumerate(rows):
            code, title, author, seconds, cover, views, date, *external = row
            if code in existing or not 40 <= seconds <= 3600 or len(title) < 6 or reject.search(title) or noise.search(title):
                continue
            if unsuitable.search(title) or irrelevant.search(title) or not patterns[kind].search(title):
                continue
            if re.search('(?:失败|失误)(?:集锦|合集)|主播吓|可爱反应|十大害处|不要随意打压|不要轻易环海南', title):
                continue
            if kind == '人物' and not (story.search(title) or re.search('面对面|期望|分享|专栏|圆梦|感受|突破|讲述|家乡|备战|对话|心声|赛后|心路|我想|做客|坚持|期待|挑战|小时|精彩人生|夺冠后|圆了|心愿|梦想|从小|归来|回家|故乡|相信|妈妈|父母|队长|坚守|谈及|谈到|教练|选手说|笑容|心态|喜爱|喜欢|感言|希望', title)):
                continue
            if re.search('手指BMX|波兰球|跟小学生|给小孩哥|小孩哥|奥得彪|后空翻教学|自行车翘头教学|街攀装备|挑选.*街攀|如何购买街攀|敢死队|癌症晚期|自行车限重|小轮车.*开箱|开箱.*小轮车|吕先景亚锦赛夺冠 成中国|冠军后暴言|哭笑不得|车友被|限速解除', title, re.I):
                continue
            if '攀爬车' in title and not re.search('街攀|自行车|单车|骑行|自行|车手|脚踏', title):
                continue
            if kind == '人物' and not re.search('自行车|单车|骑行|车手|环法|车坛|环意|公路车|山地车|小轮车|波加查|温格高|范德普尔|范阿尔特|卡文迪什|弗鲁姆|皮德科克|罗格利奇|邓雅文|钟天使|吕先景|鲍珊菊|孙思蓓|短道竞速|埃费内普尔', title):
                continue
            group = classify(kind, title)
            if not group:
                continue
            if kind == '装备' and not re.search(r'开箱|测评|评测|装车|配件|升级|体验|试骑|新车|对比|选购|介绍|实测|横评|配置|推荐|改装|车展|车架|套件|轮组|新款|首发|拆车|实拍|解析|分享|外胎|花鼓|避震|车灯|前叉|头盔|码表|眼镜|穿搭|骑行服|脚踏|锁鞋|坐垫|功率计|骑行台|碟刹|详解|入手|怎么选|值得买|购买|导购', title):
                continue
            if kind == '骑行' and not re.search(r'旅|沿|穿|游|周末|公里|通勤|绿道|夜骑|骑游|骑遍|视角|骑进|探|风景|爬|vlog|环岛|露营|环球|长途|骑行记|山路|挑战|骑到|骑去|骑过|城市|记录|路线|川藏|西藏|新疆|海南|骑行中国|百里|自驾|独库|阿里|进藏|青海|云南|拉萨|骑行日记|公路|骑行生活|山海|骑行短片|骑行大片|行疆', title, re.I):
                continue
            if external:
                if not re.fullmatch(r'https://(?:www\.xinpianchang\.com/a\d+|tv\.cctv\.com/\d{4}/\d\d/\d\d/VIDE\w+\.shtml)', external[0]):
                    continue
            if not re.fullmatch(r'https://(?:i\d\.hdslb\.com|[\w-]+\.xpccdn\.com|p\d\.img\.cctvpic\.com)/[\w./-]+', cover):
                continue
            if views is not None and views < (3000 if external else 5000):
                continue
            score = math.log10(views or 35000) + .45*(query.split('#')[0].lower() in title.lower()) + .18*(rank < 6) + .22*(90 <= seconds <= 1500)
            if kind == '人物' and story.search(title):
                score += .3
            if code not in choices or score > choices[code][0]:
                choices[code] = [score, kind, group, query, row]
    return sorted(choices.values(), key=lambda item: (item[4][0] not in picks, -item[0]))


def fetch(url):
    if not hasattr(state, 'session'):
        state.session = requests.Session()
        state.session.headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
    response = state.session.get(url, timeout=8)
    response.raise_for_status()
    return response.content


def verify(entry):
    score, kind, section, query, row = entry
    code, title, author, seconds, cover, views, date, *external = row
    try:
        if external:
            page = fetch(external[0]).decode('utf8', 'replace')
            match = re.search('<title[^>]*>(.*?)</title>', page, re.S)
            if not match:
                return [code, 'missing title']
            label = html.unescape(match[1])
            if title[:8] not in label:
                return [code, 'title']
            extra = {}
        else:
            result = json.loads(fetch('https://api.bilibili.com/x/web-interface/view?bvid='+code))
            if result['code'] != 0:
                return [code, str(result['code'])]
            data = result['data']
            if data['bvid'] != code or data['videos'] != 1 or data['state'] != 0 or data.get('is_upower_exclusive') or data['rights'].get('pay') or data.get('no_cache') or data.get('is_upower_play'):
                return [code, 'unavailable or multipart']
            if data['title'].strip() != title or data['duration'] > 3600:
                return [code, 'changed']
            stats = data['stat']
            extra = dict(views=stats['view'], likes=stats['like'], favorites=stats['favorite'], original=data['copyright'],
                         date=datetime.datetime.fromtimestamp(data['pubdate']).date().isoformat(), seconds=data['duration'])
            if stats['like'] + stats['favorite'] < 50:
                return [code, 'low interaction']
        image = fetch(cover+('@640w_360h_1c.webp' if not external else ''))
        if len(image) < 1000 or not (image.startswith((b'RIFF', b'\xff\xd8', b'\x89PNG')) or b'ftyp' in image[:20]):
            return [code, 'cover']
        return [code, extra]
    except Exception as error:
        return [code, str(error)[:85]]
    finally:
        time.sleep(.4)


def key(title):
    title = re.sub(r'^(?:\[[^\]]+\]|【[^】]+】)\s*', '', title)
    return re.sub(r'[^\u4e00-\u9fff0-9a-z]', '', title.lower())[:36]


def pick(entries, checks, mode):
    titles = {key(item['title']) for item in initial}
    covers = {item['cover'].split('/')[-1] for item in initial}
    authors, sections, counts = Counter(), Counter(), Counter()
    output = []
    for score, kind, section, query, row in entries:
        code, title, author, seconds, cover, views, date, *external = row
        if code in checks and not isinstance(checks[code], dict):
            continue
        if mode == 'final' and code not in checks:
            continue
        signature = key(title)
        poster = cover.split('/')[-1]
        if not signature or signature in titles or poster in covers:
            continue
        if authors[kind, author] >= (35 if author == '央视网' else 9):
            continue
        if counts[kind] >= targets[kind] or sections[section] >= targets[kind]*.53:
            stats = checks.get(code)
            if external or (views if stats is None else stats['views']) < 50000:
                continue
            if stats is not None and stats['favorites'] < 200:
                continue
        titles.add(signature)
        covers.add(poster)
        authors[kind, author] += 1
        sections[section] += 1
        counts[kind] += 1
        if code not in checks or mode == 'final':
            output.append([score, kind, section, query, row])
    return output


def results():
    path = root/'checks.jsonl'
    if not path.exists():
        return {}
    return dict(json.loads(line) for line in path.read_text(encoding='utf8').splitlines() if line)


def relation(title, names):
    found = [name for name, pattern in names.items() if re.search(pattern, title, re.I)]
    return found[0] if len(found) == 1 else ''


def export(entries, checks):
    selected = pick(entries, checks, 'final')
    series = {'TCR': r'\bTCR\b|捷安特\s*TCR|TCR\s*ADV', 'Tarmac': r'Tarmac|闪电\s*SL[78]',
              'Madone': 'Madone', 'REACTO': '瑞克多|Reacto', 'Propel': 'Giant Propel|捷安特.{0,5}Propel',
              'Dogma F': r'Dogma\s*F(?!\w)', 'V4Rs': 'V4Rs', 'S5': r'Cerv[eé]lo\s*S5',
              'Domane': 'Domane', 'Roubaix': r'(闪电|Specialized).{0,5}Roubaix', 'Defy': '捷安特.{0,5}Defy',
              'Langma': 'Langma', 'Triban GRVL': r'GRVL\s*520', 'Rockrider RACE': r'Rockrider\s*Race'}
    riders = '波加查 温格高 范德普尔 范阿尔特 卡文迪什 萨甘 罗格利奇 埃费内普尔 皮德科克 弗鲁姆 康塔多 尼巴利 潘塔尼 默克斯 坎切拉拉 邓雅文 孙思蓓 钟天使 鲍珊菊 吕先景 牛益逵'.split()
    races = {'环法': '环法', '环意': '环意', '环西': '环西', '巴黎–鲁贝': '巴黎.?鲁贝', '米兰–圣雷莫': '米兰.?圣雷莫',
             '环佛兰德斯': '环弗兰德|环佛兰德', '环伦巴第': '环伦巴第', '世锦赛': '世锦赛', '红牛坠山赛': '坠山赛|Red.?Bull.?Rampage'}
    sports = {'场地': '场地自行车|场地车|凯林赛', '小轮车': '小轮车|BMX', '山地': '山地|速降|林道|坠山|MTB',
              '砾石': '砾石|GRAVEL', '折叠': '折叠车|折叠自行车|Brompton', '攀爬': '攀爬车|街攀', '公路': '公路车|公路自行车|环法|环意|环西'}
    records = []
    published = {}
    for _, kind, section, query, row in selected:
        code, title, author, seconds, cover, views, date, *external = row
        stats = checks[code]
        title = re.sub(r'\s+', ' ', title).strip()
        item = dict(id=code, kind=kind, section=section, title=title, author=author, cover=cover,
                    seconds=stats.get('seconds', seconds), sport=relation(title, sports) or section)
        if external:
            item['external'] = external[0]
        if code in picks:
            item['feature'] = picks[code]
        if kind == '装备' and not re.search('V4登场|TCR还是|款.*怎么选|对比|横评|TCR和|之间怎么选', title, re.I) and (name := relation(title, series)):
            item['series'] = name
        if name := relation(title, {name: name for name in riders}):
            item['rider'] = name
        if kind in ('赛事', '人物', '极限') and (name := relation(title, races)):
            item['race'] = name
        published[code] = item
        records.append(json.dumps(item, ensure_ascii=False, separators=(',', ':')))
    if len(records) < 1000 or len(set(picks) & published.keys()) < 72:
        raise ValueError('片库或精选未达到首批交付门槛，保留已有文件')
    payload = ',\n'.join(','.join(records[start:start+4]) for start in range(0, len(records), 4))
    (project/'film-library.js').write_text('registerFilmLibrary([\n'+payload+'\n])\n', encoding='utf8')
    print('精选', len(set(picks) & published.keys()), '未选', set(picks)-published.keys())
    print('车系', Counter(item.get('series') for item in published.values()))
    print('来源', Counter('B站' if code.startswith('BV') else '央视网' if code.startswith('VIDE') else '新片场' for code in published))
    candidates_by_id = {entry[4][0] for entry in entries}
    all_rows = {}
    count = Counter()
    pages = Counter()
    hits = Counter()
    first_seen = {}
    for path in sorted((root/'pages').glob('*.json')):
        _, _, query, rows = json.loads(path.read_text(encoding='utf8'))
        site = {'bili': 'B站', 'cctv': '央视网', 'xpc': '新片场'}[path.name.split('-')[0]]
        if site == 'B站':
            page = int(query.partition('#')[2] or 1)
            pages[page] += 1
            hits[page] += len(rows)
            for row in rows:
                first_seen[row[0]] = min(page, first_seen.get(row[0], page))
        for row in rows:
            count[site] += 1
            all_rows.setdefault(row[0], (site, row, []))[2].append(query)
    print('采集', count, '去重', Counter(site for site, row, queries in all_rows.values()))
    unique = Counter(first_seen.values())
    included = Counter(first_seen[code] for code in published if code in first_seen)
    for page in sorted(pages):
        print('B站页码', page, '查询', pages[page], '结果', hits[page], '首次出现', unique[page], '入选', included[page])
    with (root/'片源核验.tsv').open('w', newline='', encoding='utf-8-sig') as file:
        writer = csv.writer(file, delimiter='\t')
        writer.writerow(['来源', '视频编号', '标题', '作者', '命中词', '时长秒', '播放量', '收藏量', '播放页', '结果', '栏目', '分组', '精选专题', '车系', '人物', '赛事'])
        for code, (site, row, queries) in all_rows.items():
            _, title, author, seconds, cover, views, date, *external = row
            item = published.get(code, {})
            status = checks.get(code)
            stats = status if isinstance(status, dict) else {}
            reason = ('新增' if item else '原有片库' if code in existing else '初筛未选' if code not in candidates_by_id
                      else '未进入核验' if status is None else '去重或分组限额' if isinstance(status, dict) else '未通过核验 '+status)
            fields = [site, code, title, author, '、'.join(queries), stats.get('seconds', seconds), stats.get('views', views),
                      stats.get('favorites'), external[0] if external else 'https://www.bilibili.com/video/'+code+'/', reason]
            fields += [item.get(key) for key in ('kind', 'section', 'feature', 'series', 'rider', 'race')]
            writer.writerow(["'"+value if isinstance(value, str) and value.lstrip().startswith(('=', '+', '-', '@')) else value for value in fields])


def run():
    checks = results()
    with concurrent.futures.ThreadPoolExecutor(5) as pool, (root/'checks.jsonl').open('a', encoding='utf8') as log:
        while True:
            entries = candidates()
            pending = pick(entries, checks, 'pending')
            print(len(entries), len(checks), len(pending), Counter(row[1] for row in pick(entries, checks, 'final')), flush=True)
            if not pending:
                break
            failures = 0
            for code, result in pool.map(verify, pending[:80]):
                checks[code] = result
                log.write(json.dumps([code, result], ensure_ascii=False)+'\n')
                log.flush()
                if isinstance(result, str) and re.search(r'^(403|412|429|-412|-352)', result):
                    failures += 1
            if failures > 2:
                break
    if '--export' in sys.argv:
        export(entries, checks)


if __name__ == '__main__':
    run()
