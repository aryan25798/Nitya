# RBAC Permission Matrix

Defined in `src/lib/security/rbac.ts` and persisted to `admin_roles`, `admin_permissions`, and `admin_role_permissions`.

| Role | Granted Permissions |
|---|---|
| `superadmin` | All 24 permissions (`users.*`, `scriptures.*`, `playlists.*`, `panchang.manage`, `pujas.manage`, `reminders.manage`, `conversations.*`, `ai.configure`, `mcp.manage`, `bulk.*`, `audit.read`, `roles.manage`, `settings.manage`) |
| `content_admin` | `scriptures.read`, `scriptures.create`, `scriptures.update`, `scriptures.publish`, `playlists.read`, `playlists.update`, `panchang.manage`, `pujas.manage`, `bulk.execute` |
| `user_support_admin` | `users.read`, `users.update`, `users.suspend`, `playlists.read`, `reminders.manage`, `scriptures.read` |
| `ai_ops_admin` | `conversations.read`, `ai.configure`, `mcp.manage`, `audit.read`, `scriptures.read` |
| `read_only_auditor` | `users.read`, `scriptures.read`, `playlists.read`, `audit.read` |

Denied attempts automatically generate an immutable `rbac.permission_denied` audit log entry and return HTTP `403`.
