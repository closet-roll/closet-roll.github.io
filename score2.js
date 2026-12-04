
// ============================================================
// CLOSET ROLL scoring engine v2 (score2.js) - task019: v3 base + balance (spec v2)
// Pure functions, no DOM. Deterministic: same 5 items -> same result.
// Internal axes: luxury / appeal / color / silhouette / style / complete /
// indiv -> fashion, harmony, daily derived. Displayed score = 総合価値.
// Unknown attributes (ATTRS -1/0) are treated as neutral, never guessed.
// ============================================================
const S2_LABELS = ['トップス','ボトムス','シューズ','バッグ','小物'];
const S2_STYLES = {c:'カジュアル',s:'ストリート',e:'モード',p:'個性派'};
const S2_NEUTRAL = new Set([1,2,3,4,5,14,16]); // black white gray brown beige metallic khaki
let S2_ATTR = null, S2_SLOT = null;
function s2attr(item){
  if(!S2_ATTR){
    S2_ATTR = new Map(); S2_SLOT = new Map();
    if(typeof catalog !== 'undefined' && typeof ATTRS !== 'undefined')
      catalog.forEach((g,i)=>g.forEach((it,j)=>{ S2_ATTR.set(it, ATTRS[i][j]); S2_SLOT.set(it, i); }));
  }
  return S2_ATTR.get(item) || [0,-1,-1,-1,0,0,0,0,0,-1,0,40,68,50,0];
}

