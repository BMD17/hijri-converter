# ميقات: محوّل التاريخ الهجري والميلادي

**🌙 جرّبه مباشرة: https://bmd17.github.io/hijri-converter/**

أداة مجانية تحوّل التاريخ من الهجري إلى الميلادي والعكس حسب **تقويم أم القرى** المعتمد في السعودية. تشتغل من المتصفح بدون تثبيت ولا تسجيل.

![لقطة شاشة](docs/screenshot.png)

## التصميم
الواجهة مبنية على **الأسطرلاب**، أداة علم الميقات اللي كان الفلكيون المسلمون يحسبون بها الأوقات والتقاويم:
- حلقة خارجية للشهور الميلادية، وحلقة داخلية للشهور الهجرية بأطوالها الحقيقية (٢٩ أو ٣٠ يوماً)
- لما يتغيّر التاريخ تدور الحلقتان حتى يقف اليوم المختار تحت المؤشر النحاسي
- في المركز قمر بملمس واقعي يتغيّر طوره، وحوله ٢٨ علامة لمنازل القمر مع مؤشر لعمر القمر
- خط الرقعة للتواريخ الكبيرة، ووضع ليلي (لازوردي ونحاسي) ووضع نهاري

## المميزات
- تحويل فوري بالاتجاهين أثناء الكتابة، بدون زر "تحويل"
- يرفض الأيام غير الموجودة، مثل ٣٠ في شهر عدده ٢٩ يوماً، ويقول لك كم يوم في الشهر
- رسم لطور القمر في التاريخ المختار
- الفرق عن اليوم ("بعد شهرين و١١ يوماً")
- **حاسبة العمر**: عمرك بالهجري والميلادي معاً، وكم يوم عشت، ومتى يوم ميلادك القادم بكل تقويم
- المناسبات القادمة مع عدّ تنازلي: رمضان، العيدين، يوم عرفة، رأس السنة الهجرية، يوم التأسيس، واليوم الوطني
- نسخ التاريخ ورابط مشاركة يفتح على نفس التاريخ (`?h=1448-09-01` أو `?g=2027-02-08`)
- عربي وإنجليزي، أرقام عربية أو إنجليزية، ووضع ليلي ونهاري
- بدون تتبع ولا كوكيز، والخطوط مستضافة داخل المشروع، فما يتصل الموقع بأي جهة خارجية

| الوضع النهاري | الجوال |
|---|---|
| ![نهاري](docs/screenshot-day.png) | ![جوال](docs/screenshot-mobile.png) |

![حاسبة العمر](docs/screenshot-age.png)

## كيف يحسب؟
يعتمد على `Intl.DateTimeFormat` بتقويم `islamic-umalqura` المدمج في المتصفحات الحديثة (جداول ICU)، وكل الحساب بتوقيت UTC حتى ما ينزاح اليوم بسبب المنطقة الزمنية. النطاق المدعوم من ١٣٠٠ إلى ١٥٠٠ هـ (١٨٨٢–٢٠٧٧م).

> مواعيد رمضان والعيدين الفعلية تُعلن برؤية الهلال، وقد تختلف يوماً عن تقويم أم القرى.

## التشغيل محلياً
```bash
git clone https://github.com/BMD17/hijri-converter
cd hijri-converter
python3 -m http.server 8000   # ثم افتح http://localhost:8000
npm test                      # اختبارات الدقة (Node 20+)
```

الاختبارات تتحقق من التحويل ذهاباً وإياباً لكل يوم في النطاق (أكثر من ٧٠ ألف يوم)، ومن أطوال الشهور والسنوات، ومن حالات العمر الخاصة مثل مواليد ٢٩ فبراير، ومن رفض المدخلات الخاطئة.

## الجودة
| الفحص | الجوال | سطح المكتب |
|---|---|---|
| Lighthouse: الأداء | ٩٤ | ١٠٠ |
| Lighthouse: الوصولية، أفضل الممارسات، SEO | ١٠٠ | ١٠٠ |
| axe (WCAG 2.2 AA) | بدون مخالفات | بدون مخالفات |
| سلاسة دوران الحلقات (جوال بمعالج أبطأ ٤ مرات) | ~٥٩ إطاراً/ثانية | |

الأسطرلاب مبني من طبقات SVG منفصلة: الحلقتان تدوران بتحويل CSS على مستوى المتصفح (compositor) فلا يُعاد رسم القمر المفلتر أثناء الحركة. الصفحة عليها سياسة أمان محتوى (CSP) تمنع أي سكربت خارجي.

## الملفات
| الملف | الوصف |
|---|---|
| `index.html` | الواجهة والتصميم |
| `astrolabe.js` | رسم الأسطرلاب وتحريك الحلقتين والقمر |
| `i18n.js` | نصوص الواجهة بالعربي والإنجليزي |
| `fonts/` | الخطوط (الرقعة، IBM Plex Sans Arabic، Cormorant Garamond) برخصة OFL |
| `og.png` | صورة المعاينة عند مشاركة الرابط |
| `calendar.js` | منطق التحويل (دوال نقية قابلة لإعادة الاستخدام) |
| `app.js` | ربط الواجهة |
| `tests/` | اختبارات `node --test` |
| `SPEC.md` | وثيقة المتطلبات |
| `PROMPT.md` | البرومبت المستخدم لبناء المشروع بـ Claude Code |

---

## English

**Live: https://bmd17.github.io/hijri-converter/**

**Miqat** is a free, zero-dependency Hijri ↔ Gregorian date converter, designed as a working brass astrolabe: the Gregorian and Hijri month rings turn to bring your date under the pointer, with the moon's real phase at the centre. It's that follows the **Umm al-Qura** calendar used in Saudi Arabia.

- Converts instantly in both directions and rejects days that don't exist (for example the 30th of a 29-day month)
- Moon phase drawing, time from today, and upcoming occasions with countdowns
- **Age calculator**: your age in both calendars, days lived, and your next Hijri and Gregorian birthdays
- Copy the result or a shareable link (`?h=1448-09-01` / `?g=2027-02-08`)
- Arabic and English, Arabic-Indic or Western digits, night and day themes
- No tracking, no cookies, and everything runs in your browser

Built on the browser's `Intl` `islamic-umalqura` calendar, so there is no lookup table to maintain. Supported range: 1300–1500 AH (1882–2077 CE). Run `npm test` for the accuracy suite.

## License
[MIT](LICENSE)
