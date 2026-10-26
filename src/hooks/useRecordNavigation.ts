import { useApp } from "../context/AppContext"
import {
  focusNotificationTarget,
  NotificationTarget,
} from "../lib/notificationTarget"

/* Jump to a page/record, remembering where the user came from so the
   target can offer "Back to …" and keep the record highlighted. */
export default function useRecordNavigation() {
  const { activePage, setActivePage, setRedirect } = useApp()
  return (target: NotificationTarget) => {
    setRedirect({
      from: activePage,
      page: target.page,
      section: target.section,
      recordId: target.recordId,
    })
    setActivePage(target.page)
    focusNotificationTarget(target)
  }
}
