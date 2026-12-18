// Only the isolated emulator uses preview-specific storage. The displayed
// components, calculations and original editors come from the application.
export function review(source, id, replaceOnce) {
  const edit = (from, to) => { source = replaceOnce(source, from, to) }
  const active = `const reviewId = document.documentElement.dataset.review
    const b11 = !!reviewId
  `
  if (id.endsWith('/src/App.tsx')) {
    edit("const v = localStorage.getItem('paytakt-theme')",
      "const v = (b11 && localStorage.getItem('paytakt-theme-'+reviewId)) || localStorage.getItem('paytakt-theme')")
    edit("localStorage.setItem('paytakt-theme',value)",
      "localStorage.setItem(b11 ? 'paytakt-theme-'+reviewId : 'paytakt-theme',value)")
    edit('if(session && !session.demo)updateProfileTheme', 'if(!b11 && session && !session.demo)updateProfileTheme')
    edit("if(profile.theme==='light'||profile.theme==='dark'||profile.theme==='system')",
      "if(!b11 && (profile.theme==='light'||profile.theme==='dark'||profile.theme==='system'))")
    return active + source
  }
  if (id.endsWith('/src/lib/calendarLayout.ts')) {
    edit('const key=(workspace:string)=>', "const key=(workspace:string)=>(b11 ? reviewId+':' : '') + ")
    return active + source
  }
  if (id.endsWith('/src/lib/uiPreferences.ts')) {
    edit("= 'paytakt-appearance-v1'", "= b11 ? 'paytakt-appearance-'+reviewId : 'paytakt-appearance-v1'")
    edit('localStorage.getItem(APPEARANCE_STORAGE_KEY)',
      "localStorage.getItem(APPEARANCE_STORAGE_KEY) ?? (reviewId==='b11' ? localStorage.getItem('paytakt-appearance-v1') : null)")
    return active + source
  }
  return source
}
