# ميقات: محوّل التاريخ الهجري والميلادي

**🌙 جرّبه مباشرة: https://miqat.basil7.sa/**

أداة مجانية تحوّل التاريخ من الهجري إلى الميلادي والعكس حسب **تقويم أم القرى** المعتمد في السعودية، مع تقويم شهري وحاسبة للعمر وحاسبة للأيام والمناسبات القادمة. تشتغل من المتصفح، وتتثبت على الجوال كتطبيق، وتعمل بدون إنترنت.

![لقطة شاشة](docs/screenshot.png)

## التصميم
الواجهة مبنية على **الأسطرلاب**، أداة علم الميقات اللي كان الفلكيون المسلمون يحسبون بها الأوقات والتقاويم:
- حلقة خارجية للشهور الميلادية، وحلقة داخلية للشهور الهجرية بأطوالها الحقيقية (٢٩ أو ٣٠ يوماً)
- **تدوّر الحلقة بإصبعك أو بالماوس** فيتغيّر التاريخ معها، أو تستخدم أسهم الكيبورد
- في المركز قمر يتغيّر طوره حسب التاريخ، وحوله ٢٨ علامة لمنازل القمر
- خط الرقعة للتواريخ الكبيرة، ووضع ليلي (لازوردي ونحاسي) ووضع نهاري

## المميزات
| | |
|---|---|
| **المحوّل** | تحويل فوري بالاتجاهين، ويرفض الأيام غير الموجودة (مثل ٣٠ في شهر عدده ٢٩)، ونسخ التاريخ ورابط مشاركة (`?h=1448-09-01`) |
| **مشاركة كصورة** | بطاقة جاهزة للواتساب فيها الأسطرلاب والتاريخ بالتقويمين |
| **التقويم الشهري** | الشهر كاملاً بالهجري والميلادي معاً، مع اليوم والمناسبات وعطلة نهاية الأسبوع، وقابل للطباعة |
| **حاسبة العمر** | عمرك بالتقويمين، وكم يوم عشت، ويوم ميلادك القادم بكل تقويم، وإضافته لتقويم جوالك مع تذكير |
| **حاسبة الأيام** | الفرق بين تاريخين (بالهجري والميلادي والأسابيع وأيام العمل)، أو التاريخ بعد مدة بالأيام أو الأسابيع أو الأشهر أو السنوات |
| **المناسبات** | رمضان، العشر الأواخر، العيدان، عشر ذي الحجة، عرفة، عاشوراء، الأيام البيض، رأس السنة الهجرية، يوم التأسيس، يوم العلم، اليوم الوطني، على خط زمني، مع ملف تقويم لخمس سنوات |
| **تطبيق** | يتثبت على الجوال والكمبيوتر، ويعمل بدون إنترنت |
| **صفحات البحث** | أكثر من ٦٧٠٠ صفحة ثابتة تجاوب أسئلة Google مباشرة: كل يوم هجري وميلادي (١٤٤٤–١٤٥٢ هـ / ٢٠٢٣–٢٠٣١م)، تقويم كل شهر وسنة، «متى رمضان ١٤٤٨»، «كم باقي على العيد»، «التاريخ الهجري اليوم»، مع sitemap وبيانات منظمة |
| **الخصوصية** | بدون تتبع ولا كوكيز، والخطوط مستضافة داخل المشروع، وما يخرج أي شيء من جهازك |

| التقويم الشهري | حاسبة الأيام | بطاقة المشاركة |
|---|---|---|
| ![التقويم](docs/screenshot-calendar.png) | ![الأيام](docs/screenshot-days.png) | ![البطاقة](docs/share-card.png) |

| الوضع النهاري | الجوال |
|---|---|
| ![نهاري](docs/screenshot-day.png) | ![جوال](docs/screenshot-mobile.png) |

> مواعيد رمضان والعيدين الفعلية تُعلن برؤية الهلال، وقد تختلف يوماً عن تقويم أم القرى.

## المكتبة على npm: `miqat`
منطق التحويل نفسه جاهز كمكتبة صغيرة (١١ KB، بدون اعتماديات) مع أنواع TypeScript:

```bash
npm i miqat
```

```js
import { toHijri, toGregorian, validateDate, upcomingOccasions, todayUTC } from 'miqat';
import { buildICS } from 'miqat/ics';

toHijri(2026, 11, 28);             // { y: 1448, m: 6, d: 18 }
toGregorian(1448, 9, 1);           // 2027-02-08T12:00:00Z
toGregorian(1448, 6, 30);          // null: جمادى الآخرة ١٤٤٨ فيه ٢٩ يوماً فقط
validateDate('h', { y: 1448, m: 6, d: 30 }); // { error: 'monthLength', field: 'd', len: 29 }
upcomingOccasions(todayUTC());     // [{ key: 'whiteDays', date, hijri, days: 3 }, { key: 'ramadan', ... }, ...]
```

