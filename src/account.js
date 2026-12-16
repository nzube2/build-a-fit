const previousStudioKey = 'build-a-fit.studio.before-restore.v1';
const accountEnabled = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(accountConfig.url) &&
  /^sb_publishable_[A-Za-z0-9_-]+$/.test(accountConfig.publishableKey);
let accountClient;
let accountStore;
let accountUser;
let cloudBackup;
function isAccountCallback() {
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  return url.searchParams.has('account_callback') ||
    (fragment.has('access_token') && fragment.has('refresh_token')) ||
    fragment.has('error_code');
}

const accountHttp = ['http:', 'https:'].includes(location.protocol);
let accountMessage = '';
let pendingSignInEmail = '';
let accountLoading = false;
let accountReady = false;
let observingAccount = false;

let accountClientPromise;
function getAccountClient() {
  if (!accountEnabled || !accountHttp) return Promise.resolve(null);
  accountClientPromise ??= (async () => {
    if (!window.supabase) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js';
        script.integrity = 'sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7';
        script.crossOrigin = 'anonymous';
        script.referrerPolicy = 'no-referrer';
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(new Error('Account client could not load.'));
        };
        document.head.append(script);
      });
    }
    return accountClient ??= window.supabase.createClient(accountConfig.url, accountConfig.publishableKey, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  })().catch(error => {
    accountClientPromise = undefined;
    throw error;
  });
  return accountClientPromise;
}

async function connectAccount() {
  if (!accountEnabled || !accountHttp || accountReady || accountLoading) return;
  const accountCallback = isAccountCallback();
  const callbackUrl = new URL(location.href);
  const callbackFragment = new URLSearchParams(callbackUrl.hash.slice(1));
  const callbackError = callbackUrl.searchParams.get('error') || callbackFragment.get('error');
  accountLoading = true;
  renderAccountPanel();
  try {
    await getAccountClient();
    accountStore = createBackupStore(accountClient);
    if (!observingAccount) {
      accountClient.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || (session?.user && session.user.id !== accountUser?.id)) {
          accountUser = null;
          cloudBackup = undefined;
          accountReady = false;
          if (!accountLoading && main.querySelector('[data-account-panel]')) setTimeout(connectAccount, 0);
        }
      });
      observingAccount = true;
    }
    const { data, error } = await accountClient.auth.getSession();
    if (error) throw error;
    accountUser = data.session?.user ?? null;
    accountReady = true;
    if (accountUser) await refreshCloudBackup();
    accountMessage = accountCallback && !accountUser
      ? callbackError === 'access_denied'
        ? 'Google sign-in was cancelled. You can try again whenever you’re ready.'
        : 'Sign-in could not be completed. Choose Continue with Google to try again.'
      : '';
  } catch {
    accountMessage = accountReady ? 'Signed in. Use Check for updates to retry loading your backup.' : 'Could not connect to account backup. Try again.';
  } finally {
    if (accountCallback && accountClient) {
      const cleanUrl = new URL(location.href);
      cleanUrl.searchParams.delete('account_callback');
      for (const key of ['code', 'error', 'error_code', 'error_description']) cleanUrl.searchParams.delete(key);
      cleanUrl.hash = 'account';
      history.replaceState(null, '', cleanUrl);
    }
    accountLoading = false;
    renderAccountPanel();
  }
}

async function refreshCloudBackup() {
  cloudBackup = undefined;
  cloudBackup = await accountStore.read(accountUser.id);
}

