/**
 * Opens a private file in a new tab once its temporary link arrives. The tab opens before the
 * request, or the browser would block it as a pop-up.
 */
export async function openFile(getUrl: () => Promise<string>): Promise<void> {
  // Not with 'noopener': that hides the new tab from us too, and it would stay empty.
  const tab = window.open('about:blank', '_blank')
  if (!tab) throw new Error('Allow pop-ups to open files')
  tab.opener = null
  try {
    tab.location.href = await getUrl()
  } catch (error) {
    tab.close()
    throw error
  }
}
