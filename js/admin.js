(() => {
  "use strict";
  const KEY = "ksFestivalStateV1";
  const defaults = {
    mode: "opening",
    event: { title: "CULTURE FESTIVAL", school: "KYOTO SHOUEI HIGH SCHOOL", dateLabel: "2027 — SCHOOL FESTIVAL", countdownTarget: "", standbyTitle: "COMING UP NEXT" },
    programs: [{ id: "sample-1", title: "軽音楽部 LIVE", group: "軽音楽部", time: "10:30", description: "最高のステージをお楽しみください。", detail: "出演：軽音楽部メンバー" }, { id: "sample-2", title: "ダンスパフォーマンス", group: "ダンス部", time: "11:15", description: "エネルギッシュなパフォーマンスをお届けします。", detail: "出演：ダンス部メンバー" }],
    news: [{ id: "sample-news", text: "KS Festivalへようこそ！本日はご来場ありがとうございます。", enabled: true }],
    background: { type: "gradient", url: "", overlay: 20 },
    slideshow: { mainImages: [], logoImages: [], interval: 8 },
    ribbonSettings: { cycleDuration: 56 }
  };
  const $ = id => document.getElementById(id);
  let state = structuredClone(defaults);
  let unsubscribeState = null;
  let toastTimer;
  function save(message = "保存しました") {
    if (!window.KSFirebase || !window.KSFirebase.currentUser()) {
      toast("管理者ログインが必要です");
      return;
    }
    window.KSFirebase.saveState(state)
      .then(() => toast(message))
      .catch(error => {
        console.error("Firebase save failed:", error);
        toast(`保存できませんでした: ${window.KSFirebase.errorMessage(error)}`);
      });
  }
  function toast(message) { const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2300); }
  function escapeHtml(v) { return String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function switchTab(name) {
    document.querySelectorAll(".tab-panel").forEach(p=>p.classList.toggle("active",p.id===`tab-${name}`));
    document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
    const titles={dashboard:"ダッシュボード",programs:"プログラム管理",news:"NEWS管理",appearance:"背景・デザイン"};
    $("pageTitle").textContent=titles[name]||"ダッシュボード";
  }
  document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
  document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.goto)));
  document.querySelectorAll(".mode-option").forEach(b=>b.addEventListener("click",()=>{state.mode=b.dataset.mode;save("表示モードを変更しました");}));
  function render() {
    $("statMode").textContent=(state.mode||"opening").toUpperCase();
    $("statPrograms").textContent=state.programs.length;
    $("statNews").textContent=state.news.filter(n=>n.enabled).length;
    document.querySelectorAll(".mode-option").forEach(b=>b.classList.toggle("selected",b.dataset.mode===state.mode));
    $("eventTitleInput").value=state.event.title||"";
    $("schoolNameInput").value=state.event.school||"";
    $("eventDateInput").value=state.event.dateLabel||"";
    $("countdownTargetInput").value=state.event.countdownTarget||"";
    $("standbyTitleInput").value=state.event.standbyTitle||"";
    $("backgroundType").value=state.background.type||"gradient";
    $("backgroundUrl").value=state.background.url||"";
    $("overlayOpacity").value=state.background.overlay??20;
    $("overlayValue").textContent=`${$("overlayOpacity").value}%`;
    const slides = state.slideshow || defaults.slideshow;
    $("mainSlideshowUrls").value = (slides.mainImages || []).join("\n");
    $("logoSlideshowUrls").value = (slides.logoImages || []).join("\n");
    $("slideshowInterval").value = Math.min(60, Math.max(2, Number(slides.interval) || 8));
    $("slideshowIntervalValue").textContent = `${$("slideshowInterval").value}秒`;
    const ribbonDuration = Math.min(120, Math.max(15, Number(state.ribbonSettings?.cycleDuration) || 56));
    $("ribbonCycleDuration").value = ribbonDuration;
    $("ribbonCycleDurationValue").textContent = `${ribbonDuration}秒`;
    renderPrograms(); renderNews();
  }
  function renderPrograms() {
    const list=$("programList"); list.innerHTML="";
    $("programCountLabel").textContent=`${state.programs.length} ITEMS`;
    $("programEmpty").style.display=state.programs.length?"none":"block";
    state.programs.forEach(p=>{
      const row=document.createElement("div"); row.className="program-row";
      row.innerHTML=`<div class="row-time">${escapeHtml(p.time||"--:--")}</div><div class="row-content"><b>${escapeHtml(p.title)}</b><small>${escapeHtml(p.group||"担当未設定")}　${escapeHtml(p.description||"")} ${p.detail ? "｜ " + escapeHtml(p.detail) : ""}</small></div><div class="row-actions"><button class="text-button" data-edit="${escapeHtml(p.id)}">編集</button><button class="text-button delete" data-delete="${escapeHtml(p.id)}">削除</button></div>`;
      list.appendChild(row);
    });
    list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>openProgram(b.dataset.edit)));
    list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>{if(confirm("このプログラムを削除しますか？")){state.programs=state.programs.filter(p=>p.id!==b.dataset.delete);save("プログラムを削除しました");}}));
  }
  function renderNews() {
    const list=$("newsList"); list.innerHTML=""; $("newsEmpty").style.display=state.news.length?"none":"block";
    state.news.forEach(n=>{
      const row=document.createElement("div"); row.className="news-row";
      row.innerHTML=`<input class="news-toggle" type="checkbox" ${n.enabled?"checked":""} aria-label="表示切替"><div class="row-content"><b>${escapeHtml(n.text)}</b><small>${n.enabled?"DISPLAY ON":"DISPLAY OFF"}</small></div><div class="row-actions"><button class="text-button" data-edit-news="${escapeHtml(n.id)}">編集</button><button class="text-button delete" data-delete-news="${escapeHtml(n.id)}">削除</button></div>`;
      row.querySelector("input").addEventListener("change",e=>{n.enabled=e.target.checked;save("NEWSの表示設定を変更しました");});
      list.appendChild(row);
    });
    list.querySelectorAll("[data-edit-news]").forEach(b=>b.addEventListener("click",()=>openNews(b.dataset.editNews)));
    list.querySelectorAll("[data-delete-news]").forEach(b=>b.addEventListener("click",()=>{if(confirm("このNEWSを削除しますか？")){state.news=state.news.filter(n=>n.id!==b.dataset.deleteNews);save("NEWSを削除しました");}}));
  }
  function openProgram(id) {
    const p=state.programs.find(x=>x.id===id);
    $("programForm").reset(); $("programId").value=p?.id||"";
    $("programTitleInput").value=p?.title||""; $("programGroupInput").value=p?.group||"";
    $("programTimeInput").value=p?.time||""; $("programDescriptionInput").value=p?.description||""; $("programDetailInput").value=p?.detail||"";
    $("programDialogTitle").textContent=p?"プログラムを編集":"プログラムを追加";
    $("programDialog").showModal();
  }
  function openNews(id) {
    const n=state.news.find(x=>x.id===id);
    $("newsForm").reset(); $("newsId").value=n?.id||""; $("newsTextInput").value=n?.text||"";
    $("newsEnabledInput").checked=n?n.enabled:true; $("newsDialogTitle").textContent=n?"NEWSを編集":"NEWSを追加";
    $("newsDialog").showModal();
  }
  $("ribbonCycleDuration").addEventListener("input",()=>{ $("ribbonCycleDurationValue").textContent = `${$("ribbonCycleDuration").value}秒`; });
  $("saveRibbonSettingsButton").addEventListener("click",()=>{
    state.ribbonSettings = { ...(state.ribbonSettings || {}), cycleDuration: Math.min(120, Math.max(15, Number($("ribbonCycleDuration").value) || 56)) };
    save("PROGRAM LINEUPの表示設定を保存しました");
  });
  $("addProgramButton").addEventListener("click",()=>openProgram(""));
  $("saveProgramButton").addEventListener("click",e=>{
    e.preventDefault(); const title=$("programTitleInput").value.trim(); if(!title){$("programTitleInput").focus();return;}
    const id=$("programId").value||`program-${Date.now()}`;
    const item={id,title,group:$("programGroupInput").value.trim(),time:$("programTimeInput").value,description:$("programDescriptionInput").value.trim(),detail:$("programDetailInput").value.trim()};
    const i=state.programs.findIndex(p=>p.id===id); if(i>=0)state.programs[i]=item;else state.programs.push(item);
    $("programDialog").close();save("プログラムを保存しました");
  });
  $("addNewsButton").addEventListener("click",()=>openNews(""));
  $("saveNewsButton").addEventListener("click",e=>{
    e.preventDefault(); const text=$("newsTextInput").value.trim(); if(!text){$("newsTextInput").focus();return;}
    const id=$("newsId").value||`news-${Date.now()}`; const item={id,text,enabled:$("newsEnabledInput").checked};
    const i=state.news.findIndex(n=>n.id===id);if(i>=0)state.news[i]=item;else state.news.push(item);
    $("newsDialog").close();save("NEWSを保存しました");
  });
  $("saveEventButton").addEventListener("click",()=>{
    state.event={title:$("eventTitleInput").value.trim(),school:$("schoolNameInput").value.trim(),dateLabel:$("eventDateInput").value.trim(),countdownTarget:$("countdownTargetInput").value,standbyTitle:$("standbyTitleInput").value.trim()};
    save("イベント情報を保存しました");
  });
  $("overlayOpacity").addEventListener("input",()=> $("overlayValue").textContent=`${$("overlayOpacity").value}%`);
  $("saveBackgroundButton").addEventListener("click",()=>{
    state.background={type:$("backgroundType").value,url:$("backgroundUrl").value.trim(),overlay:Number($("overlayOpacity").value)};
    save("背景設定を保存しました");
  });
  $("slideshowInterval").addEventListener("input", () => { $("slideshowIntervalValue").textContent = `${$("slideshowInterval").value}秒`; });
  $("saveSlideshowButton").addEventListener("click", () => {
    const parseUrls = value => value.split(/\r?\n/).map(url => url.trim()).filter(Boolean).filter(url => {
      try { const parsed = new URL(url); return parsed.protocol === "https:" || parsed.protocol === "http:"; }
      catch (_) { return false; }
    });
    const mainImages = parseUrls($("mainSlideshowUrls").value);
    const logoImages = parseUrls($("logoSlideshowUrls").value);
    state.slideshow = { mainImages, logoImages, interval: Number($("slideshowInterval").value) || 8 };
    save("画像スライドショー設定を保存しました");
  });
  function setConnectionMessage(message) { $("connectionMessage").textContent = message; }
  function showLogin(show) {
    $("authGate").hidden = !show;
    $("logoutButton").hidden = show;
  }
  // 表示上の管理者IDをFirebase Authentication用メールアドレスへ変換する。
  // Firebase Consoleには、このメールアドレスでユーザーを1件作成してください。
  const ADMIN_LOGIN_ID = "ksadmin";
  const ADMIN_AUTH_EMAIL = "ksadmin@ks-festival.firebaseapp.com";

  $("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    $("authError").textContent = "";
    $("loginButton").disabled = true;
    const enteredId = $("loginId").value.trim().toLowerCase();
    if (enteredId !== ADMIN_LOGIN_ID) {
      $("authError").textContent = "管理者IDまたはパスワードが正しくありません。";
      $("loginButton").disabled = false;
      return;
    }
    try {
      await window.KSFirebase.signIn(ADMIN_AUTH_EMAIL, $("loginPassword").value);
      $("loginPassword").value = "";
    } catch (error) {
      $("authError").textContent = window.KSFirebase.errorMessage(error);
    } finally { $("loginButton").disabled = false; }
  });
  $("logoutButton").addEventListener("click", async () => {
    if (unsubscribeState) { unsubscribeState(); unsubscribeState = null; }
    await window.KSFirebase.signOut();
  });
  window.KSFirebase.initialize().then(() => {
    setConnectionMessage("Firebaseに接続しました。管理者ログインを待っています。");
    window.KSFirebase.onAuthChanged(async user => {
      if (!user) {
        if (unsubscribeState) { unsubscribeState(); unsubscribeState = null; }
        showLogin(true);
        setConnectionMessage("未ログイン：管理者アカウントでログインしてください。");
        return;
      }
      showLogin(false);
      setConnectionMessage(`接続中：${user.email || "管理者"}`);
      if (unsubscribeState) unsubscribeState();
      unsubscribeState = window.KSFirebase.subscribeState(async remoteState => {
        if (remoteState) {
          state = window.KSFirebase.mergeDefaults(defaults, remoteState);
          render();
          setConnectionMessage("Firebase同期中 · 最新データを受信しました");
        } else {
          state = structuredClone(defaults);
          try { await window.KSFirebase.saveState(state); }
          catch (error) { setConnectionMessage(`初期データ保存エラー：${window.KSFirebase.errorMessage(error)}`); }
          render();
        }
      }, error => setConnectionMessage(`同期エラー：${window.KSFirebase.errorMessage(error)}`));
    });
  }).catch(error => {
    console.error(error);
    showLogin(true);
    setConnectionMessage(`Firebase初期化エラー：${window.KSFirebase.errorMessage(error)}`);
    $("authError").textContent = window.KSFirebase.errorMessage(error);
  });
})();