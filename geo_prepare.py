"""One-off import of the static, redistributable geographic data described in geo/NOTICE.txt."""
import json,sys,collections,shutil,gettext
from pathlib import Path
from math import isfinite
root=Path(sys.argv[1])
out=Path('geo');out.mkdir(exist_ok=True)
def save(name,val):
 (out/(name+'.json')).write_text(json.dumps(val,ensure_ascii=False,separators=(',',':')))
def data(name):
 return json.loads((root/'country-state-city/package/lib/assets'/f'{name}.json').read_text())
def coords(a,b):
 try:
  return [round(float(a),5),round(float(b),5)] if isfinite(float(a)) and isfinite(float(b)) else [None,None]
 except:return [None,None]
regions={c['isoCode']:[c['name'],*coords(c['latitude'],c['longitude']),{}] for c in data('country')}
values={'US':'阿拉斯加州 阿拉巴马州 阿肯色州 美属萨摩亚 亚利桑那州 加利福尼亚州 科罗拉多州 康涅狄格州 哥伦比亚特区 特拉华州 佛罗里达州 佐治亚州 关岛 夏威夷州 艾奥瓦州 爱达荷州 伊利诺伊州 印第安纳州 堪萨斯州 肯塔基州 路易斯安那州 马萨诸塞州 马里兰州 缅因州 密歇根州 明尼苏达州 密苏里州 北马里亚纳群岛 密西西比州 蒙大拿州 北卡罗来纳州 北达科他州 内布拉斯加州 新罕布什尔州 新泽西州 新墨西哥州 内华达州 纽约州 俄亥俄州 俄克拉何马州 俄勒冈州 宾夕法尼亚州 波多黎各 罗得岛州 南卡罗来纳州 南达科他州 田纳西州 得克萨斯州 美国本土外小岛屿 犹他州 弗吉尼亚州 美属维尔京群岛 佛蒙特州 华盛顿州 威斯康星州 西弗吉尼亚州 怀俄明州','CA':'阿尔伯塔省 不列颠哥伦比亚省 曼尼托巴省 新不伦瑞克省 纽芬兰与拉布拉多省 新斯科舍省 西北地区 努纳武特地区 安大略省 爱德华王子岛省 魁北克省 萨斯喀彻温省 育空地区','AU':'首都领地 新南威尔士州 北领地 昆士兰州 南澳大利亚州 塔斯马尼亚州 维多利亚州 西澳大利亚州','JP':'北海道 青森县 岩手县 宫城县 秋田县 山形县 福岛县 茨城县 栃木县 群马县 埼玉县 千叶县 东京都 神奈川县 新潟县 富山县 石川县 福井县 山梨县 长野县 岐阜县 静冈县 爱知县 三重县 滋贺县 京都府 大阪府 兵库县 奈良县 和歌山县 鸟取县 岛根县 冈山县 广岛县 山口县 德岛县 香川县 爱媛县 高知县 福冈县 佐贺县 长崎县 熊本县 大分县 宫崎县 鹿儿岛县 冲绳县','CN':'安徽 北京 重庆 福建 广东 甘肃 广西 贵州 河南 湖北 河北 海南 香港 黑龙江 湖南 吉林 江苏 江西 辽宁 澳门 内蒙古 宁夏 青海 四川 山东 上海 陕西 山西 天津 台湾 新疆 西藏 云南 浙江'}
for s in data('state'):
 cc=s['countryCode'];key=s['isoCode']
 if cc not in regions:continue
 regions[cc][3][key]=[s['name'],*coords(s['latitude'],s['longitude']),'']
for c,v in values.items():
 keys=sorted(s for s in regions[c][3] if '-' not in s)
 assert len(keys)==len(v.split()),c
 for k,z in zip(keys,v.split()):regions[c][3][k][3]=z
groups=collections.defaultdict(lambda:collections.defaultdict(list))
for name,cc,k,a,b in data('city'):
 if cc not in regions:continue
 groups[cc[0]][cc+'-'+k].append([name,*coords(a,b)])
for k,v in groups.items():save('places-'+k,v)
save('directory',regions)
mapping=json.load(open('/usr/share/iso-codes/json/iso_3166-1.json'))['3166-1']
code={i['numeric']:i['alpha_2'] for i in mapping}
w=json.loads((root/'world-atlas/package/countries-50m.json').read_text())
for g in w['objects']['countries']['geometries']:
 g['code']=code.get(str(g.get('id','')).zfill(3),'')
del w['objects']['land']
save('world',w)
us=json.loads((root/'us-atlas/package/counties-10m.json').read_text())
for g in us['objects']['states']['geometries']:
 g['code']=next((k for k,s in regions['US'][3].items() if s[0]==g['properties']['name']),'')
save('us',us)
shutil.copy(root/'country-state-city/package/LICENSE',out/'COPYING.txt')
(out/'NOTICE.txt').write_text("""Market planning data | Offline geographic reference
City, country & subdivision data derived from country-state-city 3.2.1 (Harpreet Singh and contributors), https://github.com/harpreetkhalsagtbit/country-state-city
Upstream geography by @dr5hn and contributors, https://github.com/dr5hn/countries-states-cities-database, CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/
The geographic directory is supplied separately as editable JSON. Changes include grouping, rounding, field selection and additional Chinese names. Same terms for adapted geographic data. Package license included in COPYING.txt.
Boundary layers from world-atlas 2.0.2 (Natural Earth), us-atlas 3.0.1 (US Census Bureau). Derived files add country/state codes. For illustrative use only.
"""+(root/'world-atlas/package/LICENSE').read_text())
print(len(regions),len(data('state')),len(data('city')),regions['US'][3]['FL'])

