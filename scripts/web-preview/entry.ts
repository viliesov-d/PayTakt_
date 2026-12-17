const design = new URLSearchParams(location.search).get('design')
if (design === 'b1') {
  document.title = 'PayTakt · Макет B1'
  void import('./b1/Preview')
} else {
  if (design && /^b1[1-5]$/.test(design)) {
    const revision = Number(design.slice(-1))
    document.title = 'PayTakt · Тест B1.' + revision
    document.documentElement.dataset.review = design
    void import('./b11/design.css')
    if (revision>=2) void import('./b12/design.css')
    if (revision>=3) void import('./b13/dock.css')
    if (revision>=4) void import('./b14/design.css')
    if (revision>=5) void import('./b15/prism.css')
  }
  void import('../../src/main')
}
