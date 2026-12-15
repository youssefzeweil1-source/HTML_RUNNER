const STORAGE_KEY = 'html-runner-draft-v1';
const DEFAULT_FILE = 'untitled.html';
const DEFAULT_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>صفحتي الأولى</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: Tahoma, sans-serif; background: linear-gradient(135deg, #eef2ff, #ecfeff); color: #172033; }
    .card { width: min(88%, 460px); padding: 32px; border-radius: 22px; background: rgba(255,255,255,.84); box-shadow: 0 24px 60px rgba(70,80,120,.15); text-align: center; }
    h1 { margin: 0 0 10px; color: #6d4aff; }
    p { color: #64748b; line-height: 1.8; }
    button { border: 0; border-radius: 10px; padding: 10px 16px; color: #fff; background: #0fb9a5; cursor: pointer; font-weight: bold; }
  </style>
</head>
<body>
  <main class="card">
    <h1>أهلًا بك في HTML Runner</h1>
    <p>عدّل هذا الكود من المحرر، ثم اضغط تشغيل لترى النتيجة هنا.</p>
    <button onclick="this.textContent = 'اشتغل الزر ✅'">جرّب الزر</button>
  </main>
</body>
</html>`;

const els = {
  editor: document.getElementById('codeEditor'),
  lineNumbers: document.getElementById('lineNumbers'),
  lineCount: document.getElementById('lineCount'),
  charCount: document.getElementById('charCount'),
  fileName: document.getElementById('fileName'),
  fileInput: document.getElementById('fileInput'),
  dropZone: document.getElementById('dropZone'),
  preview: document.getElementById('previewFrame'),
  emptyPreview: document.getElementById('emptyPreview'),
  previewTime: document.getElementById('previewTime'),
  runtimeStatus: document.getElementById('runtimeStatus'),
  statDot: document.querySelector('.stat-dot'),
  saveState: document.getElementById('saveState'),
  toast: document.getElementById('toast'),
  previewFrameWrap: document.getElementById('previewFrameWrap')
};

let currentFileName = DEFAULT_FILE;
let toastTimer;

function setEditorValue(value, fileName = currentFileName) {
  els.editor.value = value;
  currentFileName = fileName || DEFAULT_FILE;
  els.fileName.textContent = currentFileName;
  updateEditorMeta();
}

function updateEditorMeta() {
  const value = els.editor.value;
  const lines = value ? value.split('\n') : [''];
  els.lineNumbers.textContent = lines.map((_, i) => i + 1).join('\n');
  els.lineCount.textContent = `${lines.length.toLocaleString('ar-EG')} سطر`;
  els.charCount.textContent = `${value.length.toLocaleString('ar-EG')} حرف`;
  els.saveState.textContent = 'تعديلات غير محفوظة';
}

function saveDraft() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ html: els.editor.value, fileName: currentFileName }));
  els.saveState.textContent = 'محفوظ محليًا';
}

function loadDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.html) {
      setEditorValue(saved.html, saved.fileName || DEFAULT_FILE);
      return;
    }
  } catch (_) { /* ignore malformed local data */ }
  setEditorValue(DEFAULT_HTML);
}

function showToast(message) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add('show');
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
}

function buildPreviewDocument(html) {
  const bridge = `<script>(function(){\n  const send=(type,args)=>parent.postMessage({source:'html-runner-preview',type,args:args.map(String)},'*');\n  ['log','info','warn','error'].forEach(k=>{const old=console[k];console[k]=function(){send(k,[...arguments]);old.apply(console,arguments);};});\n  window.addEventListener('error',e=>send('error',[e.message+' @ '+e.lineno+':'+e.colno]));\n})();<\/script>`;
  if (/<\/body\s*>/i.test(html)) return html.replace(/<\/body\s*>/i, `${bridge}</body>`);
  return `${html}${bridge}`;
}

function runPreview() {
  const startedAt = performance.now();
  const html = els.editor.value.trim() || '<p style="font-family:sans-serif;padding:20px">لا يوجد كود لتشغيله.</p>';
  els.preview.srcdoc = buildPreviewDocument(html);
  els.emptyPreview.classList.add('hidden');
  els.runtimeStatus.textContent = 'المعاينة تعمل الآن';
  els.statDot.classList.add('active');
  els.previewTime.textContent = `آخر تشغيل: ${new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} · ${(performance.now() - startedAt).toFixed(1)}ms`;
  saveDraft();
}

function handleFile(file) {
  if (!file) return;
  const isHtml = file.type === 'text/html' || /\.html?$/i.test(file.name);
  if (!isHtml) { showToast('اختار ملف HTML أو HTM فقط.'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    setEditorValue(String(reader.result || ''), file.name);
    saveDraft();
    showToast(`تم تحميل ${file.name}`);
    runPreview();
  };
  reader.onerror = () => showToast('تعذر قراءة الملف.');
  reader.readAsText(file);
}

function downloadCurrentHtml() {
  const blob = new Blob([els.editor.value], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = currentFileName.toLowerCase().endsWith('.html') ? currentFileName : `${currentFileName}.html`;
  link.click();
  URL.revokeObjectURL(url);
  showToast('تم تجهيز ملف HTML للتنزيل.');
}

function toggleFullscreen() {
  if (!document.fullscreenElement) els.previewFrameWrap.requestFullscreen?.();
  else document.exitFullscreen?.();
}

els.editor.addEventListener('input', updateEditorMeta);
els.editor.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); runPreview(); }
  if (event.key === 'Tab') { event.preventDefault(); const start = els.editor.selectionStart; els.editor.setRangeText('  ', start, els.editor.selectionEnd, 'end'); updateEditorMeta(); }
});
document.getElementById('runTopBtn').addEventListener('click', runPreview);
document.getElementById('refreshBtn').addEventListener('click', runPreview);
document.getElementById('downloadBtn').addEventListener('click', downloadCurrentHtml);
document.getElementById('fullscreenBtn').addEventListener('click', toggleFullscreen);
document.getElementById('resetBtn').addEventListener('click', () => { setEditorValue(DEFAULT_HTML); saveDraft(); runPreview(); showToast('رجعنا للمثال الافتراضي.'); });
document.getElementById('browseBtn').addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', event => handleFile(event.target.files?.[0]));
['dragenter', 'dragover'].forEach(type => els.dropZone.addEventListener(type, event => { event.preventDefault(); els.dropZone.classList.add('dragging'); }));
['dragleave', 'drop'].forEach(type => els.dropZone.addEventListener(type, event => { event.preventDefault(); els.dropZone.classList.remove('dragging'); }));
els.dropZone.addEventListener('drop', event => handleFile(event.dataTransfer.files?.[0]));
els.dropZone.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') els.fileInput.click(); });
window.addEventListener('message', event => {
  if (event.data?.source !== 'html-runner-preview') return;
  if (event.data.type === 'error') showToast(`خطأ داخل المعاينة: ${event.data.args?.[0] || 'غير معروف'}`);
});

loadDraft();
runPreview();
