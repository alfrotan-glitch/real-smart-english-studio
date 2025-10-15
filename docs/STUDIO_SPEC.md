# استودیو پیشنهادی — مشخصات برای App-Builder

این سند (فارسی) برای تیم اپ‌بیلدر است و دقیقاً توضیح می‌دهد که چگونه «استودیو» باید دو حالت متمایز داشته باشد: Builder Mode و Output Mode. اگر پیاده‌سازی از این مشخصات منحرف شود و خروجی‌ها ناخوانا بمانند، مسئولیت کیفیت خروجی روی تیم اپ‌بیلدر است.

## خلاصه اجرایی

- دو حالت واضح: `Builder Mode` (پر کردن فرم‌ها و تنظیمات) و `Output Mode` (مطالعه، مرور، دانلود و مدیریت دارایی‌ها).
- حرکت بین دو حالت با Stepper و دکمه «Review & Generate» انجام شود.
- گرید پاسخ‌گو 12 ستونه، فواصل مضارب 8px، ماکزیمم عرض محتوا 1200px.

---

## 1) اطلاعات معماری

- دو مسیر واضح:
  - Builder Mode: فرم‌ها، گام‌ها، پیش‌نمایش کوچک مربوط به هر گام.
  - Output Mode: محیط مطالعه تمام‌قد برای بوکلت/PDF/Script/SEO/Media.
- گرید: 12 ستونه (مرجع: Bootstrap grid). Max width: 1200px. Gutters مضارب 8px.

---

## 2) Builder Mode (گام‌های تولید)

الگوی چیدمان و تعاملات برای هر گام:

- چینش دو ستونه: چپ 66% (فرم گام‌به‌گام)، راست 34% (پیش‌نمایش کوچک و زمینه‌ای متعلق به همان گام).
- Progressive disclosure: تنظیمات پیشرفته در Disclosure بسته باشند؛ پیش‌فرض‌ها ساده.
- هر گام: حداکثر 5–7 تصمیم، اگر بیشتر شد زیرگام بساز.
- اعتبارسنجی: mode = onBlur؛ پیام خطا غیرتهاجمی؛ بعد از اصلاح پیام خطا حذف شود؛ فیلدهای معتبر تیک سبز بگیرند.
- لیبل بالای فیلد؛ placeholder فقط نمونه؛ راهنمای کوتاه زیر فیلد.
- دکمه‌ها: اهداف تعاملی حداقل 24×24 CSS px، فاصله کافی اطراف دکمه‌ها.
- کنتراست: متن >= 4.5:1; UI >= 3:1.
- فوتر مرحله‌ای: Previous / Next / Save Draft + Progress.

---

## 3) Output Mode (محیط مطالعه و خروجی‌ها)

هدف: خروجی‌ها باید خوانا باشند؛ پنل راستِ کوچک باید حذف شود و یک محیط اختصاصی Output ساخته شود.

### 3.1 ساختار سه‌پنل قابل تغییر اندازه

- چپ: فهرست دارایی‌ها (Assets). گروه‌ها: Booklet, PDF, Script, SRT/VTT, SEO Bundle, Cover, Thumbs, Audio, Video.
  - جست‌وجو، فیلتر بر اساس وضعیت، و نشان دادن وضعیت ساخت.
- مرکز (Viewer): حداقل 70% عرض (قابل تغییر)؛ نمایشگر تمام‌قد برای PDF/Booklet.
  - امکانات: Fit-width, Fit-page, zoom [100,125,150,200], page-by-page navigation, optional thumbnail sidebar.
  - Text view (Script/SEO): دو ستونه، wrap حدود 65ch، outline سمت چپ یا راست.
  - Audio/Video: کنترل‌های استاندارد و waveform/seek.
- راست: Metadata & Actions: download, copy link, open in new tab, share, regenerate partial.

### 3.2 Fullscreen و Pop-out

- Viewer باید real-fullscreen (صفحهٔ کامل مرورگر) را پشتیبانی کند.
- Pop-out: هر منبع را بتوان در تب/پنجرهٔ جدید باز کرد.
- اگر از مودال استفاده می‌شود، از الگوی WAI-ARIA Dialog با مدیریت فوکوس استفاده شود.

### 3.3 خوانایی تم‌ها

- حتی در تم تاریک، بوم Viewer روشن و با سایهٔ کاغذ برای حداکثر کنتراست متن.
- فونت بدنه: حداقل 16px؛ فاصله خطوط مناسب برای خواندن بلندمدت.

### 3.4 عملکرد

- Lazy-load صفحات PDF و مجازی‌سازی thumbnails.
- اگر محتوا در حال ساخته‌شدن است، اسکلتون و پیام وضعیت نشان داده شود.

---

## 4) مسیر کاربری (Flow)

