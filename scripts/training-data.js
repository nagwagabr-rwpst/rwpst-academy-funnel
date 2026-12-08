/* Shared free-training catalog and SA registration gateway config.
   Do not put secrets, HMAC keys, Sheet IDs, or private credentials here.
   gateway.webAppUrl is the public Apps Script /exec URL only (set after deploy). */
window.RWPST_TRAINING = Object.freeze({
  market: "sa",
  previewSeconds: 180,
  /* Relative sales links: from track pages use ../../ and from hub use ../ */
  salesPageHrefFromTrack: "../../",
  salesPageHrefFromHub: "../",
  launchPriceLabel: "99 ر.س",
  productName: "AI Skills for Work, Creation & Income Opportunities",
  courseIdentityEn: "AI Skills for Work, Creation & Income Opportunities",
  courseIdentityAr: "مهارات الذكاء الاصطناعي للعمل والإبداع وصناعة فرص الدخل",
  gateway: Object.freeze({
    /* Public Apps Script Web App /exec URL (no secrets). */
    webAppUrl: "https://script.google.com/macros/s/AKfycbxzBhCuIQjJKsNoLxGUHH73TOmCOyHoDaeGAei3rvtXcvF3QRy2-N_DfxRtyBjVCruCGw/exec"
  }),
  channelNote: Object.freeze({
    titleAr: "مكتبة التدريب العملي المجانية",
    bodyAr: "قناة التدريب تضم مشاريع منشورة ومتنامية: إنشاء منتج رقمي، تصميم معماري بمساعدة الذكاء الاصطناعي، ومواد عملية حول إنشاء الصور والفيديو بالذكاء الاصطناعي. الأجزاء غير المنشورة تبقى Coming Soon بلا مشغّل."
  }),
  trackOrder: Object.freeze(["track-a", "track-b"]),
  tracks: Object.freeze({
    "track-a": Object.freeze({
      id: "track-a",
      href: "track-a/",
      kickerAr: "المسار أ · AI Creator Skills",
      titleAr: "إنشاء منتج رقمي",
      titleEn: "Digital Product Creation",
      summary: "مشروع عملي لبناء منتج رقمي خطوة بخطوة — بما في ذلك Dashboard تفاعلية بـ ChatGPT وExcel. الأجزاء 1 و2 و3 منشورة الآن؛ الجزء الرابع قادم.",
      buildWhat: "لوحة معلومات / منتج رقمي عملي يمكن متابعته عبر الأجزاء المنشورة.",
      skillsShown: Object.freeze([
        "تنظيم فكرة منتج رقمي وتحويلها إلى تنفيذ مرتّب.",
        "استخدام الذكاء الاصطناعي في البناء والتحسين داخل المشروع.",
        "فهم الفرق بين اتباع خطوات جاهزة وفهم منطق العمل."
      ]),
      objective: "متابعة مشروع حقيقي لإنشاء منتج رقمي، ورؤية كيف تُطبَّق مهارات الإبداع والإنتاج بمساعدة الذكاء الاصطناعي.",
      learnerSees: "بناء المنتج على مراحل عبر الأجزاء المنشورة، مع التركيز على التطبيق العملي لا على الشرح النظري وحده.",
      concepts: "تنظيم العمل، توجيه الذكاء الاصطناعي داخل مهمة إنتاجية، ومراجعة النتائج قبل الانتقال للخطوة التالية.",
      beyondCopying: "الهدف أن تفهمي لماذا تُتَّخذ كل خطوة، وكيف تُعيدين تطبيق المنطق على مشروعك الخاص — لا أن تنسخي الواجهة حرفيًا.",
      primaryPath: false,
      /* Static pre-register showcase (no YouTube until verify). Path is relative to track pages. */
      staticPreview: Object.freeze({
        imageSrc: "../../../assets/images/dashboard-track-a.png",
        imageAlt: "لقطة من لوحة الميزانية — مشروع ميزانيتي ببساطة",
        titleAr: "مشروع عملي: إنشاء منتج رقمي",
        bodyAr: "يشرح هذا التدريب بناء Dashboard تفاعلية باستخدام ChatGPT وExcel خطوة بخطوة.",
        partsNoteAr: "يتكوّن المسار من أربعة أجزاء: ثلاثة منشورة الآن، والجزء الرابع قادم."
      }),
      outcomes: Object.freeze([
        "تتعرّفين على مسار إنشاء منتج رقمي بشكل مرتّب.",
        "تشاهدين تطبيقًا عمليًا عبر الأجزاء المنشورة.",
        "تستعدين لاستكمال الأجزاء القادمة عند نشرها."
      ]),
      parts: Object.freeze([
        Object.freeze({
          id: "a-p1",
          part: 1,
          titleAr: "الجزء الأول",
          titleEn: "Part 1",
          durationMin: 43,
          description: "بداية مشروع المنتج الرقمي: ترتيب الفكرة والبناء الأولي بمساعدة الذكاء الاصطناعي.",
          status: "live",
          embedId: "NXcd4OTXaAk"
        }),
        Object.freeze({
          id: "a-p2",
          part: 2,
          titleAr: "الجزء الثاني",
          titleEn: "Part 2",
          durationMin: 51,
          description: "استكمال البناء العملي للمنتج الرقمي وتحسين النتائج خطوة بخطوة.",
          status: "live",
          embedId: "o5AwU53KGgA"
        }),
        Object.freeze({
          id: "a-p3",
          part: 3,
          titleAr: "الجزء الثالث",
          titleEn: "Part 3",
          durationMin: null,
          description: "بناء Dashboard تفاعلية باستخدام ChatGPT وExcel — الجزء الثالث.",
          status: "live",
          embedId: "ONv92SVOh2w"
        }),
        Object.freeze({
          id: "a-p4",
          part: 4,
          titleAr: "الجزء الرابع",
          titleEn: "Part 4",
          durationMin: null,
          description: "سيُعلن عن هذا الجزء عند النشر.",
          status: "upcoming",
          embedId: ""
        })
      ])
    }),
    "track-b": Object.freeze({
      id: "track-b",
      href: "track-b/",
      kickerAr: "المسار ب · الأساسي نحو الكورس",
      titleAr: "التصميم المعماري باستخدام RWPST AI Studio",
      titleEn: "Architectural Design using RWPST AI Studio",
      summary: "رحلة عملية من متطلبات العميل لمنزل حديث إلى تصميم أوضح، مع تحليل الطلب واستخدام أدوات الذكاء الاصطناعي وRWPST AI Studio.",
      buildWhat: "مسار تصميم معماري لمنزل حديث: من تحليل المتطلبات إلى توليد الصور والتقييم والتحسين والتصميم الداخلي.",
      skillsShown: Object.freeze([
        "تحليل متطلبات العميل واستخراج العناصر الأساسية.",
        "هندسة البرومبت وتوليد الصور ثم تقييم النتائج والتكرار.",
        "استخدام RWPST AI Studio لدعم سير عمل البرومبت العملي."
      ]),
      objective: "فهم كيف يتحوّل طلب عميل غير مرتّب إلى مسار تصميم أوضح بمساعدة الذكاء الاصطناعي وأدوات RWPST.",
      learnerSees: "تحليل المتطلبات، استخراج العناصر، بناء البرومبت، توليد الصور، التقييم، التحسين، ثم الاقتراب من التصميم الداخلي.",
      concepts: "السياق، القيود، التكرار التحسيني، وتقييم المخرج البصري قبل اعتماده.",
      beyondCopying: "ركّزي على منطق التحليل والتقييم: كيف تقرأين الطلب، وكيف تحكّمين جودة الصورة، وكيف تحسين البرومبت — لا على حفظ أوامر جاهزة فقط.",
      primaryPath: true,
      outcomes: Object.freeze([
        "تحليل متطلبات العميل واستخراج العناصر الأساسية للتصميم.",
        "بناء وتحسين البرومبت، وتوليد الصور، ثم تقييم النتائج والتكرار.",
        "الانتقال من الفكرة إلى تصميم داخلي أوضح باستخدام RWPST AI Studio."
      ]),
      parts: Object.freeze([
        Object.freeze({
          id: "b-p1",
          part: 1,
          titleAr: "الجزء الأول",
          titleEn: "Part 1",
          durationMin: 40,
          description: "تحليل متطلبات العميل، استخراج العناصر الأساسية، هندسة البرومبت، توليد الصور، التقييم، والتحسين.",
          status: "live",
          embedId: "DIGui2hma4A"
        }),
        Object.freeze({
          id: "b-p2",
          part: 2,
          titleAr: "الجزء الثاني",
          titleEn: "Part 2",
          durationMin: null,
          description: "سيُعلن عن هذا الجزء عند النشر.",
          status: "upcoming",
          embedId: ""
        }),
        Object.freeze({
          id: "b-p3",
          part: 3,
          titleAr: "الجزء الثالث",
          titleEn: "Part 3",
          durationMin: null,
          description: "سيُعلن عن هذا الجزء عند النشر.",
          status: "upcoming",
          embedId: ""
        }),
        Object.freeze({
          id: "b-p4",
          part: 4,
          titleAr: "الجزء الرابع",
          titleEn: "Part 4",
          durationMin: null,
          description: "سيُعلن عن هذا الجزء عند النشر.",
          status: "upcoming",
          embedId: ""
        })
      ])
    })
  })
});
