(() => {
  "use strict";
  const KEY = "ksFestivalStateV1";
  const defaults = {
    mode: "opening",
    event: { title: "CULTURE FESTIVAL", school: "KYOTO SHOUEI HIGH SCHOOL", dateLabel: "2027 / SCHOOL FESTIVAL", countdownTarget: "", standbyTitle: "COMING UP NEXT" },
    programs: [
      { id: "sample-1", title: "軽音楽部 LIVE", group: "軽音楽部", time: "10:30", description: "最高のステージをお楽しみください。", detail: "出演：軽音楽部メンバー" },
      { id: "sample-2", title: "ダンスパフォーマンス", group: "ダンス部", time: "11:15", description: "エネルギッシュなパフォーマンスをお届けします。", detail: "出演：ダンス部メンバー" },
      { id: "sample-3", title: "吹奏楽部 演奏会", group: "吹奏楽部", time: "12:00", description: "心を込めた演奏をお届けします。", detail: "出演：吹奏楽部" },
      { id: "sample-4", title: "有志ステージ", group: "有志企画", time: "13:30", description: "ぜひ最後までお楽しみください。", detail: "出演：有志メンバー" }
    ],
    news: [{ id: "sample-news", text: "KS Festivalへようこそ！本日はご来場ありがとうございます。", enabled: true }],
    background: { type: "gradient", url: "", overlay: 20 },
    slideshow: { mainImages: [], logoImages: [], interval: 8 },
    ribbonSettings: { cycleDuration: 56 }
  };
  const $ = id => document.getElementById(id);
  // Slideshow版ではロゴ文字要素など一部DOMを画像エリアに置き換えているため、
  // 存在しない要素へのtextContent代入で描画全体が停止しないようにする。
  const setText = (id, value) => { const el = $(id); if (el) el.textContent = value ?? ""; };
  const clone = value => JSON.parse(JSON.stringify(value));
  let state = clone(defaults);
  let firebaseUnsubscribe = null;
  let ribbonProgramTimer = null;
  let ribbonProgramIndex = 0;
  function mergeState(remote) {
    if (window.KSFirebase && typeof window.KSFirebase.mergeDefaults === "function") {
      return window.KSFirebase.mergeDefaults(defaults, remote || {});
    }
    return { ...clone(defaults), ...(remote || {}), event: { ...defaults.event, ...((remote || {}).event || {}) }, background: { ...defaults.background, ...((remote || {}).background || {}) }, programs: Array.isArray(remote?.programs) ? remote.programs : clone(defaults.programs), news: Array.isArray(remote?.news) ? remote.news : clone(defaults.news) };
  }
  function readLocalState() {
    try { const saved = JSON.parse(localStorage.getItem(KEY)); return saved ? mergeState(saved) : clone(defaults); }
    catch (_) { return clone(defaults); }
  }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '\"':"&quot;", "'":"&#39;" }[c])); }
  // 表示リストは管理画面で追加した順番を維持する。
  function orderedPrograms() { return [...(state.programs || [])]; }
  // UP NEXTの選定だけは開始時刻を基準にする。
  function sortedProgramsByTime() { return orderedPrograms().sort((a,b) => (a.time || "99:99").localeCompare(b.time || "99:99")); }
  function getNextProgram() {
    const list = sortedProgramsByTime(); const now = new Date();
    const current = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const index = list.findIndex(p => p.time && p.time >= current);
    return { current: index >= 0 ? list[index] : (list[0] || null), index: index >= 0 ? index : 0 };
  }
  function updateClock() {
    const now = new Date();
    const time = now.toLocaleTimeString("ja-JP", { hour12:false });
    const date = now.toLocaleDateString("ja-JP", { year:"numeric", month:"long", day:"numeric", weekday:"short" });
    if ($("currentClock")) $("currentClock").textContent = time;
    if ($("footerClock")) $("footerClock").textContent = time;
    if ($("currentDate")) $("currentDate").textContent = date;
    updateCountdown();
  }
  function updateCountdown() {
    const target = state.event?.countdownTarget ? new Date(state.event.countdownTarget).getTime() : NaN;
    let seconds = Number.isFinite(target) ? Math.max(0, Math.floor((target - Date.now()) / 1000)) : 0;
    const hours = Math.floor(seconds / 3600); seconds %= 3600;
    const mins = Math.floor(seconds / 60); const secs = seconds % 60;
    if ($("countdown")) $("countdown").textContent = `${String(hours).padStart(2,"0")}:${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}`;
  }
  function renderPrograms() {
    const list = orderedPrograms(); const { current } = getNextProgram();
    const schedule = $("scheduleList");
    if (schedule) {
      schedule.innerHTML = "";
      list.slice(0,6).forEach((p,i) => {
        const item = document.createElement("div"); item.className = `schedule-item${p.id === current?.id ? " is-next" : ""}`;
        item.innerHTML = `<div class="schedule-item-top"><span>PROGRAM ${String(i+1).padStart(2,"0")}</span><time>${escapeHtml(p.time || "--:--")}</time></div><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.group || "")}</small>`;
        schedule.appendChild(item);
      });
      if (!list.length) schedule.innerHTML = '<div class="schedule-item"><strong>プログラム未登録</strong><small>管理画面から登録してください</small></div>';
    }
    setText("programTime", current?.time || "--:--");
    setText("programTitle", current?.title || "プログラム未登録");
    setText("programGroup", current?.group || "");
    setText("programDescription", current?.description || "次の企画をお待ちください。");

    // まず従来のPROGRAM LINEUPを一周スクロールし、その後に
    // プログラムごとの詳細ティッカーへ切り替える。
    const ribbon = $("ribbonItems");
    const label = $("ribbonLabel");
    if (!ribbon || !label) return;
    if (ribbonProgramTimer) { clearTimeout(ribbonProgramTimer); ribbonProgramTimer = null; }
    ribbon.innerHTML = "";
    ribbon.classList.remove("is-scrolling", "is-detail-ticker", "is-lineup-scrolling");
    ribbon.removeAttribute("aria-label");

    const titleEl = $("ribbonProgramTitle");
    const timeEl = $("ribbonProgramTime");
    if (!list.length) {
      setText("ribbonProgramTime", "--:--");
      setText("ribbonProgramTitle", "PROGRAM");
      ribbon.innerHTML = '<div class="ribbon-empty">プログラム未登録</div>';
      return;
    }

    const lineupDuration = Math.max(12, Number(state.ribbonSettings?.cycleDuration) || 56) * 1000;
    const detailDuration = Math.max(8, Number(state.ribbonSettings?.detailInterval) || 22) * 1000;

    // 管理画面/Firebase側に同じ詳細文が連続して保存されている場合も、
    // 放送画面では同一内容を1回だけ表示する。
    const normalizeDetailText = (value) => {
      let text = String(value ?? "").replace(/\s+/g, " ").trim();
      if (!text) return "詳細情報は管理画面から設定できます";
      const separator = "[\s　|｜・、,;；:：/／\-—]*";
      // 「本文 + 区切り + 同じ本文」の形で重複している場合に後半を除去。
      for (let split = Math.ceil(text.length / 2); split < text.length; split++) {
        const left = text.slice(0, split).trim();
        const right = text.slice(split).trim().replace(/^[\s　|｜・、,;；:：/／\-—]+/, "");
        if (left && right && left === right) return left;
      }
      // 空白や記号を挟んだ完全な連続重複にも対応。
      const repeated = text.match(new RegExp(`^(.+?)${separator}\\1$`));
      if (repeated?.[1]) return repeated[1].trim();
      return text;
    };

    const showDetail = (index) => {
      const p = list[index % list.length];
      const detail = normalizeDetailText(p.detail || p.spotlight || p.description || "詳細情報は管理画面から設定できます");
      if (titleEl) titleEl.textContent = p.title || "プログラム未登録";
      if (timeEl) timeEl.textContent = p.time || "--:--";
      ribbon.innerHTML = "";
      const viewport = document.createElement("div");
      viewport.className = "ribbon-detail-viewport";
      viewport.title = detail;
      const track = document.createElement("div");
      track.className = "ribbon-detail-track ribbon-detail-track-wide";
      // 詳細文は1つだけ表示する（同じ文章の二重表示を防止）。
      const detailText = document.createElement("span");
      detailText.textContent = detail;
      track.appendChild(detailText);
      viewport.appendChild(track);
      ribbon.appendChild(viewport);
      ribbon.classList.add("is-detail-ticker");
      ribbon.dataset.programId = p.id || String(index);
      ribbon.setAttribute("aria-label", `${p.title || "プログラム"}：${detail}`);
    };

    const startDetailSequence = () => {
      ribbonProgramIndex = 0;
      const showNext = () => {
        showDetail(ribbonProgramIndex);
        ribbonProgramTimer = setTimeout(() => {
          ribbonProgramIndex += 1;
          if (ribbonProgramIndex < list.length) showNext();
          else startLineupSequence();
        }, detailDuration);
      };
      showNext();
    };

    const startLineupSequence = () => {
      if (ribbonProgramTimer) { clearTimeout(ribbonProgramTimer); ribbonProgramTimer = null; }
      ribbon.innerHTML = "";
      ribbon.classList.remove("is-detail-ticker", "is-scrolling", "is-lineup-scrolling");
      if (titleEl) titleEl.textContent = "PROGRAM LINEUP";
      if (timeEl) timeEl.textContent = "";

      const makeItem = (p) => {
        const item = document.createElement("div");
        item.className = "ribbon-item";
        item.innerHTML = `<time>${escapeHtml(p.time || "--:--")}</time><strong>${escapeHtml(p.title || "プログラム")}</strong><small>${escapeHtml(p.group || "PROGRAM")}</small>`;
        return item;
      };

      // 件数ではなく表示幅で判断する。5件でも画面幅を超える場合は
      // 一覧を左へ流し、1周が終わったあと詳細ティッカーへ移行する。
      const track = document.createElement("div");
      track.className = "ribbon-lineup-track";
      list.forEach(p => track.appendChild(makeItem(p)));
      list.forEach(p => {
        const item = makeItem(p);
        item.setAttribute("aria-hidden", "true");
        track.appendChild(item);
      });
      // 一覧の件数が少なくても空白だけが残らないよう、
      // 1セットが表示幅を満たすカード幅を割り当てる。
      const visibleWidth = Math.max(1, ribbon.clientWidth || ribbon.getBoundingClientRect().width || 1);
      const cardWidth = Math.max(220, Math.ceil(visibleWidth / list.length));
      track.style.setProperty("--ribbon-card-width", `${cardWidth}px`);
      track.style.setProperty("--ribbon-duration", `${lineupDuration / 1000}s`);
      ribbon.appendChild(track);
      ribbon.classList.add("is-lineup-scrolling");
      ribbon.setAttribute("aria-label", "プログラム一覧を左方向へスクロールします");
      // CSSの1周アニメーション完了後に、詳細紹介へ切り替える。
      ribbonProgramTimer = setTimeout(startDetailSequence, lineupDuration);
    };

    // 再描画のたびに必ず一覧フェーズから開始。Firebase更新後も状態が崩れない。
    startLineupSequence();
  }

  function getVideoEmbed(url) {
    try { const u=new URL(url); const host=u.hostname.replace(/^www\./,""); let id="";
      if(host==="youtu.be") id=u.pathname.slice(1).split("/")[0];
      if(["youtube.com","m.youtube.com","youtube-nocookie.com"].includes(host)) { if(u.pathname==="/watch") id=u.searchParams.get("v")||""; else if(u.pathname.startsWith("/embed/")||u.pathname.startsWith("/shorts/")) id=u.pathname.split("/")[2]||""; }
      if(id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&loop=1&playlist=${encodeURIComponent(id)}&controls=0&modestbranding=1&playsinline=1&rel=0`;
      if(host==="vimeo.com"||host==="player.vimeo.com") { const v=u.pathname.split("/").filter(Boolean).pop(); if(v&&/^\d+$/.test(v)) return `https://player.vimeo.com/video/${v}?background=1&autoplay=1&muted=1&loop=1&title=0&byline=0&portrait=0`; }
    } catch (_) {} return "";
  }
  function applyBackground(bg={}) {
    const video=$("backgroundVideo"); let frame=$("backgroundVideoFrame");
    const overlay=Math.min(80,Math.max(0,Number(bg.overlay)||0))/100;
    document.body.style.setProperty("--background-overlay",String(overlay)); document.body.dataset.bgType=bg.type||"gradient";
    if(bg.type==="image"&&bg.url) { if(frame) frame.remove(); video.pause(); video.removeAttribute("src"); video.load(); video.hidden=true; const safe=bg.url.replace(/["\\]/g,""); document.body.style.backgroundImage=`url("${safe}")`; document.body.style.backgroundSize="cover"; document.body.style.backgroundPosition="center"; return; }
    if(bg.type==="video"&&bg.url) { document.body.style.backgroundImage="none"; const embed=getVideoEmbed(bg.url);
      if(embed) { video.pause(); video.removeAttribute("src"); video.hidden=true; if(!frame) { frame=document.createElement("iframe"); frame.id="backgroundVideoFrame"; frame.className="background-video-frame"; frame.allow="autoplay; encrypted-media; picture-in-picture"; frame.title="背景動画"; document.body.appendChild(frame); } if(frame.src!==embed) frame.src=embed; frame.hidden=false; }
      else { if(frame) { frame.remove(); frame=null; } video.hidden=false; if(video.src!==bg.url) { video.src=bg.url; video.load(); } video.muted=true; video.loop=true; video.autoplay=true; video.playsInline=true; video.play().catch(()=>console.warn("背景動画を再生できません。MP4/WebMの直接URLか公開設定を確認してください。")); } return;
    }
    if(frame) frame.remove(); video.pause(); video.removeAttribute("src"); video.load(); video.hidden=true; document.body.style.backgroundImage="";
  }
  const slideTimers = { main: null, logo: null };
  const slideIndexes = { main: 0, logo: 0 };
  function normalizeImageUrl(value) {
    if (typeof value !== "string") return "";
    const raw = value.trim();
    if (!raw) return "";
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" && url.protocol !== "http:") return "";
      // Google Drive共有リンクを画像表示用URLへ変換
      if (/(^|\.)drive\.google\.com$/i.test(url.hostname)) {
        const match = url.pathname.match(/\/file\/d\/([^/]+)/);
        const id = match?.[1] || url.searchParams.get("id");
        if (id) return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(id)}`;
      }
      return url.href;
    } catch (_) { return ""; }
  }
  function slideshowUrls(value) {
    // Firebase RTDBが数値キーのオブジェクトとして返した場合も配列として扱う。
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") {
      return Object.keys(value).filter(key => /^\d+$/.test(key))
        .sort((a, b) => Number(a) - Number(b)).map(key => value[key]);
    }
    return [];
  }
  function setSlideshow(kind, urls, seconds) {
    const root = $(kind === "main" ? "mainSlideshow" : "logoSlideshow");
    if (!root) return;

    if (slideTimers[kind]) clearInterval(slideTimers[kind]);
    slideTimers[kind] = null;
    slideIndexes[kind] = 0;

    const list = [...new Set(slideshowUrls(urls).map(normalizeImageUrl).filter(Boolean))];
    root.classList.toggle("has-slides", list.length > 0);
    root.style.setProperty("display", list.length > 0 ? "flex" : "none", "important");
    root.style.setProperty("visibility", "visible", "important");
    root.style.setProperty("opacity", "1", "important");
    root.style.setProperty("z-index", kind === "main" ? "50" : "5", "important");
    if (kind === "main" && root.parentElement) {
      root.parentElement.classList.toggle("slideshow-active", list.length > 0);
    }
    root.dataset.slideCount = String(list.length);

    // 既存HTML側のimg構成やclass名の差異に依存しないよう、表示用2枚をここで統一生成する。
    root.replaceChildren();
    const images = [0, 1].map(index => {
      const img = document.createElement("img");
      img.className = "slide-image";
      img.alt = kind === "main" ? `メインスライド ${index + 1}` : `ロゴスライド ${index + 1}`;
      img.decoding = "async";
      img.draggable = false;
      Object.assign(img.style, {
        position: "absolute", inset: "0", display: "block",
        width: "100%", height: "100%", maxWidth: "100%", maxHeight: "100%",
        objectFit: "contain", objectPosition: "center", visibility: "visible",
        opacity: "0", zIndex: "1"
      });
      root.appendChild(img);
      return img;
    });

    if (!list.length) {
      if (kind === "logo") console.warn("KS Festival: ロゴ画像URLがありません。受信値:", urls);
      return;
    }

    let active = -1;
    let requestToken = 0;
    const show = requestedIndex => {
      const token = ++requestToken;
      const next = active === 0 ? 1 : 0;
      const img = images[next];
      const tryCandidate = candidate => {
        if (token !== requestToken) return;
        if (candidate >= list.length) {
          console.error(`KS Festival: ${kind} slideshow画像の読み込みに失敗しました。`, {
            attemptedUrls: list,
            failedUrl: list[Math.max(0, candidate - 1)]
          });
          img.onload = null;
          img.onerror = null;
          img.removeAttribute("src");
          img.classList.remove("is-visible");
          img.style.setProperty("opacity", "0", "important");
          return;
        }

        const url = list[candidate];
        img.onload = () => {
          if (token !== requestToken) return;
          if (!img.naturalWidth || !img.naturalHeight) {
            tryCandidate(candidate + 1);
            return;
          }
          if (active >= 0) {
            images[active].classList.remove("is-visible");
            images[active].style.setProperty("opacity", "0", "important");
            images[active].style.setProperty("z-index", "1", "important");
          }
          img.classList.add("is-visible");
          img.style.setProperty("display", "block", "important");
          img.style.setProperty("visibility", "visible", "important");
          img.style.setProperty("opacity", "1", "important");
          img.style.setProperty("z-index", "2", "important");
          active = next;
          console.info(`KS Festival: ${kind} slideshow image loaded`, {
            index: candidate, width: img.naturalWidth, height: img.naturalHeight, url
          });
        };
        img.onerror = () => {
          if (token !== requestToken) return;
          console.error(`KS Festival: ${kind} slideshow image failed`, { index: candidate, url });
          tryCandidate(candidate + 1);
        };
        img.src = url;
        if (img.complete && img.naturalWidth > 0) img.onload();
      };
      tryCandidate(requestedIndex);
    };

    show(0);
    if (list.length > 1) {
      slideTimers[kind] = setInterval(() => {
        slideIndexes[kind] = (slideIndexes[kind] + 1) % list.length;
        show(slideIndexes[kind]);
      }, Math.max(2, Number(seconds) || 8) * 1000);
    }
  }

  function render() {
    document.body.dataset.mode=state.mode||"opening"; const e=state.event||defaults.event;
    setText("eventYear", (e.dateLabel||"2027").match(/20\d{2}/)?.[0]||"2027");
    setText("eventTitleHeader", e.title || "イベントタイトル未設定");
    setText("eventSchoolHeader", e.school || "学校名未設定");
    // PHASE 6では校名テキストをロゴスライドショーに置き換えているため、要素がなくても続行する。
    setText("brandSchool", (e.school||"KYOTO SHOUEI").replace(/ HIGH SCHOOL/i,""));
    setText("eventDateLabel", e.dateLabel||"SCHOOL FESTIVAL");
    const labels={opening:"OPENING / COUNTDOWN",program:"PROGRAM / NEXT STAGE",standby:"STANDBY / PLEASE WAIT"};
    setText("modeLabel", labels[state.mode]||labels.opening);
    renderPrograms();
    const news=(state.news||[]).filter(n=>n.enabled&&n.text).map(n=>n.text); setText("newsTrack", news.length?news.join("　　✦　　"):"KS Festivalへようこそ！");
    applyBackground(state.background||{});
    const slideshow = state.slideshow || defaults.slideshow;
    const mainUrls = slideshow.mainImages ?? slideshow.main ?? slideshow.images;
    const logoUrls = slideshow.logoImages ?? slideshow.logo ?? slideshow.brandImages;
    console.debug("KS Festival slideshow data:", { mainImages: mainUrls, logoImages: logoUrls, interval: slideshow.interval });
    setSlideshow("main", mainUrls, slideshow.interval);
    setSlideshow("logo", logoUrls, slideshow.interval);
    updateClock();
  }
  function setState(next) { state=mergeState(next||{}); render(); }
  window.addEventListener("storage",e=>{ if(e.key===KEY) setState(readLocalState()); });
  window.addEventListener("ksfestival:update",()=>setState(readLocalState()));
  // OBS Browser Source and the admin page are separate browser contexts.
  // Therefore the broadcast display must subscribe directly to Firebase, not localStorage.
  if(window.KSFirebase&&typeof window.KSFirebase.initialize==="function") {
    window.KSFirebase.initialize().then(()=>{
      firebaseUnsubscribe=window.KSFirebase.subscribeState(remote=>{ if(remote) setState(remote); else setState(readLocalState()); },err=>console.error("KS Festival display Firebase sync error:",err));
    }).catch(err=>{ console.error("KS Festival display Firebase initialization error:",err); setState(readLocalState()); });
  } else { console.error("KS Festival Firebase adapter is missing."); setState(readLocalState()); }
  setState(readLocalState());
  setInterval(updateClock,1000);
})();
