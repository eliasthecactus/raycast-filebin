<p align="center">
  <img src="assets/extension-icon.png" width="128" alt="">
</p>

<h1 align="center">Filebin for Raycast</h1>

<p align="center">
  Select files in Finder, press Enter, paste the link.<br>
  File sharing through <a href="https://filebin.net">filebin.net</a>, without an account.
</p>

---

- **Upload from Finder.** The files you have selected are filled in, and the link is copied when the upload is done.
- **See what is still online.** Every bin shows its files, size and expiry, and expired bins are listed separately.
- **Share it your way.** Copy a link to the bin or to a single file, or show a QR code.
- **Download safely.** Get single files or the whole bin as zip or tar. Files in your Downloads folder are never overwritten.

## Install

You need [Raycast](https://www.raycast.com) and Node.js 22 or later.

```bash
git clone https://github.com/eliasthecactus/raycast-filebin.git
cd raycast-filebin
npm install
npm run dev
```

When it says `built extension successfully`, press <kbd>Ctrl</kbd> <kbd>C</kbd>. The extension stays in Raycast.

## Commands

| Command | What it does |
| --- | --- |
| **Upload to Filebin** | Uploads files to a new or existing bin and copies the link. Worth giving a hotkey. |
| **Filebin Manager** | Lists your bins and everything you can do with them. |

Shortcuts in the manager:

| Shortcut | On a bin | On a file |
| --- | --- | --- |
| <kbd>↵</kbd> | Show its files | Download |
| <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>C</kbd> | Copy link | Copy link |
| <kbd>⌘</kbd> <kbd>O</kbd> | Open in browser | Open in browser |
| <kbd>⌘</kbd> <kbd>U</kbd> | Upload files here | Upload files here |
| <kbd>⌘</kbd> <kbd>I</kbd> | QR code and details | |
| <kbd>⌘</kbd> <kbd>D</kbd> | Download as zip | |
| <kbd>⌘</kbd> <kbd>N</kbd> | Upload to a new bin | |
| <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>N</kbd> | Add a bin by name or link | |

## Good to know

> [!WARNING]
> **The link is the only protection.** Anyone who has it can download, add and delete files. Do not upload anything confidential unless you encrypt it first.

- Filebin deletes a bin about 6 days after the last upload.
- Locking a bin stops uploads for good. It can still be deleted.
- Filebin replaces some special characters in file names, for example `#` with `_`.
- Leave the Raycast window open during large uploads.
- The list of bins is stored in Raycast on your Mac. **Remove from List** leaves the bin online, **Delete Bin** deletes it for everyone.

## Development

```bash
npm run dev        # load the extension with hot reload
npm test           # offline tests
npm run test:live  # tests against filebin.net, cleans up after itself
```

This is an unofficial extension and not affiliated with filebin.net.

## License

MIT