1. کاربر فرم‌ها را در Builder Mode پر می‌کند.
2. روی «Review & Generate» می‌زند.
3. اپ به Output Mode هدایت می‌شود و ساخت آغاز می‌شود؛ نمایش پیشرفت در مرکز/چپ.
4. دارایی‌ها آماده‌شده در پنل چپ ظاهر می‌شوند؛ کاربر یکی را انتخاب می‌کند.
5. انتخاب‌شده در Viewer مرکزی باز می‌شود و کاربر می‌تواند دانلود/اشتراک/بازبینی را از پنل راست انجام دهد.

---

## 5) JSON بلوپرینت (برای اپ‌بیلدر)

```json
{
  "routes": [
    { "path": "/studio/build", "mode": "builder" },
    { "path": "/studio/output", "mode": "output" }
  ],
  "builder": {
    "layout": { "grid": 12, "left": 8, "right": 4, "maxWidth": 1200 },
    "steps": [
      { "id": "identity", "required": ["channelName", "audience"] },
      { "id": "lesson", "required": ["level", "topic"] },
      { "id": "hosts", "required": ["host1"] },
      { "id": "style", "required": ["podcastStyle"] },
      { "id": "production" },
      { "id": "review" }
    ],
    "validation": { "mode": "onBlur", "positiveTicks": true },
    "a11y": {
      "targetMin": { "cssPx": 24 },
      "contrast": { "text": ">=4.5:1", "ui": ">=3:1" }
    }
  },
  "output": {
    "layout": { "left": 3, "center": 7, "right": 2, "resizable": true, "fullscreen": true },
    "assets": [
      "booklet",
      "pdf",
      "script",
      "srt",
      "vtt",
      "seo",
      "cover",
      "thumbs",
      "audio",
      "video"
    ],
    "viewer": {
      "pdf": {
        "fit": ["width", "page"],
        "zoom": [100, 125, 150, 200],
        "thumbnails": true,
        "lazyPages": true
      },
      "text": { "columns": 2, "wrap": "65ch" },
      "media": { "controls": true }
    },
    "actions": ["download", "copyLink", "openInNewTab", "share", "regeneratePartial"]
  }
}
```

---

## 6) الگوهای نوشتار و خطا

- پیام‌ها کوتاه و عملی باشند: مثال: "API key پیدا نشد. برای ادامه، Settings را باز کن.".
- صفحهٔ خالی هرگز نگذارید؛ یک Empty state با CTA نمایش دهید.
- خطاهای مهم بالای هر گام خلاصه شوند و خطاهای مربوط به فیلد در محل فیلد نشان داده شوند.

---

## 7) معیارهای پذیرش (Acceptance Criteria)

- گرید 12 ستونه، maxWidth = 1200px، gutters مضارب 8px.
- لیبل بالای فیلد؛ placeholder صرفاً نمونه باشد.
- Progressive disclosure برای گزینه‌های پیشرفته.
- اعتبارسنجی onBlur با positive ticks.
- اهداف تعاملی حداقل 24×24 CSS px؛ ترجیحاً نزدیک به 44×44 برای تاچ.
- Contrast مطابق WCAG AA.
- Viewer مرکزی در Output Mode حداقل 70% عرض را اشغال کند و Pop-out/Fullscreen پشتیبانی شود.

---

## 8) نکات پیاده‌سازی فنی برای توسعه‌دهنده

- استفاده از CSS variables برای spacing/tokenization: `--space-1: 8px; --space-2: 16px;` و غیره.
- از یک grid system استاندارد (Bootstrap یا CSS Grid helper) با 12 ستون استفاده کنید.
- Viewer پی‌دی‌اف: از `pdf.js` یا `react-pdf` با lazy-loading صفحات استفاده کنید.
- برای دوحالت routing از مسیرهای `/studio/build` و `/studio/output` استفاده کنید.
- برای accessibility: aria-labelledby، aria-describedby، role="dialog" به شکل استاندارد استفاده شود.

---

## 9) چک‌لیست توسعه (Developer checks)

- [ ] Layout renders with max-width 1200px and 12-column grid.
- [ ] Builder stepper shows correct required fields and prevents moving when required missing.
- [ ] Progressive disclosure hides advanced options by default.
- [ ] Output Mode viewer occupies >=70% by default; supports fullscreen/pop-out.
- [ ] Assets list shows build status and supports filters.
- [ ] PDF pages lazy-load; thumbnails virtualized.
- [ ] Accessibility audit: keyboard navigation, focus management, contrast passes.

---

## 10) نتیجه‌گیری

این مشخصات یک قرارداد دقیق برای تیم اپ‌بیلدر است. اگر استودیو مطابق این مشخصات ساخته شود، خروجی‌ها خواناتر، تعاملی‌تر، و قابل استفاده‌تر خواهند بود.
