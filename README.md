# DevOps — Creating accounts for the lectors

This guide applies to the existing, working deployment. Create regular application accounts for each lector; do not share your own administrator account. No changes to the deployment scripts, firewall, Docker networks or database credentials are required.

## 1. Overview

| Service | URL | Account required? | Account management |
|---|---|---|---|
| Infopage | https://devops-s168011.tail2ce259.ts.net/ | No | Public documentation |
| Jellyfin | https://devops-s168011.tail2ce259.ts.net/movies/ | Yes | Jellyfin dashboard |
| Navidrome | https://devops-s168011.tail2ce259.ts.net/music/ | Yes | Navidrome user menu |
| Audiobookshelf | https://devops-s168011.tail2ce259.ts.net/audiobooks/ | Yes | Audiobookshelf settings |
| Media Catalogue | https://devops-s168011.tail2ce259.ts.net/catalogue/ | Yes | Authelia |

Use a separate account per lector in each protected service. You can use the same username across the four services for convenience (e.g. `lector1`), but use a different strong password for each account and service. Store credentials in a password manager and communicate them privately.

> The services do not share user accounts. Adding a user to Authelia does not add that user to Jellyfin, Navidrome or Audiobookshelf.

## 2. Jellyfin

1. Open `/movies/` and log in with your existing administrator account.
2. Open **Dashboard → Users**.
3. Click **+** (Add User), enter the username and create the user. If library access is requested on this screen, select the libraries intended for grading.
4. Open the newly created user's settings. Set a strong password in the password section/tab if you have not already done so.
5. Review the user's permissions and save your changes.

Recommended permissions:

| Setting | Recommended |
|---|---|
| Allow this user to manage the server | Off |
| Allow remote connections to this Jellyfin server | On |
| Allow media playback | On |
| Audio/video transcoding and conversion for playback | On, if needed by the client |
| Library access | Only the intended demo libraries |
| Allow media deletion | Off for every library |
| Allow media downloading | Off |
| Remote control of other users | Off |
| Hide this user from login screens | On, optional |

Allowing transcoding improves compatibility, but your server may struggle with demanding video conversions. Test a representative movie clip with the new account.

**Test:** Open a private browser window, visit `/movies/`, enter the new username and password, and play a movie. Confirm that the account cannot manage the server or delete media.

No container restart is necessary.

## 3. Navidrome

1. Open `/music/` and log in as the administrator.
2. Open the profile/user menu in the upper-right corner and select **Users**.
3. Click **Create** (or the add-user button).
4. Enter the username, display name and strong password. Fill in the email field if required.
5. Leave **Is Admin** disabled. If library selection is available, grant access only to the intended music library or libraries.
6. Save the user.

**Test:** In a private browser window, log in with the new account and play a track. The user should not be able to administer other accounts.

No container restart is necessary. A regular account is not necessarily restricted to streaming only; download availability depends on the application's configuration. Do not assume that a non-admin role disables downloads.

## 4. Audiobookshelf

1. Open `/audiobooks/`. Traefik will redirect you to `/audiobookshelf/`.
2. Log in using your existing administrator account.
3. Open **Settings → Users** (server settings, not your personal profile).
4. Click **Add User** or the add-user icon.
5. Enter the username and a strong password.
6. Select the **Guest** account type for temporary grading access, or **User** if the lector should be able to change their own password.
7. Review the permissions and save.

Recommended permissions:

| Setting | Recommended |
|---|---|
| Account type | Guest or User, never Admin/Root |
| Download media | Off |
| Upload media | Off |
| Update library items/metadata | Off |
| Delete media | Off |
| Access all libraries | Off if you want to limit access |
| Allowed libraries | Intended audiobook/hoorspel libraries |
| Explicit content | Off unless required for the demonstration |

A Guest account still has a username and password. It is not anonymous access; unlike a normal User account, a Guest cannot change its own password.

**Test:** Open a private browser window, log in and play an audiobook. Verify that progress is recorded and that administrative actions are unavailable.

No container restart is necessary.

## 5. Media Catalogue (Authelia)

There is no account-creation menu within the Media Catalogue. Traefik delegates access control to Authelia, which uses the file `authelia/users_database.yml`.

### 5.1 Generate the password hash

Connect to the Ubuntu server using SSH and go to the repository:

```bash
cd ~/repos/DevOps-EXAMENOPDRACHT
```

Generate an Argon2id hash interactively using the existing Authelia container:

```bash
sudo docker compose exec authelia authelia crypto hash generate argon2
```

Enter the new account's password twice when prompted. Copy only the complete `$argon2id$...` digest printed after `Digest:`. Do not copy the password into a command or store it in YAML.

Repeat the command for each new account, using a distinct password.

### 5.2 Add the user to the existing YAML file

Ensure your backup script is not currently running. Before editing, make a root-only temporary copy outside the repository:

```bash
sudo install -d -m 700 /root/devops-account-backup
sudo cp -p authelia/users_database.yml /root/devops-account-backup/users_database.yml
sudo nano authelia/users_database.yml
```