function accountPanel() {
  if (!accountEnabled) return '<p>Account backup is unavailable. Your studio is saved in this browser.</p>';
  if (!accountHttp) return '<p>Open Build a Fit through its web address to sign in.</p>';
  if (!accountReady) return accountLoading ? '<p>Connecting…</p>' : '<button class="button" type="button" data-account-action="connect">Try again</button>';
  if (!accountUser) return `
    ${accountConfig.googleEnabled ? `<p>Save your wardrobe and access it across devices with your Google account.</p>
      ${window.parent !== window
        ? `<a class="button" href="${accountRedirectUrl().replace('?account_callback=1', '')}#account" target="_blank" rel="noopener">Continue with Google in a browser tab</a>`
        : '<button class="button" type="button" data-account-action="google">Continue with Google</button>'}
      <p>The same button creates your account or signs you back in. Your avatar on this device stays here.</p>` : ''}
    ${accountConfig.emailEnabled ? `
    <p>${accountConfig.emailCodeEnabled
      ? 'Enter your email to get a one-time sign-in code. You can open your inbox on another device or browser.'
      : 'Enter your email to get a sign-in link. If you open your inbox elsewhere, copy the link and open it in the browser you want to sign in to.'}</p>
    <form data-account-form="email" class="studio-name">
      <label for="account-email">Email address</label>
      <input type="email" id="account-email" name="email" autocomplete="email" required>
      <button class="button" type="submit">${accountConfig.emailCodeEnabled
        ? pendingSignInEmail ? 'Send a new code' : 'Send sign-in code'
        : 'Send sign-in link'}</button>
    </form>
    ${pendingSignInEmail ? `<form data-account-form="code" class="studio-name">
      <p data-code-recipient></p>
      <label for="account-code">One-time code</label>
      <input type="text" id="account-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]+" maxlength="12" required>
      <button class="button" type="submit">Sign in</button>
    </form>` : ''}
    ` : ''}`;
  const saved = parseStudioSnapshot(cloudBackup?.snapshot);
  const local = studioSnapshot(studio);
  const same = saved && local && JSON.stringify(saved) === JSON.stringify(local);
  let previousAvailable = false;
  try { previousAvailable = Boolean(localStorage.getItem(previousStudioKey)); } catch {}
  let detail = 'There is no cloud backup yet.';
  if (cloudBackup === undefined) detail = 'The cloud backup has not been loaded.';
  if (cloudBackup && !saved) detail = 'This backup format cannot be restored here.';
  if (saved) detail = same ? 'This device matches your cloud backup.' : 'Your cloud backup differs from this device.';
  return `
    <p data-account-identity></p>
    <p>${detail}</p>
    ${cloudBackup === null && !local ? '<p>Finish setting up your avatar in this browser to create a backup. <a class="text-link" href="#home">Continue studio setup</a></p>' : ''}
    <div class="studio-actions">
      ${local && cloudBackup !== undefined && (!cloudBackup || saved) && !same ? `<button class="button" type="button" data-account-action="backup">${saved ? 'Replace cloud backup' : 'Back up this device'}</button>` : ''}
      ${saved && !same ? '<button class="button secondary" type="button" data-account-action="restore">Restore cloud backup</button>' : ''}
      ${previousAvailable ? '<button class="button secondary" type="button" data-account-action="restore-previous">Undo last local restore</button>' : ''}
      <button class="button secondary" type="button" data-account-action="refresh">Check for updates</button>
      <button class="button secondary" type="button" data-account-action="sign-out">Sign out</button>
    </div>
    <p>Signing out keeps the local copy on this device.</p>`;
}

function renderAccountPanel() {
  const panel = main.querySelector('[data-account-panel]');
  if (panel) {
    panel.innerHTML = accountPanel();
    const identity = panel.querySelector('[data-account-identity]');
    if (identity) identity.textContent = `Signed in as ${accountUser.email ?? 'your Google account'}.`;
    const recipient = panel.querySelector('[data-code-recipient]');
    if (recipient) {
      recipient.textContent = `Enter the code sent to ${pendingSignInEmail}.`;
      panel.querySelector('#account-email').value = pendingSignInEmail;
    }
    if (accountLoading) {
      for (const field of panel.querySelectorAll('button, input')) field.disabled = true;
    }
    main.querySelector('[data-account-status]').textContent = accountMessage;
  }
  const deletion = main.querySelector('[data-deletion-panel]');
  if (deletion?.closest('details').open) renderDeletionPanel();
}

function applyStudioSnapshot(snapshot) {
  const previous = JSON.stringify(studio);
  localStorage.setItem(previousStudioKey, previous);
  const restored = {
    completed: true, step: studioTitles.length - 1, name: snapshot.name,
    avatar: snapshot.avatar, wardrobe: snapshot.wardrobe, pending: null,
  };
  localStorage.setItem(studioKey, JSON.stringify(restored));
  Object.assign(studio, restored);
  builderSelections = null;
  draft = normalizeAvatar(studio.avatar);
}

function accountRedirectUrl() {
  const redirect = new URL(location.pathname, location.origin);
  redirect.searchParams.set('account_callback', '1');
  return redirect.href;
}

function signInEmailError(error) {
  switch (error.code) {
    case 'over_email_send_rate_limit':
      return 'The sign-in email limit was reached. Wait up to an hour before trying again.';
    case 'email_address_not_authorized':
      return 'This address cannot receive sign-in emails from the test email service. Use your Supabase team email.';
    case 'email_address_invalid':
      return 'Check that you entered a valid email address.';
    case 'over_request_rate_limit':
      return 'Too many sign-in attempts. Wait a few minutes before trying again.';
    default:
      return 'The sign-in email could not be sent. Check the address and try again later.';
  }
}

