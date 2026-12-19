/* KS Festival Firebase adapter (Firebase compat SDK) */
(() => {
  "use strict";
  const PATH = "ksFestival/state";
  let app, auth, database, initPromise;
  function configured() {
    const c = window.KS_FIREBASE_CONFIG;
    return !!(c && c.apiKey && c.projectId && c.databaseURL && !String(c.apiKey).startsWith("YOUR_") && !String(c.projectId).startsWith("YOUR_"));
  }
  function initialize() {
    if (initPromise) return initPromise;
    initPromise = new Promise((resolve, reject) => {
      if (!configured()) return reject(new Error("js/firebase-config.js にFirebase Webアプリの設定を入力してください。"));
      if (!window.firebase || !firebase.initializeApp) return reject(new Error("Firebase SDKを読み込めませんでした。ネットワーク接続を確認してください。"));
      try {
        app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.KS_FIREBASE_CONFIG);
        auth = firebase.auth();
        database = firebase.database();
        resolve(true);
      } catch (error) { reject(error); }
    });
    return initPromise;
  }
  function stateRef() {
    if (!database) throw new Error("Firebaseが初期化されていません。");
    return database.ref(PATH);
  }
  function subscribeState(onValue, onError) {
    const ref = stateRef();
    const handler = snapshot => onValue(snapshot.exists() ? snapshot.val() : null);
    ref.on("value", handler, onError || console.error);
    return () => ref.off("value", handler);
  }
  function saveState(state) { return stateRef().set(state); }
  function signIn(email, password) { if (!auth) return Promise.reject(new Error("Firebase Authが初期化されていません。")); return auth.signInWithEmailAndPassword(email, password); }
  function signOut() { return auth ? auth.signOut() : Promise.resolve(); }
  function onAuthChanged(callback) { if (!auth) throw new Error("Firebase Authが初期化されていません。"); return auth.onAuthStateChanged(callback); }
  function currentUser() { return auth ? auth.currentUser : null; }
  function toList(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") {
      return Object.keys(value)
        .filter(key => /^\d+$/.test(key))
        .sort((a, b) => Number(a) - Number(b))
        .map(key => value[key]);
    }
    return [];
  }
  function mergeDefaults(base, remote) {
    // RTDBの保存形式や旧バージョンによっては、数値キーのオブジェクトで
    // 配列が返る場合がある。配列に正規化してから表示側へ渡す。
    const source = remote && typeof remote === "object" ? remote : {};
    const payload = source.state && typeof source.state === "object" ? source.state : source;
    const remoteSlideshow = payload.slideshow && typeof payload.slideshow === "object"
      ? payload.slideshow
      : (payload.settings?.slideshow && typeof payload.settings.slideshow === "object" ? payload.settings.slideshow : {});
    const mainImages = toList(remoteSlideshow.mainImages ?? remoteSlideshow.main ?? remoteSlideshow.images);
    const logoImages = toList(remoteSlideshow.logoImages ?? remoteSlideshow.logo ?? remoteSlideshow.brandImages);
    return {
      ...JSON.parse(JSON.stringify(base)), ...payload,
      event: { ...base.event, ...(payload.event || {}) },
      background: { ...base.background, ...(payload.background || {}) },
      slideshow: {
        ...base.slideshow,
        ...remoteSlideshow,
        mainImages,
        logoImages,
        interval: Math.min(60, Math.max(2, Number(remoteSlideshow.interval) || Number(base.slideshow?.interval) || 8))
      },
      programs: Array.isArray(payload.programs) ? payload.programs : toList(payload.programs),
      news: Array.isArray(payload.news) ? payload.news : toList(payload.news)
    };
  }
  function errorMessage(error) {
    const code = error && error.code;
    const messages = {
      "auth/invalid-credential": "メールアドレスまたはパスワードが正しくありません。",
      "auth/user-not-found": "ユーザーが見つかりません。Firebase Consoleで管理者ユーザーを作成してください。",
      "auth/wrong-password": "パスワードが正しくありません。",
      "auth/too-many-requests": "試行回数が多すぎます。しばらく待ってから再試行してください。",
      "PERMISSION_DENIED": "データベースの読み書き権限がありません。Realtime Database Rulesを確認してください。"
    };
    return messages[code] || (error && error.message) || "不明なエラーが発生しました。";
  }
  window.KSFirebase = { initialize, subscribeState, saveState, signIn, signOut, onAuthChanged, currentUser, mergeDefaults, errorMessage, path: PATH };
})();