// ==== task011: Phase 1 eye-record supplement ========================
// S2_SUPP_PACKED (work/scoring-supplement.js, generated from the
// checker CSV batches + pilot) holds one 25-character record per
// item: the 16 hex chars of the item id (the leading p is dropped),
// then nine one-character fields:
//   pattern code (hex 0-9, a = 10): 0 none, 1 stripe, 2 check, 3 dot,
//     4 floral, 5 graphic, 6 logo, 7 animal, 8 camo, 9 geo, a other
//   patternStrength 0-3, texture code 0-9 (0 unknown, 1 knit, 2 sleek,
//     3 leather, 4 denim, 5 woven, 6 sheer, 7 pile, 8 jersey, 9 hard),
//   textureSub code 0-9 (same table as texture),
//   volume 0-3 (0 unknown, 1 slim, 2 regular, 3 wide),
//   length 0-3 (0 unknown, 1 short, 2 regular, 3 long),
//   formality 1-5, assertiveness 1-3,
//   season 0-2 (0 all-year, 1 summer, 2 winter).
// Items without a record return null: the balance layer treats the
// missing fields as unknown, never as a penalty (spec section 6).
const S2_SUPP_PATTERN = ['none','stripe','check','dot','floral','graphic','logo','animal','camo','geo','other'];
const S2_SUPP_TEXTURE = ['unknown','knit','sleek','leather','denim','woven','sheer','pile','jersey','hard'];
const S2_SUPP_CACHE = new WeakMap();
function s2supp(item){
  if(!item) return null;
  if(S2_SUPP_CACHE.has(item)) return S2_SUPP_CACHE.get(item);
  let out = null;
  if(typeof S2_SUPP_PACKED === 'string'){
    const key = String(item.id || '').slice(1);
    let at = S2_SUPP_PACKED.indexOf(key);
    while(at >= 0 && at % 25 !== 0) at = S2_SUPP_PACKED.indexOf(key, at + 1);
    if(at >= 0){
      const r = S2_SUPP_PACKED.slice(at, at + 25);
      const num = c => { const v = parseInt(c, 10); return isNaN(v) ? 0 : v; };
      const pCode = parseInt(r[16], 16);
      const tCode = num(r[18]);
      const tsCode = num(r[19]);
      out = {
        pattern: S2_SUPP_PATTERN[pCode] || 'none',
        patternStrength: num(r[17]),
        texture: S2_SUPP_TEXTURE[tCode] || 'unknown',
        textureSub: S2_SUPP_TEXTURE[tsCode] || 'unknown',
        volume: num(r[20]),
        length: num(r[21]),
        formality: num(r[22]),
        assertiveness: num(r[23]),
        season: num(r[24]),
      };
    }
  }
  S2_SUPP_CACHE.set(item, out);
  return out;
}
// v84: memorial items. Three pieces that exist only as Mirei's
// level-up gifts (never in any draw pool - game.js and battle.js
// filter them out). Their stats are hand-set (strong SR level,
// each with its specialty axes) and they are excluded from every
// normalisation population in this file, so no existing item's
// numbers move. Provenance lines are quoted from the CG-005
// gift events.
const MEMORIAL_DEFS = {
  'memorial-scarf': { giftTier: 2, stats: { class: 80, quality: 90, design: 96, versatility: 88, indiv: 60 },
    provenance: '駆け出しの頃、初めてのお給料で買ったの' },
  'memorial-gloves': { giftTier: 3, stats: { class: 95, quality: 97, design: 74, versatility: 68, indiv: 58 },
    provenance: 'モデルをしていた頃によく使ってた' },
  'memorial-brooch': { giftTier: 4, stats: { class: 92, quality: 88, design: 78, versatility: 58, indiv: 90 },
    provenance: '祖母が昔、私に譲ってくれたもの' },
};
function isMemorialItem(item){ return !!(item && MEMORIAL_DEFS[item.id]); }
function memorialDef(item){ return item ? MEMORIAL_DEFS[item.id] || null : null; }
const s2clamp = (v,lo=0,hi=100)=>Math.max(lo,Math.min(hi,v));
// Unity-axis credit for same-brand count (v14 WS4): one designer's
// language across the set is objective uniformity, so the brand count
// feeds the style-unity axis itself (the flat brand bonus below stays a
// separate draw reward). 2->+2, 3->+5, 4->+10, 5->+12: with the style
// count, a full 5-brand set reaches the mid-80s on unity before
// color/silhouette adjustments. (Calibrated against the WS4 panel so
// designer uniforms land 90s, not a flat 100.)
const S2_BRAND_UNITY=[0,0,2,5,10,12];
const s2yen = v=>'¥'+Math.round(v).toLocaleString('ja-JP');
// ==== v34: effective color family =================================
// User report (2026-11-25): the attrs color tags are sloppy - items
// that are not yellow carry a yellow tag. Audit of all 1,318 items
// (name-suffix colorway vs attrs[0], where a suffix exists): the
// name-derived tags (colorSrc=1) agree with the suffix in every
// comparable case, while the photo-derived tags (colorSrc=2, the
// noisy source) disagree - and 24 items carry a photo-derived
// YELLOW tag, most with no color evidence in the name at all.
// Fix (signal-level, no hand edits): where the product name carries
// a colorway suffix (the " / COLOR" tail), the item's effective
// color family is derived from that suffix through the dictionary
// below; the attrs tag is only the fallback when no suffix color
// exists. Two-tone tails resolve to their single strong family
// (2+ strong families read as multi, 15) - see s2suffixFam.
// s2famConf mirrors the old colorSrc confidence for the EFFECTIVE
// family: suffix-derived = 1 (name evidence), else 1 / 0.55 / 0
// for colorSrc 1 / 2 / unknown, exactly as the cp axis used before.
// v61: eye-verified (colorSrc 3) counts as 1, like name evidence.
const S2_SUFFIX_COLOR_EN = {
  BLK:1, BLACK:1, NOIR:1, EBONY:1, JET:1, ONIX:1, ONYX:1,
  WHT:2, WHITE:2, OWHT:2, MILK:2, PEARL:2, ALABASTER:2, SNOW:2,
  GRY:3, GRAY:3, GREY:3, CHARCOAL:3, CHA:3, ANTRACITE:3, ANTHRACITE:3, DOVE:3, CONCRETE:3, SMOKE:3, INKY:3, STEEL:3, GUNMETAL:3,
  BRW:4, BRWN:4, BROWN:4, CHOCOLATE:4, CHESTNUT:4, CAMEL:4, MUD:4, UMBER:4,
  BEG:5, BEIGE:5, BEI:5, IVO:5, IVORY:5, ECRU:5, CREAM:5, CRM:5, SAND:5, BONE:5, NATURAL:5,
  RED:6, BRD:6, BORDEAUX:6, WINE:6, BUR:6, BURGUNDY:6, CRIMSON:6,
  PNK:7, PINK:7, CORAL:7,
  ORG:8, ORANGE:8, TERRACOTTA:8, RUST:8, RUSTY:8,
  YEL:9, YELLOW:9, MUSTARD:9,
  GRN:10, GREEN:10, MINT:10, SAGE:10, PISTACHIO:10, KIWI:10,
  BLU:11, BLUE:11, BLEU:11, SAX:11, TEAL:11,
  NVY:12, NAVY:12, IND:12, INDIGO:12,
  PPL:13, PUR:13, PURPLE:13, PLUM:13, LAVENDER:13, VIOLET:13,
  GLD:14, GOLD:14, ORO:14, SLV:14, SIL:14, SILVER:14, METALLIC:14, CHROME:14, PALLADIUM:14,
  MULTI:15, MULTICOLOR:15, MIX:15, ASSORT:15, ASSORTED:15,
  KHA:16, KHAKI:16, OLV:16, OLIVE:16, TAN:5,
};
const S2_SUFFIX_COLOR_JP = [
  [1,/ブラック|黒/],[2,/ホワイト|白/],[3,/グレー|灰/],[4,/ブラウン|茶/],
  [5,/ベージュ|アイボリー|クリーム|生成/],[6,/レッド|ボルドー|ワイン|赤/],[7,/ピンク|桃/],
  [8,/オレンジ|橙/],[9,/イエロー|黄/],[10,/グリーン|ミント|緑/],[11,/ブルー|水色|青/],
  [12,/ネイビー|紺/],[13,/パープル|紫/],[14,/ゴールド|シルバー|メタリック|金色|銀色/],
  [16,/カーキ|オリーブ/],[15,/マルチ/],
];
const S2_FAM_CACHE = new WeakMap();
function s2suffixFam(item){
  const name = String(item && item.name || '');
  const i = name.indexOf(' / ');
  if(i < 0) return 0;
  const tail = name.slice(i + 3).trim();
  if(!tail) return 0;
  const fams = [];
  const seen = new Set();
  const push = f => { if(f && !seen.has(f)){ seen.add(f); fams.push(f); } };
  for(const tok of tail.toUpperCase().split(/[^A-Z0-9]+/)) push(S2_SUFFIX_COLOR_EN[tok]);
  for(const [f, re] of S2_SUFFIX_COLOR_JP) if(re.test(tail)) push(f);
  if(!fams.length) return 0;
  // Two-tone colorways: what harmony cares about is the STRONG
  // (non-neutral) family. Exactly one strong family -> that family
  // (BLK/WHT/RED reads red-accented, not "multi"); 2+ strong
  // families -> genuinely multi (15); none -> the first named
  // (neutral) family, so a black/white sneaker stays black.
  const strong = fams.filter(f => !S2_NEUTRAL.has(f));
  if(strong.length === 1) return strong[0];
  return strong.length > 1 ? 15 : fams[0];
}
function s2famInfo(item){
  let info = S2_FAM_CACHE.get(item);
  if(info) return info;
  const suf = s2suffixFam(item), tag = s2attr(item)[0];
  info = suf
    ? { fam: suf, conf: 1 }
    : { fam: tag, conf: tag ? (s2attr(item)[14] === 1 || s2attr(item)[14] === 3 ? 1 : s2attr(item)[14] === 2 ? 0.55 : 0) : 0 };
  S2_FAM_CACHE.set(item, info);
  return info;
}
function s2fam(item){ return s2famInfo(item).fam; }
function s2famConf(item){ return s2famInfo(item).conf; }
// ==== v73: gender display tags (ladies / mens) ====
// Display-only tags for the unified catalog. An item earns a tag
// only when the garment type is unmistakable from the name; the
// catalog gender field gates the match so a keyword can never tag
// against the store category. Most items stay untagged by design.
// The tags never gate any pool - their only scoring role is the
// coherence combo in scoreV2 below. (No apostrophes in comments
// in this file - the test-pack secrecy audit parses them.)
// Census after the v80 verified batch 1: ladies 273, mens 129
// (v73-v79 rules alone: 66 / 22; the v80 rule expansion alone:
// 106 / 22).
// v80 expansion (user call, 2026-11-27): the v73 dictionary
// leaked obvious pieces whose names are English or frill-led,
// so the ladies dictionary grows English garment words (SKIRT /
// DRESS / BLOUSE / HEELS / PUMPS and friends) plus ガウン, and a
// second, stricter tier appears: frill / peplum pieces tag
// ladies ONLY when the catalog gender field agrees (women).
// A data-derived brand rule was measured and rejected: a brand
// leaning one way in this catalog says how the piece was
// sourced, not what the garment plainly is, and it would have
// tagged plain tees by the hundreds.
// v80 verified layer (Pome, eye judgment, 2026-11-27): batch 1
// covers tops + bottoms (556 pieces judged, 342 tagged). A
// verified tag is the top-priority source - the gender twin
// of the colorSrc 3 colour verdicts - and it may overrule the
// name rules and even the catalog gender field (21 ladies
// tags sit on men-field pieces the judge read as ladies from
// the photo). Pieces the judge left blank fall back to the
// name rules below. The master record is
// design/gender-verification/batch1-verified.csv; the packed
// strings between the generated markers are regenerated from
// it by build/gen-gender-verified.py (id bodies packed as
// bytes, base64 - the trial widget shares this file under a
// 1 MB ceiling). Batch 2 (shoes) appends a B2 pair; batch 4
// (bags + small goods, task006) appends a B4 pair the same
// way. Batch 3 (v87) is the CHK-003
// correction layer: it overrides batches 1 and 2, and a blank
// row there deletes the earlier verified tag (see the decoder
// below). The two pieces the user flagged on
// a real device (Marine Serre PLUMETIS top, VIVAMUS EARTH
// TOPS) are both L in batch 1, so the hand-written override
// they carried earlier in v80 is retired - the verified data
// replaces it, no duplicate implementation.
const S2_TAG_LADIES_RE=/スカート|ワンピース|ブラウス|パンプス|ヒール|ミュール|バレエシューズ|チュニック|キャミソール|ビスチェ|ペチ|キュロット|ウィメンズ|レディース|ガウン|\bSKIRT\b|\bDRESS\b|\bBLOUSE\b|\bONEPIECE\b|\bCAMISOLE\b|\bHEELS?\b|\bPUMPS\b|\bGOWN\b/i;
const S2_TAG_DRESS_RE=/ドレス(?!シューズ|シャツ|アップ|コード|感|な)/;
const S2_TAG_LADIES_CONFIRMED_RE=/フリル|ペプラム/;
const S2_TAG_MENS_RE=/ネクタイ|カフス|タキシード|紳士|男性用|\bNECKTIE\b|\bBOWTIE\b|\bTUXEDO\b/i;
// --- generated: verified gender tags (gen-gender-verified.py) ---
const S2_TAG_VERIFIED_B1_L='ZDnt7Dklt1WR72jAqjU8w/xVS6pVz3ElFrrE7DvFtxlJ+Y2OeyuPjDKwwYmTwfoystomyUdfWHVejMZEXW/KdJ+cdS7kMGzNkO4S4Shf618aUrfCfTSSbofCLAdLUND57m8GlvedLccx6SZRnYVwPXVO9/tg0O7R8dWOZieayZ+VOhA82HhaFiEbLDUS9LHryZghg3Bx7yli46Eb7rAGWw9sN2M5xWZyk/s5ll6AQlSaD/CCiufPF9Ds5rEHT5KymZI3i7taOuvoaXT5qO1eA2t6mBOTK0YlVGe4tKSRTUeKCNtXDDuqoPp7VCaCDGypsbL5Kir6AhwlBdxYGoCpwXoEGCIDR49TJkuo1pYBKwwhpRXyvKHXSzutPteUSjb8Q3RNjnfvKlmPAFM6MHAQEMeq4g8tICFx37q+D8MkLMnU1OJKP8IYlA0tlNJO28aS0bPUWsiWIiPqpyEYgUKnTsFoCtNmVAFByWn8+Nh3hclSLeD/lWvd7IJhNi+e+6mb/2rGIi5bJlRe7ilVv2pvngZcmUDIP60FoWbgRroFQ6GmwzJFbrxghJewWx69FRCQ4BFVwG47alfJWi6Vlk/sDBFguU2MOhTsp3PyZltfr6+Q+RTC2PuTFqixdDd/D+nrfHXnFfVVNG1HyAReL11MhF8KlyLQPr8/tWYNpRZKspZn01AtU8uCqNttky1ycx9MMHJz9k9Pnabgx9DWEvoDqZqc0naq//nkWfzKiSAKU9HFrsgVW0pRAsWa2hDP12DFQkAC6TgJ711WGFdFf4xMVFJUEgfajXC3B/N+ot0YEE1fURWIrmiAOZ0qXPFe/7LRsdN46wBgjIGLbEIn5eVIIqlFOQOGqsU+3FBm/iNvULhmvkttdiZjZoDFcID8YHTEekLHz3zTpz+Y19tsxPd2A5mkiMgIVBznpVfuCZRAZTzIu2vkqRoYZyCKWqq0OVDWkm8DBXKliWGVZUtVKj/Wo7HdBnhyO9okzU/baEEPAlst8uoRi1+T26eAA0lQKM6+IwcJPVaGpWy9Ro8awDoeO6tJk6ltBsAJevjs0h5TwxmfzqEWM5svIXf3biQ5tP2kbmnl3PHtkMkvWzjm424X5mhHubJNGaIXP7M0r1B6Y0JFOxqm30aECFoIGIo26zKVPZlChqLDnOAVqLU03n/Fq9/Kya0EyyHQf3Jzzc2HYVwZw/yOH384bDpxQrXzE1oynWr8MKidxFseXkO4ecviZeLQqViBWNytjgQV/FvD8qHTNrigrjgKqmkxyu7XnFdUFp/K4VPGg84ZOkFKl///rCxXyAP8ppQcmUlJRsVjW4Nu/xIipkpYoEC0K7HBUv284kHe6aMt4IXr6jrQYZPt1jonkJuvtMCOnY2v2GcY/lHp/+rdxfOuzV7NlMHYiQwt5p+YmTd70pSYXJKcdSAQoBJKmMH6Q/nte6fuHvU9WDrOamd8gOh96N24hCCzjIOgfHL8O0jT0nJXfnZptg2Il80nswi0v2mNZ4McVILsGsWGP6dj61DT/ienVcJiMS+5CdBbmVV+lEDK7/olA6o1Vj+9LnUqVDpUfrI25DWXF7hYqvrHQr/Px0OQoHKbkKf+aC2Lfh8fpGyHb+MQ/KjSU60c6qyhMLt/vqoykNDqGx9PKlZN/yE0ZZ8FbVPhZOWFVCeypW0KiR5pcSSbWYC4xigF1aqRU2PDaEjjx5YXJByJSZKCf65aYS7iZtghcgw63RVHRtcsIFcf3QRhtcvN2EbT0siZd8VljU5T0HYdQykB49wk1EnEDhJTadNQKmf/kEuo2kSTg58Y9xMPiJvEQ2AQT63xGuhuPnS5Xfm/HdQF/cv9ilq5T7FAIZhPR+dh3BQZKaeZMSHRtcnfV4UAHx+R+ibs1+Ri8VerWy5aKxnqBUn5zcUfR9qfPOpuv0DtTlxvDA72o57sFULuJB45mACHZQb7MrLxR/z2RK+mgjt+SmoXyD8ueWbaXcRxmc/O7HkvxvSaY0lrXuVDC9evpQqUFTPxMMqz55R4dQRXr/PhKeIPnin6Sl5PEacToqBn5tI4eYHv3u9gpyMGQKDS1Ga1lSg30kUB79iBoDB0PiL0JdWVDZv4Z60FGUMRwRfqer7KWoM50BQPQjdC1LsTnpJMIrsoLeUUzeygwvBePfyW+ovT1xTC8vQ3a5vUpF4D695+7PQZ0A2hACUZkxP4IJe99W/JfzUj3DQwPRSaFkkPHAk8dJtfnj4uq625EUB/IAds0FnNFkrX2UXwJ0a+W16nEyxgkIGcqV0InwXEaN1n8HFKx5iKUEpMNXFhaEGTG9ViiNUEbORIPaG7Y4/1OASyEDNFqcNTCFjvScwAcm4LJ9JNAd8EY+tXCjqsMoy7OoLKuW2GqEkoygDeuxLYc5uXWJq7ocRA+hqzvBlRHnVtuXCg37aaccgqL80paUYLdIKFnCIiGZdCgYZpZV175oXVjnQUlR8k37fZbTHmzlw=';
const S2_TAG_VERIFIED_B1_M='FXeUmAONHNuxVTTZWQK06YLnUjrtfpKQ1EIxFUm53hVp+llsNajVh1ERqDbAZ1hp+PXXjCKpyUn8XHWB/WvtyaccGvbTJqARPz6Q2lZ1CVPyhHnlNV6tvcSXeHJR3qy4DkUtDkBg7YAWRxEidyyEwkNfGoQzpofqRTGucrMv4ayaQjpvPgSXkWjB/GSpO0uJ5tT5r6oBT2/L+W8pPNRG2cYHLhu5/Y471R2pglMSVC2Wsstdvd5XqNYQ9bPtkcezTwmr2gBYDjBuOZ/16uF8nlBukv4ghdHBSE1wti/3jcoKeotM+YUpREme3DTVFTEQr/0juXJave5dpJob7K7wFMt314aAqPUFaj9SJviT03sCzJJlcCZ1EPlJAp56vU3enzEryzS9HMBRsqlX9+JZKR06DfGsagwQv9S67Q9kbppZgEHSE3BycDTcujJp1til4ogVRnGNzwKgrPy9FxVDg3X/4yMO5n03Aom65CFdngG1y/rMEFHYZaE5ixjB+WXxCwv1km1u4EUjzBXssXjzS2zFKGXANZ+hLV48qahVpySQQ8UT6Hra3MHKmxCLrob1DiH8TOGogSEqkT8DBcY+wJ8rEbz97niXUhIqcMYeCi3W6+cuCgp03zkIlLWs4DQEXeEokx3v1g4MEbxBdA65PfPiQEZqnnhXVnu7OvOwsGdK52qkhFzLmmLgXCW1tyFygKUba8cbsO9zkl1/GIxAZqia1jLMqOSN0FlJOythO1W/ODsxOqZw17VWChVgo/y4HBtmRsjGkgbXOIcgzeSG9Cy/4cdQephNb4wzotJDcrDuEGjlr6adgYcs27UunWpwAQeu5Z4P/RPjkXkKJOs1hjiyyZR0zga+/kQneIjxnTotycDcZtUpO1435WRTEbn5m4kyzbM49f3qeKF9HdyIx/RPN+9bwgMRA7p3DWkWQbRNjTTdbkdftGhgyRjHkKG4ka1P3d598OvBE3hJrhcxLZ1LqSgv4PVNL6e5UuHfkPu+mUymzFbXUz+EsHGNhBcx0gRXdBX2bj6fiSldNHu8dYnTpIv3Ch3C1cd6ZNUruAruP0j9sjWeSstFrd5zWjfONsUuB/Pu5x7i9jwdBRRrmjuFS4+r26JLA2IaWQ929fDF8LJXT1lG6KB1MQdwj80UBdU3+rtuUEY=';
const S2_TAG_VERIFIED_B2_L='Sf9q68KHQUDYohVsKb5ndjcyeH2oFy6jkrlODBTgPp2ovZYewv6SsOPw90GZP6nuSjMZCQUl4b1+m+bpcgB0GmURyUkNJkTFA7sTepmWW/wWOBsIkqpe08LXdmLMGjA3bUo+drAPMCB0H1seWGLzSdYzh0eTzifOj+Ru6lSNIiiREd4ry+QG2W3BLSYv+DWjy77KgS00xQ5dYNiAFnEQ1/2s2vaRjFrJqVPvp5BK9safkb8BkgZom6l08jOoJcc7P0Kh5+huf3LlZLJaUs+uXyCAP9DOJi/HEW2vDAtrkwjNNDA3v6jWXMzsqy6IExmnur74yny2kEq5os0CFo/OAELzLRAr7EEloRKMollKjhLjSvliqm1lh0YNDhUIHOALXf+OeBBbU2XEaaMDRBI12R175dD4CungeYwMhcKuV/Khi2M5Kpy76GPGZWpEyh/EARxJYy3f5JysLH5C0KJJYJzaEIG/D7sHaHUk12UwiD/zqFLOOxHr55xeDnmeMRjdw+kDbMsy8tVC4MzDf/VWoMtFhbW/yMGlkR2NqSTuPGJGFK4hip7Vv4ihLVB727RSwES4cXhOmpUWdmnJVjQdz8yFb3VZgQ+1MJprjpLBOeZ2OvxdhxDaB8p55K4Oit4HOynay0bUgtl7zObTyY79YaGc85liYi54ZwplIMEveEFmr1LVyQCt1Sh6bLdwImX3m/GgvUw9Vf6gw6IghVhJZyMfxDS8ACzIwcVWJZhckpiYRudxtB7QPO/hgTTiRAUKt5n7nDhQ4SrsipubPVZ+7eitTRq1amhtT+pFa1QFssbklku5242CfnCV8GB8DENOlRYJ+/PbByfW6XwwarO8/sonYLa1SF4WPnIQJ8lW4l+ZtUGvbVtOs2Gqx8UPk/w1TJKfaXK6nAANahaDbd4EtKSCxjk3DTo1YacsMv/1gVPQs4cuMzDWtqoLJfKfYVsma/sL0MeHT/rpmr+7YyckdweJIQQMMALNVF/nOIvB4FybuuS5pS7iD14zcAZ0cZnKw6gJtj5HFNf55o+EoQ52uuu8gcG6yBQDAD+AHLMttjkg7fwqYNGG1vAFEiV+FGQhVdVYdbClnIylAsdS05wYs2xVfkdn0pOBMI9e/mxZF07/jWDxselLHmbU1JNstLRniP2bp0AMkRnRwg50Z5XR2VUhC29qmyMHTsak9ZEjQA0isGDm72eKtQqvx38PsqJj';
const S2_TAG_VERIFIED_B2_M='AKHkzGm+HgIiYyOTir5WDw==';
const S2_TAG_VERIFIED_B4_L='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';
const S2_TAG_VERIFIED_B4_M='uNHdz5R48pfCoNjFLAvRQaiJk/NYSkyFe29FtRUkniK2T39rqJAxU0McWIt2aaswOgpysZMKeaKU22oDzTh28ohynQfkFhWnwSlE5p8yqJUi+NzGs6WPqxUHMH24Er4FbjZNq2UrM/g=';
const S2_TAG_VERIFIED_B3_L='aQY/Aj0hLYtAMJCrINr16/tQeb8O2RPYl7MCNyj+iANER7ZLqIknSx2ulE176XyL/9KTFKtjF8Ya5C3/EV03alxOGwkuX3zUM5bWO0qek7HtSWH5dyoF7bJZXXjSm48ebNqB9Tvue2GK6qexAV1IXQkSyiqkG+yI6WyguGFIU80weH+ZwXS8eArXF9h3oATWUlWARj4dWucGZJfLzKo2MLv8Pg0gbsDgFikl1deRqGlihRoSnM67svsni5gvGqMGdJb80/zGvrSlzdyIl3ciKzpDZ3ZJkS2bQoXU9RzEEGdX8C9l/lSC/FqyaKZAEV5AdLjWKinVMLm0ow2Pr/iEfmaT02E442FQH3FgjK60Bm0ggXYv3mH4kcJGN4Rd6kkSX7OCzQSs6FQOk3bFB+ZUfWJdbnHndQ6pxXT22eLdk/iTLn5miiMa8H4pssRZ7DKuaHqbgQzZuABUfxIpXm+wlaWqDIkdVCPRZuChV8hlMWmLCbvueOoB/ExHLOcBlZhVLlPhYPXMb9OAmWAjeTL7hSLw4aIV5Mt/zHDmQhcE4jxcZKtj0QAr8E3FybCRfX4UENx5WEyENfmMuqg0GAgcYrX2mbI7uConlhImUJBmkbbeiiLqe5s9SHNWWdN/Zv6DUP7UeGkPBtv5mT2tB0MjoFTUJzUVWwHplGkYfhRFwemvd6ChakZbCzA5TUwfG26BnokuTK1FfWzhkszfh4ep8uoVmpgsW9YZrcn312PQmETGwqI2piEj2XNSQROEp3Izykw7fxgFK2TmcOxhutDwGo01OvfJoPDvB7eUY6Q3WXhluDOLKUbg1aZCSUjdEoKrXLal0DdKRekzbhQXlkm1bLzGG+bGsTt7Q0BOId3S27eIGX8tBHDFp4lRd6WvqbTDIMd5TkhuDhucHWLJoanBZBY9UQNqBV3LHfWDPsdTnai19MklV3wecsJzL9zZB0eb2lE+5Hkk0ayMdZvkypBF5bSuf+OVJuJYtTVygvX4GgrbZ12nr9EscGkPeqZv1/+3YHm25X2hiPF5wOF70yW88kpTUne76CRjal4MjPvQBHzUDYKkwWurEP6c8GU8TSsV+vhYjel6szZcla+L08e7VeUaXmnvUj9yBhHQtwBWLNiJJk0aV/Nzjutw7kbIBEZTofAmw5Dkaj8YPaqb1yo1eoas2IbCWqSHAhja4SGrKx9bQqSVpPFMW3o1PvPhJJcyricjs3p/xP+l2nmfVk79c3hPwB8j2H3dLuu/odMUrUZKwmTJVCOxSM3T0ZNTmIvZizCRxmCsP0q7AQz4/YGiImumTI8XmuN51ki1fpsP4YNzAVD758rGrOho84Ao0uvzA8j86X7lNIs=';
const S2_TAG_VERIFIED_B3_M='Gok6shpYZEZkOe3sOSW3VevqOtBhk+3WZ4McVILsGsVJ/2rrwodBQDgpv14DpWXA8bokc9gn4WnQ1ggSid04saHlyebmHm7Pe29FtRUkniJX3RWOr9C7aydhwNXvzy7XsnVGknmc0labS7TfDgNrQZ+yN9RE4k7Q';
const S2_TAG_VERIFIED_B3_N='FXeUmAONHNto2mrimK81ijsXp+Ai8Jj1HwITuDNJRBAgajGKCYchg5+cdS7kMGzNGlK3wn00km6HwiwHS1DQ+YJhNi+e+6mbm8MO0Sn2yGuUKq5yCV62h2rqdhK8kROWyu/6JQOqNVYDuncNaRZBtMEae7sU+Cap7j9I/bI1nkpn8HFKx5iKUNiiFWwpvmd2dB9bHlhi80mqCyXyn2FbJuu8gcG6yBQD';
// --- /generated: verified gender tags ---
const S2_TAG_VERIFIED={};
(function(){
  const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const dec=s=>{const out=[];let acc=0,n=0;for(const ch of s){if(ch==='=')break;const v=A.indexOf(ch);if(v<0)continue;acc=(acc<<6)|v;n+=6;if(n>=8){n-=8;out.push((acc>>n)&255);acc&=(1<<n)-1;}}return out;};
  const fill=(b64,tag)=>{const b=dec(b64);let hex='';for(const x of b)hex+=x.toString(16).padStart(2,'0');for(let i=0;i+16<=hex.length;i+=16)S2_TAG_VERIFIED['p'+hex.slice(i,i+16)]=tag;};
  fill(S2_TAG_VERIFIED_B1_L,'L');
  fill(S2_TAG_VERIFIED_B1_M,'M');
  fill(S2_TAG_VERIFIED_B2_L,'L');
  fill(S2_TAG_VERIFIED_B2_M,'M');
  // task006: batch 4 (bags + small goods) is filled before
  // batch 3, so the CHK-003 corrections still win on overlap.
  fill(S2_TAG_VERIFIED_B4_L,'L');
  fill(S2_TAG_VERIFIED_B4_M,'M');
  // v87: batch 3 is the CHK-003 correction layer - filled last
  // so its L / M verdicts win, and its explicit blanks (B3_N)
  // delete any earlier verified tag outright.
  fill(S2_TAG_VERIFIED_B3_L,'L');
  fill(S2_TAG_VERIFIED_B3_M,'M');
  const b3n=dec(S2_TAG_VERIFIED_B3_N);let hex3='';for(const x of b3n)hex3+=x.toString(16).padStart(2,'0');
  for(let i=0;i+16<=hex3.length;i+=16)delete S2_TAG_VERIFIED['p'+hex3.slice(i,i+16)];
})();
// task006: ids whose batch 3 blank verdict the name rules
// below would re-tag. pc11a7bbb14f826a9 is blank in batch 3
// (CHK-003) but its name carries the mens marker, so without
// this the name rules would tag it M again. These ids stay
// untagged even though no verified tag covers them.
const S2_TAG_NAME_RULE_EXEMPT={pc11a7bbb14f826a9:1};
function genderTagOf(item){
  if(!item)return null;
  if(item.id&&S2_TAG_VERIFIED[item.id])return S2_TAG_VERIFIED[item.id];
  if(item.id&&S2_TAG_NAME_RULE_EXEMPT[item.id])return null;
  const nm=String(item.name||'');
  if(item.gender!=='men'&&(S2_TAG_LADIES_RE.test(nm)||S2_TAG_DRESS_RE.test(nm)))return 'L';
  if(item.gender==='women'&&S2_TAG_LADIES_CONFIRMED_RE.test(nm))return 'L';
  if(item.gender!=='women'&&(S2_TAG_MENS_RE.test(nm)||/\bMENS?\b/i.test(nm)||(nm.includes('メンズ')&&!nm.includes('ウィメンズ'))))return 'M';
  return null;
}
// v76: the display label for the tag above (card surfaces show it
// beside the style chip at the same priority - see styleChips in
// extras.js and the result cards in game.js).
function genderTagLabel(item){
  const t=genderTagOf(item);
  return t==='L'?'レディース':t==='M'?'メンズ':'';
}
function s2tier(item){ // mirror of game.js rank()
  // v192: UR (tier 4) is price-defined (500,000 yen and up) and,
  // exactly as in rank(), the price check runs before the legacy
  // filename tier so the two swapped-in legacy pieces read UR.
  if(item.price>=500000) return 4;
  const legacy=/^photos\/([0-3])-([0-3])\.webp$/.exec(item.img||'');
  if(legacy) return Number(legacy[2]);
  return item.price<=4000?0 : item.price>=150000?3 : item.price>=70000?2 : 1;
}
function s2hash(items){
  let h=7;
  for(const it of items){ const s=String(it.id||it.name); for(let i=0;i<s.length;i++) h=(Math.imul(h,31)+s.charCodeAt(i))>>>0; }
  return h;
}
const s2pick=(items,arr)=>arr[s2hash(items)%arr.length];

