const design = new URLSearchParams(location.search).get('design')
if (design === 'b1') {
  document.title = 'PayTakt · Макет B1'
  void import('./b1/Preview')
} else {
  if (design === 'b11' || design === 'b12') {
    document.title = design === 'b12' ? 'PayTakt · Тест B1.2' : 'PayTakt · Тест B1.1'
    document.documentElement.dataset.review = design
    void import('./b11/design.css')
    if (design === 'b12') void import('./b12/design.css')
  }
  void import('../../src/main')
}
