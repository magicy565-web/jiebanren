# Jiebanren UI design benchmark

## Direction

The next interface pass follows the product patterns of Linear, Stripe, Notion and Shopify.
The benchmark is about hierarchy, density, feedback and task clarity. It does not copy their branding or assets.

## Product principles

- One clear primary action per surface
- Content takes priority over decorative hero art
- Status is visible in the same place across cards, lists and detail views
- Search, filters and sorting stay close to the content they control
- Empty states explain the next useful action
- Form errors appear beside the field that needs attention
- Destructive or irreversible actions use a separate visual treatment
- Mobile layouts keep the same task order and reduce navigation to the essentials

## Market surface

The market page should read as a work queue for opportunities.

- Compact header with brand, account and one primary publish action
- Search and filters grouped into one control bar
- Opportunity cards use a clear title, location, type, business conditions and one action
- Review, unlock and application states use consistent status chips
- The empty state explains why the list is empty and gives one next action
- Decorative imagery supports the page identity without taking space from the task

## Publisher and reviewer workspaces

- Publisher workspace opens on submissions and applications
- Reviewer workspace opens on pending review items with the decision action visible
- Draft, pending, approved, rejected and closed states share one status vocabulary
- Restricted details are visually distinct from public summaries
- The application result remains visible after acceptance or rejection

## Space surface

- Sidebar navigation is quiet and stable
- The header shows the current workspace and one primary action
- The main column presents the current task or conversation
- The context column holds goal, status and next steps
- Approvals are inline cards with the proposed action, owner decision and resulting task state
- Background activity never replaces an active draft or an in-progress decision

## Responsive targets

### 390px

- Bottom navigation replaces the desktop rail
- Search remains full width
- Filters wrap into a predictable two-row group
- Cards use one column and preserve the primary action
- Dialogs become bottom sheets with safe-area padding
- No horizontal overflow

### 820px

- Keep the compact header
- Use one main content column with two-column cards only when text remains readable
- Preserve the search and filter grouping
- Keep approval and application actions within the visible card or detail panel

## Visual tokens

```css
--ui-bg: #f5f7f5;
--ui-surface: #ffffff;
--ui-surface-muted: #eef4f0;
--ui-text: #14231f;
--ui-text-muted: #63746d;
--ui-border: #dce6e1;
--ui-accent: #0b765d;
--ui-accent-strong: #075743;
--ui-accent-soft: #dff2e9;
--ui-warning: #a6631d;
--ui-danger: #ad4436;
--ui-radius-sm: 10px;
--ui-radius-md: 16px;
--ui-radius-lg: 22px;
```

## Acceptance criteria

- A first-time visitor can find the main action within one viewport
- A publisher can identify draft, pending and approved work without opening every record
- A reviewer can approve or return an item without losing the evidence panel
- An operator can see unlock cost and application status before taking action
- 390px and 820px have no horizontal overflow
- Color, status chips, buttons and dialogs use the same tokens across market and Space

Production Fleet and control-plane setup remains a separate pending item. This design pass does not invent those deployment values.
