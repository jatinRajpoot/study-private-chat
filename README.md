# Private Duo Chat

A private 2-person real-time chatting application where **only 2 users** can exist and chat with each other. Both accounts (User ID & Password) are created and managed exclusively by the **Admin**, who has full control over the system.

## Features

- **Strict 2-User Limit**: No public signup. Admin creates and manages at most 2 user accounts.
- **Full Admin Control (`/admin`)**:
  - Create, edit, rename, reset passwords, disable/enable, force-logout, or delete either user.
  - Monitor the live conversation in real time.
  - Delete individual messages or clear the entire chat history.
  - Export chat history as `.txt` or `.json`.
  - Lock/unlock chat or toggle file/image uploads instantly.
  - View activity & security audit logs and change the admin password.
- **Real-Time 2-Person Chat (`/`)**:
  - Instant messaging via Socket.IO.
  - Online/offline presence, last seen, typing indicators, read receipts (`✓` / `✓✓`), replies, and protected image/file sharing.
  - Persistent SQLite storage (`data/chat.db`).

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` and customize `PORT`, `JWT_SECRET`, `DEFAULT_ADMIN_USERNAME`, and `DEFAULT_ADMIN_PASSWORD`.
3. Start the server:
   ```bash
   npm start
   ```
4. Open the **Admin Portal** at `http://localhost:3000/admin`
   - Default credentials: `admin` / `admin123` (change them inside **Controls & Security**).
   - Create the 2 user accounts under the **Users** tab.
5. Share `http://localhost:3000` along with each person's User ID and Password.
