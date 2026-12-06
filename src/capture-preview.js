const captureForm = document.querySelector('.capture form');
const categoryField = captureForm.elements.category;
const captureStatus = document.querySelector('.capture-status');

for (const { id, label } of closetCategories) {
  categoryField.add(new Option(label, id, id === 'outerwear'));
}

const saveButton = captureForm.querySelector('[type="submit"]');

captureForm.addEventListener('input', () => {
  captureStatus.textContent = '';
  saveButton.disabled = false;
});
captureForm.addEventListener('submit', event => {
  event.preventDefault();
  if (saveButton.disabled) return;
  const fields = new FormData(captureForm);
  const piece = makeClosetPiece({
    name: fields.get('name'), url: fields.get('link'), category: fields.get('category'),
    price: fields.get('price'), retailer: fields.get('retailer'),
  });
  if (!piece) {
    captureStatus.textContent = 'Enter a product name and a shopping link starting with http or https.';
    return;
  }
  try {
    writeCloset([...readCloset(), piece]);
    saveButton.disabled = true;
    captureStatus.textContent = `Saved to ${categoryField.selectedOptions[0].textContent} in My Closet.`;
  } catch {
    captureStatus.textContent = 'This browser could not save the piece to My Closet.';
  }
});
