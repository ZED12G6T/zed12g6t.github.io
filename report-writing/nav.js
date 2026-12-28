// قائمة محاضرات كتابة التقارير الهندسية - عند إضافة محاضرة جديدة تضيف سطر هنا فقط (الملفات بأرقام المحاضرات)
const lectures = [
  { name: "🏠 فهرس المادة", url: "index.html" },
  { name: "🌳 شجرة المفاهيم", url: "tree.html" },
  { name: "📝 الملخص الشامل", url: "summary.html" },
  { name: "🗺️ الخرائط الذهنية", url: "mindmaps.html" },
  { name: "المحاضرة 2 · أنواع التقارير", url: "lecture2.html" },
  { name: "المحاضرة 3 · خطوات الكتابة الناجحة", url: "lecture3.html" },
  { name: "المحاضرة 4 · كتابة تقرير المختبر", url: "lecture4.html" },
  { name: "المحاضرة 5 · خطوات البحث العلمي", url: "lecture5.html" },
  { name: "المحاضرة 6 · الهيكل الأساسي للتقرير", url: "lecture6.html" },
  { name: "المحاضرة 7 · السمات العامة للبحث العلمي", url: "lecture7.html" },
  { name: "المحاضرة 8 · المقترح البحثي والإلقاء", url: "lecture8.html" },
  { name: "المحاضرة 9 · أخلاقيات البحث العلمي", url: "lecture9.html" },
  { name: "🎯 10 · المراجعة الشاملة في ساعتين", url: "lecture10.html" }
];

function renderNavigation() {
  const select = document.getElementById("lecture-select");
  if (!select) return;

  // معرفة اسم الصفحة الحالية لتحديد الخيار المفعل تلقائياً
  let currentPath = window.location.pathname.split("/").pop();
  if (!currentPath) currentPath = "index.html";

  select.innerHTML = lectures.map(lec => `
    <option value="${lec.url}" ${currentPath === lec.url ? 'selected' : ''}>
      ${lec.name}
    </option>
  `).join('');
}

document.addEventListener("DOMContentLoaded", renderNavigation);
