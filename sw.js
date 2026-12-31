// ============================================================
// CLOSET ROLL Service Worker (v91)
// ------------------------------------------------------------
// 戦略（安全側）:
// - HTML（ナビゲーション）は stale-while-revalidate（v107〜）。
// ゲーム本体は単一HTML（約21MB）で、network-first では毎起動に
// フルダウンロードが走り起動が遅かった。キャッシュがあれば即
// 表示し、裏で最新を取得して次回起動に反映する。版更新時は
// activate で旧 HTML キャッシュを引き継ぎ、遅い起動を挟まない。
// - 写真（photos/）は cache-first でオフライン表示と再訪高速化に
// 使うが、同名写真の差し替えがあり得る（v81 実績）ため、
// キャッシュ名にバージョン文字列を含め、版が上がったら
// activate で旧キャッシュを全て破棄する。
// - 素材（assets/）も v119 の外部化で同じ cache-first＋版付き
// キャッシュ名にする（同名素材の差し替えは部屋アートで実績
// あり）。gsap.min.js / sound/*.m4a / gacha-charge.mp4 も
// 同一オリジンの assets/ 配下なのでここで扱う。
// - それ以外の同一オリジン GET は network-first（失敗時キャッシュ）。
// - 外部オリジン（アフィリエイトリンク先・フォント等）には一切
// 干渉しない。外部遷移はブラウザ標準の挙動に任せる。
//
// 版を上げるたびに下の SW_VERSION を必ず更新する
// こと（CHANGES-v83.md 参照）。更新し忘れると写真キャッシュが
// 前版のまま残る。
// ============================================================
const SW_VERSION = 'v623';
const HTML_CACHE = 'cr-html-' + SW_VERSION;
const PHOTO_CACHE = 'cr-photos-' + SW_VERSION;
// v249: 素材キャッシュは版ごとに消さない。従来は SW_VERSION を上げる
// たびに assets/ 全体（部屋の人物38点で約10.5MB）が再ダウンロードに
// なり、実機で入室直後の空白・切替の引っかかりを招いていた。
// ASSET_VERSION は「同名素材の中身を差し替えた時だけ」上げること。
// 上げなければ、HTML の版が進んでも素材キャッシュは残る。
const ASSET_VERSION = 'v270';
const ASSET_CACHE = 'cr-assets-' + ASSET_VERSION;
const KNOWN_CACHES = [HTML_CACHE, PHOTO_CACHE, ASSET_CACHE];

self.addEventListener('install', (event) => {
// 新しい SW を即時有効化する（HTML は SWR で次回起動に反映
// されるため、待たせる意味がない）。
self.skipWaiting();
});

self.addEventListener('activate', (event) => {
event.waitUntil(
caches.keys()
.then((keys) => {
// v593: 旧SWが試作ページ等の別パス遷移にも本番HTMLを返し、
// さらにその本文を '/' へ上書き保存していたため、汚染の可能性がある
// 旧HTMLキャッシュはこの版では引き継がず破棄する（初回だけ通信）。
// v107: 旧 HTML キャッシュの本文を新キャッシュへ引き継ぐ
// （SWR の即時表示を版更新またぎで維持するため）。
const oldHtml = keys.filter((k) => k.indexOf('cr-html-') === 0 && k !== HTML_CACHE);
const migrate = (SW_VERSION !== 'v593' && oldHtml.length) ? caches.open(oldHtml[0])
.then((old) => old.match('/'))
.then((res) => {
if (!res) return;
return caches.open(HTML_CACHE).then((c) => c.match('/').then((hit) => { if (!hit) return c.put('/', res); }));
})
.catch(() => {}) : Promise.resolve();
return migrate.then(() => Promise.all(
keys.filter((k) => k.indexOf('cr-') === 0 && KNOWN_CACHES.indexOf(k) === -1)
.map((k) => caches.delete(k))
));
})
.then(() => self.clients.claim())
);
});

self.addEventListener('fetch', (event) => {
const req = event.request;
if (req.method!== 'GET') return;
const url = new URL(req.url);
if (url.origin!== self.location.origin) return; // 外部には干渉しない

if (url.pathname === '/' || url.pathname === '/index.html') { // v593: 別パス（試作ページ等）の遷移には干渉しない
// HTML: stale-while-revalidate（v107）。キャッシュがあれば
// 即返し、裏で最新を取得してキャッシュを更新する（更新は
// 次の起動で効く）。キャッシュが無い初回だけ通信を待つ。
event.respondWith(
caches.open(HTML_CACHE).then((cache) =>
cache.match('/').then((hit) => {
const network = fetch(req).then((res) => {
if (res && res.ok) {
const copy = res.clone();
cache.put('/', copy).catch(() => {});
}
return res;
}).catch(() => hit);
return hit || network;
})
)
);
return;
}

if (url.pathname.indexOf('/photos/') === 0) {
// 写真: cache-first（版付きキャッシュ名で差し替え事故を防ぐ）
event.respondWith(
caches.open(PHOTO_CACHE).then((cache) =>
cache.match(req).then((hit) => {
if (hit) return hit;
return fetch(req).then((res) => {
if (res && res.ok) {
const copy = res.clone();
cache.put(req, copy).catch(() => {});
}
return res;
});
})
)
);
return;
}

if (url.pathname.indexOf('/assets/') === 0) {
// 素材: cache-first（写真と同じ。版付きキャッシュ名で
// 差し替え事故を防ぐ）。gsap.min.js / sound/*.m4a /
// gacha-charge.mp4 も同一オリジンの assets/ 配下なので
// ここで扱う（従来は network-first 側に落ちていた）。
event.respondWith(
caches.open(ASSET_CACHE).then((cache) =>
cache.match(req).then((hit) => {
if (hit) return hit;
return fetch(req).then((res) => {
if (res && res.ok) {
const copy = res.clone();
cache.put(req, copy).catch(() => {});
}
return res;
});
})
)
);
return;
}

// その他の同一オリジン GET（manifest / アイコン / sw 自身は除く）:
// network-first、失敗時はキャッシュ。
if (url.pathname === '/sw.js') return;
event.respondWith(
fetch(req)
.then((res) => {
if (res && res.ok) {
const copy = res.clone();
caches.open(HTML_CACHE).then((c) => c.put(req, copy)).catch(() => {});
}
return res;
})
.catch(() => caches.match(req))
);
});
