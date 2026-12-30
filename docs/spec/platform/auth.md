---
title: Authentication
summary: Sign-in with Cognito, how requests carry identity, and who can read which books.
tags: [lahilo]
---

# Authentication

## User pool

`infra/src/auth.py` defines a Cognito user pool. Self sign-up is on, email is the sign-in name, and verification uses an emailed link. Passwords need six characters. A pre-sign-up Lambda in `infra/lambdas/auth/pre_sign_up_trigger/` rejects email addresses containing capitals.

Google sign-in is added when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set at deploy time.

The pool has both a Cognito domain prefix, `lahilo-<environment>`, which the client uses, and a custom domain. `client/cognito/style.css` styles the hosted page.

## Sign-in flow

`client/src/providers/AuthProvider.tsx` configures Amplify for the OAuth authorization code flow with the scopes `openid`, `profile`, `email`, and `aws.cognito.signin.user.admin`.

On the web the hosted page opens in the same tab and returns to `REACT_APP_UI_URL`. On mobile it opens in the Capacitor browser, and the `appUrlOpen` listener passes the returned code back into the app.

Sign-out clears local storage and opens Cognito's logout URL.

## Requests

The client sends the ID token as a bearer token to `REACT_APP_API_URL`. API Gateway's Cognito authorizer verifies it. Without a session the client calls `REACT_APP_PUBLIC_API_URL`.

`CurrentUserService` builds the caller from the authorizer's claims: `sub` as the id, `cognito:username`, and `cognito:groups`.

Session routes read and write the sessions stored under the caller's id.

## Book access

`RequestAuthorizer` in `server/lahilo/auth/request_authorizer.py` decides from the document id's prefix.

| Group | Who can read |
| --- | --- |
| `public` | Anyone |
| `user` | Only the user whose id is the group id |
| `orgs` | Members of the Cognito group named by the group id |

The check runs for listing a collection, reading an overview, and reading a chapter.

## Organizations

Joining compares the supplied code with the organization's code and adds the caller to the Cognito group. Membership reaches the access check through the token's group claim.

## Local mode

With `MODE=LOCAL` the server uses one fixed user from environment variables and still applies the same access rules. Documents and sessions still come from AWS.

## Unused pieces

The pool defines a custom `account_type` attribute and the client derives `isAdmin` from it, but nothing uses that flag.
