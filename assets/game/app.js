import { Chess } from './chess.js';
import { chooseMove } from './engine.js';
import { puzzles } from './puzzles.js';

const SUPPORT_EMAIL = '';
const storageKey = 'rookhaven.v1';
const el = id => document.getElementById(id);
const match = new Chess();
const glyph = {k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const name = {k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
const side = {w:'White',b:'Black'};
const pages = ['play','tactics','terms','privacy','contact'];
let page = 'play';
let mode = 'computer';
let difficulty = 2;
let puzzleIndex = 0;
let puzzle = new Chess(puzzles[0].fen);
let solved = new Set();
let selection = null;
let hint = null;
let feedback = '';
let matchFlipped = false;
let puzzleFlipped = false;
let thinking = null;
let generation = 0;
let pendingPromotion = null;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) {
    for (const move of saved.moves ?? []) match.move(move);
    mode = saved.mode === 'friend' ? 'friend' : 'computer';
    difficulty = [1,2,3].includes(saved.difficulty) ? saved.difficulty : 2;
    solved = new Set((saved.solved ?? []).filter(index => puzzles[index]));
    matchFlipped = Boolean(saved.flipped);
  }
} catch {
  match.reset();
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({moves:match.history(),mode,difficulty,solved:[...solved],flipped:matchFlipped}));
  } catch {
    if (!feedback) feedback = 'Browser storage is unavailable. You can still play this session.';
  }
}
const isPuzzle = () => page === 'tactics';
const game = () => isPuzzle() ? puzzle : match;
const isComputerTurn = () => mode === 'computer' && match.turn() === 'b' && !match.isGameOver();

const board = el('board');
const squares = Array.from({length:64}, (_, index) => {
  const button = document.createElement('button');
  button.className = 'sq';
  button.type = 'button';
  button.addEventListener('click', () => tap(button.dataset.square));
  button.addEventListener('keydown', event => {
    const delta = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[event.key];
    if (!delta) return;
    event.preventDefault();
    if (Math.abs(delta) === 1 && Math.floor(index / 8) !== Math.floor((index + delta) / 8)) return;
    squares[index + delta]?.focus();
  });
  board.append(button);
  return button;
});

function status(position) {
  if (feedback) return feedback;
  if (position.isCheckmate()) return `Checkmate. ${side[position.turn() === 'w' ? 'b' : 'w']} wins.`;
  if (position.isStalemate()) return 'Draw by stalemate.';
  if (position.isThreefoldRepetition()) return 'Draw by threefold repetition.';
  if (position.isInsufficientMaterial()) return 'Draw by insufficient material.';
  if (position.isDraw()) return 'Draw by the fifty-move rule.';
  if (!isPuzzle() && isComputerTurn()) return 'Computer is thinking…';
  return `${side[position.turn()]} to move${position.inCheck() ? ' · Check' : ''}.`;
}
function render() {
  const position = game();
  const flipped = isPuzzle() ? puzzleFlipped : matchFlipped;
  const files = flipped ? 'hgfedcba' : 'abcdefgh';
  const ranks = flipped ? '12345678' : '87654321';
  const legal = new Set(selection ? position.moves({square:selection,verbose:true}).map(move => move.to) : []);
  const history = position.history({verbose:true});
  const last = history.at(-1);
  for (const [index, button] of squares.entries()) {
    const row = Math.floor(index / 8);
    const col = index % 8;
    const square = files[col] + ranks[row];
    const piece = position.get(square);
    button.dataset.square = square;
    button.className = 'sq';
    button.classList.toggle('dark-square', Boolean((row + col) % 2));
    button.classList.toggle('occupied', Boolean(piece));
    button.classList.toggle('legal', legal.has(square));
    button.classList.toggle('last', last?.from === square || last?.to === square);
    button.classList.toggle('selected', selection === square);
    button.classList.toggle('tip', hint?.from === square || hint?.to === square);
    button.setAttribute('aria-label', piece ? `${square}, ${side[piece.color]} ${name[piece.type]}` : square);
    button.setAttribute('aria-pressed', String(selection === square));
    button.replaceChildren();
    const mark = (className, text) => {
      const span = document.createElement('span');
      span.className = className;
      span.setAttribute('aria-hidden','true');
      span.textContent = text;
      button.append(span);
    };
    if (piece) mark(`piece ${piece.color === 'w' ? 'white' : ''}`, glyph[piece.type]);
    if (row === 7) mark('coord file', files[col]);
    if (col === 0) mark('coord rank', ranks[row]);
  }

  const bottomColor = flipped ? 'b' : 'w';
  const topColor = flipped ? 'w' : 'b';
  for (const [row,color] of [['top',topColor],['bottom',bottomColor]]) {
    el(row + '-name').textContent = isPuzzle() || mode === 'friend' ? side[color] : color === 'w' ? 'You' : 'Computer';
    el(row + '-side').textContent = side[color] + ' pieces';
    const avatar = el(row + '-name').parentElement.previousElementSibling;
    avatar.className = 'avatar ' + (color === 'w' ? 'light' : 'dark');
    avatar.textContent = color === 'w' ? glyph.p : glyph.n;
    el(row + '-turn').hidden = position.isGameOver() || position.turn() !== color;
  }
  el('status').textContent = status(position);
  el('undo').textContent = isPuzzle() ? 'Reset puzzle' : 'Undo';
  el('undo').disabled = !history.length && !(isPuzzle() && feedback);
  el('hint').disabled = position.isGameOver() || (!isPuzzle() && isComputerTurn());
  el('computer').setAttribute('aria-pressed', String(mode === 'computer'));
  el('friend').setAttribute('aria-pressed', String(mode === 'friend'));
  el('level-label').hidden = el('level').hidden = mode !== 'computer';
  el('level').value = String(difficulty);
  el('match-panel').hidden = isPuzzle();
  el('puzzle-panel').hidden = !isPuzzle();
  el('move-panel').hidden = isPuzzle();
  el('puzzle-title').textContent = puzzles[puzzleIndex].name;
  el('puzzle-select').value = String(puzzleIndex);
  el('puzzle-progress').textContent = `${solved.size} of ${puzzles.length} solved`;
  const moves = history.map(({san}) => {
    const item = document.createElement('li');
    item.textContent = san;
    return item;
  });
  el('moves').replaceChildren(...moves);
  el('moves').scrollTop = el('moves').scrollHeight;
}

