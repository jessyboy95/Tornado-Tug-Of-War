const modeButtons = document.querySelectorAll('[data-mode]');
const selectionNote = document.querySelector('#selection-note');

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    localStorage.setItem('tugOfWarMode', mode);
    if (selectionNote) selectionNote.textContent = `${mode} mode selected. Choose your tornado next…`;
    modeButtons.forEach((item) => item.classList.toggle('selected', item === button));
    window.setTimeout(() => { window.location.href = 'characters.html'; }, 350);
  });
});

document.querySelectorAll('[data-character]').forEach((button) => {
  const name = button.dataset.character;
  const status = document.querySelector('#character-status');
  const mode = localStorage.getItem('tugOfWarMode');
  if (status && !status.textContent) status.textContent = mode ? `Current mode: ${mode}` : 'Choose a game mode from the menu whenever you are ready.';
  button.addEventListener('click', () => {
    localStorage.setItem('tugOfWarCharacter', name);
    if (status) status.textContent = `${name} selected${mode ? ` for ${mode} mode` : ''}! Your character is ready.`;
    button.textContent = 'Selected!';
    button.disabled = true;
  });
});
