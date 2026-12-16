const endpoint = 'https://gvtphdkmorosnkengvig.supabase.co/functions/v1/email-waitlist';
const form = document.querySelector('#signup');
const email = form.elements.email;
const button = form.querySelector('button');
const status = form.querySelector('[role="status"]');

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;

  button.disabled = true;
  email.readOnly = true;
  status.textContent = 'Joining the waitlist…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value }),
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 429) {
      status.textContent = 'Please wait one minute before trying again.';
      return;
    }
    if (!response.ok) throw new Error('Signup failed');
    form.reset();
    status.textContent = 'You’re on the waitlist!';
  } catch {
    status.textContent = 'We couldn’t complete your signup. Please try again.';
  } finally {
    email.readOnly = false;
    button.disabled = false;
  }
});

button.disabled = false;
