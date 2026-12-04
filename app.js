const modeButtons = document.querySelectorAll('[data-mode]');
const selectionNote = document.querySelector('#selection-note');

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    localStorage.setItem('tugOfWarMode', mode);
    if (selectionNote) selectionNote.textContent = `${mode} mode selected. Choose your tornado next…`;
    modeButtons.forEach((item) => item.classList.toggle('selected', item === button));
    window.setTimeout(() => {
      window.location.href = 'characters.html';
    }, 350);
  });
});

const chooseCharacter = document.querySelector('#choose-character');
if (chooseCharacter) {
  const mode = localStorage.getItem('tugOfWarMode');
  const status = document.querySelector('#character-status');
  if (status) status.textContent = mode ? `Current mode: ${mode}` : 'Choose a game mode from the menu whenever you are ready.';
  chooseCharacter.addEventListener('click', () => {
    localStorage.setItem('tugOfWarCharacter', 'Dust Devil');
    if (status) status.textContent = `Dust Devil selected${mode ? ` for ${mode} mode` : ''}! Your character is ready.`;
    chooseCharacter.textContent = 'Selected!';
    chooseCharacter.disabled = true;
  });
}
