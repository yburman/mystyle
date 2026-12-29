"""Build the big catalog: one text file per shelf plus an index of brands.
   python3 build_lists.py AMAZON_DIR SHOP_DIR OUT_DIR
Every row: name, brand number, color number, photo code, product code. Photos stay on the brands' and shops' own image addresses."""
import sys, json, glob, re, os, html, collections as C
A, S, OUT = sys.argv[1:4]
COLORS = ['Beige','Black','Blue','Brown','Burgundy','Charcoal','Cream','Green','Grey','Ivory','Khaki','Light grey','Multicolor','Navy','Olive','Orange','Pink','Purple','Red','Tan','Teal','White','Yellow']
WORDS = {'gray':'Grey','heather':'Grey','anthracite':'Charcoal','graphite':'Charcoal','indigo':'Blue','denim':'Blue','royal':'Blue','cobalt':'Blue','wine':'Burgundy','maroon':'Burgundy','bordeaux':'Burgundy','cognac':'Tan','camel':'Tan','chocolate':'Brown','espresso':'Brown','stone':'Beige','sand':'Beige','oatmeal':'Beige','sail':'Cream','off-white':'Ivory','ecru':'Ivory','forest':'Green','emerald':'Green','mint':'Green','turquoise':'Teal','coral':'Pink','rose':'Pink','gold':'Yellow','mustard':'Yellow','lavender':'Purple','plum':'Purple','multi':'Multicolor','multicolour':'Multicolor','multi-color':'Multicolor','silver':'Grey','crimson':'Red','scarlet':'Red','obsidian':'Navy'}
WORDS.update({c.lower(): c for c in COLORS})
CW = re.compile(r'\b(light gr[ae]y|' + '|'.join(sorted(map(re.escape, WORDS), key=len, reverse=True)) + r')\b', re.I)
def color(*texts):
    for t in texts:
        m = CW.search(t or '')
        if m: w = m[1].lower(); return 'Light grey' if w.startswith('light gr') else WORDS[w]
    return ''
SHELVES = ['T-shirts','Polo shirts','Button-down shirts','Dress shirts','Sweaters','Sweatshirts','Hoodies','Zip-ups','Jackets','Coats','Blazers','Suits','Waistcoats','Jeans','Chinos','Dress pants','Casual pants','Track pants','Shorts','Swimwear','Active tops','Sneakers','Sports shoes','Casual shoes','Dress shoes','Boots','Sandals','Slippers','Hats','Belts','Ties','Watches','Sunglasses','Scarves','Gloves','Socks','Underwear','Sleepwear','Bags','Wallets','Cufflinks']
def refine(sh, n):
    n = n.lower()
    if sh in ('Hoodies','Sweatshirts') and re.search(r'full[- ]?zip|zip[- ]up|1/4|quarter[- ]zip|half[- ]zip', n): return 'Zip-ups'
    if sh == 'Sweatshirts' and 'hood' in n: return 'Hoodies'
    if sh == 'T-shirts' and re.search(r'\bpolo\b(?! ralph)', n): return 'Polo shirts'
    if sh == 'Jackets' and re.search(r'overcoat|trench|parka|peacoat|raincoat|topcoat|top coat', n): return 'Coats'
    if sh == 'Jackets' and re.search(r'blazer|sport ?coat', n): return 'Blazers'
    if sh == 'Casual pants' and re.search(r'chino|khaki', n): return 'Chinos'
    if sh == 'Casual pants' and re.search(r'jogger|sweatpant|track pant', n): return 'Track pants'
    if sh == 'Casual pants' and 'jean' in n: return 'Jeans'
    if sh == 'Button-down shirts' and 'dress shirt' in n: return 'Dress shirts'
    if sh == 'Casual shoes' and re.search(r'sneaker', n): return 'Sneakers'
    return sh
