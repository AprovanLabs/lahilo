---
title: Organizations
summary: How groups share a private shelf of books and how members join.
tags: [lahilo]
---

# Organizations

An organization is a group of readers with its own shelf of books.

![An organization page with a banner and two books](../screenshots/organization.png)

*Screenshot of the app running locally with a made-up organization.*

## What a person can do

A member opens an organization from its banner on the [Explore screen](explore.md).

A member browses the organization's books and opens them in the [reader](reader.md).

A member copies the organization's sign-up link from the bottom of its page.

A person joins by opening that link.

## Rules

An organization has a name and a description. It can also have two colors, an image, and a sign-up code.

The banner uses the first color for its background and the second for its text. Without them it is purple with black text. The small banner on the Explore screen shows only the name.

Opening a sign-up link adds the signed-in person to the organization when the code in the link matches, then shows the organization's page.

Only members can list or open an organization's books.

The organization's page has the same language picker as the Explore screen and starts from the same languages. Only the original language narrows the list.

The page shows at most the first ten books and has no way to reach more.

Books on this page carry a "My Groups" tag.

The "Sign-up Link" control appears only when the organization has a code. After copying, its icon changes to a check for one second.

Organizations are created and given books by an operator outside the app. The app has no screen for creating, editing, or leaving one.

## Edge cases

A wrong code or a visitor who is not signed in ends up on the organization's page with no books and no explanation. The app intends to send them home, but it treats the server's error reply as success. This is inferred from the request code.

Membership is read from the sign-in session, so a new member may need to sign in again before the books appear. This is inferred from how group membership is carried.

The sign-up page itself is blank while it works.
