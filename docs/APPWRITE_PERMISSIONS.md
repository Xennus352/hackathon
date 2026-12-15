# Appwrite Permissions

Every protected Function operation verifies a real user JWT, active Auth status, an active staff profile, and its server-controlled role label. Preferences never determine roles.

| Role | Authority |
| --- | --- |
| super_admin | Department operations, administrator provisioning, role changes and activation. |
| department_admin | Department records, publication, shop/product approval, officer/shop-owner provisioning. Cannot promote administrators. |
| agriculture_officer | Assigned reports or reports in assigned townships; review/comments; departmental knowledge reads. |
| shop_owner | Own shop, products, categories, stock, orders and customer contacts. |
| Guest farmer | Controlled public discovery, published knowledge, submissions and secret-token tracking. No account. |

All collections have document security enabled. Administrators have collection read grants through `label:superadmin` and `label:departmentadmin`. Clients have **no collection write grants**. Rate-limit records have no client grants.

Other direct read grants use a role-and-user-specific label: `r` plus the first 31 hex characters of SHA-256(`role:userId`). Provisioning sets this label. A role change revokes the previous label, preventing historical grants from following a user into another role. The account is blocked during a role transition and reactivated after the profile transaction commits; a failed transition stays blocked. Staff can read their own basic profile using an individual user grant.

Explicitly assigned officers receive permissioned report realtime events. Township-wide access is checked by the Function; unassigned reports also refresh periodically. Shop realtime includes only its own authorized records.

Email/password and JWT remain enabled. Anonymous accounts, magic links, email OTP, phone and public invitations are disabled. A user-limit policy of one, already occupied by the initial administrator, prohibits client signup. Trusted provisioning uses the Users API. Unprovisioned Auth accounts cannot enter either portal. Suspension blocks existing sessions.
