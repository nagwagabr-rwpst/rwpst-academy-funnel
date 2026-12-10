(function () {
  var data = window.RWPST_TRAINING || {};
  /* Local cache only (v3 = localStorage). Never treat as authorization without verify. */
  var GRANT_STORAGE_KEY = "rwpst_training_grant_v3";
  var GRANT_STORAGE_LEGACY_KEYS = ["rwpst_training_grant_v2"];
  var LEAD_SENT_STORAGE_KEY = "rwpst_training_lead_sent_v1";
  var PENDING_LEAD_STORAGE_KEY = "rwpst_training_pending_lead_v1";
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"];
  var GRANT_KIND = "normal";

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

  function gatewayUrl() {
    var gw = data.gateway || {};
    return String(gw.webAppUrl || "").trim();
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

  /* Temporary grant cache only. Never treated as authorization by itself. */
  function emptyGrantStore() {
    return { v: 3, tracks: {} };
  }

  function normalizeGrantStore(parsed) {
    if (!parsed || typeof parsed !== "object") {
      return emptyGrantStore();
    }
    if (!parsed.tracks || typeof parsed.tracks !== "object") {
      parsed.tracks = {};
    }
    parsed.v = 3;
    return parsed;
  }

  function readGrantStore() {
    try {
      var raw = localStorage.getItem(GRANT_STORAGE_KEY);
      if (raw) {
        return normalizeGrantStore(JSON.parse(raw));
      }
      /* One-time migrate from older sessionStorage cache if present. */
      for (var i = 0; i < GRANT_STORAGE_LEGACY_KEYS.length; i++) {
        var legacyKey = GRANT_STORAGE_LEGACY_KEYS[i];
        var legacyRaw = sessionStorage.getItem(legacyKey) || localStorage.getItem(legacyKey);
        if (!legacyRaw) {
          continue;
        }
        var migrated = normalizeGrantStore(JSON.parse(legacyRaw));
        writeGrantStore(migrated);
        try {
          sessionStorage.removeItem(legacyKey);
          localStorage.removeItem(legacyKey);
        } catch (cleanupErr) {
          /* ignore */
        }
        return migrated;
      }
      return emptyGrantStore();
    } catch (err) {
      return emptyGrantStore();
    }
  }

  function writeGrantStore(store) {
    try {
      var payload = normalizeGrantStore(store || emptyGrantStore());
      localStorage.setItem(GRANT_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      /* ignore */
    }
  }

  function saveGrantForTrack(trackId, payload) {
    if (!trackId || !payload || !payload.grantToken) {
      return;
    }
    var store = readGrantStore();
    store.tracks[trackId] = {
      grantToken: String(payload.grantToken),
      grantKind: String(payload.grantKind || GRANT_KIND),
      grantId: payload.grantId || null,
      expiresAt: payload.expiresAt || null,
      savedAt: new Date().toISOString()
    };
    writeGrantStore(store);
  }

  function clearGrantForTrack(trackId) {
    var store = readGrantStore();
    if (store.tracks && store.tracks[trackId]) {
      delete store.tracks[trackId];
      writeGrantStore(store);
    }
  }

  function cachedGrantForTrack(trackId) {
    var store = readGrantStore();
    return (store.tracks && store.tracks[trackId]) || null;
  }

  function gatewayPost(body) {
    var url = gatewayUrl();
    if (!url) {
      return Promise.resolve({
        ok: false,
        error: "gateway_not_configured",
        message: "رابط بوابة التسجيل غير مضبوط بعد."
      });
    }
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow",
      credentials: "omit"
    }).then(function (res) {
      return res.text().then(function (text) {
        var json = null;
        try {
          json = JSON.parse(text);
        } catch (err) {
          json = null;
        }
        if (!json) {
          return {
            ok: false,
            error: "bad_gateway_response",
            message: "تعذر قراءة رد بوابة التسجيل.",
            httpStatus: res.status
          };
        }
        json.httpStatus = res.status;
        return json;
      });
    }).catch(function (err) {
      return {
        ok: false,
        error: "network_error",
        message: "تعذر الاتصال ببوابة التسجيل. تحققي من الشبكة ثم أعيدي المحاولة.",
        detail: String(err && err.message ? err.message : err)
      };
    });
  }

  function verifyGrant(trackId, cached) {
    if (!trackId || !cached || !cached.grantToken) {
      return Promise.resolve({ ok: false, allowed: false, error: "missing_grant" });
    }
    return gatewayPost({
      action: "verify",
      grantToken: cached.grantToken,
      track: trackId,
      grantKind: cached.grantKind || GRANT_KIND
    }).then(function (result) {
      if (!(result && result.ok && result.allowed)) {
        clearGrantForTrack(trackId);
      }
      return result;
    });
  }

  /**
   * Unlock only after a production register that persisted to Sheets.
   * Rejects Spike-style ok+token replies (no registrationSaved/saveStatus).
   */
  function isPersistedRegistration(reg) {
    return !!(
      reg &&
      reg.ok === true &&
      reg.grantToken &&
      reg.grantId &&
      reg.registrationSaved === true &&
      reg.saveStatus === "complete" &&
      reg.status === "active" &&
      reg.spike !== true
    );
  }

  function funnelConfig() {
    return window.RWPST_FUNNEL || {};
  }

  function pixelId() {
    var id = String(funnelConfig().metaPixelId || "").trim();
    return /^\d{5,20}$/.test(id) ? id : "";
  }

  function loadTrainingPixel() {
    var id = pixelId();
    if (!id) {
      return;
    }
    if (!window.fbq) {
      !function (f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function () {
          n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = true;
        n.version = "2.0";
        n.queue = [];
        t = b.createElement(e);
        t.async = true;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
      }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", id);
    }
    if (!window.__rwpstTrainingPageViewSent) {
      window.__rwpstTrainingPageViewSent = true;
      window.fbq("track", "PageView");
    }
  }

  function trackPixel(eventName, params) {
    if (!pixelId() || typeof window.fbq !== "function") {
      return;
    }
    window.fbq("track", eventName, params || {});
  }

  function readLeadSentStore() {
    try {
      var raw = localStorage.getItem(LEAD_SENT_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== "object") {
        return { grantIds: {} };
      }
      if (!parsed.grantIds || typeof parsed.grantIds !== "object") {
        parsed.grantIds = {};
      }
      return parsed;
    } catch (err) {
      return { grantIds: {} };
    }
  }

  function wasLeadSentForGrant(grantId) {
    var id = String(grantId || "");
    if (!id) {
      return false;
    }
    return !!readLeadSentStore().grantIds[id];
  }

  function markLeadSentForGrant(grantId) {
    var id = String(grantId || "");
    if (!id) {
      return;
    }
    var store = readLeadSentStore();
    store.grantIds[id] = true;
    try {
      localStorage.setItem(LEAD_SENT_STORAGE_KEY, JSON.stringify(store));
    } catch (err) {
      /* ignore */
    }
  }

  function setPendingRegistrationLead(grantId, track) {
    var id = String(grantId || "");
    var trackName = String(track || "");
    if (!id || !trackName) {
      return;
    }
    try {
      sessionStorage.setItem(
        PENDING_LEAD_STORAGE_KEY,
        JSON.stringify({ grantId: id, track: trackName, at: new Date().toISOString() })
      );
    } catch (err) {
      /* ignore */
    }
  }

  function consumePendingRegistrationLead(grantId, track) {
    var id = String(grantId || "");
    var trackName = String(track || "");
    try {
      var raw = sessionStorage.getItem(PENDING_LEAD_STORAGE_KEY);
      if (!raw) {
        return false;
      }
      var pending = JSON.parse(raw);
      sessionStorage.removeItem(PENDING_LEAD_STORAGE_KEY);
      return !!(
        pending &&
        String(pending.grantId || "") === id &&
        String(pending.track || "") === trackName
      );
    } catch (err) {
      try {
        sessionStorage.removeItem(PENDING_LEAD_STORAGE_KEY);
      } catch (cleanupErr) {
        /* ignore */
      }
      return false;
    }
  }

  /**
   * Lead only after persisted register + successful verify, once per grantId.
   * Skips reused grants, refresh unlocks, and failed save/verify. No PII.
   */
  function shouldReportRegistrationLead(reg, verified) {
    if (!isPersistedRegistration(reg)) {
      return false;
    }
    if (!(verified && verified.ok === true && verified.allowed === true)) {
      return false;
    }
    if (reg.reused === true) {
      return false;
    }
    var grantId = String(reg.grantId || verified.grantId || "");
    if (!grantId || wasLeadSentForGrant(grantId)) {
      return false;
    }
    return true;
  }

  function reportRegistrationLead(reg, verified) {
    if (!shouldReportRegistrationLead(reg, verified)) {
      return false;
    }
    var trackName = String(
      (verified && verified.track) || reg.track || trackIdFromPage() || ""
    );
    trackPixel("Lead", {
      content_name: trackName,
      content_category: "free_training_registration"
    });
    markLeadSentForGrant(String(reg.grantId || verified.grantId || ""));
    return true;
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
      return "متاح بعد التحقق";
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
        "<span class=\"part-state\">" + (isLive ? "منشور · يظهر بعد التحقق" : "Coming Soon · بلا مشغّل") + "</span>";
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
      outcomes.innerHTML = (track.outcomes || []).map(function (item) {
        return "<li>" + escapeHtml(item) + "</li>";
      }).join("");
    }

    renderTrackContext(track, qs("[data-track-context]"));

    var lockedNote = qs("[data-locked-note]");
    if (lockedNote) {
      if (track.staticPreview) {
        lockedNote.textContent =
          "شاهدي نظرة على المشروع أدناه، ثم سجّلي عبر بوابة التحقق. لن تُنشأ مشغّلات الفيديو (" +
          liveCount +
          " أجزاء منشورة) قبل نجاح Verify مع الخادم.";
      } else {
        lockedNote.textContent =
          "بعد المعاينة القصيرة، سجّلي عبر بوابة التحقق. لن تُنشأ مشغّلات الفيديو الكامل (" +
          liveCount +
          " أجزاء منشورة) قبل نجاح Verify مع الخادم.";
      }
    }

    var fullIntro = qs("[data-full-intro]");
    if (fullIntro) {
      fullIntro.textContent =
        "الأجزاء المنشورة تظهر أدناه فقط بعد نجاح التسجيل والتحقق من بوابة التسجيل لهذا المسار.";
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

  function clearFullPlayers() {
    var mount = qs("[data-full-players]");
    if (mount) {
      mount.innerHTML = "";
    }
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
        "<p>عروض عملية ومشاريع حقيقية مختارة. مشاهدة الأجزاء الكاملة تتطلب تسجيلًا ناجحًا وتحققًا من بوابة التسجيل.</p>" +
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

  function renderStaticProjectPreview(track, previewRoot) {
    var preview = track && track.staticPreview;
    if (!previewRoot || !preview || !preview.imageSrc) {
      return false;
    }
    previewRoot.innerHTML =
      "<article class=\"project-showcase\" data-static-preview=\"true\">" +
      "<div class=\"project-showcase-media\">" +
      "<img src=\"" + escapeHtml(preview.imageSrc) + "\" alt=\"" + escapeHtml(preview.imageAlt || track.titleAr || "") + "\" width=\"1897\" height=\"716\" loading=\"eager\" decoding=\"async\">" +
      "</div>" +
      "<div class=\"project-showcase-copy\">" +
      "<h2>" + escapeHtml(preview.titleAr || track.titleAr || "") + "</h2>" +
      "<p>" + escapeHtml(preview.bodyAr || "") + "</p>" +
      "<p class=\"project-showcase-note\">" + escapeHtml(preview.partsNoteAr || "") + "</p>" +
      "<p class=\"training-footer-note\">لا يوجد مشغّل فيديو قبل التسجيل. الأجزاء المنشورة تُفتح فقط بعد نجاح Verify مع الخادم.</p>" +
      "</div>" +
      "</article>";
    return true;
  }

  function renderPreview(track, previewRoot) {
    if (!previewRoot) {
      return;
    }
    /* Track A (and any track with staticPreview): no YouTube/Drive iframe before verify. */
    if (renderStaticProjectPreview(track, previewRoot)) {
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
      ? ("معاينة من Google Drive — " + escapeHtml(first.titleEn || first.titleAr))
      : ("أول " + seconds + " ثانية تقريبًا من " + escapeHtml(first.titleEn || first.titleAr));
    if (first.durationMin) {
      meta += " · المدة الكاملة حوالي " + first.durationMin + " دقيقة";
    }
    var note = isDrive
      ? "المعاينة عبر Google Drive ليست حماية أمنية للمحتوى الكامل."
      : "المعاينة التنظيمية عبر معامل end في YouTube ليست حماية أمنية. المحتوى الكامل يظهر فقط بعد Verify.";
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

  function errorMessageFor(code, fallback) {
    var map = {
      invalid_name: "يرجى إدخال الاسم الكامل بشكل صحيح.",
      invalid_track: "يرجى اختيار مسار تدريب صالح.",
      consent_required: "الموافقة مطلوبة للمتابعة.",
      invalid_whatsapp: "أدخلي رقم WhatsApp دوليًا صالحًا مع رمز الدولة، مثل +9665xxxxxxxx أو +2010xxxxxxx.",
      save_failed: "تعذر حفظ التسجيل. لم يُصدر أي تصريح.",
      registration_not_persisted:
        "لم يُحفظ التسجيل في السجل. لم يُفتح المحتوى. يحتاج الخادم إلى نشر بوابة الإنتاج.",
      sheet_not_configured: "بوابة التسجيل غير مكتملة الإعداد على الخادم.",
      gateway_not_configured: "رابط بوابة التسجيل غير مضبوط في الموقع بعد.",
      network_error: "تعذر الاتصال ببوابة التسجيل.",
      busy: "الخادم مشغول مؤقتًا. أعيدي المحاولة بعد لحظات.",
      invalid_token: "التصريح غير صالح.",
      token_expired: "انتهت صلاحية التصريح. سجّلي مجددًا.",
      track_mismatch: "هذا التصريح لا يفتح هذا المسار.",
      grant_kind_mismatch: "نوع التصريح غير متطابق.",
      grant_kind_required: "طلب التحقق ناقص.",
      grant_not_found: "لم يُعثر على التصريح.",
      grant_revoked: "تم إبطال التصريح.",
      track_required: "المسار مطلوب للتحقق."
    };
    return map[code] || fallback || "حدث خطأ أثناء التسجيل أو التحقق.";
  }

  function setFormStatus(registerRoot, message, isError) {
    var status = qs("[data-register-status]", registerRoot);
    if (!status) {
      return;
    }
    status.hidden = !message;
    status.textContent = message || "";
    status.classList.toggle("is-error", !!isError);
    status.classList.toggle("is-ok", !isError && !!message);
  }

  function trackHref(trackId) {
    if (trackId === "track-a") {
      return "../track-a/";
    }
    if (trackId === "track-b") {
      return "../track-b/";
    }
    return "../";
  }

  function applyAccessState(unlocked) {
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
    if (!unlocked) {
      clearFullPlayers();
    }
  }

  function unlockWithVerifiedGrant(track, verifyResult) {
    var full = qs("[data-full-root]");
    applyAccessState(true);
    renderFullPlayers(track, full);
    if (full && full.scrollIntoView) {
      full.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return verifyResult;
  }

  function renderRegister(pageTrackId, registerRoot) {
    if (!registerRoot) {
      return;
    }

    var configured = !!gatewayUrl();
    var tracks = orderedTracks();
    var optionsHtml = tracks.map(function (track) {
      var selected = track.id === pageTrackId ? " selected" : "";
      return (
        "<option value=\"" + escapeHtml(track.id) + "\"" + selected + ">" +
        escapeHtml(track.titleAr) + " — " + escapeHtml(track.titleEn) +
        "</option>"
      );
    }).join("");

    registerRoot.innerHTML =
      "<h2>سجّلي لاستكمال التدريب</h2>" +
      "<p class=\"section-intro\">بعد نجاح التسجيل والتحقق تظهر مشغّلات الأجزاء المنشورة للمسار المختار فقط.</p>" +
      (configured
        ? ""
        : "<p class=\"config-missing\" role=\"status\">بوابة التسجيل غير مربوطة بعد (webAppUrl فارغ). لن يُفتح المحتوى الكامل حتى يتم الضبط.</p>") +
      "<form class=\"training-form\" data-register-form novalidate>" +
      "<label>الاسم الكامل" +
      "<input name=\"fullName\" type=\"text\" autocomplete=\"name\" maxlength=\"120\" required>" +
      "</label>" +
      "<label>رقم WhatsApp" +
      "<input name=\"whatsapp\" type=\"tel\" inputmode=\"tel\" autocomplete=\"tel\" placeholder=\"+9665xxxxxxxx\" required>" +
      "</label>" +
      "<label>المسار التدريبي" +
      "<select name=\"track\" required>" + optionsHtml + "</select>" +
      "</label>" +
      "<label class=\"consent-row\">" +
      "<input name=\"consent\" type=\"checkbox\" value=\"true\" required>" +
      "<span>أوافق على استلام رسائل التدريب والعروض ذات الصلة عبر WhatsApp.</span>" +
      "</label>" +
      "<p class=\"gate-note\">أدخلي رقم WhatsApp بصيغة دولية مع رمز الدولة (مثل <span class=\"en\" lang=\"en\" dir=\"ltr\">+966…</span> أو <span class=\"en\" lang=\"en\" dir=\"ltr\">+20…</span>). الجمهور المستهدف للتسويق يبقى السعودية، وتصريح المسار أ لا يفتح المسار ب.</p>" +
      "<div class=\"hero-actions\">" +
      "<button type=\"submit\" class=\"btn btn-primary\" data-register-submit" + (configured ? "" : " disabled") + ">تسجيل والتحقق</button>" +
      "</div>" +
      "<p class=\"form-status\" data-register-status hidden role=\"status\"></p>" +
      "</form>";

    var form = qs("[data-register-form]", registerRoot);
    if (!form) {
      return;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!configured) {
        setFormStatus(registerRoot, errorMessageFor("gateway_not_configured"), true);
        return;
      }

      var fullName = String(form.fullName.value || "").trim();
      var whatsapp = String(form.whatsapp.value || "").trim();
      var track = String(form.track.value || "").trim();
      var consent = !!(form.consent && form.consent.checked);
      var submitBtn = qs("[data-register-submit]", registerRoot);
      var attr = readAttribution();

      if (!fullName || !whatsapp || !track || !consent) {
        setFormStatus(registerRoot, "أكملي الاسم وWhatsApp والمسار والموافقة.", true);
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
      }
      setFormStatus(registerRoot, "جاري التسجيل والتحقق…", false);

      var registerBody = {
        action: "register",
        fullName: fullName,
        whatsapp: whatsapp,
        track: track,
        consent: true,
        utm_source: attr.utm_source || null,
        utm_medium: attr.utm_medium || null,
        utm_campaign: attr.utm_campaign || null,
        utm_content: attr.utm_content || null,
        utm_term: attr.utm_term || null,
        fbclid: attr.fbclid || null,
        gclid: attr.gclid || null,
        landing_url: attr.landing_url || window.location.href
      };

      gatewayPost(registerBody).then(function (reg) {
        if (!isPersistedRegistration(reg)) {
          setFormStatus(
            registerRoot,
            errorMessageFor(
              (reg && reg.error) || "registration_not_persisted",
              reg && reg.message
            ),
            true
          );
          if (submitBtn) {
            submitBtn.disabled = false;
          }
          return;
        }

        saveGrantForTrack(track, {
          grantToken: reg.grantToken,
          grantKind: reg.grantKind || GRANT_KIND,
          grantId: reg.grantId,
          expiresAt: reg.expiresAt
        });

        if (track !== pageTrackId) {
          if (reg.reused !== true && !wasLeadSentForGrant(reg.grantId)) {
            setPendingRegistrationLead(reg.grantId, track);
          }
          setFormStatus(registerRoot, "تم التسجيل. جارٍ فتح المسار المختار…", false);
          window.location.href = trackHref(track);
          return;
        }

        return verifyGrant(pageTrackId, {
          grantToken: reg.grantToken,
          grantKind: reg.grantKind || GRANT_KIND
        }).then(function (verified) {
          if (!(verified && verified.ok && verified.allowed === true)) {
            clearGrantForTrack(pageTrackId);
            setFormStatus(
              registerRoot,
              errorMessageFor(verified && verified.error, "فشل التحقق بعد التسجيل."),
              true
            );
            if (submitBtn) {
              submitBtn.disabled = false;
            }
            applyAccessState(false);
            return;
          }
          reportRegistrationLead(reg, verified);
          var trackObj = data.tracks && data.tracks[pageTrackId];
          setFormStatus(registerRoot, "تم التحقق بنجاح. يتم فتح التدريب…", false);
          unlockWithVerifiedGrant(trackObj, verified);
        });
      }).catch(function () {
        setFormStatus(registerRoot, errorMessageFor("network_error"), true);
        if (submitBtn) {
          submitBtn.disabled = false;
        }
      });
    });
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
    clearFullPlayers();
    applyAccessState(false);

    var cached = cachedGrantForTrack(trackId);
    if (!cached || !cached.grantToken) {
      return;
    }

    var statusHost = qs("[data-register-root]");
    setFormStatus(statusHost, "جاري التحقق من التصريح المحفوظ…", false);
    verifyGrant(trackId, cached).then(function (verified) {
      if (verified && verified.ok && verified.allowed) {
        var grantId = String((verified && verified.grantId) || cached.grantId || "");
        /* Lead only when this unlock continues a just-persisted register (pending).
           Plain refresh / reused grant unlock must not fire Lead. */
        if (
          grantId &&
          consumePendingRegistrationLead(grantId, trackId) &&
          !wasLeadSentForGrant(grantId)
        ) {
          reportRegistrationLead(
            {
              ok: true,
              grantToken: cached.grantToken,
              grantId: grantId,
              registrationSaved: true,
              saveStatus: "complete",
              status: "active",
              reused: false,
              track: trackId
            },
            verified
          );
        }
        unlockWithVerifiedGrant(track, verified);
      } else {
        setFormStatus(
          statusHost,
          errorMessageFor(verified && verified.error, "انتهت صلاحية التصريح أو رُفض. سجّلي مجددًا."),
          true
        );
        applyAccessState(false);
      }
    });
  }

  captureAttribution();
  loadTrainingPixel();
  initNav();

  var kind = pageKind();
  if (kind === "hub") {
    initHub();
  } else if (kind === "track") {
    initTrackPage();
  }
})();
