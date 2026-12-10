# StudyOS Home Tabs

A small Obsidian plugin built for the "Study OS" study vault: links clicked from Study OS Home dashboards and hubs open in a new tab in the main area. The new tab is always created in the first (main) tab group of the root split, so links no longer open in a side split (e.g. the PDF side) just because it had focus.

On mobile, link clicks open in a new tab in the main area as well. The plugin also watches for leftover empty tabs on mobile and replaces them with the Hearth home screen, which Hearth's own new-tab replacement can miss there.

Only note links (and PDFs, which are handed to PDF++) are intercepted. Links to attachments that Obsidian cannot display itself — such as `.docx`, `.xlsx`, or `.zip` files — are left alone, so they open in their default app as usual.

## Install via BRAT

1. Install the **BRAT** community plugin in Obsidian and enable it.
2. In BRAT settings, choose **Add Beta Plugin** and enter this repository: `Kotaro0121/obsidian-studyos-home-tabs`
3. Enable **StudyOS Home Tabs** under Community plugins.
