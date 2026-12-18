const design = new URLSearchParams(location.search).get('design')
if (design === 'b1') {
  document.title = 'PayTakt · Макет B1'
  void import('./b1/Preview')
} else {
  if (design && /^b1[1-7]$/.test(design)) {
    const revision = Number(design.slice(-1))
    document.title = 'PayTakt · Тест B1.' + revision
    document.documentElement.dataset.review = design
    if (revision===7) void import('./b17/panel.css')
    if (revision<5) {
      void import('../../src/web/layout.css')
      if (revision>=2) void import('../../src/web/navigation.css')
      if (revision>=3) void import('../../src/web/dock.css')
      if (revision>=4) void import('../../src/web/controls.css')
    }
  }
  void import('../../src/main')
}
