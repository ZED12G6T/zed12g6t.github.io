// قائمة محاضرات تحليل الدوائر الكهربائية 2 - عند إضافة محاضرة جديدة تضيف سطر هنا فقط
const lectures = [
  { name: "🏠 فهرس المادة", en: "🏠 Course index", url: "index.html" },
  { name: "المحاضرة 1 · الإشارات الجيبية", en: "Lecture 1 · Sinusoids", url: "lecture1.html" },
  { name: "المحاضرة 2 · الفيزورات", en: "Lecture 2 · Phasors", url: "lecture2.html" },
  { name: "المحاضرة 3 · علاقات R و L و C", en: "Lecture 3 · R, L and C relations", url: "lecture3.html" },
  { name: "المحاضرة 4 · المعاوقة والمسامحة", en: "Lecture 4 · Impedance & admittance", url: "lecture4.html" },
  { name: "المحاضرة 5 · كيرشوف وتوصيل المعاوقات", en: "Lecture 5 · Kirchhoff & impedance combinations", url: "lecture5.html" },
  { name: "المحاضرة 6 · تحليل العقد والحلقات", en: "Lecture 6 · Nodal & mesh analysis", url: "lecture6.html" },
  { name: "المحاضرة 7 · مكافئ ثيفنن ونورتن", en: "Lecture 7 · Thevenin & Norton", url: "lecture7.html" },
  { name: "المحاضرة 8 · القدرة اللحظية والمتوسطة", en: "Lecture 8 · Instantaneous & average power", url: "lecture8.html" },
  { name: "المحاضرة 9 · أقصى قدرة والقيمة الفعالة", en: "Lecture 9 · Max power transfer & RMS", url: "lecture9.html" },
  { name: "المحاضرة 10 · القدرة المركبة ومعامل القدرة", en: "Lecture 10 · Complex power & power factor", url: "lecture10.html" },
  { name: "🔌 مراجعة 9 و10 · القوانين موصولة", en: "🔌 Review 9 & 10 · Wired formulas (Arabic)", url: "review-9-10.html" },
  { name: "المحاضرة 11 · حفظ القدرة وتصحيح معامل القدرة", en: "Lecture 11 · Power conservation & pf correction", url: "lecture11.html" },
  { name: "المحاضرة 12 · ثلاثي الطور ونجمة-نجمة", en: "Lecture 12 · Three-phase & wye-wye", url: "lecture12.html" },
  { name: "المحاضرة 13 · نجمة-دلتا ودلتا-دلتا ودلتا-نجمة", en: "Lecture 13 · Y-Δ, Δ-Δ & Δ-Y", url: "lecture13.html" },
  { name: "المحاضرة 14 · القدرة في النظام المتزن", en: "Lecture 14 · Power in a balanced system", url: "lecture14.html" },
  { name: "المحاضرة 15 · الأنظمة غير المتزنة", en: "Lecture 15 · Unbalanced systems", url: "lecture15.html" },
  { name: "المحاضرة 16 · رنين التوالي والتوازي", en: "Lecture 16 · Series & parallel resonance", url: "lecture16.html" },
  { name: "📝 حل الاختبار · RC والحلقات وأقصى قدرة", en: "📝 Exam solution · RC, mesh & max power", url: "exam1.html" }
];

function renderNavigation() {
  const select = document.getElementById("lecture-select");
  if (!select) return;

  // معرفة اسم الصفحة الحالية لتحديد الخيار المفعل تلقائياً
  let currentPath = window.location.pathname.split("/").pop();
  if (!currentPath) currentPath = "index.html";

  select.innerHTML = lectures.map(lec => `
    <option value="${lec.url}" ${currentPath === lec.url ? 'selected' : ''}>
      ${document.documentElement.lang === 'en' && lec.en ? lec.en : lec.name}
    </option>
  `).join('');
}

document.addEventListener("DOMContentLoaded", renderNavigation);

/* إصلاح الجوال: كل ما تغيّر القسم الحالي، lecture.js يوسّط زره في شريط الأقسام بـ scrollIntoView.
   في كروم الجوال هذا الأمر يحرك الصفحة نفسها بعد، فلو كنت تنزل بسرعة يرجعك لفوق شوي.
   هنا نخلي التوسيط يحرك شريط الأقسام بس، والصفحة ما تنلمس. */
(function () {
  const orig = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (opt) {
    const bar = this.closest && this.closest('#pills .pills-in, #pills');
    if (!bar || !opt || typeof opt !== 'object' || opt.inline !== 'center') return orig.apply(this, arguments);
    const r = this.getBoundingClientRect(), s = bar.getBoundingClientRect();
    bar.scrollBy({ left: (r.left + r.width / 2) - (s.left + s.width / 2), behavior: opt.behavior === 'smooth' ? 'smooth' : 'auto' });
  };
})();