async function runAccountAction(action, value) {
  if (action === 'connect') return connectAccount();
  if (accountLoading || !accountReady) return;
  accountLoading = true;
  accountMessage = '';
  renderAccountPanel();
  try {
    if (action === 'email') {
      if (!accountConfig.emailEnabled) return;
      const { error } = await accountClient.auth.signInWithOtp({ email: value, options: { emailRedirectTo: accountRedirectUrl() } });
      if (error) throw error;
      if (accountConfig.emailCodeEnabled) {
        pendingSignInEmail = value;
        accountMessage = 'Open your inbox wherever you normally check email, then enter the code here.';
      } else {
        accountMessage = 'Open your inbox, copy the sign-in link, and open it in this browser.';
      }
    } else if (action === 'code' && pendingSignInEmail) {
      if (!accountConfig.emailEnabled) return;
      const { data, error } = await accountClient.auth.verifyOtp({ email: pendingSignInEmail, token: value, type: 'email' });
      if (error) throw error;
      if (!data.session) throw new Error('No sign-in session returned.');
      pendingSignInEmail = '';
      accountUser = data.session.user;
      accountReady = true;
      accountMessage = 'Signed in.';
      try {
        await refreshCloudBackup();
      } catch {
        accountMessage = 'Signed in. Use Check for updates to retry loading your backup.';
      }
    } else if (action === 'google' && accountConfig.googleEnabled) {
      if (window.parent !== window) {
        accountMessage = 'Open the account page in a browser tab to continue with Google.';
        return;
      }
      const { error } = await accountClient.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: accountRedirectUrl(), queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
    } else if (action === 'delete' && accountUser && value === 'DELETE') {
      await deleteSignedInAccount(value);
    } else if (accountUser) {
      await runSignedInAction(action);
    }
  } catch (error) {
    accountMessage = {
      email: signInEmailError(error),
      code: 'Could not verify the code. Check the digits or request a new code.',
      google: 'Google sign-in could not start. Please try again shortly. If it keeps failing, Google sign-in may still need to be enabled for Build a Fit.',
      delete: error.code === '42501' ? 'Sign out and sign in again before deleting your account.' : 'Account deletion failed. Your local studio is still here.',
      restore: 'The backup could not be restored on this device.',
      'restore-previous': 'The previous local copy could not be restored.',
    }[action] ?? 'The account request failed. Try again.';
  } finally {
    accountLoading = false;
    renderAccountPanel();
    if (pendingSignInEmail && ['email', 'code'].includes(action)) main.querySelector('#account-code')?.focus();
  }
}

async function runSignedInAction(action) {
  if (action === 'refresh') {
    await refreshCloudBackup();
  } else if (action === 'sign-out') {
    const { error } = await accountClient.auth.signOut({ scope: 'local' });
    if (error) throw error;
    accountUser = null;
    cloudBackup = undefined;
    accountReady = true;
    accountMessage = 'Signed out of this device.';
  } else if (action === 'backup' && cloudBackup !== undefined) {
    const snapshot = studioSnapshot(studio);
    if (!snapshot || (cloudBackup && !parseStudioSnapshot(cloudBackup.snapshot))) return;
    const written = await accountStore.write(accountUser.id, snapshot, cloudBackup?.revision ?? null);
    if (written) {
      cloudBackup = written;
      accountMessage = 'Your studio was backed up.';
    } else {
      await refreshCloudBackup();
      accountMessage = 'Another device changed the backup. Review the current backup before choosing again.';
    }
  } else if (action === 'restore') {
    const snapshot = parseStudioSnapshot(cloudBackup?.snapshot);
    if (!snapshot) return;
    applyStudioSnapshot(snapshot);
    accountMessage = 'The cloud backup is now the local studio.';
  } else if (action === 'restore-previous') {
    const previous = localStorage.getItem(previousStudioKey);
    if (!previous) return;
    const restored = normalizeStudioRecord(JSON.parse(previous));
    localStorage.setItem(previousStudioKey, JSON.stringify(studio));
    localStorage.setItem(studioKey, JSON.stringify(restored));
    Object.assign(studio, restored);
    builderSelections = null;
    draft = normalizeAvatar(studio.pending ?? studio.avatar);
    accountMessage = 'The previous local studio has been restored.';
  }
}

function accountDeletionSection() {
  return `<details class="account-deletion" data-account-deletion>
    <summary>Delete account</summary>
    <div data-deletion-panel></div>
    <p data-deletion-status role="status"></p>
  </details>`;
}

function renderDeletionPanel() {
  const panel = main.querySelector('[data-deletion-panel]');
  if (!panel) return;
  panel.innerHTML = accountUser ? `
    <p>This permanently deletes your Build a Fit account and cloud backup. It also clears your studio from this browser.</p>
    <form class="studio-name" data-account-form="delete">
      <label for="delete-confirmation">Type DELETE to confirm</label>
      <input id="delete-confirmation" name="delete" autocomplete="off" pattern="DELETE" required>
      <button class="button secondary" type="submit">Permanently delete account</button>
    </form>` : '<p><a href="#account" class="text-link">Sign in</a> to delete your account.</p>';
  for (const input of panel.querySelectorAll('button, input')) input.disabled = accountLoading;
  main.querySelector('[data-deletion-status]').textContent = accountMessage;
}

async function deleteSignedInAccount(confirmation) {
  const { error } = await accountClient.rpc('delete_my_account', { p_confirmation: confirmation });
  if (error) throw error;
  await accountClient.auth.signOut({ scope: 'local' }).catch(() => {});
  try {
    localStorage.removeItem(previousStudioKey);
    localStorage.removeItem(studioKey);
  } catch {}
  accountReady = true;
  accountUser = null;
  cloudBackup = undefined;
  Object.assign(studio, normalizeStudioRecord(null));
  builderSelections = null;
  draft = normalizeAvatar(studio.avatar);
  location.hash = 'account';
  accountMessage = 'Your account and cloud backup were deleted.';
}
