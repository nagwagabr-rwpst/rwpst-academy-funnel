(function () {
  var data = window.RWPST_TRAINING || {};
  var STORAGE_KEY = "rwpst_training_access_v1";
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"];

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function trackIdFromPage() {
    var node = qs("[data-training-track]");
    return node ? String(node.getAttribute("data-training-track") || "") : "";
  }

  function pageKind() {
    var node = qs("[data-training-page]");
    return node ? String(node.getAttribute("data-training-page") || "") : "";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { v: 1, markets: {} };
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return { v: 1, markets: {} };
      }
      if (!parsed.markets || typeof parsed.markets !== "object") {
        parsed.markets = {};
      }
      return parsed;
    } catch (err) {
      return { v: 1, markets: {} };
    }
  }

  function writeStorage(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (err) {
      /* Ignore quota / private mode failures; unlock UI still works for the session. */
    }
  }

  function captureAttribution() {
    var params = new URLSearchParams(window.location.search);
    var attr = {};
    UTM_KEYS.forEach(function (key) {
      var value = params.get(key);
      if (value) {
        attr[key] = value;
      }
    });
    attr.landing_url = window.location.href;
    attr.captured_at = new Date().toISOString();
    try {
      sessionStorage.setItem("rwpst_training_attr", JSON.stringify(attr));
    } catch (err) {
      /* ignore */
    }
    return attr;
  }

  function readAttribution() {
    try {
      var raw = sessionStorage.getItem("rwpst_training_attr");
      if (raw) {
        return JSON.parse(raw) || {};
      }
    } catch (err) {
      /* ignore */
    }
    return captureAttribution();
  }

  function isUnlocked(market, track) {
    var store = readStorage();
    var marketBag = store.markets[market] || {};
    return !!(marketBag.tracks && marketBag.tracks[track] && marketBag.tracks[track].unlocked);
  }

  function unlockTrack(market, track, meta) {
    var store = readStorage();
    if (!store.markets[market]) {
      store.markets[market] = { tracks: {} };
    }
    if (!store.markets[market].tracks) {
      store.markets[market].tracks = {};
    }
    store.markets[market].tracks[track] = {
      unlocked: true,
      unlocked_at: new Date().toISOString(),
      meta: meta || {}
    };
    writeStorage(store);
  }

  function youtubeEmbedUrl(videoId, options) {
    options = options || {};
    if (!videoId) {
      return "";
    }
    var params = new URLSearchParams();
    params.set("rel", "0");
    params.set("modestbranding", "1");
    if (typeof options.start === "number") {
      params.set("start", String(options.start));
    }
    if (typeof options.end === "number") {
      params.set("end", String(options.end));
    }
    return "https://www.youtube.com/embed/" + encodeURIComponent(videoId) + "?" + params.toString();
  }

  function drivePreviewUrl(fileId) {
    if (!fileId) {
      return "";
    }
    return "https://drive.google.com/file/d/" + encodeURIComponent(fileId) + "/preview";
  }

  function partProvider(part) {
    return part && part.provider === "drive" ? "drive" : "youtube";
  }

  function partHasMedia(part) {
    return !!(part && part.embedId);
  }

  function partEmbedUrl(part, options) {
    if (!partHasMedia(part)) {
      return "";
    }
    if (partProvider(part) === "drive") {
      return drivePreviewUrl(part.embedId);
    }
    return youtubeEmbedUrl(part.embedId, options || {});
  }

  function orderedTracks() {
    var order = data.trackOrder || Object.keys(data.tracks || {});
    var tracks = data.tracks || {};
    return order.map(function (id) {
      return tracks[id];
    }).filter(Boolean);
  }

  function liveParts(track) {
    return (track.parts || []).filter(function (part) {
      return part.status === "live" && partHasMedia(part);
    });
  }

  function upcomingParts(track) {
    return (track.parts || []).filter(function (part) {
      return part.status !== "live";
    });
  }

  function partStatusLabel(part) {
    if (part.status === "live" && partHasMedia(part)) {
      return "متاح بعد التسجيل";
    }
    return "قريبًا";
  }

  function renderPartChips(track) {
    var html = "<ul class=\"part-chips\" aria-label=\"أجزاء " + escapeHtml(track.titleAr) + "\">";
    (track.parts || []).forEach(function (part) {
      var upcoming = !(part.status === "live" && partHasMedia(part));
      html +=
        "<li" + (upcoming ? " class=\"is-upcoming\"" : "") + ">" +
        escapeHtml(part.titleAr) + " · " + escapeHtml(partStatusLabel(part)) +
        "</li>";
    });
    html += "</ul>";
    return html;
  }

  function renderPartsOverview(track, mount) {
    if (!mount) {
      return;
    }
    var html = "<ul class=\"parts-overview\" aria-label=\"قائمة أجزاء المسار\">";
    (track.parts || []).forEach(function (part) {
      var isLive = part.status === "live" && partHasMedia(part);
      html +=
        "<li class=\"" + (isLive ? "is-live" : "is-upcoming") + "\">" +
        "<strong>" + escapeHtml(part.titleAr) + "</strong>" +
        " <span class=\"en\" lang=\"en\" dir=\"ltr\">(" + escapeHtml(part.titleEn) + ")</span>" +
        "<span class=\"part-state\">" + (isLive ? "منشور · يظهر بعد التسجيل" : "Coming Soon · بلا مشغّل") + "</span>";
      if (part.description) {
        html += "<p>" + escapeHtml(part.description) + "</p>";
      }
      html += "</li>";
    });
    html += "</ul>";
    mount.innerHTML = html;
  }

  function renderTrackContext(track, mount) {
    if (!mount) {
      return;
    }
    var rows = [
      ["هدف المشروع", track.objective],
      ["ماذا سترين؟", track.learnerSees],
      ["المفاهيم المطبّقة", track.concepts],
      ["أبعد من نسخ الخطوات", track.beyondCopying]
    ].filter(function (row) {
      return row[1];
    });
    if (!rows.length) {
      mount.innerHTML = "";
      return;
    }
    var html = "<div class=\"track-context\" aria-label=\"سياق المسار العملي\">";
    rows.forEach(function (row) {
      html +=
        "<article class=\"track-context-card\">" +
        "<h3>" + escapeHtml(row[0]) + "</h3>" +
        "<p>" + escapeHtml(row[1]) + "</p>" +
        "</article>";
    });
    html += "</div>";
    mount.innerHTML = html;
  }

  function fillTrackHero(track) {
    var title = qs("[data-track-title]");
    var titleEn = qs("[data-track-title-en]");
    var lead = qs("[data-track-lead]");
    var kicker = qs("[data-track-kicker]");
    var outcomes = qs("[data-track-outcomes]");
    var liveCount = liveParts(track).length;

    if (kicker) {
      kicker.textContent = track.kickerAr || "";
    }
    if (title) {
      title.textContent = track.titleAr || "";
    }
    if (titleEn) {
      titleEn.textContent = track.titleEn || "";
    }
    if (lead) {
      lead.textContent = track.summary || "";
    }
    if (outcomes) {
      var items = track.outcomes || [];
      outcomes.innerHTML = items.map(function (item) {
        return "<li>" + escapeHtml(item) + "</li>";
      }).join("");
    }

    renderTrackContext(track, qs("[data-track-context]"));

    var lockedNote = qs("[data-locked-note]");
    if (lockedNote) {
      lockedNote.textContent =
        "بعد المعاينة ستحتاجين إلى إكمال التسجيل لفتح الأجزاء المنشورة (" +
        liveCount +
        ") بالكامل. هذه بوابة تنظيمية وليست حماية أمنية لمحتوى YouTube، وليست تحققًا تقنيًا من إرسال النموذج.";
    }

    var fullIntro = qs("[data-full-intro]");
    if (fullIntro) {
      fullIntro.textContent =
        "الأجزاء المنشورة تظهر أدناه بعد تأكيدك المحلي على هذا الجهاز. الأجزاء غير المنشورة تبقى Coming Soon بلا مشغّل.";
    }

    if (track.titleAr) {
      document.title = "المسار: " + track.titleAr + " | تدريب السعودية | RWPST AI Academy";
    }
  }

  function setHidden(el, hidden) {
    if (!el) {
      return;
    }
    el.classList.toggle("is-hidden", !!hidden);
    el.hidden = !!hidden;
  }

  function renderSkillList(items) {
    if (!items || !items.length) {
      return "";
    }
    var html = "<ul class=\"track-skills\" aria-label=\"المهارات الظاهرة في المشروع\">";
    items.forEach(function (item) {
      html += "<li>" + escapeHtml(item) + "</li>";
    });
    html += "</ul>";
    return html;
  }

  function renderHubTracks(mount) {
    if (!mount) {
      return;
    }
    var tracks = orderedTracks();
    if (!tracks.length) {
      mount.innerHTML = "<p class=\"config-missing\">لا توجد مسارات في الكتالوج.</p>";
      return;
    }
    var html = "";
    tracks.forEach(function (track) {
      var liveCount = liveParts(track).length;
      var upcomingCount = upcomingParts(track).length;
      html +=
        "<article class=\"track-card\">" +
        "<p class=\"training-kicker\">" + escapeHtml(track.kickerAr || "") + "</p>" +
        "<h2>" + escapeHtml(track.titleAr || "") + "</h2>" +
        "<p class=\"en-title\" lang=\"en\" dir=\"ltr\">" + escapeHtml(track.titleEn || "") + "</p>" +
        "<p>" + escapeHtml(track.summary || "") + "</p>" +
        (track.buildWhat
          ? "<p class=\"track-build\"><strong>ماذا تبنين أو تستكشفين؟</strong> " + escapeHtml(track.buildWhat) + "</p>"
          : "") +
        renderSkillList(track.skillsShown) +
        "<p class=\"track-status-line\">منشور: " + liveCount + " · قادم: " + upcomingCount + "</p>" +
        renderPartChips(track) +
        "<div class=\"hero-actions\">" +
        "<a class=\"btn btn-primary\" href=\"" + escapeHtml(track.href || (track.id + "/")) + "\">افتحي هذا المسار</a>" +
        "</div>" +
        "</article>";
    });
    mount.innerHTML = html;
  }

  function renderHubExtras() {
    var channel = data.channelNote || {};
    var channelMount = qs("[data-channel-note]");
    if (channelMount && channel.titleAr) {
      channelMount.innerHTML =
        "<h2>" + escapeHtml(channel.titleAr) + "</h2>" +
        "<p class=\"section-intro\">" + escapeHtml(channel.bodyAr || "") + "</p>";
    }

    var compareMount = qs("[data-free-vs-paid]");
    if (compareMount) {
      var identityAr = data.courseIdentityAr || "مهارات الذكاء الاصطناعي للعمل والإبداع وصناعة فرص الدخل";
      var identityEn = data.courseIdentityEn || "AI Skills for Work, Creation & Income Opportunities";
      var salesHref = data.salesPageHrefFromHub || "../";
      compareMount.innerHTML =
        "<h2>التدريب المجاني والكورس الكامل</h2>" +
        "<p class=\"section-intro\">الهوية المعتمدة للكورس: <strong>" + escapeHtml(identityAr) +
        "</strong> — <span class=\"en\" lang=\"en\" dir=\"ltr\">" + escapeHtml(identityEn) + "</span>.</p>" +
        "<div class=\"compare-grid\">" +
        "<article class=\"compare-card\">" +
        "<h3>التدريب المجاني</h3>" +
        "<p>عروض عملية ومشاريع حقيقية مختارة تُظهر كيف يُستخدم الذكاء الاصطناعي في الإبداع والعمل.</p>" +
        "</article>" +
        "<article class=\"compare-card is-clear\">" +
        "<h3>الكورس المدفوع</h3>" +
        "<p>تعلّم منظّم للمفاهيم والطرق والمهارات خلف الاستخدام الفعّال للذكاء الاصطناعي، مع تطبيقات عملية وأداة <span class=\"en\" lang=\"en\" dir=\"ltr\">RWPST AI Studio</span>. لا يشمل تعليم التسويق أو التسعير أو المبيعات.</p>" +
        "</article>" +
        "</div>" +
        "<div class=\"course-cta\">" +
        "<div>" +
        "<h2>جاهزة للمستوى التالي؟</h2>" +
        "<p>اكتشفي تفاصيل الكورس الكامل والحزمة مع التطبيق على صفحة البيع السعودية.</p>" +
        "</div>" +
        "<div class=\"hero-actions\">" +
        "<a class=\"btn btn-primary\" href=\"" + escapeHtml(salesHref) + "\">صفحة الكورس المدفوع</a>" +
        "</div>" +
        "</div>";
    }
  }

  function renderPreview(track, previewRoot) {
    if (!previewRoot) {
      return;
    }
    var parts = liveParts(track);
    if (!parts.length) {
      previewRoot.innerHTML = "<p class=\"config-missing\">لا توجد أجزاء منشورة للمعاينة في هذا المسار حاليًا.</p>";
      return;
    }
    var first = parts[0];
    var seconds = Number(data.previewSeconds) || 180;
    var isDrive = partProvider(first) === "drive";
    var src = isDrive
      ? partEmbedUrl(first)
      : partEmbedUrl(first, { start: 0, end: seconds });
    var meta = isDrive
      ? ("معاينة من Google Drive — " + escapeHtml(first.titleEn || first.titleAr) +
        (first.durationMin ? " · المدة الكاملة حوالي " + first.durationMin + " دقيقة" : ""))
      : ("أول " + seconds + " ثانية تقريبًا من " + escapeHtml(first.titleEn || first.titleAr) +
        (first.durationMin ? " · المدة الكاملة حوالي " + first.durationMin + " دقيقة" : ""));
    var note = isDrive
      ? "المعاينة عبر Google Drive وليست حماية أمنية. يمكن فتح الملف مباشرة من Drive إن توفرت صلاحية المشاركة."
      : "المعاينة تنظيمية عبر معامل end في YouTube وليست حماية أمنية. يمكن تجاوزها بفتح الفيديو على YouTube مباشرة.";
    previewRoot.innerHTML =
      "<div class=\"player-card\">" +
      "<h3>" + escapeHtml(first.titleAr) + " — معاينة مجانية</h3>" +
      "<p class=\"player-meta\">" + meta + "</p>" +
      "<div class=\"video-frame\">" +
      "<iframe src=\"" + src + "\" title=\"معاينة " + escapeHtml(first.titleAr) + "\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\" allowfullscreen loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\"></iframe>" +
      "</div>" +
      "<p class=\"training-footer-note\">" + note + "</p>" +
      "</div>";
  }

  function renderFullPlayers(track, fullRoot) {
    if (!fullRoot) {
      return;
    }
    var mount = qs("[data-full-players]", fullRoot) || fullRoot;
    var parts = liveParts(track);
    var upcoming = upcomingParts(track);
    var html = "<div class=\"player-stack\">";
    parts.forEach(function (part) {
      var src = partEmbedUrl(part, { start: 0 });
      html +=
        "<div class=\"player-card\" id=\"part-" + escapeHtml(part.id) + "\">" +
        "<h3>" + escapeHtml(part.titleAr) + " <span class=\"en\" lang=\"en\" dir=\"ltr\">(" + escapeHtml(part.titleEn) + ")</span></h3>" +
        "<p class=\"player-meta\">" +
        (part.durationMin ? "حوالي " + part.durationMin + " دقيقة · " : "") +
        escapeHtml(part.description || "") +
        "</p>" +
        "<div class=\"video-frame\">" +
        "<iframe src=\"" + src + "\" title=\"" + escapeHtml(part.titleAr) + "\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\" allowfullscreen loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\"></iframe>" +
        "</div>" +
        "</div>";
    });
    html += "</div>";
    if (parts.length) {
      html +=
        "<aside class=\"course-cta course-cta-closing\" aria-label=\"الانتقال إلى الكورس المدفوع\">" +
        "<div>" +
        "<h2>التدريب المجاني هو البداية!</h2>" +
        "<p>طبّقي ما تعلمتِه، وانتقلي إلى المستوى التالي مع الكورس الكامل: <strong>مهارات الذكاء الاصطناعي للعمل والإبداع وصناعة فرص الدخل</strong>.</p>" +
        "<p class=\"en\" lang=\"en\" dir=\"ltr\">AI Skills for Work, Creation &amp; Income Opportunities</p>" +
        "<p>تعرّفي على المنهج الكامل والتطبيقات العملية وتفاصيل الاشتراك.</p>" +
        "</div>" +
        "<div class=\"hero-actions\">" +
        "<a class=\"btn btn-primary\" href=\"https://nagwagabr-rwpst.github.io/rwpst-academy-funnel/sa/\">اكتشفي تفاصيل الكورس الكامل</a>" +
        "</div>" +
        "</aside>";
    }
    if (upcoming.length) {
      html += "<ul class=\"upcoming-list\" aria-label=\"أجزاء قادمة\">";
      upcoming.forEach(function (part) {
        html +=
          "<li><strong>" + escapeHtml(part.titleAr) + "</strong>" +
          " <span class=\"en\" lang=\"en\" dir=\"ltr\">(" + escapeHtml(part.titleEn) + ")</span>" +
          " — Coming Soon. بلا مشغّل وبلا رابط تشغيل.</li>";
      });
      html += "</ul>";
    }
    mount.innerHTML = html;
  }

  function softConfirmUnlock(trackId) {
    if (!trackId) {
      return;
    }
    var market = data.market || "sa";
    unlockTrack(market, trackId, {
      source: "google_form_soft_confirm",
      attribution: readAttribution(),
      note: "User confirmed registration in the page. Google Forms submit was not technically verified."
    });
    applyTrackUnlockState(trackId);
    var full = qs("[data-full-root]");
    if (full && full.scrollIntoView) {
      full.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderRegister(trackId, registerRoot) {
    if (!registerRoot) {
      return;
    }
    var formCfg = data.googleForm || {};
    var embedUrl = String(formCfg.embedUrl || "").trim();

    if (!embedUrl) {
      registerRoot.innerHTML =
        "<h2>سجّل لاستكمال التدريب</h2>" +
        "<p class=\"config-missing\" role=\"status\">رابط نموذج Google Forms غير مضبوط في كتالوج التدريب.</p>";
      return;
    }

    registerRoot.innerHTML =
      "<h2>سجّل لاستكمال التدريب</h2>" +
      "<p class=\"section-intro\">املأ النموذج أدناه، ثم أكّد من الزر لمتابعة الأجزاء المنشورة على هذا الجهاز.</p>" +
      "<p class=\"gate-note\"><strong>مهم للسوق السعودي:</strong> أدخل رقم WhatsApp مع رمز الدولة <span class=\"en\" lang=\"en\" dir=\"ltr\">+966</span> قبل الرقم (مثال: <span class=\"en\" lang=\"en\" dir=\"ltr\">+9665xxxxxxxx</span>).</p>" +
      "<div class=\"form-frame-wrap\">" +
      "<iframe src=\"" + embedUrl.replace(/\"/g, "&quot;") + "\" title=\"نموذج تسجيل التدريب\" loading=\"lazy\" referrerpolicy=\"no-referrer-when-downgrade\"></iframe>" +
      "</div>" +
      "<div class=\"register-confirm\">" +
      "<p class=\"access-note\">بعد إرسال النموذج في الإطار أعلاه، اضغط الزر التالي. هذا تأكيد منك على هذا الجهاز، وليس تحققًا تقنيًا تلقائيًا من استلام Google Forms.</p>" +
      "<div class=\"hero-actions\">" +
      "<button type=\"button\" class=\"btn btn-primary\" data-soft-unlock>تم التسجيل — متابعة التدريب</button>" +
      "</div>" +
      "<p class=\"training-footer-note\">بيانات الحملة (UTM) تُحفظ في هذا المتصفح مع فتح المسار. وجهة النموذج وGoogle Sheets تبقى كما هي في Google.</p>" +
      "</div>";

    var unlockBtn = qs("[data-soft-unlock]", registerRoot);
    if (unlockBtn) {
      unlockBtn.addEventListener("click", function () {
        softConfirmUnlock(trackId);
      });
    }
  }

  function applyTrackUnlockState(trackId) {
    var market = data.market || "sa";
    var unlocked = isUnlocked(market, trackId);
    var preview = qs("[data-preview-root]");
    var register = qs("[data-register-root]");
    var full = qs("[data-full-root]");
    var lockedNote = qs("[data-locked-note]");
    var unlockedNote = qs("[data-unlocked-note]");

    setHidden(preview, unlocked);
    setHidden(register, unlocked);
    setHidden(full, !unlocked);
    setHidden(lockedNote, unlocked);
    setHidden(unlockedNote, !unlocked);
  }

  function initNav() {
    var toggle = qs(".nav-toggle");
    var nav = qs("#site-nav");
    if (!toggle || !nav) {
      return;
    }
    function setNav(open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }
    toggle.addEventListener("click", function () {
      setNav(toggle.getAttribute("aria-expanded") !== "true");
    });
    qsa("a", nav).forEach(function (link) {
      link.addEventListener("click", function () {
        setNav(false);
      });
    });
  }

  function initHub() {
    renderHubTracks(qs("[data-hub-tracks]"));
    renderHubExtras();
  }

  function initTrackPage() {
    var trackId = trackIdFromPage();
    var track = data.tracks && data.tracks[trackId];
    if (!track) {
      return;
    }

    fillTrackHero(track);
    renderPartsOverview(track, qs("[data-parts-overview]"));
    renderPreview(track, qs("[data-preview-root]"));
    renderRegister(trackId, qs("[data-register-root]"));
    renderFullPlayers(track, qs("[data-full-root]"));
    applyTrackUnlockState(trackId);
  }

  captureAttribution();
  initNav();

  var kind = pageKind();
  if (kind === "hub") {
    initHub();
  } else if (kind === "track") {
    initTrackPage();
  }
})();
