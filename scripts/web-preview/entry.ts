const design = new URLSearchParams(location.search).get('design')
if (design === 'b1') {
  document.title = 'PayTakt · Макет B1'
  void import('./b1/Preview')
} else {
  if (design === 'b11') {
    document.title = 'PayTakt · Тест B1.1'
    document.documentElement.dataset.review = 'b11'
    void import('./b11/design.css')
  }
  void import('../../src/main')
}
