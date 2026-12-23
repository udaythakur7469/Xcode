// Where the auth dialogs open when the user clicks "Sign in to continue this
// chat" inside a shared chat.
//
// true  - the chat stays open and the auth dialog opens on top of it. A
//         reload with both ?sharedChat= and ?auth= in the URL brings both
//         back, login on top.
// false - fallback if stacking ever misbehaves in some browser: the chat
//         closes before the dialog opens (the old behaviour), and a reload
//         with both params brings back only the chat - ?auth= is dropped and
//         the user clicks the footer button again.
//
// Flip this one constant to switch; nothing else needs to change.
export const AUTH_OVER_SHARED_CHAT_ENABLED = true;
