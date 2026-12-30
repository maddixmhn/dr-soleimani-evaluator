export const name='X-RAY'
const i=(url,en,fa,about,aboutFa)=>({url,title:[en,fa],about:[about,aboutFa]})
export const groups=[
  {title:['Evaluation','ارزیابی'],items:[
    i('/docs/projects/index.html','Projects','پروژه‌ها','Measured projects with a conclusion','پروژه‌های سنجیده‌شده با نتیجه'),
    i('/lab/index.html','Data lab','آزمایشگاه داده','Load your data and measure it','دادهٔ خود را بسنجید'),
    i('/lab/capacity.html','Queue model','مدل صف','Waiting time and capacity','زمان انتظار و ظرفیت'),
    i('/room/room.html','FaranLMS monitor','پایش FaranLMS','The university, seen by the evaluator','دانشگاه از نگاه ارزیاب')]},
  {title:['Dashboards','داشبوردها'],items:[
    i('/dashboard.html','First dashboard','داشبورد نخست','The dashboard before the new one','داشبورد پیش از نسخهٔ جدید'),
    i('/archive.html','Course page','صفحهٔ درس','Tools, downloads and course files','ابزارها، دریافت‌ها و پرونده‌های درس')]},
  {title:['Papers and talks','مقاله و ارائه'],items:[
    i('/docs/article.html','Article','مقاله','The paper of the project','مقالهٔ پروژه'),
    i('/docs/presentation.html','Presentation','ارائه','Slides of the performance course','اسلایدهای درس ارزیابی کارایی'),
    i('/docs/seminar.html','Seminar','سمینار','Short page for the seminar','صفحهٔ کوتاه سمینار'),
    i('/docs/semester-web.html','Semester report','گزارش نیمسال','Performance of the semester','عملکرد نیمسال'),
    i('/docs/evaluation-article.pdf','Article (PDF)','مقاله (PDF)','For printing','برای چاپ'),
    i('/docs/evaluation-presentation.pdf','Slides (PDF)','اسلایدها (PDF)','For printing','برای چاپ')]},
  {title:['Maps and evidence','نقشه‌ها و مدارک'],items:[
    i('/topology/index.html','Service map','نقشهٔ سرویس‌ها','All services and their links','همهٔ سرویس‌ها و پیوندشان'),
    i('/topology/campus-sources.html','Sources','منابع','Guide and sources of the university','راهنما و منابع دانشگاه'),
    i('/topology/term-review.html','Term review','بررسی نیمسال','A dropped semester, step by step','پروندهٔ حذف نیمسال، گام به گام'),
    i('/docs/execution-evidence.png','Proof of a run','مدرک اجرا','Picture of a finished run','تصویر یک اجرای کامل'),
    i('/docs/n8n-execution-19.jpg','Workflow run','اجرای گردش کار','Picture from n8n','تصویر از n8n'),
    i('/docs/verified-evaluation-lab.jpg','Checked lab run','اجرای تأییدشده','Picture from the lab','تصویر از آزمایشگاه')]}
]