# Amazon department paths, most specific rule first
AZ = [(r'costume|novelty|exotic|G-String|Supporters|Shapewear|Medical|Food Service|Baby|Jewelry(?!/Cuff)|Watch Bands|Eyeglass|Eyewear Frames|Keyring|Handkerchief|Pocket Watch|Tie (Clips|Pins)|Money Clips|Headband|Earmuff|Jammers|Bikinis|Suspenders|Jerseys|Dance|Bowling|Climbing|Trunks/Boxing|Boxing|Wrestling', None),
 ('Cuff Links','Cufflinks'),('Watches','Watches'),('Sunglasses','Sunglasses'),('Hats|Headwear|Caps','Hats'),('Belts','Belts'),('Neckties|Bow Ties|Tie Sets|Ties, Cumm','Ties'),('Scarves','Scarves'),('Gloves','Gloves'),('Wallets','Wallets'),('Handbags|Backpack|Bags','Bags'),('Socks','Socks'),
 ('Sleep|Robes','Sleepwear'),('Underwear|Base Layers','Underwear'),('Swim|Rash','Swimwear'),
 ('Boot Shop|Boots','Boots'),('Slippers','Slippers'),('Sandals|Mules','Sandals'),('Fashion Sneakers','Sneakers'),('Shoes/(Athletic|Outdoor)|Water Shoes','Sports shoes'),('Oxfords','Dress shoes'),('Shoes','Casual shoes'),
 ('Polos','Polo shirts'),('T-Shirts|Henleys|Tank Tops','T-shirts'),('Dress Shirts|Tuxedo Shirts','Dress shirts'),('Active Shirts|Golf/Men/Shirts','Active tops'),('Shirts','Button-down shirts'),
 ('Hoodies|Active Hoodies','Hoodies'),('Sweatshirts','Sweatshirts'),('Sport Coats & Blazers','Blazers'),('Suits & Sport Coats/Vests','Waistcoats'),('Suits & Sport','Suits'),('Sweaters','Sweaters'),
 ('Wool & Blends|Trench','Coats'),('Jackets|Outerwear','Jackets'),('Jeans','Jeans'),('Pants/Dress','Dress pants'),('Active Pants|Track|Sweatpants|Running/Men/Pants|Tights','Track pants'),('Pants','Casual pants'),('Shorts','Shorts')]
AZ = [(re.compile(a), b) for a, b in AZ]
def az(path):
    for r, s in AZ:
        if r.search(path): return s
FF = {'T-SHIRTS & VESTS':'T-shirts','SHIRTS':'Button-down shirts','POLO SHIRTS':'Polo shirts','KNITTED SWEATERS':'Sweaters','CARDIGANS':'Sweaters','HOODIES':'Hoodies','SWEATSHIRTS':'Sweatshirts','T-SHIRTS & JERSEY SHIRTS':'T-shirts','POLO TOPS':'Polo shirts','BLAZERS':'Blazers','SUIT & DINNER JACKETS':'Blazers','WAISTCOATS & GILETS':'Waistcoats','JACKETS':'Jackets','COATS':'Coats','SUITS':'Suits','DENIM':'Jeans','CHINOS':'Chinos','TAILORED PANTS':'Dress pants','SWEATPANTS':'Track pants','PANTS':'Casual pants','SHORTS':'Shorts','SWIMWEAR':'Swimwear','PERFORMANCE TRAINERS':'Sports shoes','SNEAKERS':'Sneakers','BOOTS':'Boots','LOAFERS':'Casual shoes','BOAT SHOES':'Casual shoes','ESPADRILLES':'Casual shoes','DERBY SHOES':'Dress shoes','OXFORD SHOES':'Dress shoes','MONK SHOES':'Dress shoes','BROGUES':'Dress shoes','LACE-UP SHOES':'Dress shoes','FLIP FLOPS & SLIDES':'Sandals','SANDALS':'Sandals','SLIPPERS':'Slippers','SUNGLASSES':'Sunglasses','HATS':'Hats','SCARVES':'Scarves','BELTS':'Belts','TIES & BOW TIES':'Ties','GLOVES':'Gloves','WALLETS & BILLFOLDS':'Wallets','CUFFLINKS':'Cufflinks','SOCKS':'Socks','BRIEFS & BOXERS':'Underwear','LOUNGEWEAR':'Sleepwear','SLEEPWEAR':'Sleepwear','FASHION WATCHES':'Watches','WATCHES':'Watches','FINE WATCHES':'Watches'}
GP = [('dress shirt','Dress shirts'),('polo','Polo shirts'),('tee','T-shirts'),('sweatpants','Sweatshirts'),('sweatshirt','Sweatshirts'),('sweater','Sweaters'),('suit trousers','Dress pants'),('suit','Blazers'),('shirt','Button-down shirts'),('jean','Jeans'),('short','Shorts'),('pants|bottoms','Casual pants'),('jacket','Jackets'),('hat','Hats'),('sock','Socks'),('belt','Belts'),('scar','Scarves'),('glove','Gloves'),('boxer|underwear','Underwear'),('sleep','Sleepwear'),('swim','Swimwear'),('boot','Boots'),('oxford','Dress shoes'),('sneaker','Sneakers'),('shoe','Casual shoes'),('sunglass','Sunglasses'),('bag','Bags'),('activewear','Active tops')]
ALIAS = {"levi's®":"levi's",'levis':"levi's",'nike golf':'nike','adidas performance':'adidas','ralph lauren':'polo ralph lauren','ralph lauren polo':'polo ralph lauren','the north face':'the north face','boss hugo boss':'boss','hugo boss':'boss','new balance athletic shoe':'new balance','calvin klein jeans':'calvin klein','tommy jeans':'tommy hilfiger','puma golf':'puma','carhartt wip':'carhartt wip','levi strauss & co.':"levi's",'cole haan men':'cole haan','a.p.c':'a.p.c.','polo ralph lauren men':'polo ralph lauren'}
BAD = {'', 'generic','unknown','n/a','nan','none','unbranded','bioworld','trevco','cafepress','fifth sun','buckle-down','the mountain',"rubie's",'marvel','disney','star wars','dc comics','warner bros.','speedy pros','threadrock','fun costumes','28 palms','familyloves','amscan','inkmeso','allntrends','shop4ever','crazy dog t-shirts'}
names = C.defaultdict(C.Counter)
def brand(b):
    b = html.unescape((b or '').strip()); k = b.lower().replace('’', "'"); k = ALIAS.get(k, k); names[k][b] += 1; return k
