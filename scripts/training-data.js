/* Shared free-training catalog and SA registration embed.
   Do not put secrets, IBAN, or private API keys here.
   Registration uses Google Forms; Sheets destination is managed in Google. */
window.RWPST_TRAINING = Object.freeze({
  market: "sa",
  previewSeconds: 180,
  /* Relative sales links: from track pages use ../../ and from hub use ../ */
  salesPageHrefFromTrack: "../../",
  salesPageHrefFromHub: "../",
  launchPriceLabel: "99 ر.س",
  productName: "Prompting Like a Pro + RWPST AI Studio",
  googleForm: Object.freeze({
    embedUrl: "https://docs.google.com/forms/d/e/1FAIpQLScVMP39sfuRq6W9BHhF544HW62Qe9CDywKqTx9NLNVJKAOYfw/viewform?embedded=true"
  }),
  trackOrder: Object.freeze(["track-a", "track-b"]),
  tracks: Object.freeze({
    "track-a": Object.freeze({
      id: "track-a",
      href: "track-a/",
      kickerAr: "المسار أ",
      titleAr: "إنشاء منتج رقمي",
      titleEn: "Digital Product Creation",
      summary: "مسار عملي لبناء منتج رقمي خطوة بخطوة، من الفكرة إلى التنفيذ عبر أربعة أجزاء.",
      primaryPath: false,
      outcomes: Object.freeze([
        "فهم مسار إنشاء منتج رقمي بشكل مرتب.",
        "متابعة تطبيق عملي عبر الأجزاء المنشورة.",
        "الاستعداد لاستكمال الأجزاء القادمة عند نشرها."
      ]),
      parts: Object.freeze([
        Object.freeze({
          id: "a-p1",
          part: 1,
          titleAr: "الجزء الأول",
          titleEn: "Part 1",
          durationMin: 43,
          description: "الجزء الأول من مسار إنشاء منتج رقمي.",
          status: "live",
          embedId: "NXcd4OTXaAk"
        }),
        Object.freeze({
          id: "a-p2",
          part: 2,
          titleAr: "الجزء الثاني",
          titleEn: "Part 2",
          durationMin: 51,
          description: "الجزء الثاني من مسار إنشاء منتج رقمي.",
          status: "live",
          embedId: "o5AwU53KGgA"
        }),
        Object.freeze({
          id: "a-p3",
          part: 3,
          titleAr: "الجزء الثالث",
          titleEn: "Part 3",
          durationMin: null,
          description: "سيُعلن عن هذا الجزء عند النشر.",
          status: "upcoming",
          embedId: ""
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
      summary: "رحلة عملية من متطلبات العميل إلى التصميم: تحليل الطلب، استخراج العناصر، هندسة البرومبت، توليد الصور، التقييم، التحسين، والتصميم الداخلي.",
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
