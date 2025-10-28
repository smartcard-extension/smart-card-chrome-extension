# Security Policy

We take security seriously and appreciate your efforts to help keep the Smart Card Chrome Extension project safe for everyone.

---

## Reporting a Vulnerability
If you discover a security vulnerability, please do not open a public issue.
Report it privately to the maintainers at:

📧 smartcard-extension@codimite.com

When submitting your report, please include:

A clear and descriptive summary of the issue

Steps to reproduce, if applicable

The potential impact or affected components

Any suggested fixes or mitigations, if available

Please use the email subject line format:
[Security Report] <short description of the issue>

Example:
[Security Report] Smart Card Connector – Unexpected smart card access behavior

---

## What to Expect
- We will acknowledge receipt of your report within **24 hours**.  
- A dedicated maintainer will follow up with you as we investigate.  
- We will keep you updated on the progress and timeline for a fix.  
- We aim to resolve validated issues within **30 days**, depending on severity.  
- Once the issue is resolved, we may credit you as the reporter *(with your consent)*

---

## Scope
This policy covers:
- The reference Chrome Extension (Manifest V3)  
- The Smart Card SDK included in this repo  
- The Demo Web Application and Server Simulator  

Partner-specific modules or downstream forks are not in scope, but if you spot an issue that might affect them, please still let us know.

---

## Third-Party Dependencies

This project integrates with the [Smart Card Connector client library](https://github.com/GoogleChromeLabs/chromeos_smart_card_connector) maintained by **GoogleChromeLabs**.

While we strive to maintain compatibility, we do not control updates or behavioral changes introduced in this external library.  
If an upstream change causes compatibility issues or security concerns, we will assess and release a mitigation or patch as soon as possible.  

We recommend that downstream users of this extension:
- **Lock dependency versions** in their environments, and  
- **Thoroughly test** against new releases of the Smart Card Connector client before deploying updates.

---

## Compatibility Policy

The Smart Card Chrome Extension has been validated against the following baseline environment:

- **ChromeOS Smart Card Connector App** version ≥ 1.7.0 (as published by Google)  
- **Smart Card Connector Client Library** from [GoogleChromeLabs/chromeos_smart_card_connector](https://github.com/GoogleChromeLabs/chromeos_smart_card_connector) (validated against release **v1.7.0**, commit `7894127`)

This reference implementation follows the public APIs exposed by the Smart Card Connector client library.  
However, Codimite does not control its release cycle or internal changes.  

We aim to maintain compatibility with future versions of the Connector App whenever possible, but breaking upstream changes may require corresponding updates to this extension.

---

## Responsible Disclosure
Please avoid:
- Publicly disclosing details before a fix is released  
- Using the vulnerability for anything other than testing or reporting  
- Exploiting issues in ways that could harm users  

By following responsible disclosure, you help us protect users and partners relying on this project.
