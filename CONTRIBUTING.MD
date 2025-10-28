# Contributing to Smart Card Chrome Extension

Thank you for considering contributing!  
This project is an open-source reference extension that demonstrates smart card redirection for VDI/RDP web clients on ChromeOS.  
Its purpose is to provide a secure, modular foundation that partners (Citrix, Amazon, VMware, etc.) can extend with their own protocol handler modules. 

---

## How You Can Contribute
- Report bugs in the extension, SDK, or demo apps  
- Suggest improvements that make partner adoption easier  
- Improve documentation (setup guides, integration steps, troubleshooting)  
- Submit pull requests with fixes, tests, or non-breaking enhancements  

> **Note:** Partner-specific protocol logic (e.g., Citrix ICA/HDX or Amazon WSP) is out of scope for this repo. The core extension must remain neutral and modular.

---

## Development Setup

### Clone and Install
```bash
git clone https://github.com/smartcard-extension/smart-card-chrome-extension.git
cd smart-card-extension
npm install
````

### Build the Extension

```bash
npm run build
```

### Load into Chrome

1. Open `chrome://extensions` in your Chrome browser
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the `dist/` folder

---

## Run Demo Apps (Optional, for end-to-end testing)

### Start the server simulator

```bash
cd example/server-app
npm install
npm run dev
```

### Start the demo PWA

```bash
cd example/client-app
npm install
npm run dev
```

This setup demonstrates the full message flow:
**Server Simulator → Demo PWA → Extension → Smart Card Connector → Reader/Card and back.**

---

## Forking and Pull Requests

We follow the standard fork-and-pull model:

1. Fork the repository to your GitHub account.
2. Clone your fork and create a new branch:

   ```bash
   git checkout -b feat/my-feature
   ```
3. Make your changes.
4. Push your branch to your fork:

   ```bash
   git push origin feat/my-feature
   ```
5. Open a Pull Request (PR) against the `main` branch.

---

## PR Language and Style

* Keep descriptions clear and professional.
* Write in present tense (e.g., “Add error handling” instead of “Added error handling”).
* Be concise but specific: explain what changed, why, and how to test it.

---

## Required PR Information

Every PR should include:

* **Files or pages changed** — list what you touched.
* **Description of changes** — short summary of the update or fix.
* **Reason for the change** — why it was needed.
* **Impact** — note if docs, SDK, or partner adoption are affected.
* **Screenshots/logs** — if the change affects UI or behavior.

---

## Example PR Description

**Files Changed:**

* `extension/background.ts`
* `docs/integration-guide.md`

**Change Summary:**

* Add support for multiple reader detection
* Updated integration guide with new setup instructions

**Reason:**

* Needed to support enterprise environments with multiple smart card readers

**Impact:**

* No breaking changes
* Demo app and docs updated accordingly

---

## Testing Contributions

* Validate smart card operations: list readers, connect, send/receive APDUs.
* Run demo apps to confirm end-to-end flows still work.
* Test error cases (card removal, invalid APDUs, connector not running).
* Update docs if your changes affect APIs or setup steps.

---

## Code of Conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).
We are committed to fostering a respectful, inclusive, and harassment-free community.

---

## License
By contributing, you agree that your contributions will be licensed under the Apache License 2.0.
For details, see the [LICENSE](LICENSE.MD) file. 

---
## Questions or Support
For security disclosures, general questions, or contribution-related support, contact the maintainers at **smartcard-extension@codimite.com**.
