# Modal Authorizer

A lightweight Manifest V3 browser extension for Chrome, Edge, and Brave that stops websites from opening modals and popups without your permission.

## Features

- **Automatic Modal Blocking**: Blocks native HTML `<dialog>` elements, ARIA dialogs (`role="dialog"`, `role="alertdialog"`, `aria-modal="true"`), and common custom `<div>` modals/popups.
- **Dynamic Detection**: Watches for new elements added to the page and attribute changes (`class`, `style`, `open`, `aria-hidden`, `hidden`) on hidden modals that try to open when you interact with the page.
- **Scroll Unlock**: Automatically restores page scrolling if a website locks `overflow` when trying to open a blocked modal.
- **Draggable Floating Button**: Shows a floating button in the bottom-right corner by default with the current status and the number of blocked modals. You can drag it anywhere on the screen, and its position is saved automatically.
- **Per-Site Settings**: Remembers your choice (Blocked or Allowed) separately for each website. New websites are set to **Blocked** by default.

## Project Structure

```text
bloqueador-modais/
├── manifest.json   # Extension configuration (Manifest V3) and permissions
├── content.js      # Modal detection, floating button logic, and storage sync
└── styles.css      # Floating button styling and modal hiding rules
```

## How to Run

```text
1. Prepare the Files
Make sure you have a folder (for example, bloqueador-modais) containing these three files:

manifest.json

content.js

styles.css

2. Load the Extension in Your Browser
Open Chrome, Edge, or Brave.

Type the extensions URL in the address bar and press Enter:

Chrome: chrome://extensions/

Edge: edge://extensions/

Brave: brave://extensions/

Turn on Developer mode using the toggle in the top-right corner.

Click Load unpacked.

Select your bloqueador-modais folder.

3. Test It on a Website
Open any website (or reload an open tab).

Look for the red floating button (Modais: Bloqueados) in the bottom-right corner.

Interact with the page:

When a modal tries to open, it stays hidden and the counter on the button increases.

Click the button to switch to Modais: Liberados (green) if you want to see the modal.

Click and drag the button to move it to a new position on the screen.

4. Applying Code Changes
If you edit manifest.json, content.js, or styles.css:

Go back to chrome://extensions/.

Click the Reload icon (circular arrow) on the Modal Authorizer card.

Reload the website tab you are testing.

Permissions
storage: Used locally (chrome.storage.local) to save the floating button's position and your allow/block preferences for each domain. No data is sent to external servers.

Troubleshooting
The button does not appear: Make sure you reloaded the website tab after installing the extension. Note that browser extensions cannot run on internal browser pages like chrome:// or the Chrome Web Store.

A specific modal is not blocked: Some websites use custom modal containers without standard ARIA roles or common class names (like modal or popup). Right-click the modal, choose Inspect, and add its class name or attribute pattern to the ehModal() function in content.js.
```