// ---------- pairwise / structural rule pass ----------
// Each rule is assigned to exactly ONE axis to avoid double counting.
function s2rules(items,A){
  const [top,bottom,shoes,bag,acc]=items;
  const R=[]; // {axis, pts, note, severe, pair}
  const has=(it,re)=>it&&re.test(it.name);
  const add=(axis,pts,note,severe,pair)=>R.push({axis,pts,note,severe:!!severe,pair:pair||null});
  // --- color/pattern axis rules ---
  const pat=i=>A[i][4], pstr=i=>A[i][5];
  if(pstr(0)>=2&&pstr(1)>=2){
    if(pat(0)===pat(1)) add('CP',4,'上下で同じ柄を繰り返している',0,'tb');
    else add('CP',-12,'上下で異なる柄が主張している',1,'tb');
  }
  const strongPat=[0,1,2,3,4].filter(i=>pstr(i)>=2).length;
  if(strongPat>=3) add('CP',-8,'柄のある品が3点以上重なっている',0,null);
  const famS=s2fam(items[2]), famB=s2fam(items[3]);
  if(famS&&famS===famB&&(s2famConf(items[2])>=1||s2famConf(items[3])>=1)) add('CP',4,'靴とバッグの色がつながっている',0,'bs');
  // --- silhouette / season-balance axis rules ---
  const volT=A[0][7], volB=A[1][7];
  if(volT&&volB){
    if(volT===3&&volB===3) add('SI', top.style===bottom.style?-2:-7,'上下ともボリュームがあり、シルエットが膨らんでいる',0,'tb');
    else if(volT!==volB&&(volT===3||volB===3)&&(volT===1||volB===1)) add('SI',7,'上下のボリュームに強弱があり、シルエットにメリハリがある',0,'tb');
    else if(volT===1&&volB===1) add('SI',3,'上下とも細身で、線がすっきりしている',0,'tb');
  }
  const cold=/ダウンジャケット|中綿|ボアジャケット|防寒|ダウンコート|ムートン|DOWN JACKET|PUFFER/i;
  const summerShoe=/サンダル|ビーチサンダル|SANDALS?|SLIDES?/i;
  if(has(top,cold)&&has(shoes,summerShoe)) add('SI',-11,'防寒トップスとサンダルで季節感が離れている',1,'ts');
  if(has(bottom,/ハーフパンツ|ショートパンツ|SHORTS/i)&&has(top,cold)) add('SI',-8,'防寒トップスに脚を出すボトムスが重なる',0,'tb');
  // Naming must not change the verdict (v24 S7): English SWEAT PANTS and
  // スウェットパンツ were missing while TRACK PANTS matched, so the same
  // garment scored differently by catalog language. All spellings match.
  if(has(bottom,/ジャージ|トラックパンツ|トレーニング|スウェットパンツ|TRACK PANTS|SWEAT ?PANTS|TRAINING/i)&&has(shoes,/パンプス|ドレスシューズ|PUMPS|OXFORD/i)) add('SI',-10,'トレーニング寄りのパンツにドレス靴が入る',1,'bs');
  if(has(top,/タンクトップ|TANK TOP/i)&&acc&&/マフラー|手袋|耳当て|MUFFLER/i.test(acc.name)) add('SI',-7,'肩を出したトップスと防寒小物の季節感が離れる',0,'ta');
  if(has(bottom,/SHORTS|ショートパンツ|ハーフパンツ/i)&&has(shoes,/サンダル|SANDAL/i)) add('SI',3,'脚を出すボトムスとサンダルの季節感が揃っている',0,'bs');
  // --- style-unity axis rules ---
  const mat=i=>A[i][6];
  if((mat(0)&1)&&(mat(1)&1)) add('U',5,'上下の生地やワークテイストに共通点がある',0,'tb');
  if((mat(0)&4)&&acc&&(mat(4)&4)) add('U',4,'トップスと小物のニットが呼応している',0,'ta');
  if(has(top,/SHIRT|シャツ/)&&has(bottom,/TROUSER|スラックス/)&&has(shoes,/LOAFER|DERBY|ローファー/)) add('U',8,'シャツから革靴までドレス感が揃っている',0,'tb');
  if(has(top,/スウェット|フーディ|パーカー|HOODIE/i)&&has(bottom,/カーゴ|デニム|ジーンズ|CARGO|JEANS/i)&&has(shoes,/スニーカー|SNEAKER|ALL STAR/i)) add('U',7,'フーディやスウェットからパンツ、スニーカーまで街着の流れがある',0,'tb');
  if(top.style==='e'&&bottom.style==='p'&&shoes.style==='s'&&top.street.role!=='statement') add('U',-6,'端正な上半身に個性派のボトムスとストリートの靴が重なる',0,'tb');
  const role=it=>it&&it.street?it.street.role:'';
  if(role(top)==='statement'&&role(bottom)==='statement'&&top.style!==bottom.style) add('U',-9,'上下が違うテイストで、ともに主役を主張する',1,'tb');
  // --- completeness axis rules (role / wearability problems) ---
  const innerBottom=has(bottom,/インナー.*スパッツ|LONG JOHNS|UNDERPANTS/i);
  if(innerBottom) add('CO',-20,'ボトムスが肌着一枚で、外出用のパンツがない',1,'tb');
  if(has(top,/エアバリアインナー|保温肌着/)) add('CO',-13,'インナーが外側のトップスになっている',1,'tb');
  // Room shoes stay a PERSONA-layer offense only (v24 S7): the persona
  // offense pattern names them directly now, but as a score2 severe
  // they cost a full mean point of distribution (measured) because
  // they are a staple cheap shoe in the catalog - the naming fix
  // belongs to the layer that names offenses.
  if(has(shoes,/上履き|室内用|携帯スリッパ/)) add('CO',-11,'屋外用の一式に室内履きが入っている',1,'bs');
  if(has(bag,/ポリ袋|クラフト紙袋/)) add('CO',-7,'持ち運び用の袋がバッグの代わりになっている',0,'bs');
  const practical=items.filter(x=>['underlayer','utility','specialUse'].includes(role(x))).length;
  if(practical>=2&&['layering','underlayer'].includes(role(top))) add('CO',-7,'薄いトップスに実用品が複数重なり、外出着の軸が弱い',0,null);
  if(items.filter(x=>role(x)==='statement').length>=4) add('CO',-6,'主張の強い品が重なり、視線を集める場所が分散している',0,null);
  return R;
}

