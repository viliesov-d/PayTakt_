// Keep the design study separate from A1, including Firebase initialization and styles.
if (new URLSearchParams(location.search).get('design') === 'b1') {
  document.title = 'PayTakt · Макет B1'
  void import('./b1/Preview')
} else {
  void import('../../src/main')
}