def clean(t, b):
    t = html.unescape(t).replace('’', "'"); t = re.sub(r'[\(\[][^)\]]*[\)\]]', ' ', t); t = re.split(r'\s[-–|]\s|, |;|\s\|\s', t)[0] if len(re.split(r'\s[-–|]\s|, ', t)[0].split()) > 2 else t
    t = re.sub(re.escape(b), ' ', t, flags=re.I)
    if b == 'polo ralph lauren': t = re.sub(r'\b(Polo )?Ralph Lauren\b', ' ', t, flags=re.I)
    t = re.sub(r"\b(men'?s|mens|men|for|unisex[- ]adult|adult|unisex|big & tall|big and tall|male|™|®)\b(?!\w)", ' ', t, flags=re.I)
    t = re.sub(r'[™®©]|^[\s\-–,.:&]+|[\s\-–,.:&]+$', ' ', t); t = re.sub(r"^\s*'?s\s", ' ', t); t = re.sub(r'[\t\n ]+', ' ', t).strip()
    if t.isupper(): t = t.capitalize()
    w = t.split(); out = ' '.join(w[:9]); return (out[:1].upper() + out[1:]) if out else ''
rows, seen = C.defaultdict(list), set()
def add(sh, n, b, col, photo, code, score):
    n = clean(n, b)
    if len(n) < 4 or b in BAD: return
    sh = refine(sh, n); k = (b, n.lower(), col, sh)
    if k in seen: return
    seen.add(k); rows[b].append((sh, n, col, photo, code, score))
WOMEN = re.compile(r"\b(women'?s|womens|girls?|boys?|kids?|toddler|baby|infant|youth|juniors|bra|dress(?=es\b)|skirt|lingerie|thong|jockstrap|sexy|costume|cosplay|halloween|pack of \d\d)\b", re.I)
az_rows, ids = [], set()
for f in sorted(glob.glob(A + '/amz*.jsonl')):
    for l in open(f):
        try: t, b, c, im, r, col, dt, asin = json.loads(l)
        except ValueError: continue
        if asin in ids or not im.endswith('._AC_.jpg') and not im.endswith('.jpg') or WOMEN.search(t): continue
        ids.add(asin); sh = az('/'.join(c))
        if sh: az_rows.append((sh, t, b, '' if col in (None, 'nan') else col, im, asin, r or 0))
az_rows.sort(key=lambda x: -x[6]); pop = C.Counter()
for x in az_rows: pop[(x[2] or '').lower()] += x[6]
for sh, t, b, col, im, asin, r in az_rows:
    if r < 3 or pop[(b or '').lower()] < 400: continue
    add(sh, t, brand(b), color(col, t), 'a' + im.split('.')[0], asin, r)
for x in json.load(open(A + '/ff.json')):
    if x['category1_code'] not in ('CLOTHING','SHOES','ACCESSORIES','BAGS','UNDERWEAR & SOCKS','WATCHES'): continue
    sh = 'Bags' if x['category1_code'] == 'BAGS' else FF.get(x['category3_code']) or FF.get(x['category2_code'])
    m = re.search(r'/(\d+_\d+)_\d+\.jpg', x['imageurl'])
    if sh and m: add(sh, x['title'] or '', brand(x['brand']), color(x['title']), 'f' + m[1], str(x['product_code']), 60)