// ==== v38: the five item stats =====================================
// The item axes were re-derived in v38 (design/axes-v38.md). The
// five axes are:
//   class       品格 - price / brand class (derivation unchanged
//               from v32; the log-price / brand-percentile blend).
//   quality     質 - NEW. Material evidence from the product name
//               (a fixed material lexicon; fake / synthetic leather
//               is capped), blended with the within-slot price
//               percentile as a weak prior. When no material can be
//               detected, the prior dominates (0.85 * 50 + 0.15 *
//               priceCat) so undetectable items sit mid-range.
//   design      デザイン - sharpened: appeal percentile + colorfulness
//               percentile + a design-intent term (volume, length,
//               quiet pattern, pattern strength). Assertiveness no
//               longer leaks in - it belongs to indiv.
//   versatility 着回し - rebuilt fully graded (no step functions):
//               neutral / wearable colors, saturation peaking at a
//               muted 22, pattern strength, material bits, a
//               formality term centered at 0.45, season, volume,
//               length and style. Price is never an input - the
//               price trade-off EMERGES from materials and colors.
//   indiv       個性 - the v32 z-score core (assertiveness /
//               colorfulness / pattern strength within the slot)
//               plus an iconicity bonus for vivid color, bold
//               patterns, multicolor and metallic pieces.
// トレンド is no longer an item axis: the legacy trend score is
// kept ONLY as an internal combo signal (the era combo reads the
// normalized trend via s2trendOf) and is never displayed.
// Every axis is percentile-normalized against the whole catalog
// with the v32.1 anchor curve (S2_NORM_ANCHORS), so the stats span
// the full 0-100 range. Rarity floors (S2_FLOORS below) then lift
// R / SR / SSR items: a per-stat floor (indiv EXEMPT - a minimalist
// icon must not be falsified) and a total floor whose deficit is
// added to the lowest non-indiv stat. N items are unfloored.
const S2_TREND_UP = ['オーバーサイズ', 'ワイド', 'ルーズ', 'ビッグ', 'クロップド', 'ショート丈', 'レイヤード', 'カーゴ', 'バギー', 'テック', 'ナイロン', 'メッシュ', 'シアー', 'モヘア', 'シャギー', 'ボア', 'フリース', 'デニム', 'グラフィック', 'ロゴ', 'チェック', 'ストライプ', 'ヴィンテージ', 'ユーズドライク', 'ダメージ', 'リブ', 'ボーダー'];
const S2_TREND_DOWN = ['スキニー', 'タイトフィット', '細身', 'フレア', 'ベルボトム', 'ロング丈', 'マキシ', 'ハイウエスト', 'プリーツスカート', 'ティアード', 'レースアップ', '編み上げ', 'スタッズ'];
const S2_TREND_STYLE = { s: 10, p: 8, e: 5, c: 0 };
const S2_STAT_NEUTRAL = new Set([1, 2, 3, 4, 5, 14, 16]);
let S2_ZT = null;
function s2zInit(){
  if(S2_ZT) return;
  S2_ZT = [];
  if(typeof catalog === 'undefined' || typeof ATTRS === 'undefined') return;
  catalog.forEach((g, s) => {
    const rowsAll = ATTRS[s];
    if(!rowsAll || !rowsAll.length) return;
    const rows = rowsAll.filter((a, j) => !isMemorialItem(g[j]));
    const cols = [11, 3, 5].map(ci => {
      const vs = rows.map(a => a[ci]);
      const m = vs.reduce((n, v) => n + v, 0) / vs.length;
      const sd = Math.sqrt(vs.reduce((n, v) => n + (v - m) * (v - m), 0) / vs.length) || 1;
      return { m, sd };
    });
    S2_ZT[s] = cols;
  });
}
// Catalog-wide percentile sources for the v38 derivations:
// per-attribute value lists (appeal / colorfulness) and per-slot
// sorted price lists (the within-slot price percentile).
let S2_CTX = null;
function s2ctxInit(){
  if(S2_CTX) return;
  S2_CTX = { appeal: null, col: null, slotPrices: [] };
  if(typeof catalog === 'undefined' || typeof ATTRS === 'undefined') return;
  const ap = [], co = [];
  catalog.forEach((g, s) => { S2_CTX.slotPrices[s] = g.filter(it => !isMemorialItem(it)).map(it => it.price).sort((a, b) => a - b); });
  ATTRS.forEach((rows, s) => rows.forEach((a, j) => { if(catalog[s] && isMemorialItem(catalog[s][j])) return; ap.push(a[12]); co.push(Math.max(0, a[3])); }));
  ap.sort((a, b) => a - b); co.sort((a, b) => a - b);
  S2_CTX.appeal = ap; S2_CTX.col = co;
}
function s2pctOf(arr, v){
  if(!arr || !arr.length) return 50;
  let lo = 0, hi = arr.length;
  while(lo < hi){ const m = (lo + hi) >> 1; if(arr[m] < v) lo = m + 1; else hi = m; }
  const first = lo; hi = arr.length;
  while(lo < hi){ const m = (lo + hi) >> 1; if(arr[m] <= v) lo = m + 1; else hi = m; }
  return (first + (lo - first) / 2) / arr.length * 100;
}
// Material lexicon for 質 (score, name pattern). The best matching
// material wins; each additional detected material adds +3 (a
// blend), capped at 97. Fake / synthetic leather caps the score
// at 45 no matter what else matches.
const S2_MAT_LEX = [
  [95, /カシミヤ|カシミア|CASHMERE/i], [90, /シルク|SILK|絹/i],
  [88, /モヘア|MOHAIR|アンゴラ|ANGORA|アルパカ|ALPACA/i],
  [82, /メリノ|MERINO/i], [80, /本革|牛革|羊革|ラムレザー|リアルレザー/i],
  [78, /レザー|LEATHER/i], [76, /スエード|SUEDE|ヌバック/i],
  [74, /ウール|WOOL/i], [68, /ベルベット|ベロア|VELOUR/i],
  [66, /リネン|LINEN|麻/i], [64, /キュプラ|CUPRO/i],
  [62, /サテン|SATIN/i], [56, /コットン|綿|COTTON/i],
  [54, /デニム|DENIM/i], [50, /レーヨン|RAYON/i],
  [48, /ニット|KNIT/i], [42, /スウェット|SWEAT/i],
  [38, /ナイロン|NYLON/i], [36, /アクリル|ACRYLIC/i],
  [32, /ポリエステル|POLYESTER/i],
];
const S2_MAT_FAKE = /フェイク|合皮|合成皮革|FAKE|PUレザー|エコレザー/i;
// Material score for one item, or null when nothing is detectable
// (neither a name match nor a material bit). The attrs material
// bits are the fallback: silk bit -> 62, leather bit -> 78,
// cotton bit -> 56, denim bit -> 54, knit bit -> 48, sweat bit
// -> 42, synthetic bit -> 35.
function s2matScore(item){
  const nm = String(item.name || ''), a = s2attr(item);
  let best = 0, hits = 0;
  for(const [sc, re] of S2_MAT_LEX) if(re.test(nm)){ hits++; if(sc > best) best = sc; }
  if(!hits){
    const m = a[6];
    if(m & 32){ best = 62; hits = 1; }
    else if(m & 2){ best = 78; hits = 1; }
    else if(m & 64){ best = 56; hits = 1; }
    else if(m & 1){ best = 54; hits = 1; }
    else if(m & 4){ best = 48; hits = 1; }
    else if(m & 8){ best = 42; hits = 1; }
    else if(m & 16){ best = 35; hits = 1; }
  }
  if(!hits) return null;
  let sc = Math.min(97, best + 3 * (hits - 1));
  if(S2_MAT_FAKE.test(nm)) sc = Math.min(sc, 45);
  return sc;
}
// Formality proxy (always defined): the measured formality when
// present, else a material-based estimate. Same definition the
// pre-v38 item-stats layer used.
function s2formalProxy(a){
  return a[9] >= 0 ? a[9] / 100 : (a[6] & 32) ? 0.72 : (a[6] & 2) ? 0.65 : (a[6] & 4) ? 0.45 : (a[6] & 1) ? 0.3 : (a[6] & 8) ? 0.15 : 0.42;
}
function s2rawStats(item){
  const a = s2attr(item);
  s2ctxInit();
  const ps = s2clamp((Math.log10(Math.max(item.price, 1)) - 3) / 3 * 100);
  const cls = s2clamp(Math.round(0.5 * a[13] + 0.4 * ps + Math.min(14, (a[6] & 32 ? 10 : 0) + (a[6] & 2 ? 8 : 0))));
  // 質: material evidence dominates; the within-slot price
  // percentile is a weak prior (and the whole signal when no
  // material is detectable: 0.85 * 50 + 0.15 * priceCat).
  const slot = S2_SLOT ? S2_SLOT.get(item) : -1;
  const priceCat = S2_CTX && S2_CTX.slotPrices[slot] ? s2pctOf(S2_CTX.slotPrices[slot], item.price) : 50;
  const mat = s2matScore(item);
  const quality = s2clamp(Math.round(0.85 * (mat !== null ? mat : 50) + 0.15 * priceCat));
  // デザイン: appeal / colorfulness percentiles + design intent.
  const appealPct = S2_CTX ? s2pctOf(S2_CTX.appeal, a[12]) : 50;
  const colPct = S2_CTX ? s2pctOf(S2_CTX.col, Math.max(0, a[3])) : 50;
  let intent = 30;
  if(a[7] === 3) intent += 26; else if(a[7] === 1) intent += 22;
  if(a[8] === 2) intent += 18; else if(a[8] === 1) intent += 14;
  if(a[4] === 1 || a[4] === 2) intent += 16;
  if(a[4] === 7) intent += 6;
  intent += [0, 4, 8, 12][a[5]] || 0;
  const design = s2clamp(Math.round(0.55 * appealPct + 0.20 * colPct + 0.25 * s2clamp(intent)));
  // 着回し: fully graded rebuild (see the header comment).
  let versatility = 50;
  const fam = s2fam(item);
  if(fam){
    if(S2_STAT_NEUTRAL.has(fam)) versatility += 13;
    else if(fam === 10 || fam === 12 || fam === 16) versatility += 5;
    else versatility -= 6;
  }
  if(a[2] >= 0) versatility += 10 - Math.abs(a[2] - 22) * 0.35;
  if(a[3] >= 0) versatility -= Math.max(0, a[3] - 35) * 0.15;
  if(a[1] >= 0) versatility -= Math.abs(a[1] - 55) * 0.06;
  versatility += [10, 4, -8, -16][a[5]] || 0;
  if((a[4] === 1 || a[4] === 2) && a[5] <= 1) versatility += 3;
  let matAdj = 0;
  if(a[6] & 1) matAdj += 6;
  if(a[6] & 64) matAdj += 6;
  if(a[6] & 4) matAdj += 3;
  if(a[6] & 8) matAdj += 4;
  if(a[6] & 2) matAdj += 1;
  if(a[6] & 32) matAdj -= 6;
  if(a[6] & 16) matAdj -= 2;
  versatility += s2clamp(matAdj, -10, 10);
  versatility -= Math.abs(s2formalProxy(a) - 0.45) * 22;
  if(a[10] === 1 || a[10] === 2) versatility -= 5;
  else if(a[10] === 3) versatility -= 3;
  else versatility += 2;
  if(a[7] === 3) versatility -= 7; else if(a[7] === 1) versatility -= 3;
  if(a[8] === 2) versatility -= 3; else if(a[8] === 1) versatility -= 2;
  versatility += { c: 5, s: 1, e: 0, p: -6 }[item.style] || 0;
  // v39 petit-prix versatility amplification: an item that is BOTH
  // cheap AND plain-basic is genuinely easier to rotate into other
  // outfits, so its raw versatility rises as the price falls. The
  // basicness signal is the one the graded terms above already
  // reward (neutral family, quiet pattern, everyday role), and the
  // gate is hard: a strong pattern (strength >= 2) or a strong /
  // vivid color family zeroes the basicness outright, so a loud
  // cheap item gains nothing from being cheap.
  {
    const loudColor = fam && !S2_STAT_NEUTRAL.has(fam);
    let basicness = 0;
    if(a[5] < 2 && !loudColor){
      if(fam && S2_STAT_NEUTRAL.has(fam)) basicness += 0.4;
      if(a[5] === 0) basicness += 0.3; else if(a[5] === 1) basicness += 0.1;
      if(item.street && item.street.role === 'everyday') basicness += 0.3;
    }
    const priceW = item.price <= 3000 ? 1 : item.price >= 12000 ? 0 : (12000 - item.price) / 9000;
    versatility += Math.round(16 * basicness * priceW);
  }
  versatility = s2clamp(Math.round(versatility));
  // Legacy trend (internal combo signal only, never displayed).
  const nm = String(item.name || '');
  let kw = 0;
  for(const w of S2_TREND_UP) if(nm.includes(w)) kw += 8;
  for(const w of S2_TREND_DOWN) if(nm.includes(w)) kw -= 8;
  kw = s2clamp(kw, -16, 24);
  const trend = s2clamp(Math.round(42 + (S2_TREND_STYLE[item.style] || 0) + kw
    + s2clamp(Math.round((a[11] - 20) / 2), -6, 18)
    + s2clamp(Math.round((Math.max(0, a[3]) - 13) / 4), -3, 9)
    + (a[4] > 0 ? 3 : 0) + (a[8] === 1 ? 4 : a[8] === 2 ? 2 : 0)));
  // 個性: z-score core + iconicity bonus.
  s2zInit();
  const z = S2_ZT ? S2_ZT[slot] : null;
  let indiv = 50;
  if(z){
    const meanZ = ((a[11] - z[0].m) / z[0].sd + (a[3] - z[1].m) / z[1].sd + (a[5] - z[2].m) / z[2].sd) / 3;
    indiv = 50 + 10 * meanZ;
    if(fam && !S2_STAT_NEUTRAL.has(fam) && a[2] >= 40) indiv += 6;
    if(a[4] === 4 || a[4] === 5 || a[4] === 8) indiv += 6;
    if(fam === 15) indiv += 5;
    if(fam === 14) indiv += 4;
    indiv = s2clamp(Math.round(indiv), 5, 99);
  }
  return { class: cls, quality, trend, design, versatility, indiv };
}
const S2_RAW_CACHE = new WeakMap();
function s2rawCached(item){
  let r = S2_RAW_CACHE.get(item);
  if(!r){ r = s2rawStats(item); S2_RAW_CACHE.set(item, r); }
  return r;
}
// Percentile normalization (v32.1, unchanged): the raw axes are
// compressed (medians 25-60), so each axis is re-spread over the
// full 0-100 range by its catalog percentile through a fixed
// anchor curve. The same curve serves every axis; ranks are
// therefore comparable across axes by construction.
const S2_STAT_KEYS = ['class', 'quality', 'design', 'versatility', 'indiv'];
const S2_NORM_KEYS = ['class', 'quality', 'design', 'versatility', 'indiv', 'trend'];
const S2_NORM_ANCHORS = [[0, 3], [5, 17], [25, 41], [50, 58], [75, 80], [90, 95], [95, 98], [100, 100]];
let S2_NORM = null;
function s2normInit(){
  if(S2_NORM) return;
  S2_NORM = {};
  if(typeof catalog === 'undefined') return;
  const all = [];
  catalog.forEach(g => g.forEach(it => { if(!isMemorialItem(it)) all.push(it); }));
  const raws = all.map(s2rawStats);
  for(const k of S2_NORM_KEYS) S2_NORM[k] = raws.map(r => r[k]).sort((x, y) => x - y);
}
function s2normVal(key, v){
  const arr = S2_NORM && S2_NORM[key];
  if(!arr || !arr.length) return v;
  let lo = 0, hi = arr.length;
  while(lo < hi){ const m = (lo + hi) >> 1; if(arr[m] < v) lo = m + 1; else hi = m; }
  const first = lo; hi = arr.length;
  while(lo < hi){ const m = (lo + hi) >> 1; if(arr[m] <= v) lo = m + 1; else hi = m; }
  const pct = (first + (lo - first) / 2) / arr.length * 100;
  const A = S2_NORM_ANCHORS;
  for(let i = 1; i < A.length; i++){
    if(pct <= A[i][0]){
      const [x0, y0] = A[i - 1], [x1, y1] = A[i];
      return Math.round(y0 + (y1 - y0) * (pct - x0) / (x1 - x0));
    }
  }
  return 100;
}
const S2_STAT_CACHE = new WeakMap();
// Rarity floors, applied AFTER normalization (axes-v38.md
// proposal): R / SR / SSR get a per-stat floor and a total floor.
// indiv is EXEMPT from the per-stat floor (a quiet icon stays
// quiet); the total floor still applies and its deficit goes to
// the lowest non-indiv stat. Tier: 1 = R, 2 = SR, 3 = SSR.
const S2_FLOORS = { 1: { total: 235, stat: 22 }, 2: { total: 300, stat: 32 }, 3: { total: 340, stat: 40 }, 4: { total: 340, stat: 40 } };
// v192: tier 4 (UR) mirrors tier 3 exactly - the scoring engine
// never rewards rarity past SSR (the decided engine rule), so a
// UR piece's stats are what they were when it read as SSR.
function s2floorPass(out, F){
  if(!F) return;
  for(const k of ['class', 'quality', 'design', 'versatility']) if(out[k] < F.stat) out[k] = F.stat;
  let tot = 0;
  for(const k of S2_STAT_KEYS) tot += out[k];
  // The total-floor deficit goes to the lowest non-indiv stat,
  // redistributing upward whenever a stat would pass 100 (item
  // stats stay inside 0..100 by construction).
  while(tot < F.total){
    let low = null;
    for(const k of ['class', 'quality', 'design', 'versatility']) if(out[k] < 100 && (low === null || out[k] < out[low])) low = k;
    if(low === null) break;
    const add = Math.min(F.total - tot, 100 - out[low]);
    out[low] += add; tot += add;
  }
}
// v72 rarity band correction + non-fashion-brand downward pass
// (user decision 2026-11-27, after a Don Quijote private-brand
// fleece - 1,990 yen, N tier - centred a high-scoring outfit with
// design 100). Two mechanisms, both confined to the two axes that
// rest on photo-derived percentiles (design: appeal / colorfulness;
// indiv: assertiveness / colorfulness):
//
// 1) Rarity band, PHOTO-JUDGED items only (colorSrc === 2: the
//    colour identity of the item itself came from the photo, so
//    the look is photo evidence all the way down). Low tiers get a
//    ceiling, high tiers a floor, so a noisy photo can neither
//    crown a cheap item nor flatten an expensive one. Items whose
//    identity is certain - name-derived colour (1) or eye-verified
//    (3) - are NOT touched: the correction must not falsify
//    certain information. (This is also why indiv, exempt from
//    S2_FLOORS, can take a floor here: the floor applies only
//    where the low reading is as likely photo flatness as genuine
//    quietness.)
// 2) Non-fashion-brand downward pass: items whose seller is not
//    a fashion brand at all (discount / 100-yen retail private
//    labels; exact brand-string match, extendable list) get
//    design / indiv scaled down on top of the band. Brand identity
//    is certain even when the colour was verified, so this pass
//    is not gated on colorSrc - the motivating fleece is src 3.
// v76: the same list also pins class (品格) to the lowest band.
//    A Don Quijote sabot sandal read class 70 = A on the detail
//    sheet - the brand percentile inside a 9-item private label
//    inflates class the same way it inflated appeal. The user
//    ruling (2026-11-27): for these brands class sits at the
//    bottom, uniformly. The value is scaled like the other two
//    axes and then capped at the top of the D band (39), so the
//    pin holds whatever the pre-pass reading was.
const S2_V72_BAND = {
  design: { 0: { max: 68 }, 1: { max: 85 }, 2: { min: 46 }, 3: { min: 58 }, 4: { min: 58 } },
  indiv: { 0: { max: 68 }, 1: { max: 85 }, 2: { min: 40 }, 3: { min: 50 }, 4: { min: 50 } },
};
// v192: the tier-4 rows mirror tier 3, same rule as S2_FLOORS.
const S2_V72_BRAND_DOWN = new Set(['ドン・キホーテ 情熱価格', 'ダイソー']);
const S2_V72_BRAND_FACTOR = 0.45;
const S2_V76_BRAND_CLASS_MAX = 39;
function s2v72Pass(out, item){
  if(s2attr(item)[14] === 2){
    const tier = s2tier(item);
    for(const k of ['design', 'indiv']){
      const B = S2_V72_BAND[k][tier];
      if(!B) continue;
      if(B.max != null && out[k] > B.max) out[k] = B.max;
      if(B.min != null && out[k] < B.min) out[k] = B.min;
    }
  }
  if(S2_V72_BRAND_DOWN.has(item.brand)){
    // v91: the pass now covers all five axes. The v72/v76 version
    // left quality and versatility untouched, so a 110-yen plastic
    // bag read versatility 100 = S on its detail sheet. The user
    // ruling (2026-11-28): for these brands every axis may sit at
    // the bottom, so each axis is scaled by the same factor and
    // capped at the top of the D band (39) - the v76 class rule
    // generalized to the whole sheet.
    for(const k of S2_STAT_KEYS) out[k] = Math.min(Math.round(out[k] * S2_V72_BRAND_FACTOR), S2_V76_BRAND_CLASS_MAX);
  }
}
// v39 peaky stretch: the percentile normalization compresses the
// catalog toward its middle, so random draws concentrated and the
// high tail starved (v38: 90+ at 0.20%). Each axis is stretched
// linearly around its own catalog mean (the S2_PEAKY_MU constants,
// measured on the v38 engine) by S2_PEAKY_S, which spreads strong
// and weak items apart without moving the mean. The rarity floors
// are re-applied after the stretch, because the stretch alone
// would push floored items back under their guarantees.
const S2_PEAKY_MU = { class: 58.91, quality: 58.92, design: 60.79, versatility: 59.29, indiv: 58.92 };
const S2_PEAKY_S = 1.6;
function s2stats(item){
  const mdef = memorialDef(item);
  if(mdef) return { ...mdef.stats };
  let st = S2_STAT_CACHE.get(item);
  if(st) return st;
  s2normInit();
  const raw = s2rawCached(item), out = {};
  for(const k of S2_STAT_KEYS) out[k] = s2normVal(k, raw[k]);
  const F = S2_FLOORS[s2tier(item)];
  s2floorPass(out, F);
  for(const k of S2_STAT_KEYS) out[k] = s2clamp(Math.round(S2_PEAKY_MU[k] + (out[k] - S2_PEAKY_MU[k]) * S2_PEAKY_S));
  s2floorPass(out, F);
  s2v72Pass(out, item);
  S2_STAT_CACHE.set(item, out);
  return out;
}
// The normalized legacy trend of one item - the era combo signal.
function s2trendOf(item){
  s2normInit();
  return s2normVal('trend', s2rawCached(item).trend);
}
// ==== task011: balance layer (spec scoring-engine-spec-v1.md sections 2/4/5/6) ====
// ==== v3 revision (2026-11-30, scoring-base-redesign-v3.md): grade axis
// fires only on cheap junk mixed into a high-grade core (owner rule:
// price spread itself is never punished; high-price / high-rarity items
// are fundamentally strong). Hero axis: the no-hero "flat" penalty is
// waived when every item is high-rarity. World axis: brand counts as a
// connection for the isolation check, and a register-fragmentation term
// (solo threads) was added. ====
// scoreV2 is now base times a balance factor, capped by stage caps:
//   overall = round( min( base * factor, caps... ) )
// Each of the six axes reports a mismatch degree d (0 = fine,
// 1 = collapsed), a confidence c (0..1) and an off flag for axes with
// too little data to judge at all. Unknown attributes never count as
// mismatch: an axis with too little known data is switched off
// instead of punished. Weights started at the spec section 5
// initial values and were calibrated against the panel set (see
// CHANGES-task011.md for every value moved off the initial ones).
const S2_BAL_W = { world: 0.20, hero: 0.20, color: 0.25, texture: 0.10, silhouette: 0.10, grade: 0.12 };
const S2_BAL_CAP_WEAR = 39;    // unwearable pair (spec 5.2)
const S2_BAL_CAP_SEASON = 44;  // opposite seasons mixed (spec 5.2)
const S2_BAL_CAP_GRADE = 44;   // severe grade gap (spec 5.2)
const S2_BAL_CAP_MULTI = 34;   // two or more severe kinds combined (spec 5.2)
const S2_BAL_CAP_RELIEF = 94;  // petit-prix relief hard ceiling (spec 5.2)
// Price bands for the grade axis (spec 4.6): the axis reads the band
// gap, never the price height itself. Band edges match the rarity
// bands used across the project.
function s2priceBand(p){ return p <= 4000 ? 0 : p < 70000 ? 1 : p < 150000 ? 2 : 3; }
// Style compatibility for the world axis: a minority style adjacent
// to the dominant world reads as a dialect of it, not a split.
// c holds s and e, s holds c and p, e holds c, p holds s.
const S2_BAL_COMPAT = { c: { s: 1, e: 1 }, s: { c: 1, p: 1 }, e: { c: 1 }, p: { s: 1 } };
// Texture clash table (spec 4.3): hand-worked knit and piled textures
// clash with sleek and hard surfaces; sheer clashes with leather and
// hard surfaces.
const S2_BAL_TEX_CLASH = { 'knit|sleek': 1, 'pile|sleek': 1, 'knit|hard': 1, 'pile|hard': 1, 'sheer|leather': 1, 'sheer|hard': 1 };
// Hue clusters for the color axis: blue and navy read as one axis,
// red and pink as one; multi counts separately (see s2balColor).
const S2_BAL_HUE = { 6: 'r', 7: 'r', 8: 'o', 9: 'y', 10: 'g', 11: 'b', 12: 'b', 13: 'p' };
const S2_BAL_COLD_RE = /ダウンジャケット|中綿|ボアジャケット|防寒|ダウンコート|ムートン|DOWN JACKET|PUFFER|マフラー|MUFFLER/i;
const S2_BAL_SUMMER_RE = /サンダル|ビーチサンダル|SANDALS?|SLIDES?|ハーフパンツ|ショートパンツ|SHORTS/i;
// Season of one item: the eye record first, then the attrs season bits
// (1 = winter, 2 = summer in attrs coding), then the name. Returns
// 0 (all-year or unknown), 1 (summer) or 2 (winter).
function s2balSeason(item, a){
  const r = s2supp(item);
  if(r && r.season) return r.season;
  if(a[10] === 1) return 2;
  if(a[10] === 2) return 1;
  const nm = String(item.name || '');
  if(S2_BAL_COLD_RE.test(nm)) return 2;
  if(S2_BAL_SUMMER_RE.test(nm)) return 1;
  return 0;
}
// Assertiveness (1..3) of one item: the eye record first; a strong
// pattern (strength 3) reads as strong; otherwise the derived attrs
// value, mapped 55+ -> 3, 30+ -> 2, else 1 (spec 11-4).
function s2balAssert(item, a){
  const r = s2supp(item);
  if(r) return r.assertiveness;
  if(a[5] >= 3) return 3;
  return a[11] >= 55 ? 3 : a[11] >= 30 ? 2 : 1;
}
// The balance layer. ctx carries the legacy pass values scoreV2 has
// already computed (dominant style and brand, legacy axes, rules,
// totals, junk gap). Returns the factor, the per-axis degrees d,
// confidences c, off flags, the fired caps, the world core value and
// the diagnostic flags the combos layer reads.
function s2balance(items, A, ctx){
  const sup = items.map(s2supp);
  const bands = items.map(it => s2priceBand(it.price));
  const d = { world: 0, hero: 0, color: 0, texture: 0, silhouette: 0, grade: 0 };
  const c = { world: 1, hero: 1, color: 1, texture: 1, silhouette: 1, grade: 1 };
  const off = { world: false, hero: false, color: false, texture: false, silhouette: false, grade: false };
  const suppKnown = sup.filter(Boolean).length;
  const formVals = sup.filter(r => r && r.formality >= 1).map(r => r.formality);
  const formKnown = formVals.length;
  const formSpread = formKnown >= 2 ? (Math.max.apply(null, formVals) - Math.min.apply(null, formVals)) / 4 : 0;
  // Gender mix (spec 5.2): re-implemented as a world mismatch, not a
  // combo bonus. L >= 1 and M >= 2 is a real mix; one M piece next to
  // L reads as an accent, but only when the minority gender shows in
  // a visible slot (tops, bottoms, shoes) - a bag or accessory tag
  // alone is not a visible mix (calibration: panel 4 read a unisex
  // bag tag as a mix and over-penalised a coherent Margiela set).
  const mixL = items.filter(it => genderTagOf(it) === 'L').length;
  const mixM = items.filter(it => genderTagOf(it) === 'M').length;
  const genderMix = mixL >= 1 && mixM >= 2;
  const visL = [0, 1, 2].some(i => genderTagOf(items[i]) === 'L');
  const visM = [0, 1, 2].some(i => genderTagOf(items[i]) === 'M');
  const genderTerm = genderMix ? 0.30 : (visL && visM ? 0.15 : 0);
  // Season opposition (spec 4.1 / 5.2): winter and summer items in the
  // three core slots (tops, bottoms, shoes).
  const seasons = items.map((it, i) => s2balSeason(it, A[i]));
  const winterCore = [0, 1, 2].filter(i => seasons[i] === 2).length;
  const summerCore = [0, 1, 2].filter(i => seasons[i] === 1).length;
  const seasonOpp = winterCore >= 1 && summerCore >= 1;
  const seasonSevere = seasonOpp && (winterCore + summerCore) >= 3;
  // World: style split discounted by compatibility, plus formality
  // spread, season opposition and the gender term. The core value
  // (raw split + a formality share) is what the style-clash combo reads.
  const nonDom = items.filter(it => it.style !== ctx.domStyle);
  const compatN = nonDom.filter(it => S2_BAL_COMPAT[ctx.domStyle] && S2_BAL_COMPAT[ctx.domStyle][it.style]).length;
  const compatFrac = nonDom.length ? compatN / nonDom.length : 1;
  const rawSplit = (5 - ctx.domN) / 5;
  const worldCore = s2clamp(rawSplit + 0.25 * formSpread, 0, 1);
  d.world = rawSplit * (1 - 0.5 * compatFrac) + 0.3 * formSpread + (seasonOpp ? 0.35 : 0) + genderTerm;
  c.world = formKnown >= 2 ? 1 : formKnown === 1 ? 0.85 : 0.70;
  // Hero: assertiveness distribution (spec 4.2). No strong piece is
  // flat, one is the ideal, two share the stage, three or more fight.
  // v3: the no-hero "flat" penalty is waived when every item is
  // high-rarity (band >= 2, SR tier and up): quiet luxury carries its
  // presence through the items' grade, not through loudness (owner
  // rule: high-price / high-rarity items are fundamentally strong).
  const ass = items.map((it, i) => s2balAssert(it, A[i]));
  const strong = ass.filter(v => v === 3).length;
  const quietLuxury = bands.every(b => b >= 2);
  d.hero = strong === 0 ? (quietLuxury ? 0.05 : 0.20) : strong === 1 ? 0.05 : strong === 2 ? 0 : strong === 3 ? 0.50 : strong === 4 ? 0.75 : 1;
  c.hero = 0.6 + 0.4 * (suppKnown / 5);
  // Color: hue clusters among confident color families (spec 4.4).
  // One cluster is fine when quiet, two clusters clash, three or
  // more collapse. Multi with a cluster adds tension; a wide
  // saturation range adds more.
  const fams = items.map(s2fam), confs = items.map(s2famConf);
  const mass = {};
  fams.forEach((f, i) => { if(f && !S2_NEUTRAL.has(f)) mass[f] = (mass[f] || 0) + confs[i]; });
  const strongFams = Object.keys(mass).filter(f => mass[f] >= 0.5).map(Number);
  const clusters = new Set(strongFams.filter(f => f !== 15).map(f => S2_BAL_HUE[f] || ('f' + f)));
  const multiPresent = strongFams.indexOf(15) >= 0;
  const sats = A.map(a => a[2]).filter(v => v >= 0);
  const satRange = sats.length >= 2 ? Math.max.apply(null, sats) - Math.min.apply(null, sats) : 0;
  let maxSat = 0;
  strongFams.forEach(f => { items.forEach((it, i) => { if(fams[i] === f && A[i][2] > maxSat) maxSat = A[i][2]; }); });
  if(clusters.size === 0) d.color = multiPresent ? 0.10 : 0;
  else if(clusters.size === 1) d.color = (maxSat >= 35 ? 0.10 : 0) + (multiPresent ? 0.10 : 0);
  else if(clusters.size === 2) d.color = 0.45 + (multiPresent ? 0.10 : 0);
  else d.color = Math.min(1, 0.90 + (multiPresent ? 0.10 : 0));
  if(clusters.size >= 2 && satRange > 40) d.color = Math.min(1, d.color + 0.10);
  const colorClash = d.color >= 0.45;
  c.color = 1;
  // Texture: eye-record families only (spec 4.3). Fewer than three
  // known pairs means the axis cannot judge and switches off.
  const texKnown = items.map((it, i) => (sup[i] && sup[i].texture !== 'unknown') ? sup[i].texture : null);
  const knownPairs = [];
  for(let i = 0; i < 5; i++) for(let j = i + 1; j < 5; j++)
    if(texKnown[i] && texKnown[j]) knownPairs.push([texKnown[i], texKnown[j]]);
  if(knownPairs.length < 3){
    off.texture = true;
  } else {
    let clashN = 0;
    for(const pair of knownPairs){
      const k = pair.slice().sort().join('|');
      if(S2_BAL_TEX_CLASH[k]) clashN++;
    }
    d.texture = clashN ? Math.min(1, 0.45 + 0.25 * (clashN - 1)) : 0;
  }
  c.texture = 1;
  // Silhouette: tops x bottoms volume and length (spec 4.5). Both
  // slots need an eye record with volume and length, or the axis
  // switches off.
  const tS = sup[0], bS = sup[1];
  if(!(tS && bS && tS.volume > 0 && tS.length > 0 && bS.volume > 0 && bS.length > 0)){
    off.silhouette = true;
  } else {
    const volD = (tS.volume === 1 && bS.volume === 1) ? 0.30
      : (tS.volume === 3 && bS.volume === 3) ? 0.35
      : ((tS.volume === 1 && bS.volume === 3) || (tS.volume === 3 && bS.volume === 1)) ? 0.10
      : ((tS.volume === 1 && bS.volume === 2) || (tS.volume === 2 && bS.volume === 1)) ? 0.10
      : ((tS.volume === 2 && bS.volume === 3) || (tS.volume === 3 && bS.volume === 2)) ? 0.05 : 0;
    const lenD = ((tS.length === 1 && bS.length === 3) || (tS.length === 3 && bS.length === 1)) ? 0.15
      : (tS.length === 1 && bS.length === 1) ? 0.10
      : (tS.length === 3 && bS.length === 3) ? 0.10 : 0;
    d.silhouette = Math.max(volD, lenD);
  }
  c.silhouette = 1;
  // Grade (v3, owner rule 2026-11-30): the axis no longer reads the
  // price-band gap. A spread of prices is not a mismatch in itself;
  // the axis fires ONLY when cheap junk (band 0, the N rarity tier)
  // is mixed into a high-grade core (band >= 2, SR tier and up).
  // Price differences inside the high bands, and cheap outfits with
  // no high-grade core, are never punished here. The formality share
  // the old axis added is dropped: formality spread is already read
  // by the world axis, and the grade axis is about price junk only.
  const coreN = bands.filter(b => b >= 2).length;
  const junkN = bands.filter(b => b === 0).length;
  const hiBand = Math.max.apply(null, bands);
  const gradeFire = coreN >= 1 && junkN >= 1;
  d.grade = gradeFire ? Math.min(1, 0.35 + 0.08 * Math.min(junkN, 3) + 0.05 * Math.min(coreN, 3)) : 0;
  const gradeSevere = (hiBand >= 3 && coreN >= 2 && junkN >= 1) || ctx.junkGap > 0;
  c.grade = 1;
  // Connection view (spec 4.7): a bridge item ties two style worlds
  // together through a shared color and a close formality, so the
  // world and grade axes read milder. An isolated item shares no
  // color, no price band and (when known) no texture with any other
  // item, so the world axis reads a little worse.
  let bridge = false, isolated = false;
  for(let i = 0; i < 5; i++){
    let colorLink = false, formLink = false;
    for(let j = 0; j < 5; j++){
      if(j !== i && items[j].style !== items[i].style && fams[j] && fams[j] === fams[i]) colorLink = true;
      if(j !== i && items[j].style !== items[i].style && sup[i] && sup[j] && Math.abs(sup[i].formality - sup[j].formality) <= 1) formLink = true;
    }
    if(colorLink && formLink) bridge = true;
    const aloneColor = !!fams[i] && !items.some((it, j) => j !== i && fams[j] === fams[i]);
    const aloneBand = !items.some((it, j) => j !== i && bands[j] === bands[i]);
    const aloneTex = texKnown[i] ? !texKnown.some((t, j) => j !== i && t === texKnown[i]) : true;
    // v3: sharing a brand with another item is also a connection -
    // a same-brand piece is part of the outfit's language, not an
    // isolate (this only removes the isolation surcharge; brand
    // still never adds points anywhere).
    const aloneBrand = !items.some((it, j) => j !== i && it.brand === items[i].brand);
    if(aloneColor && aloneBand && aloneTex && aloneBrand) isolated = true;
  }
  if(bridge){ d.world *= 0.85; d.grade *= 0.90; if(!off.texture) d.texture *= 0.85; }
  if(isolated){ d.world += 0.05; if(!off.texture) d.texture += 0.05; }
  // Register fragmentation (v3, world axis): an item whose pattern
  // type AND texture family are both unique in the outfit is a solo
  // thread - it speaks a register no other item shares. Two or more
  // solo threads mean the outfit's world is fragmented even when the
  // coarse style codes agree (the style codes cannot see registers
  // below their own granularity). Unknown pattern/texture never
  // counts (spec section 6). Capped at two threads.
  let soloN = 0;
  for(let i = 0; i < 5; i++){
    const p = sup[i] ? sup[i].pattern : null;
    const t = texKnown[i];
    if(!p || p === 'none' || !t) continue;
    const patSolo = !sup.some((r, j) => j !== i && r && r.pattern === p);
    const texSolo = !texKnown.some((q, j) => j !== i && q === t);
    if(patSolo && texSolo) soloN++;
  }
  if(soloN) d.world += 0.08 * Math.min(2, soloN);
  d.world = s2clamp(d.world, 0, 1);
  d.texture = s2clamp(d.texture, 0, 1);
  // Caps (spec 5.2). Kinds count the severe kinds: wear, season,
  // grade, plus any non-wearability severe rule.
  const caps = [];
  const wearSevere = ctx.R.some(r => r.severe && r.axis === 'CO') || /ポリ袋|クラフト紙袋/.test(items[3].name || '');
  if(wearSevere) caps.push(S2_BAL_CAP_WEAR);
  if(seasonSevere) caps.push(S2_BAL_CAP_SEASON);
  if(gradeSevere) caps.push(S2_BAL_CAP_GRADE);
  const nonCoSevere = ctx.R.some(r => r.severe && r.axis !== 'CO');
  const kinds = (wearSevere ? 1 : 0) + (seasonSevere ? 1 : 0) + (gradeSevere ? 1 : 0) + (nonCoSevere ? 1 : 0);
  if(kinds >= 2) caps.push(S2_BAL_CAP_MULTI);
  // Factor (spec 5.1): one minus the weighted mismatch sum, floored
  // at 0.30. Off axes contribute nothing.
  let weighted = 0;
  for(const k of ['world', 'hero', 'color', 'texture', 'silhouette', 'grade']){
    if(!off[k]) weighted += S2_BAL_W[k] * d[k] * c[k];
  }
  const factor = 1 - Math.min(0.70, weighted);
  const styleClash = worldCore >= 0.5;
  return { factor, d, c, off, caps, worldCore, colorClash, styleClash, genderMix, seasonSevere, gradeSevere, wearSevere, weighted, bridge, isolated, soloN, gradeFire };
}