Append the following entry **inside the existing `users:` mapping**, at the same indentation level as your own username. Do not replace your existing account and do not add a second `users:` key.

```yaml
  lector1:
    disabled: false
    displayname: 'Lector 1'
    password: 'REPLACE_WITH_COMPLETE_ARGON2ID_DIGEST'
    email: 'lector1@example.invalid'
    groups:
      - users
```

Replace `lector1`, the display name and the digest with the intended values. The email is an example placeholder; use the lector's actual email if appropriate. Your filesystem notifier does not deliver email, so communicate the credentials yourself.

Use spaces, not tabs, for YAML indentation. Repeat the block with a unique username for each lector.

### 5.3 Reload Authelia

Your existing configuration uses a file-based user database without automatic watching enabled. Recreate only Authelia to ensure the bind-mounted file is reopened even if the editor replaced it:

```bash
sudo docker compose up -d --no-deps --force-recreate authelia
sudo docker compose ps authelia
sudo docker compose logs --tail=40 authelia
```

Check for errors. Only authentication through Authelia is briefly interrupted; the native media services are not recreated. Existing Authelia sessions may need to sign in again.

If Authelia fails to start after the edit, restore the temporary copy and recreate the container:

```bash
sudo cp -p /root/devops-account-backup/users_database.yml authelia/users_database.yml
sudo docker compose up -d --no-deps --force-recreate authelia
```

### 5.4 Test the account

Open a private browser window and navigate to:

https://devops-s168011.tail2ce259.ts.net/catalogue/

1. Confirm that you are redirected to the Authelia login page.
2. Sign in with the new **username** (not the email address) and password.
3. Verify that the catalogue opens and that existing entries and cover images load.
4. If testing changes, create a clearly labelled temporary demo entry, edit it and delete only that entry.

> **Important limitation:** the current catalogue uses Authelia for access control, not per-user application permissions. With the existing `one_factor` rule, an authenticated lector can perform the same CRUD operations as you. Membership of the `users` group does not make the catalogue read-only. Do not promise read-only access. Keep a verified backup and ask lectors to use a temporary demo entry if they test editing. No role system needs to be added for this guide.

After a successful login test, remove the extra temporary copy if no longer needed (your normal backups still contain the user database):

```bash
sudo rm /root/devops-account-backup/users_database.yml
```

## 6. Other infrastructure services

| Component | Action |
|---|---|
| Tailscale | No lector account needed. Funnel is publicly accessible without joining the tailnet. |
| Traefik | No account needed; it routes requests and delegates authentication. |
| Nginx / infopage | No account needed; the documentation is public. |
| MySQL | Do not create or share a database account for grading. The existing `catalogue` account is reserved for the backend. |
| Ubuntu / SSH / Docker | Do not create a host account or provide SSH, sudo or Docker access merely to demonstrate the web services. |

## 7. Final grading checklist

- [ ] Create separate regular accounts for each lector in all four protected applications.
- [ ] Test every account from a private browser window, preferably outside your tailnet (e.g. a phone using mobile data with Tailscale disconnected).
- [ ] Verify playback and catalogue access, as well as the intended library restrictions.
- [ ] Confirm the infopage is accessible without authentication.
- [ ] Confirm `/catalogue/api/books` cannot return the catalogue data to an unauthenticated client.
- [ ] Confirm all containers are healthy with `sudo docker compose ps`.
- [ ] Confirm `authelia/users_database.yml` is excluded from Git and not already tracked:

```bash
git check-ignore -v authelia/users_database.yml
git ls-files -- authelia/users_database.yml
```

The first command should show the matching ignore rule; the second should produce no output. If the file is tracked or was previously published, do not commit it again; investigate the exposure and rotate affected credentials.

- [ ] Check that the next successful daily backup includes the new accounts (or run `sudo bash backup.sh` if no other backup is running).
- [ ] Share the URLs, usernames and passwords privately with the appropriate lector(s). Never add credentials to the public documentation, GitHub or this guide.
- [ ] After grading, disable or remove the temporary accounts through the respective user management screens. In Authelia, set `disabled: true` for the relevant users and recreate Authelia as above. Check that access is revoked and invalidate outstanding sessions where applicable.

## References and scope

- [Jellyfin — Managing users](https://jellyfin.org/docs/general/server/users/adding-managing-users/)
- [Navidrome — User management CLI and account privileges](https://navidrome.org/docs/usage/admin/cli/user/)
- [Navidrome — Web user management walkthrough](https://help.cottage.host/hc/en/articles/105-navidrome)
- [Audiobookshelf — User management](https://audiobookshelf.org/docs/documentation/server-management/user-management/)
- [Authelia — Password hashing](https://www.authelia.com/reference/guides/passwords/)
- [Authelia — File authentication provider](https://www.authelia.com/configuration/first-factor/file/)

The commands and account model are based on your earlier Compose and Authelia configuration, the reported URL changes, and the documentation above. Menu labels may differ slightly depending on your installed versions or language. The instructions have not been executed on your live server. No accounts have been created by this guide.
