const design = new URLSearchParams(location.search).get('design')
if (design === 'b1') {
  document.title = 'PayTakt · Макет B1'
  void import('./b1/Preview')
} else {
  if (design === 'b11' || design === 'b12' || design === 'b13' || design === 'b14') {
    document.title = 'PayTakt · Тест B1.' + design.slice(-1)
    document.documentElement.dataset.review = design
    void import('./b11/design.css')
    if (design !== 'b11') void import('./b12/design.css')
    if (design === 'b13' || design === 'b14') void import('./b13/dock.css')
    if (design === 'b14') void import('./b14/design.css')
  }
  void import('../../src/main')
}