تعتمد على تقويم `islamic-umalqura` المدمج في Node 18+ والمتصفحات الحديثة. النطاق المدعوم من ١٣٠٠ إلى ١٥٠٠ هـ (١٨٨٢–٢٠٧٧م).

## الجودة والاختبارات
| الفحص | النتيجة |
|---|---|
| اختبارات الوحدة (`npm test`) | ٢٨ اختباراً، منها ذهاب وإياب لكل يوم في النطاق (أكثر من ٧٠ ألف يوم) |
| اختبارات الواجهة (`npm run e2e`، Playwright) | ٤٣ اختباراً على سطح المكتب والجوال: التحويل، الروابط الخاطئة، الأسطرلاب بالسحب والكيبورد، التقويم، العمر، الأيام، ملفات التقويم، الصورة، العمل بدون نت |
| الوصولية (axe، WCAG 2.2 AA) | بدون مخالفات، بالوضعين الليلي والنهاري |
| Lighthouse سطح المكتب | ١٠٠ في الأداء والوصولية وأفضل الممارسات وSEO |
| Lighthouse الجوال | الوصولية وأفضل الممارسات وSEO ١٠٠، والأداء ٨٢–٨٧ في محاكاة الشبكة البطيئة (أول ظهور فعلي للمحتوى ~٠٫٣ ثانية) |
| سلاسة دوران الحلقات | ~٥٩ إطاراً/ثانية على جوال بمعالج أبطأ ٤ مرات |

كل دفعة على GitHub تشغّل اختبارات الوحدة واختبارات الواجهة وLighthouse، ولا يُنشر الموقع إلا إذا نجحت.

**تفاصيل تقنية:** الأسطرلاب مبني من طبقات SVG منفصلة، والحلقتان تدوران على مستوى المتصفح (compositor) بدون إعادة رسم. سطح القمر صورة جاهزة بدل فلاتر تُحسب في كل تحميل. الصفحة عليها سياسة أمان محتوى (CSP) تمنع أي سكربت خارجي.

## التشغيل محلياً
```bash
git clone https://github.com/BMD17/hijri-converter
cd hijri-converter
npm ci
npm run serve        # ثم افتح http://localhost:4173
npm test             # اختبارات الوحدة
npm run e2e          # اختبارات الواجهة (أول مرة: npx playwright install chromium)
```

## نشر المكتبة على npm
1. أنشئ حساباً على [npmjs.com](https://www.npmjs.com)، ومن **Access Tokens** أنشئ توكن من نوع **Automation**.
2. في الريبو: **Settings ← Secrets and variables ← Actions ← New repository secret** باسم `NPM_TOKEN`.
3. أنشئ **Release** جديد في GitHub بوسم `v1.0.0`، والـ workflow ينشر الحزمة تلقائياً بعد نجاح الاختبارات.

## الملفات
| الملف | الوصف |
|---|---|
| `index.html` | الواجهة والتصميم |
| `calendar.js` / `calendar.d.ts` | منطق التحويل والحساب (المكتبة المنشورة على npm) |
| `ics.js` / `ics.d.ts` | إنشاء ملفات التقويم (.ics) |
| `astrolabe.js` | رسم الأسطرلاب وتدويره والقمر |
| `card.js` | بطاقة المشاركة كصورة |
| `app.js` | ربط الواجهة |
| `i18n.js` | نصوص الواجهة بالعربي والإنجليزي |
| `sw.js`, `manifest.webmanifest`, `icons/` | التطبيق القابل للتثبيت والعمل بدون نت |
| `fonts/` | الخطوط (الرقعة، IBM Plex Sans Arabic، Cormorant Garamond) برخصة OFL |
| `tests/`, `e2e/` | اختبارات الوحدة والواجهة |
| `scripts/build.sh` | تجميع ملفات الموقع للنشر |
| `scripts/seo.mjs`, `seo.css`, `seo.js` | مولّد صفحات البحث وتنسيقها والجزء المتغيّر فيها (العد التنازلي واليوم) |
| `SPEC.md`, `PROMPT.md` | وثيقة المتطلبات والبرومبت المستخدم مع Claude Code |

---

## English

**Live: https://miqat.basil7.sa/**

**Miqat** is a free Hijri ↔ Gregorian date converter (Umm al-Qura, the calendar used in Saudi Arabia), designed as a working brass astrolabe: drag the Gregorian or Hijri ring and the date turns with it, with the moon's real phase at the centre.

- Converter with share links and a share-as-image card
- Monthly calendar in both calendars (printable), age calculator, days calculator (difference, working days, add or subtract days, weeks, months or years in either calendar)
- Islamic and Saudi occasions on a true-to-scale timeline, exportable as an `.ics` calendar file
- Installable app that works offline; Arabic and English, Arabic-Indic or Western digits, night and day themes
- No tracking, no cookies, no third-party requests

The conversion logic is packaged as a zero-dependency npm library, `miqat`, with TypeScript types (see above). Every push runs 28 unit tests, 33 Playwright interface tests (including axe accessibility checks) and Lighthouse before deploying.

## License
[MIT](LICENSE)