for f, b in (('gap','Gap'),('on','Old Navy'),('br','Banana Republic')):
    for n, w, col, im, u in json.load(open(f'{S}/o_{f}.json')):
        if not w or re.search('women|matern|body', w): continue
        sh = next((s for r, s in GP if re.search(r, w)), None); p = im.get('VLI')
        if w.startswith('mens sweatpants'): sh = 'Track pants' if re.search('pant|jogger', n, re.I) else 'Sweatshirts'
        if w == 'mens activewear': sh = 'Shorts' if re.search('short', n, re.I) and 'sleeve' not in n.lower() else 'Track pants' if re.search('pant|jogger', n, re.I) else 'Active tops'
        if sh and p: add(sh, n, brand(b), color(col, n), 'g' + p.split('/webcontent/')[-1], '', 5000)
for t, s, col, im, u, ty in json.load(open(f'{S}/o_nike.json')):
    n = f'{t} {s}'
    if WOMEN.search(n): continue
    sh = 'Socks' if 'Sock' in s else ('Sports shoes' if re.search('Running|Golf|Trail|Track|Racing|Weight|Workout|Basketball|Football|Cleat', n) else 'Sneakers') if ty == 'FOOTWEAR' else 'Hoodies' if 'Hood' in s else 'Shorts' if 'Short' in s and 'Sleeve' not in s else 'Track pants' if re.search('Pant|Tights|Jogger', s) else 'Jackets' if re.search('Jacket|Vest', s) else 'Polo shirts' if 'Polo' in s else 'T-shirts' if 'T-Shirt' in s else 'Hats' if re.search('Cap|Hat|Beanie', s) else 'Bags' if re.search('Bag|pack', s) else 'Active tops' if re.search('Top|Shirt|Crew', s) else None
    if sh: add(sh, n.replace("Men's ", ''), brand('Nike'), color((col or '').split('/')[0], col), 'n' + '/'.join(im.split('/')[-2:]), '', 6000)
if os.path.exists(f'{S}/o_ct.json'):
    CT = [('polo','Polo shirts'),('shirts','Dress shirts'),('suit','Suits'),('blazer','Blazers'),('coat|jacket','Coats'),('sweater|knit','Sweaters'),('pant|chino','Chinos'),('shoe','Dress shoes'),('tie','Ties'),('sock','Socks'),('belt','Belts')]
    for n, w, _, im, u in json.load(open(f'{S}/o_ct.json')):
        sh = next((s for r, s in CT if re.search(r, w)), None)
        if sh: add(sh, n, brand('Charles Tyrwhitt'), color(n.split(' - ')[-1], n), 'c' + im.split('/default/')[-1].split('?')[0], '', 5000)
# Zara: name, page and photo from its men's lists. H&M: names and colors only, shown as a drawing.
import csv, ast
ZOK = set(json.load(open(A + '/zara_ok.json')))   # photo addresses that still answer
ZR = {'HOODIES':'Hoodies','JACKETS':'Jackets','JEANS':'Jeans','OVERSHIRTS':'Button-down shirts','POLO':'Polo shirts','SHIRTS':'Button-down shirts','SHOES':'Casual shoes','SHORTS':'Shorts','SWEATERS':'Sweaters','SWIMWEAR':'Swimwear','T-SHIRTS':'T-shirts','TROUSERS':'Casual pants'}
for f in glob.glob(A + '/zara_*.csv'):
    sh = next((v for k, v in ZR.items() if os.path.basename(f)[5:].startswith(k)), None)
    if not sh: continue
    for x in csv.DictReader(open(f, encoding='utf8')):
        x = {(k or '').strip(): v for k, v in x.items()}
        m = re.search(r"static\.zara\.net/photos//(/[^?']+?\.jpg)", x['product_images'] or '')
        if m and x['product_name']: add('Sneakers' if 'SNEAKER' in x['product_name'] else sh, x['product_name'], brand('Zara'), color(x['product_name'], ''), 'z' + m[1] if m[1] in ZOK else 'x', '', 5000 if m[1] in ZOK else 40)
