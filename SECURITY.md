# Security policy

## Reporting a vulnerability

Please don't open a public issue for a security problem. Report it privately through GitHub instead: go to the **Security** tab of this repository and choose **Report a vulnerability**.

Include what you found, how to reproduce it, and which version or commit you tested. You should get a reply within a week.

## What's in scope

The simulator is a static website with no server, accounts or database. Useful things to report include:

- anything that could send a user's data (their own company model, answers or progress) off their device
- cross-site scripting, for example through an uploaded spreadsheet, JSON file or Danzell workbook
- a dependency with a known vulnerability that affects the built site

The scenarios describe fictional incidents for training. They aren't vulnerabilities in the simulator.

## Supported versions

Only the latest version on the `main` branch gets fixes.
