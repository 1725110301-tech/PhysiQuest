(() => {
  const picker = document.querySelector('[data-ranking-picker]');
  const boards = Array.from(document.querySelectorAll('[data-ranking-board]'));
  if (!picker || !boards.length) return;

  const showSelected = () => {
    boards.forEach((board) => {
      board.hidden = board.id !== picker.value;
    });
  };

  picker.addEventListener('change', showSelected);
  showSelected();
})();