// ==== task019: v3 base (spec scoring-engine-spec-v2.md sections 3 and 3.5) ====
// s2baseV2: the anchored base score. B floor for cheap non-down-brand
// items, the weighted 5-axis mean Q plus the dominant colour-family
// share S, a percentile renormalisation table (4,000 slot-uniform
// draws, mulberry32 seed 20261129, memorials excluded) and the anchor
// map. The table is built lazily on first use and cached, so the
// page load pays nothing until the first score. Deterministic: the
// seed is fixed, so every run builds the same table.
function s2mulberry32(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const S2_BASE_DOWN_BRANDS = new Set(['\u30c9\u30f3\u30fb\u30ad\u30db\u30fc\u30c6 \u60c5\u71b1\u4fa1\u683c', '\u30c0\u30a4\u30bd\u30fc']);
const S2_BASE_W = { class: 0.20, quality: 0.10, design: 0.45, versatility: 0.25, indiv: 0 };
const S2_BASE_WS = 0.30;
const S2_BASE_ANCHORS = [[0,6],[10,22],[30,42],[50,60],[70,75],[85,86],[95,94],[100,99]];
function s2baseA(items){
  const st = items.map(it => {
    const s = { ...s2stats(it) };
    if(it.price <= 4000 && !S2_BASE_DOWN_BRANDS.has(it.brand)) s.class = Math.max(s.class, 40);
    return s;
  });
  const avg = k => st.reduce((n, s) => n + s[k], 0) / 5;
  const Q = S2_BASE_W.class*avg('class') + S2_BASE_W.quality*avg('quality') + S2_BASE_W.design*avg('design')
          + S2_BASE_W.versatility*avg('versatility') + S2_BASE_W.indiv*avg('indiv');
  const famCount = {};
  items.forEach(it => { const f = s2fam(it); if(f && f !== 15) famCount[f] = (famCount[f] || 0) + 1; });
  const S = Math.max(0, ...Object.values(famCount)) / 5;
  return (1 - S2_BASE_WS) * Q + S2_BASE_WS * 100 * S;
}
let S2_BASE_TABLE = null;
function s2baseTable(){
  if(S2_BASE_TABLE) return S2_BASE_TABLE;
  const rng = s2mulberry32(20261129);
  const vals = [];
  for(let t = 0; t < 4000; t++){
    const items = [0,1,2,3,4].map(slot => {
      let it; do { it = catalog[slot][Math.floor(rng() * catalog[slot].length)]; } while(isMemorialItem(it));
      return it;
    });
    vals.push(s2baseA(items));
  }
  S2_BASE_TABLE = vals.sort((a,b) => a - b);
  return S2_BASE_TABLE;
}
function s2basePct(A){
  const TABLE = s2baseTable();
  let lo = 0, hi = 0;
  for(const v of TABLE){ if(v < A) lo++; if(v <= A) hi++; }
  return ((lo + hi) / 2) / TABLE.length * 100;
}
function s2baseAnchor(p){
  if(p <= S2_BASE_ANCHORS[0][0]) return S2_BASE_ANCHORS[0][1];
  for(let i = 1; i < S2_BASE_ANCHORS.length; i++){
    if(p <= S2_BASE_ANCHORS[i][0]){
      const [p0, v0] = S2_BASE_ANCHORS[i-1], [p1, v1] = S2_BASE_ANCHORS[i];
      return v0 + (v1 - v0) * (p - p0) / (p1 - p0);
    }
  }
  return S2_BASE_ANCHORS[S2_BASE_ANCHORS.length-1][1];
}
function s2baseV2(items){ return s2baseAnchor(s2basePct(s2baseA(items))); }
// Rarity bonus (spec 3.5, linear +1 at most): mean of band/3 over the
// five items, added to the anchored base. s2priceBand is defined above.
function s2rarityBonus(items){ return items.reduce((n, it) => n + s2priceBand(it.price) / 3, 0) / items.length; }

// ---------- main ----------
function scoreV2(items){
  const A=items.map(s2attr);
  const total=items.reduce((n,x)=>n+x.price,0);
  const brandCounts={}; for(const it of items) brandCounts[it.brand]=(brandCounts[it.brand]||0)+1;
  const topBrand=Object.keys(brandCounts).sort((a,b)=>brandCounts[b]-brandCounts[a])[0];
  const brandN=topBrand?brandCounts[topBrand]:0;
  const styleCounts={}; for(const it of items) styleCounts[it.style]=(styleCounts[it.style]||0)+1;
  const domStyle=Object.keys(styleCounts).sort((a,b)=>styleCounts[b]-styleCounts[a])[0];
  const domN=styleCounts[domStyle];
  const W=[32,32,17,12,7];
  // luxury: price family counted ONCE here (total + per-item log price)
  const itemLux=items.map(it=>s2clamp(100*Math.log10(Math.max(1,it.price/700))/Math.log10(1200000/700)));
  const meanLux=itemLux.reduce((a,b)=>a+b,0)/5;
  // Hero dampener (v24 S5, audit-approved): when ONE item carries the
  // outfit price (share of total >= 60%), the price components blend
  // toward their MEDIAN-based counterparts, ramping in at 60-90%
  // share. The per-item side takes the full blend (mean averaged with
  // the median item value - the audit proposal proper). The total side
  // is BOUNDED (at most -10): a full median blend of the total-log was
  // measured and rejected, because it collapses the locked real-play
  // regressions whose whole point is that one hero plus ordinary
  // clothes is a normal mix outfit (belt outfit 80 -> 45, Margiela-bag
  // outfit 67 -> 36, the 97pt outfit 97 -> 85). Balanced luxury
  // outfits (no dominant item) are completely untouched either way.
  // Audit baseline addressed: a one-slot price swap moved +29-30.
  const sortedPrices=items.map(x=>x.price).sort((a,b)=>a-b);
  const heroShare=total>0?sortedPrices[4]/total:0;
  // Gate: luxury totals (>= ¥500,000, the audit evidence class - the
  // hero-carried 96+ outfits) with a dominant item (>= 65% share,
  // ramp to full at 90%), half-strength blends. The full-strength,
  // ungated version measured -1.8 mean points of distribution
  // (calibration invariant is +/-0.3) on top of the regression damage
  // above, so the dampener ships bounded - the median blend is real
  // but sized to what the calibration can carry.
  const hw=(total<500000||heroShare<=0.65)?0:Math.min(1,(heroShare-0.65)/0.25);
  const ptRaw=s2clamp(Math.round(100*Math.log10(Math.max(1,total/6500))/2.18));
  const ptMed=s2clamp(Math.round(100*Math.log10(Math.max(1,sortedPrices[2]*5/6500))/2.18));
  const priceTotal=Math.round(ptRaw-hw*Math.min(Math.max(0,ptRaw-ptMed),10)*0.5);
  const medianLux=[...itemLux].sort((a,b)=>a-b)[2];
  const itemComp=meanLux*(1-hw*0.5)+((meanLux+medianLux)/2)*(hw*0.5);
  const luxury=s2clamp(Math.round(.5*priceTotal+.5*itemComp));
  // appeal: per-item appeal (attrs), slot-weighted
  const appeal=s2clamp(Math.round(items.reduce((s,it,i)=>s+A[i][12]*W[i],0)/100));
  // individuality
  const asserts=A.map(a=>a[11]);
  const meanAssert=asserts.reduce((a,b)=>a+b,0)/5;
  const maxAssert=Math.max(...asserts);
  const colorfulMean=A.reduce((s,a)=>s+(a[3]>=0?a[3]:40),0)/5;
  let indiv=s2clamp(Math.round(.5*maxAssert+.35*meanAssert+.15*colorfulMean));
  // Brand-identity credit (v14 WS4): a near-full uniform set from a
  // high-identity designer brand (mode / individualist styles) IS the
  // statement - the designer's language is the individuality, even when
  // the per-item assertion data reads quiet (e.g. Rick Owens basics
  // score assert 14-20 and cratered this axis to 17, capping a 4xSSR
  // brand pack at 84 pre-spread). Floor: 4 pieces -> 34, 5 -> 42.
  if(brandN>=4){
    const brandItems=items.filter(it=>it.brand===topBrand);
    const idShare=brandItems.filter(it=>it.style==='e'||it.style==='p').length/brandItems.length;
    if(idShare>=0.75) indiv=Math.max(indiv,26+(brandN-3)*8);
  }
  // Worldview floor (WS4): a full 5-piece single-style set in a mode /
  // individualist world is one coherent universe even across brands -
  // that coherence is itself individuality, so the axis floors at 34.
  if(domN===5&&(domStyle==='e'||domStyle==='p')) indiv=Math.max(indiv,34);
  // rules
  const R=s2rules(items,A);
  const byAxis={CP:[],SI:[],U:[],CO:[]};
  for(const r of R) byAxis[r.axis].push(r);
  const sum=arr=>arr.reduce((n,r)=>n+r.pts,0);
  // --- color/pattern axis (v34: effective families via s2fam) ---
  let cp=60;
  const F=items.map(s2fam), conf=items.map(s2famConf);
  const strongFams=new Map();
  F.forEach((f,i)=>{ if(f&&!S2_NEUTRAL.has(f)) strongFams.set(f,(strongFams.get(f)||0)+conf[i]); });
  const strongCount=[...strongFams.values()].filter(v=>v>=.5).length;
  const neutralRatio=F.filter(f=>f&&S2_NEUTRAL.has(f)).length/5;
  if(strongCount===0) cp+=6;
  else if(strongCount===1){ cp+=12; const ai=F.findIndex(f=>f&&!S2_NEUTRAL.has(f)); if(ai>=0&&A[ai][2]>=35) cp+=6; }
  else if(strongCount===2) cp+=3;
  else cp-=8*(strongCount-2);
  const multiCount=F.filter(f=>f===15).length;
  if(multiCount>=2) cp-=7;
  const sats=A.map(a=>a[2]).filter(v=>v>=0);
  if(sats.length>=3&&Math.max(...sats)-Math.min(...sats)>58) cp-=4;
  const knownFams=F.filter(Boolean);
  if(knownFams.length===5&&new Set(knownFams).size===1) cp+=6;
  cp=s2clamp(Math.round(cp+sum(byAxis.CP)));
  // --- silhouette axis ---
  const si=s2clamp(Math.round(60+sum(byAxis.SI)));
  // --- style unity axis ---
  let u=58;
  if(domN>=5) u+=15; else if(domN===4) u+=11; else if(domN===3) u+=7; else if(domN===2) u+=3;
  u+=S2_BRAND_UNITY[brandN];
  // Worldview coherence (WS4): one style world (4+ of one style) told
  // in a single color story (at most one strong color family) reads as
  // one universe even when the brands differ.
  if(domN>=4&&strongCount<=1) u+=3;
  const MIX={cs:2,sc:2,ce:1,ec:1,sp:1,ps:1,ep:-2,pe:-2,cp:-1,pc:-1,se:-1,es:-1};
  for(const [i,j] of [[0,1],[1,2],[0,2]]){ const k=items[i].style+items[j].style; if(k[0]!==k[1]) u+=MIX[k]||0; }
  const forms=A.map(a=>a[9]).filter(v=>v>=0);
  if(forms.length>=2){ const spread=Math.max(...forms)-Math.min(...forms); if(spread>55) u-=10; else if(spread<25) u+=5; }
  u=s2clamp(Math.round(u+sum(byAxis.U)));
  // --- completeness axis ---
  let co=60;
  const othersAssert=asserts.filter((_,i)=>i!==asserts.indexOf(maxAssert));
  const heroIdx=asserts.indexOf(maxAssert);
  if(maxAssert>=60&&Math.max(...othersAssert)<=maxAssert-15) co+=10;
  if(asserts.filter(v=>v>=60).length>=3) co-=10;
  if(maxAssert<=35) co-=4;
  if(!byAxis.CO.some(r=>r.pts<0)&&!R.some(r=>r.severe)) co+=6; // no wearability problems at all
  // Full-set rarity credit (v14 WS4): a complete 5-piece set drawn
  // entirely at SR+ is finished by construction - every slot holds a
  // considered piece, so the axis credits the set, not just the hero.
  const minTier=Math.min(...items.map(s2tier));
  if(minTier>=3) co+=10; else if(minTier>=2) co+=8;
  co=s2clamp(Math.round(co+sum(byAxis.CO)));
  // derived axes
  const harmony=s2clamp(Math.round(.30*cp+.25*si+.25*u+.20*co));
  const fashion=s2clamp(Math.round(.30*cp+.25*si+.20*u+.15*co+.10*appeal));
  const daily=s2clamp(Math.round(52+(harmony-55)*.5+neutralRatio*18-luxury*.12-meanAssert*.12+(total<=30000?8:total>=200000?-10:0)));
  // ==== task019: zero-based overall (spec sections 2/3/5) ============
  //   overall = round( min( basePrime * factor, caps... ) )
  // basePrime is the v3 base: s2baseV2 (spec 3, anchored) plus the
  // rarity bonus (spec 3.5, linear +1 at most). factor and caps come
  // from the balance layer above. The old positive-combo layer, the
  // chain and track1 are abolished; combos now carry diagnostic
  // signals only, in the old [label, statKey, signedPts] form for
  // outfitDiagnosis.
  const severe=R.filter(r=>r.severe);
  const broken=severe.length>0||harmony<42;
  const statRows=items.map(s2stats);
  const statAgg={}, statSums={};
  for(const k of S2_STAT_KEYS){
    let sm=0; for(const r of statRows) sm+=r[k];
    statSums[k]=sm; statAgg[k]=sm/items.length;
  }
  // v3 base (spec 3 + 3.5): the anchored base plus the rarity bonus.
  // basePts here is basePrime, the value the factor multiplies.
  const s2baseRaw=s2baseV2(items);
  const s2rarityBonusVal=s2rarityBonus(items);
  const basePts=s2baseRaw+s2rarityBonusVal;
  // v34 junk-gap signal (v33 cause #4, unchanged): one slot
  // drastically below the rest of the outfit in RAW class (the
  // price/brand class before normalization) is a junk item mixed
  // into a set that otherwise speaks one language. Gap = (mean
  // of the other four raw classes) - (lowest). It fires at gap
  // >= 48; measured reference points: the eco-bag mix = 63.0,
  // while honest sets stay clear (the clean Margiela set weakest slot,  // weakest slot, a cuff, = 40.5; a Rick Owens uniform = 34.5;
  // a mixed high-street set = 23.3). The set the junk falls out
  // of must itself be coherent: at least 3 of the other four
  // items share one brand. In v38 the signal drove the
  // 品格の落差 negative combo and the 0.75 blunt factor on
  // positive combos (it no longer cuts a base score directly);
  // in task011 it drives the same combo label and the grade
  // severe cap (spec 4.6 / 5.2).
  const rawCls=items.map(it=>s2rawCached(it).class);
  const clsSorted=[...rawCls].sort((a,b)=>a-b);
  const clsOthersMean=(rawCls.reduce((n,v)=>n+v,0)-clsSorted[0])/4;
  const clsGap=clsOthersMean-clsSorted[0];
  const junkIdx=rawCls.indexOf(clsSorted[0]);
  const junkBrandCount={};
  items.forEach((it,i)=>{ if(i!==junkIdx) junkBrandCount[it.brand]=(junkBrandCount[it.brand]||0)+1; });
  const junkCoherent=Math.max(0,...Object.values(junkBrandCount))>=3;
  const junkGap=clsGap>=48&&junkCoherent?Math.min(16,8+Math.round((clsGap-48)/3)):0;
  const junkSlot=junkGap>0?rawCls.indexOf(clsSorted[0]):-1;
  // v34 harmony gate (kept for compatibility reporting only: the
  // gate no longer scales any score, but gateF is still returned).
  // Gate factors (the worst applicable wins): cp < 50 with 4+ strong
  // color families -> x0.10; cp < 50 -> x0.30; harmony < 55 -> x0.50.
  let gateF=1;
  if(!broken){
    if(cp<50) gateF=Math.min(gateF,strongCount>=4?0.10:0.30);
    if(harmony<55) gateF=Math.min(gateF,0.5);
  }
  // Balance layer: the six axes plus the connection view.
  const bal=s2balance(items,A,{domStyle,domN,brandN,topBrand,R,junkGap,total});
  // Petit-prix relief (spec 5.2 / inventory 12): re-attached from the
  // old harmony/completeness gates to the balance output. An outfit
  // is relieved when it is not broken, cheap, and holds together
  // (factor high, no stage cap fired). The relief is a small
  // recognition of cheap coherence, capped at 94 like before.
  const relief=!broken&&total<=30000&&bal.factor>=0.90&&bal.caps.length===0;
  const reliefPts=relief?Math.max(1,Math.min(16,Math.round((bal.factor-0.90)*160))):0;
  if(relief) bal.caps.push(S2_BAL_CAP_RELIEF);
  // Diagnostic combos (spec 7): labels the outfitDiagnosis layer
  // reads, with point magnitudes in the old range so the severity
  // scaling there (pts / 60) keeps working. No combo moves the score.
  const combos=[];
  if(bal.colorClash) combos.push(['色の衝突','all',-Math.round(380+520*bal.d.color)]);
  if(bal.styleClash) combos.push(['系統の衝突','all',-Math.round(100+100*bal.worldCore)]);
  if(bal.genderMix) combos.push(['男女の混在','all',-120]);
  if(junkGap>0) combos.push(['品格の落差','all',-(50+junkGap*11)]);
  if(broken){
    combos.push(['バランスの崩壊','all',-350]);
    combos.push(['バランスの崩壊','all',-350]);
    combos.push(['バランスの崩壊','all',-300]);
  }
  // Stats pass through unchanged: statDelta is all zeros and
  // statFinal equals the base sums (the balance layer works on the
  // overall, not on the stats).
  const statDelta={}, statFinal={};
  for(const k of S2_STAT_KEYS){ statDelta[k]=0; statFinal[k]=statSums[k]; }
  let overall=s2clamp(Math.round(Math.min(basePts*bal.factor, ...bal.caps, 100)));
  // Item-card marks for the result grid: the style mark needs a
  // dominant world with a strong unity axis, the brand mark needs
  // three or more pieces of one brand (task011: the old combo
  // conditions, re-attached to the balance layer directly).
  const marks=[];
  if(domN>=3&&u>=72) marks.push({field:'style',value:domStyle});
  if(brandN>=3) marks.push({field:'brand',value:topBrand});
  // classification (independent of the overall and of the bonuses)
  let cls;
  if(broken) cls=indiv>=52?'wild_fail':'dasai';
  else if(indiv>=55&&fashion>=60) cls='wild_good';
  else if(fashion>=67) cls='stylish';
  else if(harmony>=54) cls='plain';
  else if(fashion<46) cls='dasai';
  else cls='plain';
  const tier=total<=30000?'cheap':total<=150000?'mid':total<=500000?'high':'lux';
  // reasons structure
  const axisVals={luxury,appeal,color:cp,silhouette:si,style:u,complete:co};
  const axisLabels={luxury:'ラグジュアリー性',appeal:'アイテム単体の魅力',color:'色彩・柄の相性',silhouette:'シルエット',style:'スタイルの統一感',complete:'全体の完成度'};
  const sortedAxes=Object.keys(axisVals).sort((a,b)=>axisVals[b]-axisVals[a]);
  const plus=R.filter(r=>r.pts>0).sort((a,b)=>b.pts-a.pts), minus=R.filter(r=>r.pts<0).sort((a,b)=>a.pts-b.pts);
  const pairPts={}; for(const r of R) if(r.pair) pairPts[r.pair]=(pairPts[r.pair]||0)+r.pts;
  const pairName={tb:'トップス×ボトムス',bs:'ボトムス×シューズ',ts:'トップス×シューズ',ta:'トップス×小物'};
  const pairKeys=Object.keys(pairPts).sort((a,b)=>pairPts[b]-pairPts[a]);
  const sortedNonLux=sortedAxes.filter(k=>k!=='luxury');
  const reasons={
    bestAxis:sortedAxes[0], worstAxis:sortedAxes[sortedAxes.length-1],
    worstAxisNonLux:sortedNonLux[sortedNonLux.length-1],
    plus:plus.map(r=>r.note), minus:minus.map(r=>r.note),
    bestPair:pairKeys.length&&pairPts[pairKeys[0]]>0?pairName[pairKeys[0]]:null,
    worstPair:pairKeys.length&&pairPts[pairKeys[pairKeys.length-1]]<0?pairName[pairKeys[pairKeys.length-1]]:null,
    hero:{slot:S2_LABELS[heroIdx],brand:items[heroIdx].brand,name:items[heroIdx].name},
  };
  const axes={...axisVals,indiv,fashion,harmony,daily};
  const text=s2text(items,{cls,tier,axes,reasons,total,domStyle,hero:reasons.hero,overall});
  const reasonText='内部評価：'+Object.keys(axisVals).map(k=>axisLabels[k]+' '+axisVals[k]).join('／')
    +'。分類：'+text.clsLabel+'。'
    +(plus.length?'加点：'+plus.map(r=>r.note+'（＋'+r.pts+'）').join('。')+'。':'')
    +(minus.length?'減点：'+minus.map(r=>r.note+'（−'+Math.abs(r.pts)+'）').join('。')+'。':'組み合わせによる目立った減点はありません。');
  return {v2:true, price:luxury, balance:harmony, overall, base:basePts, combos, marks, reason:reasonText,
    statAgg, statSums, statDelta, statFinal,
    relief, reliefPts, junkGap, junkSlot, gateF, s2base:s2baseRaw, s2rarityBonus:s2rarityBonusVal,
    balFactor:bal.factor, balD:bal.d, balC:bal.c, balOff:bal.off, balCaps:bal.caps, balWorldCore:bal.worldCore, balSoloN:bal.soloN, balGradeFire:bal.gradeFire,
    axes, cls, clsLabel:text.clsLabel, tier, title:text.title, headline:text.headline,
    impression:text.impression, reasonComment:text.reasonComment, reasons, total};
}


// ---------- titles / comments (all generated from the same reasons) ----------
// Player-facing text rule: NO internal axis names, NO axis numbers. Text is
// pure fashion commentary built from concrete outfit facts (price, hero item,
// colors/patterns, best/worst pair, plus/minus rule phenomena). The reasons
// structure decides WHICH facts and framing to use, so text never contradicts
// the scoring (e.g. an expensive quiet outfit is joked about as quiet money,
// never explained with axis arithmetic).
const S2_FAMS=[,'黒','白','グレー','ブラウン','ベージュ','赤','ピンク','オレンジ','黄','緑','青','紺','紫','メタリック','マルチ','カーキ'];
const S2_PATS=[,'ストライプ','チェック','ドット','花柄','アニマル・カモ','ボーダー','ロゴ柄','総柄'];
// Strip size/spec noise from a product name for player-facing text:
// parenthetical size ranges (25-27cm), (R)/（R）/Ⓡ marks, size letters (M),
// cm/サイズ spec notes. Keeps the core product descriptor.
function s2cleanName(name){
  let n=String(name||'');
  n=n.replace(/[（(][^（）()]*[）)]/g,m=>{const inner=m.slice(1,-1).trim();return /cm|センチ|サイズ|^[RＲ]$|^[SML]$|^\d+(?:\.\d+)?$/.test(inner)?'':m;});
  n=n.replace(/Ⓡ/g,'');
  n=n.replace(/\s*\d+(?:\.\d+)?\s*[-〜~]\s*\d+(?:\.\d+)?\s*cm/g,'');
  return n.replace(/\s+/g,' ').trim();
}
function s2shortName(name){
  let n=s2cleanName(String(name||'').split(' / ')[0].trim());
  if(n.length>24){
    let out='';
    for(const w of n.split(/\s+/)){ if((out+' '+w).trim().length>20)break; out=(out+' '+w).trim(); }
    n=out||n.slice(0,20);
  }
  return n;
}
function s2kindOf(notes){
  const j=(notes||[]).join(' ');
  if(/異なる柄|柄のある品/.test(j))return 'pattern';
  if(/季節感が離れ|防寒トップスとサンダル/.test(j))return 'season';
  if(/ボリュームがあり/.test(j))return 'volume';
  if(/肌着|インナーが外側/.test(j))return 'inner';
  if(/室内履き|室内用/.test(j))return 'indoor';
  if(/袋がバッグ/.test(j))return 'bag';
  if(/主役を主張|主張の強い品/.test(j))return 'statement';
  if(/ドレス靴|パンプス/.test(j))return 'dressmix';
  if(/実用品が複数/.test(j))return 'practical';
  return null;
}
function s2plusKindOf(notes){
  const j=(notes||[]).join(' ');
  if(/同じ柄を繰り返/.test(j))return 'pattern';
  if(/靴とバッグの色/.test(j))return 'colorlink';
  if(/ボリュームに強弱/.test(j))return 'volume';
  if(/細身で/.test(j))return 'slim';
  if(/生地やワークテイスト|デニム/.test(j))return 'material';
  if(/ドレス感が揃/.test(j))return 'dress';
  if(/街着の流れ/.test(j))return 'street';
  if(/ニットが呼応/.test(j))return 'knit';
  if(/季節感が揃/.test(j))return 'season';
  return null;
}
const S2_MINUS_PHRASE={
  pattern:'柄と柄が正面からぶつかっている', season:'季節感が正反対になっている',
  volume:'上下とも膨らんで、行き場のないボリューム感になっている', inner:'肌着が外出着の代わりになっている',
  indoor:'室内履きが外の世界に紛れ込んでいる', bag:'バッグの代わりが買い物袋になっている',
  statement:'主役が多すぎて、全員が同時に喋っている', dressmix:'きれいな靴と部屋着パンツが鉢合わせしている',
  practical:'実用品ばかりが集まって、外出着の軸がぼやけている',
};
const S2_PLUS_PHRASE={
  pattern:'上下で柄を繰り返す小技', colorlink:'靴とバッグの色がさりげなくつながっているところ',
  volume:'上下のボリューム配分の上手さ', slim:'細身のラインがすっきり通っているところ',
  material:'上下の素材感に共通点があるところ', dress:'シャツから革靴まで格が揃っているところ',
  street:'街着の流れが一本通っているところ', knit:'ニット同士が呼応しているところ',
  season:'季節感まで揃えた手堅さ',
};
function s2facts(items,o){
  const {reasons,total,hero}=o;
  const A=items.map(s2attr);
  const strong=[],seen=new Set();
  items.forEach((it,i)=>{ const f=s2fam(it); if(f&&!S2_NEUTRAL.has(f)&&!seen.has(f)){seen.add(f);strong.push(S2_FAMS[f]);} });
  const pats=[]; A.forEach(a=>{ if(a[4]&&a[5]>=2&&!pats.includes(S2_PATS[a[4]]))pats.push(S2_PATS[a[4]]); });
  const minusKind=s2kindOf(reasons.minus), plusKind=s2plusKindOf(reasons.plus);
  const heroRef=hero.brand+'の'+s2shortName(hero.name);
  // Hero framing rule: a small accessory (accessory slot / socks) is never
  // framed as the outfit's center/主役 in commentary - center framing goes to
  // the priciest main garment (tops/bottoms/shoes); the accessory keeps the
  // supporting phrasings （主張している/効いている/は悪くない).
  const heroMinor=hero.slot==='小物'||/靴下|ソックス/.test(hero.name);
  const mainItem=items.slice(0,3).reduce((a,b)=>b.price>a.price?b:a);
  return {
    yen:s2yen(total),
    heroRef,
    heroCenterRef:heroMinor?(mainItem.brand+'の'+s2shortName(mainItem.name)):heroRef,
    heroBrand:hero.brand, heroSlot:hero.slot,
    colorDesc:strong.length?strong.slice(0,2).join('と')+'の効いた色使い':'黒・白を中心にした落ち着いた色使い',
    patDesc:pats.length?pats.join('と')+'の柄使い':null,
    minusPhrase:minusKind?S2_MINUS_PHRASE[minusKind]:null,
    plusPhrase:plusKind?S2_PLUS_PHRASE[plusKind]:null,
    worstPair:reasons.worstPair, bestPair:reasons.bestPair,
  };
}
function s2text(items,o){
  const {cls,tier,reasons,overall}=o;
  // Title/headline/impression used to share ONE pick stream (the same
  // hash index into every pool), so the same title+headline pair
  // recurred together whenever pool sizes aligned (v24 S9). Each field
  // now draws from its own salted offset of the outfit hash; call order
  // inside a branch is fixed (title, headline, impression), so the
  // result stays deterministic per outfit.
  let pickN=0;
  const pick=arr=>arr[(s2hash(items)+(pickN++)*131)%arr.length];
  const pickF=(arr,salt)=>arr[(s2hash(items)+salt*131)%arr.length];
  const clsLabel={plain:'無難',stylish:'オシャレ',dasai:'ダサい',wild_good:'個性的でオシャレ',wild_fail:'個性的だが成立していない'}[cls];
  const f=s2facts(items,o);
  let title,headline,impression,reason;
  if(cls==='plain'&&tier==='cheap'){
    title=pick(['休日の模範的一般人','街に溶け込む才能','普通を極めし者','圧倒的な親近感','日常生活の優等生']);
    headline=pick(['本日のミックスコーデ','平和な休日コーデ']);
    impression=pick(['予定を決めずに街を歩く日。誰の記憶にも残らない代わりに、誰にも嫌われない。','清潔感のある普段着。近所のカフェが似合う午後。','大切な人の家族に挨拶するなら、むしろこれが正解な一式。','駅前のベンチが似合う午後。事件は起きない。']);
    reason=pickF([
      ()=>`総額${f.yen}。何も間違っていない。何も起きてもいない。でもこの清潔感、近所では無敵。`,
      ()=>`${f.heroCenterRef}を中心に、色も形も喧嘩なし。普通のデートなら満点。ここでは大人しさが仇なだけ。`,
      ()=>`総額${f.yen}の平和な一式。${f.colorDesc}の手堅さはあるのに、事件が起きない。`,
      ()=>`${f.heroRef}で臨めば、彼女の親への挨拶なら正解のコーデ。表紙より、休日のショッピングモールが似合う。`,
      ()=>`破綻ゼロ、主張もゼロ。${f.heroBrand}ですら空気を読んで静かにしている。`,
      ()=>`${f.colorDesc}で穏やかにまとまった普段着。一般社会では優秀、ファッション界ではあまりにも平和。`,
    ],1)(f);
  }else if(cls==='plain'&&(tier==='high'||tier==='lux')){
    title=pick(['富裕層の休日','静かなる財力','上品すぎる一般人','お金持ちの休日']);
    headline=pick(['本日のミックスコーデ','静かな高級感']);
    impression=pick(['一見すると普通の休日コーデ。値札を見るまでは。','お金持ちが近所のカフェに行くとこうなる。','上品で完成度も高いが、提案としては少し大人しい。']);
    reason=pickF([
      ()=>`総額${f.yen}。なのにこの静けさ。一見ふつうの休日コーデ、値札を見るまでは。`,
      ()=>`お金持ちが近所のカフェに行くとこうなる。${f.heroRef}だけが、そっと格を主張している。`,
      ()=>`総額${f.yen}の上品さ。完成度は高いのに、勝負を決める悪ノリが一滴足りない。`,
      ()=>`${f.heroCenterRef}を軸にした大人の休日。騒がない、媚びない、でも財布だけは正直。`,
      ()=>`総額${f.yen}の静けさ。静かな高級感とはこのこと。ただし表紙は、もう少しうるさい人のもの。`,
      ()=>`${f.colorDesc}で抑えた総額${f.yen}。金は使った。音は立てなかった。`,
    ],2)(f);
  }else if(cls==='plain'){
    title=pick(['街角の自由人','普通を極めし者','日常生活の優等生']);
    headline='本日のミックスコーデ';
    impression=pick(['予定を決めずに街を歩く日。','大きな破綻のない、穏やかな一式。','コンビニの前で友達と待ち合わせる休日。']);
    reason=pickF([
      ()=>`総額${f.yen}、大きな破綻のない穏やかな一式。${f.plusPhrase?f.plusPhrase+'はある。':''}決め手の事件は起きなかった。`,
      ()=>`${f.heroCenterRef}が中心の、平和な休日コーデ。悪くない。ただ、記憶に残るかは別問題。`,
      ()=>`色も形も仲良し。${f.colorDesc}で穏やかにまとまったが、主役の座は空席のまま。`,
      ()=>`${f.heroBrand}を擁しながらこの穏やかさ。主張のブレーキがよく効いている。`,
    ],3)(f);
  }else if(cls==='stylish'&&tier==='cheap'&&overall<45){
    // Score floor for cheap-x-stylish praise (v24 S4): the triumphant
    // コスパ最強-class templates below are earned praise; below 45 the
    // outfit has not earned them and the persona review pans it on the same
    // screen (audit: a 37pt outfit carried 「コスパの支配者」). Modest,
    // grounded forms only - no 支配者/革命児/超えた才能 here.
    title=pick(['プチプラ挑戦者','予算と二人三脚','お財布に優しい工夫','センスの芽生え']);
    headline=pick(['プチプラ挑戦中','予算内の工夫']);
    impression=pick(['財力ではなくセンスで勝負するタイプ。今日はまだ助走。','安さに負けない工夫はある。あとは精度の問題。','近所の古着屋で一目置かれる、まではあと一歩。']);
    reason=pickF([
      ()=>`総額${f.yen}の挑戦。工夫の跡はあるけれど、表彰は決まってから。`,
      ()=>`${f.heroRef}にセンスの芽。周りの支えが、まだ追いついていない。`,
      ()=>`${f.colorDesc}で安さを消そうという心意気は買う。完成度はこれから。`,
      ()=>`財力ではなくセンスで勝負する姿勢は本物。今日は助走の一式。`,
      ()=>`プチプラの工夫は見える。${f.bestPair||f.colorDesc}の相性をもっと磨けば化ける。`,
    ],4)(f);
  }else if(cls==='stylish'&&tier==='cheap'){
    title=pick(['プチプラ界の革命児','予算を超えた才能','コスパの支配者']);
    headline=pick(['コスパ最強コーデ','予算を超えた完成度']);
    impression=pick(['値札を忘れるほど、完成度の高い一式。','財力ではなくセンスで勝負するタイプ。','近所の古着屋で一目置かれる人。']);
    reason=pickF([
      ()=>`総額${f.yen}でこの完成度。値札を見なければ、もっと高く見えた。`,
      ()=>`財力ではなくセンスで勝負するタイプ。決め手は${f.bestPair||f.colorDesc}の相性。`,
      ()=>`${f.heroRef}が効いている。予算を超えた才能とは、このこと。`,
      ()=>`プチプラの意地を見た。${f.plusPhrase?f.plusPhrase+'が光る。':''}買い物上手として表彰したい。`,
      ()=>`${f.colorDesc}が安さを消している。総額${f.yen}とは、言われないと分からない。`,
    ],4)(f);
  }else if(cls==='stylish'&&overall<70){
    // Score floor for stylish praise (v83): the triumphant titles
    // below (特集に載る完成度 / ファッション界の主役) claim a
    // magazine-grade finish, but the classification alone does not
    // earn them - a 58pt stylish outfit carried 「特集に載る完成度」
    // on the same screen where the persona review scolded it (user
    // report 2026-11-27). The floor is 70: the persona positive
    // register (band 4) starts there, and 85 stays the S
    // boundary. Below 70 the outfit keeps grounded,芽生え-class
    // forms. The cheap branch keeps its v24 floor of 45 instead -
    // its titles praise cost-performance, a different claim, and
    // the luxury axis caps cheap totals far below 70 by design.
    title=pick(['街角の自由人','センスの芽生え','あと一歩の完成度']);
    headline=pick(['悪くないミックス','芽生えのセンス']);
    impression=pick(['悪くない休日。あと一押しが欲しいところ。','決め手には欠けるが、線は悪くない。','古着屋の前を通り過ぎる休日。']);
    reason=pickF([
      ()=>`${f.heroCenterRef}を主役に、組み合わせの意図は見える。完成度は、まだ伸びしろの側。`,
      ()=>`悪くない線引き。${f.colorDesc}が全体を締めているが、決め手はまだ弱い。`,
      ()=>`総額${f.yen}、無駄な力みがない。悪くない休日の顔。表紙までは、あと一歩。`,
      ()=>`${f.plusPhrase?f.plusPhrase+'。':f.heroCenterRef+'が全体を引っ張っている。'}芽はある。育て方はこれから。`,
      ()=>`${f.heroBrand}の存在感はある。脇役の仕事ぶりに、まだばらつきがある。`,
    ],5)(f);
  }else if(cls==='stylish'){
    title=pick(['街角スナップ常連','ファッション界の主役','特集に載る完成度']);
    headline=pick(['完成度の高い一式','センスの良いミックス']);
    impression=pick(['古着屋の前でスナップを頼まれる休日。','ギャラリーの白壁が似合う午後。','レコードショップの開店待ち。']);
    reason=pickF([
      ()=>`${f.heroCenterRef}を主役に、脇役がちゃんと仕事をしている。組み合わせに意図のある一式。`,
      ()=>`決め手は${f.bestPair||'色のつながり'}。${f.colorDesc}が全体を締めている。`,
      ()=>`総額${f.yen}、無駄な力みがない。スナップを頼まれる休日の顔。`,
      ()=>`${f.plusPhrase?f.plusPhrase+'。':f.heroCenterRef+'が全体を引っ張っている。'}どこを切り取っても絵になるバランス。`,
      ()=>`${f.heroBrand}の存在感と、それを邪魔しない周り。主役と脇役の給料差がはっきりしている。`,
    ],5)(f);
  }else if(cls==='dasai'&&(tier==='high'||tier==='lux')){
    title=pick(['金で解決できなかった男','財力とセンスの不一致','歩くブランド内紛']);
    headline=pick(['財力とセンスの不一致','高級ブランド同士の内紛']);
    impression=pick(['一つひとつは主役級。全員が主役を譲らなかった結果、こうなりました。','総額'+f.yen+'。統一感は別売りだった模様。','高級ブランド同士が全力で喧嘩している。']);
    reason=pickF([
      ()=>`総額${f.yen}。まとまりだけ、別売りだった模様。`,
      ()=>`一つひとつは主役級。${f.minusPhrase||'全員が主役を譲らなかった'}。財力とセンスが別々に到着した。`,
      ()=>`高級ブランド同士が全力で喧嘩している。${f.worstPair?'現場は'+f.worstPair+'。':''}仲裁に入るアイテムがいない。`,
      ()=>`${f.heroRef}は悪くない。周りが全員、同じくらい悪くないのが問題だった。`,
      ()=>`値札の合計は一流、まとまりは迷子。${f.minusPhrase||'方向性がそろっていない'}のが決定打。`,
    ],6)(f);
  }else if(cls==='dasai'){
    title=pick(['全身の意思疎通に失敗','ファッション界の事故物件','方向性が行方不明']);
    headline=pick(['意思疎通に失敗','方向性が行方不明']);
    impression=pick(['上半身と下半身が別々の予定で外出している。','色も柄も自由奔放。まとめ役が欲しかった。','集合場所は同じ。ドレスコードは全員別。']);
    reason=pickF([
      ()=>`予算の問題ではない。組み合わせの問題である。${f.minusPhrase||'方向性がそろっていない'}。`,
      ()=>`上半身と下半身が別々の予定で外出している。${f.worstPair?'特に'+f.worstPair+'が他人行儀。':''}`,
      ()=>`${f.minusPhrase||'色も形も自由奔放'}。誰か一人くらい、まとめ役が欲しかった。`,
      ()=>`色も形も自由奔放。${f.heroBrand}まで道に迷っている。`,
      ()=>`${f.heroRef}の良さが、周りの騒ぎでかき消された。もったいない一式。`,
    ],7)(f);
  }else if(cls==='wild_good'&&overall<70){
    // Score floor for wild_good praise (v83): same reasoning as the
    // stylish floor above - 個性を着こなす者 / 芸術性の高い一式 are
    // earned forms, and below 70 the persona review does not back
    // them. Grounded 芽生え-class forms only.
    title=pick(['個性の芽生え','主張は本物','攻めた選択']);
    headline=pick(['個性の芽生え','攻めたミックス']);
    impression=pick(['待ち合わせでは見つけやすい人。成立までは、あと一歩。','一般的ではない。芽は本物だが、まだ荒い。']);
    reason=pickF([
      ()=>`主役は${f.heroCenterRef}。主張は本物。成立させる精度は、これから。`,
      ()=>`待ち合わせで一番見つけやすい人。似合うかどうかは、紙一重の側。${f.plusPhrase?f.plusPhrase+'が効いている。':''}`,
      ()=>`主張は強い。相乗効果までは届かず、まだ綱渡りの途中。${f.heroBrand}の主張を拾う脇役が、まだ育っていない。`,
      ()=>`${f.heroBrand}の本気は見えた。受け止める脇役が、まだ追いついていない。`,
      ()=>`${f.patDesc?f.patDesc+'まで持ち込んだ意欲は買う。':'色も形も攻めている。'}普通の人なら事故になる配分。あとは着こなしの精度。`,
    ],8)(f);
  }else if(cls==='wild_good'){
    title=pick(['ファッション上級者','個性を着こなす者','芸術性の高い一式']);
    headline=pick(['個性が成立したコーデ','上級者のミックス']);
    impression=pick(['待ち合わせで一番見つけやすい人。しかも、それが似合っている。','一般的ではないが、組み合わせとして成立している。','美術館の前で写真を頼まれる側の人。']);
    reason=pickF([
      ()=>`主役は${f.heroCenterRef}。一般的ではないのに、ちゃんと似合ってしまう不思議。`,
      ()=>`待ち合わせで一番見つけやすい人。しかも成立している。${f.plusPhrase?f.plusPhrase+'が効いている。':''}`,
      ()=>`主張は強い。でも衝突ではなく相乗効果。${f.colorDesc}まで計算のうちに見える。`,
      ()=>`${f.heroBrand}の本気と、それを受け止める脇役たち。上級者の綱渡りが成功した。`,
      ()=>`${f.patDesc?f.patDesc+'まで味方につけた。':'色も形も攻めている。'}普通の人なら事故になる配分を、着こなしで黙らせている。`,
    ],8)(f);
  }else{ // wild_fail
    title=pick(['主張の衝突現場','アイテム同士の内紛','個性の交通渋滞']);
    headline=pick(['主張の衝突','個性の交通渋滞']);
    impression=pick(['一つひとつは面白い。全員が同時に喋り出した結果、こうなりました。','個性的ではある。成立しているかは、また別の話。']);
    reason=pickF([
      ()=>`一つひとつは面白い。全員が同時に喋り出した結果、こうなりました。${f.heroCenterRef}ですら、収拾がついていない。`,
      ()=>`個性的ではある。成立しているかは、また別の話。${f.minusPhrase||'全員の主張がぶつかっている'}。`,
      ()=>`${f.heroRef}の主張に、周りが全員対抗してきた。個性の交通渋滞。`,
      ()=>`主役不在ではなく、主役過多。${f.worstPair?f.worstPair+'の現場が':'全体が'}一番騒がしい。`,
      ()=>`アイテム同士の顔見知り感はゼロ。${f.minusPhrase||'方向性がまとまっていない'}のが響いた。`,
    ],9)(f);
  }
  // special overrides keep v1 flavour for full-brand packs
  if(items.every(x=>x.brand===items[0].brand)){ title='ひとりブランド特集'; }
  return {clsLabel,title,headline,impression,reasonComment:reason};
}
if(typeof module!=='undefined') module.exports={scoreV2,s2attr,s2supp,s2stats,s2balance,s2clamp,s2fam,s2famConf,s2balSeason,s2balAssert,genderTagOf,isMemorialItem,S2_STAT_KEYS,s2baseV2,s2rarityBonus,s2priceBand};

