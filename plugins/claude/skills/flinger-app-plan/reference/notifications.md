# Web notifications — a yes from a visitor, a message even when the tab is closed

**Flinger gives every app web notifications through its own Firebase. There is nothing to set up: no Firebase project, no keys, no
service worker to write.** Use it when the app has something worth telling a person after they leave: an order is ready, a booking
is in an hour, someone replied, a price dropped. Don't add it to an app that has nothing to say — a notification nobody wanted is
how people turn them off for good.

## 1. In the page

Add one script tag to every page that can ask. Flinger serves it on the app's own address:

```html
<script src="/__flinger/push.js" defer></script>
```

It defines `Flinger.push`:

| Call | What it does |
|---|---|
| `Flinger.push.supported()` | `true` when this browser can get notifications |
| `Flinger.push.permission()` | `"granted"`, `"denied"`, `"default"` or `"unsupported"` |
| `Flinger.push.enable({ userRef })` | asks the visitor, signs the browser up; resolves `{ ok: true }` or `{ ok: false, reason }` |
| `Flinger.push.identify(userRef)` | already said yes? tell Flinger who this is now (call it after sign-in) — asks nothing |
| `Flinger.push.disable()` | stops notifications on this browser |
| `Flinger.push.status()` | `{ supported, permission, subscribed }` |

`reason` is one of `denied`, `dismissed`, `unsupported`, `ios-install-first`, `off`, `refused`, `error`.

**Rules that keep it working:**

- **Call `enable` from a click, never on page load.** Browsers hide the question from pages that ask unprompted, and a "no" is
  permanent. Put a button (or a short line of explanation, then the button) that says what they'll hear about: "Tell me when my
  order is ready".
- **Treat every `ok: false` quietly.** `denied` → hide the button and say nothing more; `ios-install-first` → an iPhone or iPad
  only gets notifications once the app is added to the Home Screen: say so in one line, with how; `unsupported` / `off` → hide it.
  Never show a raw error.
- **Pass `userRef`** (the signed-in user's id, any string up to 200 characters) when the app has accounts — it's how the server
  notifies one person. Without accounts, leave it out and send to everyone.
- **Don't write a service worker** for this and **don't add the Firebase SDK**. Flinger's worker lives at `/__flinger/sw.js` and
  can't clash with one the app has of its own.
- If the app sets a Content-Security-Policy, scripts must be allowed from `https://www.gstatic.com`.

```html
<button id="notify" hidden>Tell me when my order is ready</button>
<script>
  window.addEventListener("load", async () => {
    const btn = document.getElementById("notify");
    if (!window.Flinger || !Flinger.push.supported() || Flinger.push.permission() === "denied") return;
    if ((await Flinger.push.status()).subscribed) return;
    btn.hidden = false;
    btn.onclick = async () => {
      const r = await Flinger.push.enable({ userRef: window.currentUserId });
      btn.textContent = r.ok ? "You'll hear from us ✓" : r.reason === "ios-install-first"
        ? "Add this app to your Home Screen first" : "Notifications are off";
      if (r.ok) btn.disabled = true;
    };
  });
</script>
```

## 2. From the app's server

Flinger puts two variables in the app's environment as soon as its code mentions `/__flinger/push`: the address to post to
and a push key. Their exact names are in Flinger's live rules (GET https://go.flinger.ai/api/v1/capabilities?format=text, the notifications section); use them as given. **Never list them in `.env.example`** — Flinger supplies
them. Read them from the server, never the browser (the key sends as the app).

```js
await fetch(pushAddress, {                       // both from the environment, under the names in the live rules
  method: "POST",
  headers: { "content-type": "application/json", authorization: "Bearer " + pushKey },
  body: JSON.stringify({ title: "Order #42 is ready", body: "Come and get it while it's hot", url: "/orders/42",
                         tag: "order-42", user_ref: order.userId }),   // user_ref left out = everyone who said yes
});
```

| Field | |
|---|---|
| `title` | required, up to 100 characters |
| `body` | up to 300 characters |
| `url` | where a tap goes: a path on the app (`/orders/42`) or an https address on the app's own domain — anything else becomes `/` |
| `icon` | an https address or a path |
| `tag` | a second notification with the same tag replaces the first |
| `user_ref` | one person's devices (what you gave `enable`); omit for everyone |

It answers `{ "sent": 2, "failed": 0, "removed": 0 }` (`removed`: devices that had unsubscribed and were dropped). A missing key or
notifications not being switched on is an error status, not a crash: wrap the call so a failed notification never fails the order.
Each app may send a fair-use number of notifications a day (the response says when it's reached); send fewer, more useful ones.

## 3. An app with no server

A static site can't send by itself. Its owner sends from **Flinger → Manage → Notifications** — a title, a message, everyone. Say so
in the hand-over, and tell them the number of people who've said yes shows there too.

## 4. If it doesn't work

- Nothing happens on the button → the page isn't on `https` (localhost is fine), or the permission was blocked earlier: the visitor
  clears it in the browser's site settings.
- `reason: "off"` → notifications aren't switched on at this Flinger yet (staging may differ from production).
- Subscribed but nothing arrives → the browser or the device is in a "do not disturb" mode; on iPhone the app must be on the Home Screen.
- It works on one device but not another → each browser signs up separately; `userRef` lets one person have several.