HM = {'T-shirt':'T-shirts','Vest top':'T-shirts','Top':'T-shirts','Polo shirt':'Polo shirts','Shirt':'Button-down shirts','Sweater':'Sweaters','Cardigan':'Sweaters','Hoodie':'Hoodies','Jacket':'Jackets','Coat':'Coats','Blazer':'Blazers','Tailored Waistcoat':'Waistcoats','Trousers':'Casual pants','Shorts':'Shorts','Swimwear bottom':'Swimwear','Sneakers':'Sneakers','Boots':'Boots','Sandals':'Sandals','Other shoe':'Casual shoes','Flat shoe':'Casual shoes','Hat/beanie':'Hats','Cap/peaked':'Hats','Belt':'Belts','Tie':'Ties','Bow tie':'Ties','Sunglasses':'Sunglasses','Scarf':'Scarves','Gloves':'Gloves','Socks':'Socks','Underwear bottom':'Underwear','Pyjama set':'Sleepwear','Bag':'Bags','Wallet':'Wallets'}
for x in json.load(open(A + '/hm.json')):
    sh = HM.get(x['product_type_name']); d = x['detail_desc'] or ''
    if sh == 'Casual pants' and re.search('jean|denim', x['garment_group_name'] + d, re.I): sh = 'Jeans'
    elif sh == 'Casual pants' and re.search('chino|twill', d, re.I): sh = 'Chinos'
    elif sh == 'Casual pants' and 'sweatshirt' in d: sh = 'Track pants'
    elif sh == 'Sweaters' and 'sweatshirt' in d: sh = 'Hoodies' if 'hood' in d else 'Sweatshirts'
    if sh: add(sh, x['prod_name'], brand('H&M'), color(x['colour_group_name'].replace('Dark Blue', 'Navy')), 'x', '', 40)
keep = {b: r for b, r in rows.items() if len(r) >= 8}
def show(k):
    c = names[k].most_common(); best = next((n for n, _ in c if not n.isupper() and not n.islower()), None)
    fixed = {'polo ralph lauren':'Polo Ralph Lauren','boss':'BOSS','puma':'PUMA','asics':'ASICS','adidas':'adidas',"levi's":"Levi's",'calvin klein':'Calvin Klein','tommy hilfiger':'Tommy Hilfiger','new balance':'New Balance','the north face':'The North Face'}
    if k in fixed: return fixed[k]
    if best: return best
    n = c[0][0]; return n if len(n) <= 4 else ' '.join(w.capitalize() for w in n.split())
order = sorted(keep, key=lambda b: -len(keep[b])); num = {b: i for i, b in enumerate(order)}; per = C.defaultdict(list); bc = [C.Counter() for _ in order]
for b in order:
    for sh, n, col, ph, code, sc in keep[b]: per[sh].append((sc, n, num[b], COLORS.index(col) + 1 if col else 0, ph, code)); bc[num[b]][SHELVES.index(sh)] += 1
os.makedirs(OUT, exist_ok=True); slug = lambda s: s.lower().replace(' ', '-')
for sh in SHELVES:
    L, seenb = [], C.Counter()
    for r in sorted(per[sh], key=lambda r: -r[0]): seenb[r[2]] += 1; L.append((seenb[r[2]] // 3, -r[0], r))   # mix the brands
    L.sort(key=lambda x: (x[0], x[1]))
    open(f'{OUT}/{slug(sh)}.txt', 'w').write('\n'.join('\t'.join(map(str, r[1:])) for _, _, r in L))
# One small file per larger brand, and shared files for the rest, so choosing a brand loads only that brand.
os.makedirs(f'{OUT}/brand', exist_ok=True); where, bucket, size, nb = {}, [], 0, 0
def flush():
    global bucket, size, nb
    if bucket: open(f'{OUT}/brand/{nb}.txt', 'w').write('\n'.join(bucket)); nb += 1
    bucket, size = [], 0
for b in order:
    L = ['\t'.join(map(str, (n, num[b], COLORS.index(c) + 1 if c else 0, ph, code, SHELVES.index(sh)))) for sh, n, c, ph, code, sc in sorted(keep[b], key=lambda r: -r[5])]
    if size + len(L) > 1200: flush()
    where[b] = nb; bucket += L; size += len(L)
flush()
json.dump({'total': sum(map(len, per.values())), 'shelves': [[s, len(per[s])] for s in SHELVES], 'colors': COLORS, 'brands': [[show(b), len(keep[b]), [x for p in sorted(bc[num[b]].items()) for x in p], where[b]] for b in order]}, open(f'{OUT}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(sum(map(len, per.values())), 'items', len(order), 'brands')
