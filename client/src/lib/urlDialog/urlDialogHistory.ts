// How the URL actually gets updated is up to the caller of the controller
// (that's what keeps urlDialogController.ts testable). In the app it's this.
//
// It's the browser's own history.replaceState, which Next.js (14.1+) hooks
// into: usePathname / useSearchParams pick the change up and the router state
// stays in step. It's used here instead of router.replace on purpose - the
// address bar changes IMMEDIATELY, so two writes in the same tick (close the
// AI chat, then open the login dialog) each start from the address the
// previous one left, instead of the second one starting from the old address
// and putting the first one's param back.
export type ReplaceUrlDialogUrl = (url: string) => void;

export const replaceUrlDialogUrl: ReplaceUrlDialogUrl = (url) => {
  window.history.replaceState(null, "", url);
};