function cancelComputer() {
  generation++;
  thinking?.terminate();
  thinking = null;
}
function computerMove() {
  if (!isComputerTurn() || thinking) return;
  const ticket = ++generation;
  const fen = match.fen();
  const finish = candidate => {
    if (ticket !== generation || match.fen() !== fen || !isComputerTurn()) return;
    thinking?.terminate();
    thinking = null;
    match.move(candidate ?? match.moves({verbose:true})[0]);
    if (page === 'play') feedback = '';
    persist();
    if (page === 'play') render();
  };
  try {
    thinking = new Worker(new URL('./worker.js', import.meta.url), {type:'module'});
    thinking.onmessage = event => finish(event.data);
    thinking.onerror = () => finish(chooseMove(fen, Math.min(difficulty, 2)));
    thinking.postMessage({fen,depth:difficulty});
  } catch {
    setTimeout(() => finish(chooseMove(fen, Math.min(difficulty,2))), 80);
  }
}
function clearSelection() {
  selection = null;
  hint = null;
  feedback = '';
}
function playMove(move) {
  const position = game();
  const result = position.move(move);
  clearSelection();
  if (isPuzzle()) {
    if (position.isCheckmate()) {
      solved.add(puzzleIndex);
      feedback = `${result.san} · Puzzle solved!`;
      persist();
    } else {
      position.undo();
      feedback = `${result.san} doesn’t checkmate. Try another move.`;
    }
  } else {
    persist();
    computerMove();
  }
  render();
}
function tap(square) {
  const position = game();
  if (position.isGameOver() || (!isPuzzle() && isComputerTurn())) return;
  feedback = '';
  hint = null;
  if (selection && selection !== square) {
    const moves = position.moves({square:selection,verbose:true}).filter(move => move.to === square);
    if (moves[0]?.promotion) {
      pendingPromotion = moves;
      el('promotion').returnValue = '';
      el('promotion').showModal();
      return;
    }
    if (moves.length) {
      playMove(moves[0]);
      return;
    }
  }
  selection = selection !== square && position.get(square)?.color === position.turn() ? square : null;
  render();
}
el('promotion').addEventListener('close', () => {
  const move = pendingPromotion?.find(candidate => candidate.promotion === el('promotion').returnValue);
  pendingPromotion = null;
  if (move) playMove(move);
});
function changePuzzle(index) {
  puzzleIndex = index;
  puzzle = new Chess(puzzles[index].fen);
  puzzleFlipped = puzzle.turn() === 'b';
  clearSelection();
  render();
}
function startMatch(nextMode = mode) {
  if (match.history().length && !match.isGameOver() && !confirm('Start a new match and replace the current one?')) return;
  cancelComputer();
  mode = nextMode;
  match.reset();
  matchFlipped = false;
  clearSelection();
  persist();
  render();
}
el('new-game').addEventListener('click', () => startMatch());
el('computer').addEventListener('click', () => { if (mode !== 'computer') startMatch('computer'); });
el('friend').addEventListener('click', () => { if (mode !== 'friend') startMatch('friend'); });
el('level').addEventListener('change', () => {
  difficulty = Number(el('level').value);
  persist();
  if (isComputerTurn()) {
    cancelComputer();
    computerMove();
  }
});
el('flip').addEventListener('click', () => {
  if (isPuzzle()) puzzleFlipped = !puzzleFlipped;
  else {
    matchFlipped = !matchFlipped;
    persist();
  }
  render();
});
el('undo').addEventListener('click', () => {
  if (isPuzzle()) {
    changePuzzle(puzzleIndex);
    return;
  }
  cancelComputer();
  match.undo();
  if (mode === 'computer' && match.turn() === 'b') match.undo();
  clearSelection();
  persist();
  render();
});
el('hint').addEventListener('click', () => {
  hint = isPuzzle() ? puzzle.moves({verbose:true}).find(move => move.san.endsWith('#')) : chooseMove(match.fen(),2);
  if (!hint) return;
  feedback = isPuzzle() ? `Look at ${hint.from} and ${hint.to}.` : `Consider ${hint.from} to ${hint.to}.`;
  render();
});
puzzles.forEach(({name},index) => el('puzzle-select').add(new Option(name, String(index))));
el('puzzle-select').addEventListener('change', () => changePuzzle(Number(el('puzzle-select').value)));
el('next-puzzle').addEventListener('click', () => changePuzzle((puzzleIndex + 1) % puzzles.length));

