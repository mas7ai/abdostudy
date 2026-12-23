(function(){
  const DB_NAME = 'qaimatiDB';
  const DB_VERSION = 2;
  let dbPromise = null;

  function openDB(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if(!db.objectStoreNames.contains('tasks')) db.createObjectStore('tasks', { keyPath:'id' });
        if(!db.objectStoreNames.contains('archive')) db.createObjectStore('archive', { keyPath:'id' });
        if(!db.objectStoreNames.contains('audio')) db.createObjectStore('audio', { keyPath:'id' });
        if(!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath:'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function idbGetAll(store){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const r = tx.objectStore(store).getAll();
      r.onsuccess = () => resolve(r.result || []);
      r.onerror = () => reject(r.error);
    });
  }
  async function idbGet(store, id){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const r = tx.objectStore(store).get(id);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function idbPut(store, value){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  async function idbDelete(store, id){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  async function idbClear(store){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  function persistTask(t){ t.updatedAt = Date.now(); idbPut('tasks', t).catch(console.error); }
  function removeTaskFromDB(id){ idbDelete('tasks', id).catch(console.error); }
  function persistArchiveItem(a){ a.updatedAt = Date.now(); idbPut('archive', a).catch(console.error); }
  function removeArchiveFromDB(id){ idbDelete('archive', id).catch(console.error); }
  function removeAudioFromDB(id){ idbDelete('audio', id).catch(console.error); }

  function blobToBase64(blob){
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  async function base64ToBlob(dataUrl){
    const arr = String(dataUrl).split(',');
    if(arr.length < 2 || !arr[1]) throw new Error('bad audio data');
    const m = arr[0].match(/:(.*?);/);
    const mime = (m && /^(audio|video)\//.test(m[1])) ? m[1] : 'audio/webm';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while(n--){
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], {type: mime});
  }

  const ICONS = {
    lessons: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5c2-1 4.5-1 6.5 0v13c-2-1-4.5-1-6.5 0z"/><path d="M20 5.5c-2-1-4.5-1-6.5 0v13c2-1 4.5-1 6.5 0z"/></svg>',
    tasks: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="3.5" width="15" height="17" rx="2.2"/><path d="M8.3 11l2 2 4-4.4"/><path d="M8.3 16.2h6"/></svg>'
  };
  const CATEGORIES = [
    { id:'lessons', label:{ar:'دروس',en:'Lessons',ja:'じゅぎょう'}, icon: ICONS.lessons, emptyTitle:{ar:'لا دروس بعد',en:'No lessons yet',ja:'じゅぎょうがまだありません'}, emptyHint:{ar:'أضف محاضرة أو مادة تبي تذاكرها',en:'Add a lecture or subject to study',ja:'べんきょうしたいものをついかしてください'} },
    { id:'tasks', label:{ar:'مهمات',en:'Tasks',ja:'タスク'}, icon: ICONS.tasks, emptyTitle:{ar:'لا مهمات بعد',en:'No tasks yet',ja:'タスクがまだありません'}, emptyHint:{ar:'أضف أول مهمة من الأعلى',en:'Add your first task above',ja:'うえからさいしょのタスクをついかしてください'} }
  ];
  const SUBJECTS = [
    { id:'natural', label:{ar:'علوم طبيعية',en:'Natural Sciences',ja:'しぜんかがく'} }, { id:'physical', label:{ar:'علوم فيزيائية',en:'Physical Sciences',ja:'ぶつり'} }, { id:'math', label:{ar:'رياضيات',en:'Mathematics',ja:'すうがく'} },
    { id:'arabic', label:{ar:'لغة عربية',en:'Arabic',ja:'アラビアご'} }, { id:'french', label:{ar:'لغة فرنسية',en:'French',ja:'フランスご'} }, { id:'english', label:{ar:'لغة إنجليزية',en:'English',ja:'えいご'} }, { id:'japanese', label:{ar:'لغة يابانية',en:'Japanese',ja:'にほんご'} },
    { id:'islamic', label:{ar:'علوم إسلامية',en:'Islamic Studies',ja:'イスラーム'} }, { id:'history_geo', label:{ar:'تاريخ وجغرافيا',en:'History & Geography',ja:'れきし・ちり'} }, { id:'philosophy', label:{ar:'فلسفة',en:'Philosophy',ja:'てつがく'} }
  ];
  const TERMS = [
    { id:'t1', label:{ar:'الفصل الأول',en:'First Term',ja:'1がっき'}, short:{ar:'ف١',en:'T1',ja:'T1'} }, { id:'t2', label:{ar:'الفصل الثاني',en:'Second Term',ja:'2がっき'}, short:{ar:'ف٢',en:'T2',ja:'T2'} }, { id:'t3', label:{ar:'الفصل الثالث',en:'Third Term',ja:'3がっき'}, short:{ar:'ف٣',en:'T3',ja:'T3'} }
  ];
  const recordingSupported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

  const UI = {
    ar: {
      appTitle:'قائمتي', subtitle:'دروسك ومهامك في مكان واحد',
      addPlaceholder:'أضف جديد…', addAria:'أضف مهمة أو درس جديد', dateAria:'تاريخ الاستحقاق (اختياري)', addBtn:'إضافة', searchPlaceholder:'بحث بكل مهامك…',
      pendingCount:n => n + (n===1 ? ' مهمة متبقية' : ' مهام متبقية'),
      dueToday:'اليوم', dueTomorrow:'غداً', dueOverdue:n => n===1 ? 'متأخرة يوم' : `متأخرة ${n} أيام`, noSearchResults:'ما فيه نتائج',
      all:'الكل',
      detailBtn:'تفاصيل', detailAria:'تفاصيل الدرس: ملاحظة، روابط، تسجيل صوتي', deleteAria:'حذف',
      storageNote:'📍 مهامك تُحفظ محلياً داخل هذا المتصفح والجهاز، وتتزامن مع أجهزتك الثانية فقط لو سجّلت دخول بجوجل تحت.',
      exportBtn:'تصدير نسخة احتياطية', importBtn:'استيراد',
      archiveTitle:'الأرشيف', archiveEmptyTitle:'لا شي هنا بعد', archiveEmptyHint:'أول مهمة تخلصها بتظهر هنا',
      archiveDeleteConfirm:'حذف هذا العنصر نهائياً من الأرشيف؟ هذا الإجراء لا يمكن التراجع عنه.',
      lifetimeZero:'ما أنجزت أي مهمة بعد', lifetimeOne:'أنجزت مهمة واحدة', lifetimeTwo:'أنجزت مهمتين',
      lifetimeFew:n=>`أنجزت ${n} مهام`, lifetimeMany:n=>`أنجزت ${n} مهمة`,
      subjectEmptyLesson:s=>`لا مهام في ${s}`, subjectEmptyHint:'أضف أول مهمة لهذه المادة من الأعلى',
      detailTitle:'تفاصيل الدرس', noteLabel:'ملاحظة', notePlaceholder:'اكتب أي تفاصيل عن الدرس…',
      linksLabel:'روابط أخرى (مصادر، صور، مستندات)', linkNamePlaceholder:'اسم الرابط (مثلاً: ملخص الدرس)', linkAddBtn:'إضافة', linksEmpty:'ما فيه روابط مضافة بعد',
      audioLabel:'تسجيلات صوتية', recordBtn:'🎙 تسجيل', recordStopBtn:'⏹ إيقاف', recordingUnsupported:'التسجيل الصوتي غير مدعوم في هذا المتصفح', audioEmpty:'ما فيه تسجيلات بعد',
      videoLinksLabel:'مقاطع فيديو (يوتيوب، درايف، أي رابط)', videoLinkNamePlaceholder:'اسم المقطع (مثلاً: شرح الدرس)', videoLinkAddBtn:'إضافة', videoLinksEmpty:'ما فيه مقاطع مضافة بعد',
      toastArchived:'✓ انتقلت للأرشيف', milestoneToast:n => `🎉 ${n} مهمة! إنجاز رائع`,
      micDenied:'ما قدرت أوصل للمايك — تأكد إنك عطيت إذن الوصول للمايكروفون من إعدادات المتصفح',
      recordFailed:'تعذّر التسجيل أو حفظه، جرّب مرة ثانية',
      importSuccess:'تم استيراد البيانات بنجاح', importFail:'تعذر قراءة الملف، تأكد إنه نسخة احتياطية صحيحة',
      syncNotConfigured:'مزامنة قوقل غير مُفعّلة بعد — شوف قسم "مزامنة قوقل" بملف اقرأني.md لتفعيلها.',
      syncSignedInStatus:'🔄 متزامن', syncSignOut:'تسجيل خروج', syncSignIn:'تسجيل الدخول بجوجل للمزامنة بين الأجهزة',
      syncPopupBlocked:'المتصفح منع النافذة المنبثقة — اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مرة ثانية', syncFailed:'تعذر تسجيل الدخول، حاول مرة ثانية', syncTooLarge:'حجم بياناتك كبير على المزامنة (حد جوجل 1 ميغابايت) فتوقفت المزامنة مؤقتاً. بياناتك على جهازك سليمة — صدّر نسخة احتياطية واحذف بعض العناصر القديمة.',
      langToggleAria:'English', locale:'ar'
    },
    en: {
      appTitle:'My List', subtitle:'Your lessons and tasks in one place',
      addPlaceholder:'Add new…', addAria:'Add a new task or lesson', dateAria:'Due date (optional)', addBtn:'Add', searchPlaceholder:'Search all your tasks…',
      pendingCount:n => n + (n===1 ? ' task left' : ' tasks left'),
      dueToday:'Today', dueTomorrow:'Tomorrow', dueOverdue:n => n===1 ? 'Overdue by 1 day' : `Overdue by ${n} days`, noSearchResults:'No results',
      all:'All',
      detailBtn:'Details', detailAria:'Lesson details: note, links, voice recording', deleteAria:'Delete',
      storageNote:'📍 Your tasks are saved locally on this browser and device, and only sync to your other devices if you sign in with Google below.',
      exportBtn:'Export backup', importBtn:'Import',
      archiveTitle:'Archive', archiveEmptyTitle:'Nothing here yet', archiveEmptyHint:'The first task you complete will show up here',
      archiveDeleteConfirm:'Permanently delete this from the archive? This cannot be undone.',
      lifetimeZero:"You haven't completed any tasks yet", lifetimeOne:'You completed 1 task', lifetimeTwo:'You completed 2 tasks',
      lifetimeFew:n=>`You completed ${n} tasks`, lifetimeMany:n=>`You completed ${n} tasks`,
      subjectEmptyLesson:s=>`No tasks in ${s}`, subjectEmptyHint:'Add the first task for this subject above',
      detailTitle:'Lesson Details', noteLabel:'Note', notePlaceholder:'Write any details about the lesson…',
      linksLabel:'Other links (resources, images, documents)', linkNamePlaceholder:'Link name (e.g. lesson summary)', linkAddBtn:'Add', linksEmpty:'No links added yet',
      audioLabel:'Voice recordings', recordBtn:'🎙 Record', recordStopBtn:'⏹ Stop', recordingUnsupported:'Voice recording is not supported in this browser', audioEmpty:'No recordings yet',
      videoLinksLabel:'Video clips (YouTube, Drive, any link)', videoLinkNamePlaceholder:'Clip name (e.g. lesson explainer)', videoLinkAddBtn:'Add', videoLinksEmpty:'No clips added yet',
      toastArchived:'✓ Moved to archive', milestoneToast:n => `🎉 ${n} tasks done! Amazing work`,
      micDenied:"Couldn't access the microphone — make sure you've allowed microphone access in your browser settings",
      recordFailed:'Recording failed or could not be saved, please try again',
      importSuccess:'Data imported successfully', importFail:"Couldn't read the file — make sure it's a valid backup",
      syncNotConfigured:'Google sync is not activated yet — see the "Google sync" section in اقرأني.md to enable it.',
      syncSignedInStatus:'🔄 Synced', syncSignOut:'Sign out', syncSignIn:'Sign in with Google to sync across devices',
      syncPopupBlocked:'Your browser blocked the pop-up — allow pop-ups for this site and try again', syncFailed:'Sign-in failed, please try again', syncTooLarge:'Your data is too large to sync (Google limit is 1 MB), so sync is paused. Your data on this device is safe — export a backup and delete some old items.',
      langToggleAria:'العربية', locale:'en'
    },
    ja: {
      appTitle:'マイリスト', subtitle:'がっこうのじゅぎょうとタスクをいっしょに',
      addPlaceholder:'あたらしくついか…', addAria:'あたらしいタスクとじゅぎょうをついか', dateAria:'ひ（えらべます）', addBtn:'ついか', searchPlaceholder:'すべてのタスクをさがす…',
      pendingCount:n => 'のこり' + n + 'こ',
      dueToday:'きょう', dueTomorrow:'あした', dueOverdue:n => n + 'にちおくれ', noSearchResults:'みつかりません',
      all:'すべて',
      detailBtn:'くわしく', detailAria:'じゅぎょうのくわしいこと：メモ、リンク、ろくおん', deleteAria:'けす',
      storageNote:'タスクはこのブラウザにほぞんされます。Googleでログインすると、ほかのコンピューターともおなじになります。',
      exportBtn:'バックアップをだす', importBtn:'よみこむ',
      archiveTitle:'おわったもの', archiveEmptyTitle:'まだなにもありません', archiveEmptyHint:'はじめておわったタスクがここにでます',
      archiveDeleteConfirm:'おわったものからこれをぜんぶけしますか？もとにもどせません。',
      lifetimeZero:'まだおわったタスクはありません', lifetimeOne:'1このタスクをおわりました', lifetimeTwo:'2このタスクをおわりました',
      lifetimeFew:n=>n+'このタスクをおわりました', lifetimeMany:n=>n+'このタスクをおわりました',
      subjectEmptyLesson:s=>s+'のタスクはまだありません', subjectEmptyHint:'うえからこのじゅぎょうのはじめてのタスクをついかしてください',
      detailTitle:'じゅぎょうのくわしいこと', noteLabel:'メモ', notePlaceholder:'じゅぎょうについてかいてください…',
      linksLabel:'ほかのリンク', linkNamePlaceholder:'リンクのなまえ（れい：じゅぎょうまとめ）', linkAddBtn:'ついか', linksEmpty:'まだリンクがついかされていません',
      audioLabel:'おとのろくおん', recordBtn:'🎙 ろくおん', recordStopBtn:'⏹ とめる', recordingUnsupported:'このブラウザではおとのろくおんはできません', audioEmpty:'まだろくおんがありません',
      videoLinksLabel:'どうが（YouTube、Drive、ほか）', videoLinkNamePlaceholder:'どうがのなまえ（れい：じゅぎょうのせつめい）', videoLinkAddBtn:'ついか', videoLinksEmpty:'まだどうががついかされていません',
      toastArchived:'✓ おわったものにいどうしました', milestoneToast:n => '🎉 '+n+'こ！おつかれさま',
      micDenied:'マイクをつかえませんでした — ブラウザのせっていでマイクをゆるしてください',
      recordFailed:'ろくおんできなかったか、ほぞんできませんでした。もういちどためしてください',
      importSuccess:'データをよみこみました', importFail:'ファイルをよめませんでした。ただしいファイルかたしかめてください',
      syncNotConfigured:'Googleとのどうきはまだできていません — やりかたは اقرأني.md をみてください。',
      syncSignedInStatus:'🔄 どうきずみ', syncSignOut:'ログアウト', syncSignIn:'Googleでログインしてコンピューターかんをどうき',
      syncPopupBlocked:'ブラウザがポップアップをとめました — このサイトのポップアップをゆるして、もういちどためしてください', syncFailed:'ログインできませんでした。もういちどためしてください', syncTooLarge:'データがおおきすぎてどうきできません（1MBまで）。このたんまつのデータはぶじです。バックアップをとって、ふるいデータをけしてください。',
      langToggleAria:'', locale:'ja'
    }
  };
  const LANG_ORDER = ['ar','en','ja'];
  let currentLang = localStorage.getItem('qaimati.lang') || 'ar';
  if(LANG_ORDER.indexOf(currentLang) === -1) currentLang = 'ar';
  function tr(key, ...args){
    const val = UI[currentLang][key];
    return typeof val === 'function' ? val(...args) : val;
  }
  function bi(labelObj){ return labelObj[currentLang] || labelObj.ar; }

  let tasks = [];
  let archive = [];
  let activeTab = 'tasks';
  let searchQuery = '';
  let formCat = 'tasks';
  let formSubject = SUBJECTS[0].id;
  let formTerm = 't1';
  let lessonFilter = 'all';
  let archiveFilter = 'all';
  let detailTarget = null; // { id, source: 'tasks' | 'archive' }

  // media recording state
  let mediaRecorder = null, mediaStream = null, recordedChunks = [], recordTimerInterval = null, recordSeconds = 0;

  const counter = document.getElementById('counter');
  const archiveCountEl = document.getElementById('archive-count');
  const tabsEl = document.getElementById('tabs');
  const searchInput = document.getElementById('search-input');
  const pillsEl = document.getElementById('cat-pills');
  const lessonExtraEl = document.getElementById('lesson-extra');
  const subjectSelect = document.getElementById('subject-select');
  const termPillsEl = document.getElementById('term-pills');
  const boardEl = document.getElementById('board');
  const form = document.getElementById('add-form');
  const input = document.getElementById('task-input');
  const dateInput = document.getElementById('task-date');
  const toastEl = document.getElementById('toast');
  const syncSectionEl = document.getElementById('sync-section');
  const langToggleBtn = document.getElementById('lang-toggle-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');

  const archiveModal = document.getElementById('archive-modal');
  const archiveCloseBtn = document.getElementById('archive-close');
  const archiveBtn = document.getElementById('archive-btn');
  const archiveStatsEl = document.getElementById('archive-stats');
  const archiveFiltersEl = document.getElementById('archive-filters');
  const archiveListEl = document.getElementById('archive-list');
  const lifetimeLineEl = document.getElementById('lifetime-line');

  const detailModal = document.getElementById('detail-modal');
  const detailCloseBtn = document.getElementById('detail-close');
  const detailSubEl = document.getElementById('detail-sub');
  const detailNoteEl = document.getElementById('detail-note');
  const linkInput = document.getElementById('link-input');
  const linkNameInput = document.getElementById('link-name-input');
  const linkAddBtn = document.getElementById('link-add-btn');
  const linksListEl = document.getElementById('links-list');
  const recordBtn = document.getElementById('record-btn');
  const recordTimerEl = document.getElementById('record-timer');
  const audioControlsEl = document.getElementById('audio-controls');
  const audioListEl = document.getElementById('audio-list');
  const videoLinkNameInput = document.getElementById('video-link-name-input');
  const videoLinkInput = document.getElementById('video-link-input');
  const videoLinkAddBtn = document.getElementById('video-link-add-btn');
  const videoLinksListEl = document.getElementById('video-links-list');

  function catOf(t){ return t.cat || 'tasks'; }
  function findCat(id){ return CATEGORIES.find(c => c.id === id); }
  function findSubject(id){ return SUBJECTS.find(s => s.id === id); }
  function findTerm(id){ return TERMS.find(t => t.id === id); }
  function escapeHtml(str){ const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }
  function setText(el, value){
    const str = String(value);
    if(el.textContent === str) return;
    el.textContent = str;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }
  function escapeAttr(str){ return escapeHtml(str).replace(/"/g, '&quot;'); }

  function safeUrl(u){
    try{
      const x = new URL(u, location.href);
      return /^https?:$/.test(x.protocol) ? x.href : '';
    }catch(e){
      return '';
    }
  }

  function fmtDate(d){
    if(!d) return "";
    const dt = new Date(d + "T00:00:00");
    if(isNaN(dt)) return "";
    return dt.toLocaleDateString(currentLang === 'ar' ? 'ar' : currentLang, { day:'numeric', month:'short' });
  }
  function dueInfo(d){
    if(!d) return null;
    const due = new Date(d + "T00:00:00");
    if(isNaN(due)) return null;
    const today = new Date(); today.setHours(0,0,0,0);
    const diffDays = Math.round((due - today) / 86400000);
    if(diffDays === 0) return { text: tr('dueToday'), cls:'due-today' };
    if(diffDays === 1) return { text: tr('dueTomorrow'), cls:'due-soon' };
    if(diffDays < 0) return { text: tr('dueOverdue', Math.abs(diffDays)), cls:'due-overdue' };
    if(diffDays <= 3) return { text: fmtDate(d), cls:'due-soon' };
    return { text: fmtDate(d), cls:'' };
  }
  function sortTasks(list){
    return list.slice().sort((a,b) => {
      const da = a.due ? new Date(a.due+"T00:00:00").getTime() : null;
      const db = b.due ? new Date(b.due+"T00:00:00").getTime() : null;
      if(da === null && db === null) return (b.createdAt||0) - (a.createdAt||0);
      if(da === null) return 1;
      if(db === null) return -1;
      return da - db;
    });
  }
  function fmtArchiveDate(iso){
    if(!iso) return "";
    const dt = new Date(iso);
    if(isNaN(dt)) return "";
    return dt.toLocaleDateString(currentLang === 'ar' ? 'ar' : currentLang, { day:'numeric', month:'short', year:'numeric' });
  }
  function taskNoun(n){ if(n === 2) return 'مهمتين'; if(n >= 3 && n <= 10) return 'مهام'; return 'مهمة'; }
  function lifetimeSentence(n){
    if(currentLang === 'en'){
      if(n === 0) return tr('lifetimeZero');
      if(n === 1) return tr('lifetimeOne');
      return tr('lifetimeMany', n);
    }
    if(n === 0) return tr('lifetimeZero');
    if(n === 1) return tr('lifetimeOne');
    if(n === 2) return tr('lifetimeTwo');
    if(n >= 3 && n <= 10) return tr('lifetimeFew', n);
    return tr('lifetimeMany', n);
  }
  function showToast(msg, duration){
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => toastEl.classList.remove('show'), duration || 1800);
  }

  function taskRow(t, showCat){
    const isLesson = catOf(t) === 'lessons';
    const hasDetail = isLesson && ((t.note && t.note.trim()) || (t.links && t.links.length) || (t.audioIds && t.audioIds.length) || (t.videoLinks && t.videoLinks.length));
    const catTag = showCat ? (c => `<span class="search-cat-tag">${c.icon}<span>${bi(c.label)}</span></span>`)(findCat(catOf(t))) : '';
    return `
      <li class="task" data-id="${escapeAttr(t.id)}">
        <button type="button" class="stamp-btn" data-action="toggle" aria-label="${escapeAttr(tr('detailAria'))}">
          <svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg>
        </button>
        <div class="task-body">
          ${catTag}
          <span class="task-text">${escapeHtml(t.text)}
            <svg class="strike-svg" viewBox="0 0 200 14" preserveAspectRatio="none"><path d="M2 7 C 40 3, 90 11, 120 6 S 180 9, 198 5" /></svg>
          </span>
          ${t.due ? (di => `<span class="task-due ${di?di.cls:''}">📅 ${di?di.text:fmtDate(t.due)}</span>`)(dueInfo(t.due)) : ""}
        </div>
        ${isLesson ? `<button type="button" class="detail-btn ${hasDetail?'has-content':''}" data-action="detail" aria-label="${escapeAttr(tr('detailAria'))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v5h5"/><path d="M6 3h8l5 5v13H6z"/><path d="M9 13h6M9 17h4"/></svg><span>${tr('detailBtn')}</span></button>` : ''}
        <button type="button" class="del-btn" data-action="delete" aria-label="${escapeAttr(tr('deleteAria'))}">✕</button>
      </li>`;
  }
  function panelHeaderHtml(catId, count){
    const c = findCat(catId);
    return `<div class="panel-header"><span class="icon-badge">${c.icon}</span><h2>${bi(c.label)}</h2><span class="count">${count}</span></div>`;
  }
  function emptyHtml(catId){
    const c = findCat(catId);
    return `<div class="empty"><b>${bi(c.emptyTitle)}</b>${bi(c.emptyHint)}</div>`;
  }
  function subjectChipsHtml(){
    const chips = [{ id:'all', label:{ar:tr('all'),en:tr('all')} }, ...SUBJECTS];
    return `<div class="subject-chips">${chips.map(s => `<button type="button" class="subject-chip ${lessonFilter===s.id?'active':''}" data-subject="${escapeAttr(s.id)}">${bi(s.label)}</button>`).join('')}</div>`;
  }
  function renderLessonsPanel(){
    const items = tasks.filter(t => catOf(t) === 'lessons');
    let html = panelHeaderHtml('lessons', items.length) + subjectChipsHtml();
    if(lessonFilter === 'all'){
      if(items.length === 0){ html += emptyHtml('lessons'); }
      else {
        SUBJECTS.forEach(s => {
          const subItems = items.filter(t => t.subject === s.id);
          if(!subItems.length) return;
          html += `<div class="section-label"><span>${bi(s.label)}</span><span>${subItems.length}</span></div><ul class="tasks">${sortTasks(subItems).map(t => taskRow(t)).join('')}</ul>`;
        });
      }
    } else {
      const subject = findSubject(lessonFilter);
      const subItems = items.filter(t => t.subject === lessonFilter);
      if(subItems.length === 0){
        html += `<div class="empty"><b>${tr('subjectEmptyLesson', bi(subject.label))}</b>${tr('subjectEmptyHint')}</div>`;
      } else {
        TERMS.forEach(term => {
          const termItems = subItems.filter(t => t.term === term.id);
          if(!termItems.length) return;
          html += `<div class="section-label"><span>${bi(term.label)}</span><span>${termItems.length}</span></div><ul class="tasks">${sortTasks(termItems).map(t => taskRow(t)).join('')}</ul>`;
        });
      }
    }
    return html;
  }
  function renderSimplePanel(catId){
    const items = tasks.filter(t => catOf(t) === catId);
    let html = panelHeaderHtml(catId, items.length);
    html += items.length === 0 ? emptyHtml(catId) : `<ul class="tasks">${sortTasks(items).map(t => taskRow(t)).join('')}</ul>`;
    return html;
  }
  function renderSearchResults(){
    const q = searchQuery.toLowerCase();
    const matches = sortTasks(tasks.filter(t => t.text.toLowerCase().includes(q)));
    if(!matches.length) return `<div class="empty"><b>${tr('noSearchResults')}</b></div>`;
    return `<ul class="tasks">${matches.map(t => taskRow(t, true)).join('')}</ul>`;
  }
  function startEditTask(textEl){
    const li = textEl.closest('li.task');
    if(!li) return;
    const id = li.dataset.id;
    const t = tasks.find(x => x.id === id);
    if(!t) return;
    const inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'task-edit-input';
    inputEl.value = t.text;
    inputEl.maxLength = 200;
    textEl.replaceWith(inputEl);
    inputEl.focus();
    inputEl.select();
    let done = false;
    function commit(){
      if(done) return;
      done = true;
      const newText = inputEl.value.trim();
      if(newText && newText !== t.text){
        t.text = newText;
        persistTask(t);
        syncPush();
      }
      render();
    }
    inputEl.addEventListener('blur', commit);
    inputEl.addEventListener('keydown', ev => {
      if(ev.key === 'Enter'){ ev.preventDefault(); inputEl.blur(); }
      if(ev.key === 'Escape'){ done = true; render(); }
    });
  }
  function render(){
    setText(counter, tr('pendingCount', tasks.length));
    setText(archiveCountEl, archive.length);

    tabsEl.innerHTML = CATEGORIES.map(c => {
      const count = tasks.filter(t => catOf(t) === c.id).length;
      return `<button type="button" class="tab-btn ${activeTab===c.id?'active':''}" data-cat="${escapeAttr(c.id)}">${c.icon}<span>${bi(c.label)}</span><span class="tab-count">${count}</span></button>`;
    }).join('');

    pillsEl.innerHTML = CATEGORIES.map(c => `<button type="button" class="cat-pill ${formCat===c.id?'selected':''}" data-cat="${escapeAttr(c.id)}">${c.icon}<span>${bi(c.label)}</span></button>`).join('');

    if(formCat === 'lessons'){
      lessonExtraEl.hidden = false;
      subjectSelect.innerHTML = SUBJECTS.map(s => `<option value="${escapeAttr(s.id)}" ${s.id===formSubject?'selected':''}>${bi(s.label)}</option>`).join('');
      termPillsEl.innerHTML = TERMS.map(t => `<button type="button" class="term-pill ${formTerm===t.id?'selected':''}" data-term="${escapeAttr(t.id)}">${bi(t.short)}</button>`).join('');
    } else {
      lessonExtraEl.hidden = true;
    }

    if(searchQuery){
      tabsEl.style.display = 'none';
      boardEl.style.display = 'block';
      boardEl.innerHTML = `<section class="category-panel active">${renderSearchResults()}</section>`;
    } else {
      tabsEl.style.display = '';
      boardEl.style.display = '';
      boardEl.innerHTML = CATEGORIES.map(c => {
        const inner = c.id === 'lessons' ? renderLessonsPanel() : renderSimplePanel(c.id);
        return `<section class="category-panel ${activeTab===c.id?'active':''}" data-cat="${escapeAttr(c.id)}">${inner}</section>`;
      }).join('');
    }
  }

  tabsEl.addEventListener('click', e => {
    const btn = e.target.closest('.tab-btn'); if(!btn) return;
    activeTab = btn.dataset.cat; formCat = activeTab; render();
  });
  pillsEl.addEventListener('click', e => {
    const btn = e.target.closest('.cat-pill'); if(!btn) return;
    formCat = btn.dataset.cat; render();
  });
  subjectSelect.addEventListener('change', () => { formSubject = subjectSelect.value; });
  lessonExtraEl.addEventListener('click', e => {
    const btn = e.target.closest('.term-pill'); if(!btn) return;
    formTerm = btn.dataset.term; render();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if(!text) return;
    const t = { id: Date.now() + "-" + Math.random().toString(36).slice(2,7), text, due: dateInput.value || null, cat: formCat, createdAt: Date.now() };
    if(formCat === 'lessons'){ t.subject = formSubject; t.term = formTerm; t.note=''; t.links=[]; t.videoLinks=[]; t.audioIds=[]; }
    tasks.unshift(t);
    persistTask(t);
    syncPush();
    input.value = ""; dateInput.value = "";
    render();
    input.focus();
  });

  boardEl.addEventListener('click', e => {
    const chip = e.target.closest('.subject-chip');
    if(chip){ lessonFilter = chip.dataset.subject; render(); return; }

    const detailBtn = e.target.closest('[data-action="detail"]');
    if(detailBtn){
      const li = e.target.closest('li.task');
      openDetail(li.dataset.id, 'tasks');
      return;
    }

    const textEl = e.target.closest('.task-text');
    if(textEl && !e.target.closest('button')){
      startEditTask(textEl);
      return;
    }

    const btn = e.target.closest('button');
    if(!btn) return;
    const li = e.target.closest('li.task');
    if(!li) return;
    const id = li.dataset.id;
    const action = btn.dataset.action;

    if(action === 'toggle'){
      li.classList.add('done');
      btn.disabled = true;
      setTimeout(() => {
        li.classList.add('leaving');
        setTimeout(() => {
          const idx = tasks.findIndex(t => t.id === id);
          if(idx === -1) return;
          const [done] = tasks.splice(idx, 1);
          done.completedAt = new Date().toISOString();
          archive.unshift(done);
          persistArchiveItem(done);
          removeTaskFromDB(id);
          syncPush();
          render();
          const milestones = [10,25,50,100,200,500,1000,2000,5000];
          if(milestones.indexOf(archive.length) !== -1){
            showToast(tr('milestoneToast', archive.length), 3200);
          } else {
            showToast(tr('toastArchived'));
          }
        }, 220);
      }, 380);
    } else if(action === 'delete'){
      const item = tasks.find(t => t.id === id);
      tasks = tasks.filter(t => t.id !== id);
      removeTaskFromDB(id);
      if(item && item.audioIds && item.audioIds.length) item.audioIds.forEach(removeAudioFromDB);
      syncPush();
      render();
    }
  });

  function renderArchiveStats(){
    const counts = { lessons:0, tasks:0 };
    archive.forEach(a => { counts[catOf(a)] = (counts[catOf(a)] || 0) + 1; });
    archiveStatsEl.innerHTML = CATEGORIES.map(c => `<div class="stat-pill"><span class="icon-badge small">${c.icon}</span><b>${counts[c.id]||0}</b><span>${bi(c.label)}</span></div>`).join('');
  }
  function renderArchiveFilters(){
    const chips = [{ id:'all', label:{ar:tr('all'),en:tr('all')}, icon:'' }, ...CATEGORIES];
    archiveFiltersEl.innerHTML = chips.map(c => `<button type="button" class="subject-chip ${archiveFilter===c.id?'active':''}" data-cat="${escapeAttr(c.id)}">${c.icon||''}${bi(c.label)}</button>`).join('');
  }
  function archiveItemRow(a, opts){
    opts = opts || {};
    const c = findCat(catOf(a));
    const subj = a.subject ? findSubject(a.subject) : null;
    const term = a.term ? findTerm(a.term) : null;
    const bits = [];
    if(!opts.hideCat) bits.push(bi(c.label));
    if(subj && !opts.hideSubject) bits.push(bi(subj.label));
    if(term && !opts.hideTerm) bits.push(bi(term.short));
    const dateStr = fmtArchiveDate(a.completedAt);
    if(dateStr) bits.push(dateStr);
    const isLesson = catOf(a) === 'lessons';
    const hasDetail = isLesson && ((a.note && a.note.trim()) || (a.links && a.links.length) || (a.audioIds && a.audioIds.length) || (a.videoLinks && a.videoLinks.length));
    return `
      <div class="archive-item" data-id="${escapeAttr(a.id)}">
        <span class="icon-badge small">${c.icon}</span>
        <div class="a-body">
          <div class="a-text">${escapeHtml(a.text)}</div>
          <div class="a-meta">${bits.join(' · ')}</div>
        </div>
        ${isLesson ? `<button type="button" class="detail-btn ${hasDetail?'has-content':''}" data-action="detail" aria-label="${escapeAttr(tr('detailAria'))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v5h5"/><path d="M6 3h8l5 5v13H6z"/><path d="M9 13h6M9 17h4"/></svg><span>${tr('detailBtn')}</span></button>` : ''}
        <button type="button" class="del-btn" data-action="archive-delete" aria-label="${escapeAttr(tr('deleteAria'))}">✕</button>
      </div>`;
  }
  function renderArchiveList(){
    let items = archive;
    if(archiveFilter !== 'all') items = items.filter(a => catOf(a) === archiveFilter);
    if(items.length === 0){
      archiveListEl.innerHTML = `<div class="empty"><b>${tr('archiveEmptyTitle')}</b>${tr('archiveEmptyHint')}</div>`;
      return;
    }
    if(archiveFilter === 'lessons'){
      let html = '';
      TERMS.forEach(term => {
        const termItems = items.filter(a => a.term === term.id);
        if(!termItems.length) return;
        html += `<div class="term-header"><span>${bi(term.label)}</span><span class="term-count">${termItems.length}</span></div>`;
        SUBJECTS.forEach(s => {
          const subItems = termItems.filter(a => a.subject === s.id);
          if(!subItems.length) return;
          html += `<div class="section-label nested"><span>${bi(s.label)}</span><span>${subItems.length}</span></div>`;
          html += subItems.map(a => archiveItemRow(a, { hideCat:true, hideSubject:true, hideTerm:true })).join('');
        });
      });
      archiveListEl.innerHTML = html;
    } else {
      const hideCat = archiveFilter !== 'all';
      archiveListEl.innerHTML = items.map(a => archiveItemRow(a, { hideCat })).join('');
    }
  }
  function openArchive(){
    archiveModal.hidden = false;
    document.body.style.overflow = 'hidden';
    lifetimeLineEl.textContent = lifetimeSentence(archive.length);
    renderArchiveStats(); renderArchiveFilters(); renderArchiveList();
  }
  function closeArchive(){ archiveModal.hidden = true; document.body.style.overflow = ''; }
  archiveBtn.addEventListener('click', openArchive);
  archiveCloseBtn.addEventListener('click', closeArchive);
  archiveModal.addEventListener('click', e => { if(e.target === archiveModal) closeArchive(); });
  archiveFiltersEl.addEventListener('click', e => {
    const chip = e.target.closest('.subject-chip'); if(!chip) return;
    archiveFilter = chip.dataset.cat; renderArchiveFilters(); renderArchiveList();
  });
  archiveListEl.addEventListener('click', e => {
    const detailBtn = e.target.closest('[data-action="detail"]');
    if(detailBtn){ openDetail(detailBtn.closest('.archive-item').dataset.id, 'archive'); return; }
    const delBtn = e.target.closest('[data-action="archive-delete"]');
    if(!delBtn) return;
    const id = delBtn.closest('.archive-item').dataset.id;
    if(!confirm(tr('archiveDeleteConfirm'))) return;
    const item = archive.find(a => a.id === id);
    archive = archive.filter(a => a.id !== id);
    removeArchiveFromDB(id);
    if(item && item.audioIds && item.audioIds.length) item.audioIds.forEach(removeAudioFromDB);
    syncPush();
    setText(archiveCountEl, archive.length);
    lifetimeLineEl.textContent = lifetimeSentence(archive.length);
    renderArchiveStats(); renderArchiveList();
  });

  function getDetailTask(){
    if(!detailTarget) return null;
    const arr = detailTarget.source === 'archive' ? archive : tasks;
    return arr.find(t => t.id === detailTarget.id);
  }
  function persistDetailTask(t){ detailTarget.source === 'archive' ? persistArchiveItem(t) : persistTask(t); }
  function refreshUnderlyingLists(){ syncPush(); render(); if(!archiveModal.hidden){ renderArchiveStats(); renderArchiveList(); } }

  function hostnameOf(url){
    try{ return new URL(url).hostname.replace(/^www\./,''); }
    catch(e){ return ''; }
  }
  function renderLinksList(t){
    if(!t.links.length){ linksListEl.innerHTML = `<p class="detail-empty">${tr('linksEmpty')}</p>`; return; }
    linksListEl.innerHTML = t.links.map(l => {
      const safe = safeUrl(l.url);
      if (!safe) return '';
      return `
      <div class="link-item" data-id="${escapeAttr(l.id)}">
        <a href="${escapeAttr(safe)}" target="_blank" rel="noopener noreferrer">
          <span class="link-name">${escapeHtml(l.name && l.name.trim() ? l.name.trim() : l.url)}</span>
          <span class="link-host">${escapeHtml(hostnameOf(safe))}</span>
        </a>
        <button type="button" class="del-btn" data-action="remove-link" aria-label="حذف الرابط">✕</button>
      </div>`;
    }).join('');
  }
  let audioUrls = [], audioRenderId = 0;
  function revokeAudioUrls(){
    audioUrls.forEach(u => URL.revokeObjectURL(u));
    audioUrls = [];
  }
  async function renderAudioList(t){
    const myRender = ++audioRenderId;
    revokeAudioUrls();
    if(!t.audioIds.length){ audioListEl.innerHTML = `<p class="detail-empty">${tr('audioEmpty')}</p>`; return; }
    const urls = [];
    const rows = await Promise.all(t.audioIds.map(async (aid) => {
      const rec = await idbGet('audio', aid).catch(() => null);
      if(!rec) return '';
      const url = URL.createObjectURL(rec.blob);
      urls.push(url);
      const dateStr = fmtArchiveDate(new Date(rec.createdAt).toISOString());
      return `
        <div class="audio-item" data-id="${escapeAttr(aid)}">
          <audio controls src="${escapeAttr(url)}"></audio>
          <div class="audio-meta"><span>${dateStr}</span><button type="button" class="del-btn" data-action="remove-audio" aria-label="حذف التسجيل">✕</button></div>
        </div>`;
    }));
    if(myRender !== audioRenderId){ urls.forEach(u => URL.revokeObjectURL(u)); return; }
    audioUrls = urls;
    audioListEl.innerHTML = rows.join('');
  }
  function parseVideoEmbed(url){
    let m;
    m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i);
    if(m) return { type:'youtube', embedUrl: `https://www.youtube.com/embed/${m[1]}` };
    m = url.match(/vimeo\.com\/(?:.*\/)?(\d+)/i);
    if(m) return { type:'vimeo', embedUrl: `https://player.vimeo.com/video/${m[1]}` };
    m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/i);
    if(m) return { type:'drive', embedUrl: `https://drive.google.com/file/d/${m[1]}/preview` };
    return null;
  }
  function videoLinkItemHtml(v){
    const label = v.name && v.name.trim() ? v.name.trim() : v.url;
    const embed = parseVideoEmbed(v.url);
    if(embed){
      return `
        <div class="video-link-item" data-id="${escapeAttr(v.id)}">
          <div class="video-embed-wrap"><iframe src="${escapeAttr(embed.embedUrl)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-presentation"></iframe></div>
          <div class="video-link-meta"><span>${escapeHtml(label)}</span><button type="button" class="del-btn" data-action="remove-video-link" aria-label="${escapeAttr(tr('deleteAria'))}">✕</button></div>
        </div>`;
    }
    const safe = safeUrl(v.url);
    if (!safe) return '';
    return `
      <div class="video-link-item" data-id="${escapeAttr(v.id)}">
        <a class="video-link-plain" href="${escapeAttr(safe)}" target="_blank" rel="noopener noreferrer">🎬 <span>${escapeHtml(label)}</span></a>
        <div class="video-link-meta"><span>${escapeHtml(hostnameOf(safe))}</span><button type="button" class="del-btn" data-action="remove-video-link" aria-label="${escapeAttr(tr('deleteAria'))}">✕</button></div>
      </div>`;
  }
  function renderVideoLinksList(t){
    if(!t.videoLinks || !t.videoLinks.length){ videoLinksListEl.innerHTML = `<p class="detail-empty">${tr('videoLinksEmpty')}</p>`; return; }
    videoLinksListEl.innerHTML = t.videoLinks.map(videoLinkItemHtml).join('');
  }
  async function renderDetailBody(t){
    detailNoteEl.innerHTML = cleanHtml(t.note || '');
    updateEditorStats();
    updateToolbarState();
    renderLinksList(t);
    if(!recordingSupported){
      audioControlsEl.innerHTML = `<p class="detail-empty">${tr('recordingUnsupported')}</p>`;
    }
    await renderAudioList(t);
    renderVideoLinksList(t);
  }
  function openDetail(id, source){
    detailTarget = { id, source };
    const t = getDetailTask();
    if(!t) return;
    if(!t.note) t.note = '';
    if(!t.links) t.links = [];
    if(!t.audioIds) t.audioIds = [];
    if(!t.videoLinks) t.videoLinks = [];
    detailModal.hidden = false;
    document.body.style.overflow = 'hidden';
    const subj = t.subject ? findSubject(t.subject) : null;
    const term = t.term ? findTerm(t.term) : null;
    detailSubEl.textContent = [t.text, [subj && bi(subj.label), term && bi(term.label)].filter(Boolean).join(' · ')].filter(Boolean).join(' — ');
    renderDetailBody(t);
  }
  function closeDetail(){
    stopRecordingIfActive();
    audioRenderId++;
    revokeAudioUrls();
    detailModal.hidden = true;
    document.body.style.overflow = '';
    detailTarget = null;
  }
  detailCloseBtn.addEventListener('click', closeDetail);
  detailModal.addEventListener('click', e => { if(e.target === detailModal) closeDetail(); });
  document.addEventListener('keydown', e => {
    if(e.key !== 'Escape') return;
    if(!detailModal.hidden) closeDetail();
    else if(!archiveModal.hidden) closeArchive();
  });


  const editorToolbar = document.getElementById('editor-toolbar');
  const fontFamilySelect = document.getElementById('font-family-select');
  const fontSizeSelect = document.getElementById('font-size-select');
  const textColorPicker = document.getElementById('text-color-picker');
  const highlightColorPicker = document.getElementById('highlight-color-picker');
  const charCountEl = document.getElementById('char-count');
  const wordCountEl = document.getElementById('word-count');

  function execCmd(cmd, val) {
    document.execCommand(cmd, false, val);
    detailNoteEl.focus();
    updateToolbarState();
  }

  if(editorToolbar){
    editorToolbar.addEventListener('click', e => {
      const btn = e.target.closest('button[data-cmd]');
      if(!btn) return;
      const cmd = btn.dataset.cmd;
      const val = btn.dataset.val || null;
      execCmd(cmd, val);
    });
  }

  if(fontFamilySelect){
    fontFamilySelect.addEventListener('change', () => {
      const cls = fontFamilySelect.value;
      detailNoteEl.className = cls;
      localStorage.setItem('qaimati.editorFont', cls);
    });
    const savedFont = localStorage.getItem('qaimati.editorFont');
    if(savedFont){
      fontFamilySelect.value = savedFont;
      detailNoteEl.className = savedFont;
    }
  }

  if(fontSizeSelect){
    fontSizeSelect.addEventListener('change', () => {
      execCmd('fontSize', fontSizeSelect.value);
    });
  }

  if(textColorPicker){
    textColorPicker.addEventListener('input', () => {
      execCmd('foreColor', textColorPicker.value);
    });
  }

  if(highlightColorPicker){
    highlightColorPicker.addEventListener('input', () => {
      execCmd('hiliteColor', highlightColorPicker.value);
    });
  }

  function updateToolbarState(){
    if(!editorToolbar) return;
    editorToolbar.querySelectorAll('button[data-cmd]').forEach(btn => {
      const cmd = btn.dataset.cmd;
      const val = btn.dataset.val || null;
      let isActive = false;
      if(document.queryCommandState && document.queryCommandState(cmd)){
        isActive = true;
      }
      if(cmd === 'formatBlock' && val){
        try{
          const blockValue = document.queryCommandValue('formatBlock');
          isActive = blockValue && blockValue.toLowerCase() === val.toLowerCase();
        }catch(e){}
      }
      if(isActive){
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function updateEditorStats(){
    const text = detailNoteEl.innerText || '';
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if(charCountEl) charCountEl.textContent = chars + ' حرف';
    if(wordCountEl) wordCountEl.textContent = words + ' كلمة';
  }

  let noteSaveTimer = null;
  function saveNote(){
    const t = getDetailTask(); if(!t) return;
    t.note = cleanHtml(detailNoteEl.innerHTML);
    persistDetailTask(t);
    refreshUnderlyingLists();
    detailNoteEl.style.transition = 'box-shadow 0.3s ease';
    detailNoteEl.style.boxShadow = 'inset 0 2px 8px rgba(30,155,215,0.12), 0 0 0 2px rgba(30,155,215,0.15)';
    setTimeout(() => {
      detailNoteEl.style.boxShadow = '';
    }, 600);
  }

  detailNoteEl.addEventListener('input', () => {
    updateEditorStats();
    clearTimeout(noteSaveTimer);
    noteSaveTimer = setTimeout(saveNote, 500);
  });

  detailNoteEl.addEventListener('keyup', updateToolbarState);
  detailNoteEl.addEventListener('mouseup', updateToolbarState);
  detailNoteEl.addEventListener('click', updateToolbarState);

  detailNoteEl.addEventListener('keydown', e => {
    if(e.ctrlKey || e.metaKey){
      switch(e.key.toLowerCase()){
        case 'b': e.preventDefault(); execCmd('bold'); break;
        case 'i': e.preventDefault(); execCmd('italic'); break;
        case 'u': e.preventDefault(); execCmd('underline'); break;
        case 'z': e.preventDefault(); execCmd('undo'); break;
        case 'y': e.preventDefault(); execCmd('redo'); break;
      }
    }
  });


  linkAddBtn.addEventListener('click', () => {
    const url = linkInput.value.trim();
    const name = linkNameInput.value.trim();
    if(!url || !safeUrl(url)) return;
    const t = getDetailTask(); if(!t) return;
    if(!t.links) t.links = [];
    t.links.push({ id: 'l-'+Date.now()+'-'+Math.random().toString(36).slice(2,5), url: safeUrl(url), name });
    persistDetailTask(t);
    linkInput.value = '';
    linkNameInput.value = '';
    renderLinksList(t);
    refreshUnderlyingLists();
  });
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    render();
  });

  linksListEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-action="remove-link"]'); if(!btn) return;
    const id = btn.closest('.link-item').dataset.id;
    const t = getDetailTask(); if(!t) return;
    t.links = t.links.filter(l => l.id !== id);
    persistDetailTask(t);
    renderLinksList(t);
    refreshUnderlyingLists();
  });

  let recordTargetId = null;
  function releaseMic(){
    if(mediaStream){ mediaStream.getTracks().forEach(track => track.stop()); mediaStream = null; }
  }
  async function startRecording(){
    const target = getDetailTask();
    if(!target) return;
    try{ mediaStream = await navigator.mediaDevices.getUserMedia({ audio:true }); }
    catch(e){ alert(tr('micDenied')); return; }
    recordTargetId = target.id;
    recordedChunks = [];
    try{
      mediaRecorder = new MediaRecorder(mediaStream);
    }catch(e){
      console.error(e);
      releaseMic();
      showToast(tr('recordFailed'), 3000);
      return;
    }
    mediaRecorder.ondataavailable = e => { if(e.data.size > 0) recordedChunks.push(e.data); };
    mediaRecorder.onerror = e => {
      console.error(e);
      stopRecording();
      showToast(tr('recordFailed'), 3000);
    };
    mediaRecorder.onstop = onRecordingStop;
    mediaRecorder.start();
    recordSeconds = 0;
    recordTimerEl.hidden = false; recordTimerEl.textContent = '00:00';
    recordTimerInterval = setInterval(() => {
      recordSeconds++;
      const m = String(Math.floor(recordSeconds/60)).padStart(2,'0');
      const s = String(recordSeconds%60).padStart(2,'0');
      recordTimerEl.textContent = `${m}:${s}`;
    }, 1000);
    recordBtn.textContent = tr('recordStopBtn');
    recordBtn.classList.add('recording');
  }
  function stopRecording(){
    if(mediaRecorder && mediaRecorder.state !== 'inactive'){
      try{ mediaRecorder.stop(); }catch(e){ console.error(e); }
    }
    releaseMic();
    clearInterval(recordTimerInterval);
    recordTimerEl.hidden = true;
    recordBtn.textContent = tr('recordBtn');
    recordBtn.classList.remove('recording');
  }
  function stopRecordingIfActive(){ if(mediaRecorder && mediaRecorder.state === 'recording') stopRecording(); }
  async function onRecordingStop(){
    const chunks = recordedChunks;
    const id = recordTargetId;
    recordedChunks = [];
    recordTargetId = null;
    try{
      let source = 'tasks';
      let t = tasks.find(x => x.id === id);
      if(!t){ t = archive.find(x => x.id === id); source = 'archive'; }
      if(!t || !chunks.length) return;
      const blob = new Blob(chunks, { type: (mediaRecorder && mediaRecorder.mimeType) || 'audio/webm' });
      const audioId = 'a-' + Date.now() + '-' + Math.random().toString(36).slice(2,7);
      await idbPut('audio', { id: audioId, taskId: t.id, mime: blob.type, createdAt: Date.now(), blob });
      if(!t.audioIds) t.audioIds = [];
      t.audioIds.push(audioId);
      source === 'archive' ? persistArchiveItem(t) : persistTask(t);
      if(detailTarget && detailTarget.id === t.id) await renderAudioList(t);
      refreshUnderlyingLists();
    }catch(e){
      console.error(e);
      showToast(tr('recordFailed'), 3000);
    }
  }
  if(recordingSupported){
    recordBtn.addEventListener('click', () => {
      if(mediaRecorder && mediaRecorder.state === 'recording') stopRecording();
      else startRecording();
    });
  }
  audioListEl.addEventListener('click', async e => {
    const btn = e.target.closest('[data-action="remove-audio"]'); if(!btn) return;
    const id = btn.closest('.audio-item').dataset.id;
    const t = getDetailTask(); if(!t) return;
    await idbDelete('audio', id).catch(() => {});
    t.audioIds = t.audioIds.filter(x => x !== id);
    persistDetailTask(t);
    await renderAudioList(t);
    refreshUnderlyingLists();
  });

  videoLinkAddBtn.addEventListener('click', () => {
    const url = videoLinkInput.value.trim();
    if(!url || !safeUrl(url)) return;
    const t = getDetailTask(); if(!t) return;
    if(!t.videoLinks) t.videoLinks = [];
    t.videoLinks.push({ id: 'v-'+Date.now()+'-'+Math.random().toString(36).slice(2,5), url: safeUrl(url), name: videoLinkNameInput.value.trim() });
    persistDetailTask(t);
    videoLinkInput.value = '';
    videoLinkNameInput.value = '';
    renderVideoLinksList(t);
    refreshUnderlyingLists();
  });
  videoLinksListEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-action="remove-video-link"]'); if(!btn) return;
    const id = btn.closest('.video-link-item').dataset.id;
    const t = getDetailTask(); if(!t) return;
    t.videoLinks = (t.videoLinks || []).filter(v => v.id !== id);
    persistDetailTask(t);
    renderVideoLinksList(t);
    refreshUnderlyingLists();
  });

  document.getElementById('export-btn').addEventListener('click', async () => {
    const audioRecords = await idbGetAll('audio').catch(() => []);
    const audioPayload = await Promise.all(audioRecords.map(async rec => ({
      id: rec.id, taskId: rec.taskId, mime: rec.mime, createdAt: rec.createdAt, base64: await blobToBase64(rec.blob)
    })));
    const payload = { tasks, archive, audio: audioPayload, exportedAt: new Date().toISOString(), version: 4 };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `qaimati-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
    URL.revokeObjectURL(url);
  });

  const importInput = document.getElementById('import-file');
  document.getElementById('import-btn').addEventListener('click', () => importInput.click());
  function validateTask(t){
    if(!(t && typeof t === 'object' && typeof t.id === 'string' && t.id.length <= 100 && typeof t.text === 'string' && t.text.length <= 5000)) return false;
    const listOk = v => v == null || Array.isArray(v);
    return listOk(t.links) && listOk(t.videoLinks) && listOk(t.audioIds) && (t.note == null || typeof t.note === 'string');
  }
  function validateArchive(a){
    if(!validateTask(a)) return false;
    return a.completedAt == null || (typeof a.completedAt === 'string' && !isNaN(Date.parse(a.completedAt)));
  }
  function validateAudio(rec){
    return rec && typeof rec === 'object' && typeof rec.id === 'string' && typeof rec.base64 === 'string';
  }

  importInput.addEventListener('change', () => {
    const file = importInput.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try{
        const data = JSON.parse(reader.result);
        let newTasks, newArchive, newAudio = [];
        if(Array.isArray(data)){ newTasks = data.filter(validateTask); newArchive = []; }
        else if(data && typeof data === 'object'){
          newTasks = Array.isArray(data.tasks) ? data.tasks.filter(validateTask) : [];
          newArchive = Array.isArray(data.archive) ? data.archive.filter(validateArchive) : [];
          newAudio = Array.isArray(data.audio) ? data.audio.filter(validateAudio) : [];
        } else { throw new Error('bad format'); }

        if(newTasks.length === 0 && newArchive.length === 0){
          showToast(tr('importFail'), 3500); return;
        }

        // حوّل الصوت أولاً — لو فيه ملف تالف نوقف قبل ما نمسح أي شيء
        const audioRecords = [];
        for(const rec of newAudio){
          const blob = await base64ToBlob(rec.base64);
          audioRecords.push({ id: rec.id, taskId: rec.taskId, mime: rec.mime, createdAt: rec.createdAt, blob });
        }
        // نسخة أمان من البيانات الحالية للتراجع لو فشلت الكتابة في نصف الطريق
        const oldTasks = tasks.slice(), oldArchive = archive.slice();
        const oldAudio = await idbGetAll('audio').catch(() => []);
        try{
          await idbClear('tasks'); await idbClear('archive'); await idbClear('audio');
          for(const t of newTasks) await idbPut('tasks', t);
          for(const a of newArchive) await idbPut('archive', a);
          for(const rec of audioRecords) await idbPut('audio', rec);
        }catch(writeErr){
          try{
            await idbClear('tasks'); await idbClear('archive'); await idbClear('audio');
            for(const t of oldTasks) await idbPut('tasks', t);
            for(const a of oldArchive) await idbPut('archive', a);
            for(const rec of oldAudio) await idbPut('audio', rec);
          }catch(restoreErr){ console.error('restore failed', restoreErr); }
          throw writeErr;
        }
        tasks = newTasks; archive = newArchive;
        tasks.sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
        archive.sort((a,b) => new Date(b.completedAt||0) - new Date(a.completedAt||0));
        render();
        showToast(tr('importSuccess'), 3000);
      }catch(e){
        console.error(e);
        showToast(tr('importFail'), 3500);
      }
    };
    reader.readAsText(file);
    importInput.value = "";
  });

  const firebaseConfig = window.__FIREBASE_CONFIG__ || {};
  const firebaseConfigured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
  let fbAuth = null, fbDb = null, currentUser = null, unsubscribeSnapshot = null, applyingRemoteUpdate = false, pendingPush = false;

  if(firebaseConfigured && window.firebase){
    try{
      firebase.initializeApp(firebaseConfig);
      fbAuth = firebase.auth();
      fbDb = firebase.firestore();
    }catch(e){ console.error('Firebase init failed', e); fbAuth = null; fbDb = null; }
  }

  function stripForCloud(item){
    const copy = Object.assign({}, item);
    delete copy.audioIds; // recordings stay device-local for now, never uploaded
    return copy;
  }

  function renderSyncSection(){
    if(!firebaseConfigured || !fbAuth){
      syncSectionEl.innerHTML = `<p class="sync-note">${tr('syncNotConfigured')}</p>`;
      return;
    }
    if(currentUser){
      syncSectionEl.innerHTML = `
        <div class="sync-signed-in">
          <span class="sync-status" id="sync-status-badge">${tr('syncSignedInStatus')}</span>
          <span>${escapeHtml(currentUser.displayName || currentUser.email || '')}</span>
          <button type="button" id="sync-signout-btn">${tr('syncSignOut')}</button>
        </div>`;
      document.getElementById('sync-signout-btn').addEventListener('click', () => fbAuth.signOut());
    } else {
      syncSectionEl.innerHTML = `
        <button type="button" class="sync-signin-btn" id="sync-signin-btn">
          <svg viewBox="0 0 24 24"><path fill="#fff" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12s3.36-7.27 7.19-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.19 2C6.42 2 2.03 6.8 2.03 12s4.39 10 10.16 10c5.05 0 9.81-3.64 9.81-10 0-.6-.09-1.1-.65-1.1z"/></svg>
          <span>${tr('syncSignIn')}</span>
        </button>`;
      document.getElementById('sync-signin-btn').addEventListener('click', () => {
        const provider = new firebase.auth.GoogleAuthProvider();
        fbAuth.signInWithPopup(provider).catch(e => {
          const code = (e && e.code) || '';
          if(code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
          console.error(e);
          alert(code === 'auth/popup-blocked' ? tr('syncPopupBlocked') : tr('syncFailed'));
        });
      });
    }
  }

  function estimateSize(obj){
    try { return new Blob([JSON.stringify(obj)]).size; }
    catch(e) { return 0; }
  }

  let syncTooLargeWarned = false;

  // التسجيلات الصوتية محلية فقط (ما تُرفع للسحابة)، فنرجع ربطها بعد أي دمج
  function keepLocalAudio(remoteItems, localItems){
    const m = new Map((localItems || []).map(i => [i.id, i]));
    return remoteItems.map(r => {
      const l = m.get(r.id);
      return (l && l.audioIds && l.audioIds.length) ? Object.assign({}, r, { audioIds: l.audioIds }) : r;
    });
  }

  function itemTime(item){ return new Date(item.updatedAt || item.createdAt || 0).getTime(); }

  // نكتب العناصر الجديدة أولاً ثم نحذف اللي اختفى، عشان ما تنفرغ القاعدة لو انقطع شي في النص
  async function replaceStore(store, items){
    const keep = new Set(items.map(i => i.id));
    const old = await idbGetAll(store);
    for(const it of items) await idbPut(store, it);
    for(const o of old){ if(!keep.has(o.id)) await idbDelete(store, o.id); }
  }

  // السحابة هي الأساس، إلا لو النسخة المحلية للعنصر أحدث فنخليها
  function mergeRemoteList(remoteItems, localList, localAll, validate){
    const localMap = new Map(localList.map(i => [i.id, i]));
    let keptLocal = false;
    const items = remoteItems.filter(validate).map(r => {
      const l = localMap.get(r.id);
      if(l && itemTime(l) > itemTime(r)){ keptLocal = true; return l; }
      return r;
    });
    return { items: keepLocalAudio(items, localAll), keptLocal };
  }

  async function pushToCloud(){
    if(!fbDb || !currentUser) return;
    if(applyingRemoteUpdate){ pendingPush = true; return; }
    try{
      const payload = {
        tasks: tasks.map(stripForCloud),
        archive: archive.map(stripForCloud),
        updatedAt: new Date().toISOString()
      };
      // حد Firestore للمستند 1 ميغابايت — لا نقص أي بيانات، نوقف المزامنة ونحذّر
      const size = estimateSize(payload);
      if(size > 900000){
        console.warn('Sync payload too large (' + size + ' bytes). Sync paused.');
        if(!syncTooLargeWarned){ syncTooLargeWarned = true; alert(tr('syncTooLarge')); }
        return;
      }
      await fbDb.collection('qaimati_users').doc(currentUser.uid).set(payload);
    }catch(e){ console.error('sync push failed', e); }
  }
  let pushTimer = null;
  function syncPush(){
    if(!currentUser) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushTimer = null; pushToCloud(); }, 700);
  }
  document.addEventListener('visibilitychange', () => {
    if(document.visibilityState === 'hidden' && pushTimer){
      clearTimeout(pushTimer);
      pushTimer = null;
      pushToCloud();
    }
  });

  async function initialSyncMerge(){
    if(!fbDb || !currentUser) return;
    try{
      const snap = await fbDb.collection('qaimati_users').doc(currentUser.uid).get();
      const cloud = snap.exists ? snap.data() : null;
      const cloudTasks = (cloud && cloud.tasks) || [];
      const cloudArchive = (cloud && cloud.archive) || [];

      if(!cloud || (cloudTasks.length === 0 && cloudArchive.length === 0)){
        await pushToCloud();
        return;
      }
      function getTime(item){ return new Date(item.updatedAt || item.createdAt || 0).getTime(); }
      const localTasks = tasks, localArchive = archive;
      const tMap = new Map();
      cloudTasks.forEach(t => { if(validateTask(t)) tMap.set(t.id, t); });
      tasks.forEach(t => {
        if(!validateTask(t)) return;
        const existing = tMap.get(t.id);
        if(!existing || getTime(t) >= getTime(existing)) tMap.set(t.id, t);
      });
      const localAll = localTasks.concat(localArchive);
      const aMap = new Map();
      cloudArchive.forEach(a => { if(validateArchive(a)) aMap.set(a.id, a); });
      archive.forEach(a => {
        if(!validateArchive(a)) return;
        const existing = aMap.get(a.id);
        if(!existing || getTime(a) >= getTime(existing)) aMap.set(a.id, a);
      });
      // نفس العنصر ما يبقى في القائمتين، نحتفظ بالأحدث
      aMap.forEach((a, id) => {
        const t = tMap.get(id);
        if(!t) return;
        if(getTime(a) >= getTime(t)) tMap.delete(id); else aMap.delete(id);
      });
      tasks = keepLocalAudio(Array.from(tMap.values()), localAll);
      archive = keepLocalAudio(Array.from(aMap.values()), localAll);
      await replaceStore('tasks', tasks);
      await replaceStore('archive', archive);
      tasks.sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
      archive.sort((a,b) => new Date(b.completedAt||0) - new Date(a.completedAt||0));
      render();
      await pushToCloud();
    }catch(e){ console.error('initial sync merge failed', e); }
  }

  function subscribeToCloud(){
    if(unsubscribeSnapshot) unsubscribeSnapshot();
    unsubscribeSnapshot = fbDb.collection('qaimati_users').doc(currentUser.uid).onSnapshot(async doc => {
      if(!doc.exists) return;
      if(doc.metadata.hasPendingWrites) return; // صدى كتابتنا المحلية، لا نعيد تطبيقه
      const data = doc.data();
      applyingRemoteUpdate = true;
      let keptLocal = false;
      try{
        const localAll = tasks.concat(archive);
        const fromT = mergeRemoteList(Array.isArray(data.tasks) ? data.tasks : [], tasks, localAll, validateTask);
        const fromA = mergeRemoteList(Array.isArray(data.archive) ? data.archive : [], archive, localAll, validateArchive);
        tasks = fromT.items;
        archive = fromA.items;
        keptLocal = fromT.keptLocal || fromA.keptLocal;
        tasks.sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
        archive.sort((a,b) => new Date(b.completedAt||0) - new Date(a.completedAt||0));
        await replaceStore('tasks', tasks);
        await replaceStore('archive', archive);
        render();
        if(!archiveModal.hidden){ renderArchiveStats(); renderArchiveList(); }
      }catch(e){ console.error('applying remote update failed', e); }
      applyingRemoteUpdate = false;
      if(keptLocal || pendingPush){ pendingPush = false; pushToCloud(); }
    }, err => console.error('snapshot listener error', err));
  }

  if(firebaseConfigured && fbAuth){
    fbAuth.onAuthStateChanged(async user => {
      currentUser = user;
      renderSyncSection();
      if(user){
        await initialSyncMerge();
        subscribeToCloud();
      } else if(unsubscribeSnapshot){
        unsubscribeSnapshot(); unsubscribeSnapshot = null;
      }
    });
  }
  renderSyncSection();

  function applyLanguage(){
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('qaimati.lang', currentLang);

    setText(document.getElementById('app-title'), tr('appTitle'));
    setText(document.getElementById('app-subtitle'), tr('subtitle'));
    input.placeholder = tr('addPlaceholder');
    searchInput.placeholder = tr('searchPlaceholder');
    input.setAttribute('aria-label', tr('addAria'));
    dateInput.setAttribute('aria-label', tr('dateAria'));
    document.getElementById('submit-btn').textContent = tr('addBtn');
    document.getElementById('storage-note-el').textContent = tr('storageNote');
    document.getElementById('export-btn').textContent = tr('exportBtn');
    document.getElementById('import-btn').textContent = tr('importBtn');
    document.getElementById('archive-title').textContent = tr('archiveTitle');
    archiveCloseBtn.setAttribute('aria-label', (currentLang==='en'?'Close':currentLang==='ja'?'閉じる':'إغلاق'));
    document.getElementById('detail-title').textContent = tr('detailTitle');
    detailCloseBtn.setAttribute('aria-label', (currentLang==='en'?'Close':currentLang==='ja'?'閉じる':'إغلاق'));
    document.getElementById('note-label-el').textContent = tr('noteLabel');
    detailNoteEl.placeholder = tr('notePlaceholder');
    document.getElementById('links-label-el').textContent = tr('linksLabel');
    linkNameInput.placeholder = tr('linkNamePlaceholder');
    document.getElementById('link-add-btn').textContent = tr('linkAddBtn');
    document.getElementById('audio-label-el').textContent = tr('audioLabel');
    if(!(mediaRecorder && mediaRecorder.state === 'recording')){ recordBtn.textContent = tr('recordBtn'); }
    document.getElementById('video-links-label-el').textContent = tr('videoLinksLabel');
    videoLinkNameInput.placeholder = tr('videoLinkNamePlaceholder');
    videoLinkAddBtn.textContent = tr('videoLinkAddBtn');

    render();
    if(!archiveModal.hidden){ lifetimeLineEl.textContent = lifetimeSentence(archive.length); renderArchiveStats(); renderArchiveFilters(); renderArchiveList(); }
    if(!detailModal.hidden){ const t = getDetailTask(); if(t) renderDetailBody(t); }
    renderSyncSection();
  }
  langToggleBtn.addEventListener('click', () => {
    const idx = LANG_ORDER.indexOf(currentLang);
    currentLang = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
    applyLanguage();
  });

  let currentTheme = localStorage.getItem('qaimati.theme') || 'light';
  function applyTheme(){
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('qaimati.theme', currentTheme);
    themeToggleBtn.textContent = currentTheme === 'dark' ? '☀️' : '🌙';
  }
  themeToggleBtn.addEventListener('click', () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme();
  });
  applyTheme();

  async function boot(){
    if(navigator.storage && navigator.storage.persist){
      navigator.storage.persist().catch(() => {});
    }
    try{
      tasks = await idbGetAll('tasks');
      archive = await idbGetAll('archive');
    }catch(e){ console.error('DB load failed', e); tasks = []; archive = []; }
    tasks.sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
    archive.sort((a,b) => new Date(b.completedAt||0) - new Date(a.completedAt||0));
    applyLanguage();
  }
  boot();

  if('serviceWorker' in navigator){
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(()=>{}); });
  }
})();