function route(focus = false) {
  const requested = location.hash.slice(1);
  page = pages.includes(requested) ? requested : 'play';
  pendingPromotion = null;
  if (el('promotion').open) el('promotion').close();
  clearSelection();
  for (const id of pages) el(id).hidden = id !== page;
  el('game-area').hidden = !['play','tactics'].includes(page);
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (!el('game-area').hidden) render();
  const heading = el(page).querySelector('h1');
  document.title = heading.textContent.replace(/\.$/,'') + ' · Rookhaven';
  if (focus) {
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    scrollTo(0,0);
  }
}
el('clear').addEventListener('click', () => {
  if (!confirm('Clear the saved match, preferences and solved puzzles?')) return;
  cancelComputer();
  match.reset();
  puzzleIndex = 0;
  puzzle = new Chess(puzzles[0].fen);
  puzzleFlipped = matchFlipped = false;
  mode = 'computer';
  difficulty = 2;
  solved.clear();
  try {
    localStorage.removeItem(storageKey);
    el('clear-status').textContent = 'Saved progress cleared.';
  } catch {
    el('clear-status').textContent = 'The current session was reset. Browser storage could not be cleared.';
  }
});
el('contact-info').textContent = SUPPORT_EMAIL ? `Support email: ${SUPPORT_EMAIL}` : 'A support email has yet to be configured. You can prepare and copy a message here.';
el('email').hidden = !SUPPORT_EMAIL;
const contact = el('contact-form');
const draft = () => ({subject:el('subject').value,body:el('message').value});
contact.addEventListener('submit', event => {
  event.preventDefault();
  if (!SUPPORT_EMAIL) return;
  const {subject,body} = draft();
  location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
el('copy').addEventListener('click', async () => {
  if (!contact.reportValidity()) return;
  const {subject,body} = draft();
  try {
    const text = `Subject: ${subject}\n\n${body}`;
    if (window.RookhavenAndroid) {
      const copied = window.RookhavenAndroid.copyDraft(text);
      if (!copied) throw new Error('Clipboard unavailable');
    } else {
      await navigator.clipboard.writeText(text);
    }
    el('contact-status').textContent = 'Message copied.';
  } catch {
    el('contact-status').textContent = 'Clipboard unavailable. Select your message to copy it manually.';
  }
});
window.addEventListener('hashchange', () => route(true));
route();
el('startup-status').hidden = true;
window.RookhavenAndroid?.ready();
computerMove();
